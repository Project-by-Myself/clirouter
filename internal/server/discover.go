package server

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"sort"
	"strings"
	"time"

	"github.com/Project-by-Myself/clirouter/internal/config"
	"github.com/Project-by-Myself/clirouter/internal/providers"
	"github.com/Project-by-Myself/clirouter/internal/redact"
)

// adminProviderTypes serves the provider registry and vendor presets, so
// the dashboard does not hard-code them.
func (s *Server) adminProviderTypes(w http.ResponseWriter, r *http.Request) {
	jsonOK(w, map[string]any{"types": providers.Types(), "presets": providers.Presets()})
}

const discoverTimeout = 15 * time.Second

// adminDiscoverModels lists the models an upstream offers. The body is a
// provider as the dashboard edits it: keys may be "__keep__" placeholders
// of a saved provider, which are restored from the running config.
func (s *Server) adminDiscoverModels(w http.ResponseWriter, r *http.Request) {
	var p config.Provider
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20)).Decode(&p); err != nil {
		jsonErr(w, http.StatusBadRequest, "invalid JSON: "+err.Error())
		return
	}
	spec, ok := providers.Lookup(p.Type)
	if !ok {
		jsonErr(w, http.StatusBadRequest, fmt.Sprintf("unknown provider type %q", p.Type))
		return
	}
	if spec.ListModels == providers.ListNone {
		jsonErr(w, http.StatusBadRequest, fmt.Sprintf("model discovery is not supported for %s; list the models by hand", spec.Label))
		return
	}
	next := &config.Config{Providers: []config.Provider{p}}
	unmask(next, s.h.Runtime().Cfg)
	p = next.Providers[0]
	base := strings.TrimRight(p.BaseURL, "/")
	if base == "" {
		base = spec.DefaultBaseURL
	}
	if u, err := url.Parse(base); err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
		jsonErr(w, http.StatusBadRequest, "base_url must be an http(s) URL")
		return
	}
	key := ""
	for _, k := range p.Keys {
		if v := config.Secret(k); v != "" {
			key = v
			break
		}
	}
	if key == "" && !spec.KeyOptional && !strings.HasPrefix(base, "http://127.0.0.1") && !strings.HasPrefix(base, "http://localhost") {
		jsonErr(w, http.StatusBadRequest, "an API key is required to list models")
		return
	}
	client, err := s.h.Runtime().Clients.Get(p.Proxy)
	if err != nil {
		jsonErr(w, http.StatusBadRequest, err.Error())
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), discoverTimeout)
	defer cancel()
	models, err := listModels(ctx, client, spec.ListModels, base, key, p.Headers)
	if err != nil {
		jsonErr(w, http.StatusBadGateway, redact.String(err.Error()))
		return
	}
	jsonOK(w, map[string]any{"models": models})
}

// listModels fetches model ids with the given protocol, following pages.
func listModels(ctx context.Context, c *http.Client, proto, base, key string, extra map[string]string) ([]string, error) {
	seen := map[string]bool{}
	var out []string
	add := func(id string) {
		if id != "" && !seen[id] {
			seen[id] = true
			out = append(out, id)
		}
	}
	next := ""
	for page := 0; page < 20; page++ {
		var u string
		h := http.Header{"Accept": {"application/json"}}
		for k, v := range extra {
			h.Set(k, config.Secret(v))
		}
		switch proto {
		case providers.ListOpenAI:
			u = base + "/models"
			if key != "" {
				h.Set("Authorization", "Bearer "+key)
			}
		case providers.ListAnthropic:
			u = base + "/v1/models?limit=1000"
			if next != "" {
				u += "&after_id=" + url.QueryEscape(next)
			}
			h.Set("X-Api-Key", key)
			h.Set("Anthropic-Version", "2023-06-01")
		case providers.ListGemini:
			u = base + "/v1beta/models?pageSize=1000"
			if next != "" {
				u += "&pageToken=" + url.QueryEscape(next)
			}
			h.Set("X-Goog-Api-Key", key)
		default:
			return nil, fmt.Errorf("unsupported listing protocol %q", proto)
		}
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
		if err != nil {
			return nil, err
		}
		req.Header = h
		resp, err := c.Do(req)
		if err != nil {
			return nil, err
		}
		b, err := io.ReadAll(io.LimitReader(resp.Body, 16<<20))
		resp.Body.Close()
		if err != nil {
			return nil, err
		}
		if resp.StatusCode != http.StatusOK {
			msg := strings.TrimSpace(string(b))
			if len(msg) > 300 {
				msg = msg[:300] + "…"
			}
			return nil, fmt.Errorf("upstream returned %s: %s", resp.Status, msg)
		}
		var body struct {
			Data []struct {
				ID string `json:"id"`
			} `json:"data"`
			Models []struct {
				Name                       string   `json:"name"`
				SupportedGenerationMethods []string `json:"supportedGenerationMethods"`
			} `json:"models"`
			HasMore       bool   `json:"has_more"`
			LastID        string `json:"last_id"`
			NextPageToken string `json:"nextPageToken"`
		}
		if err := json.Unmarshal(b, &body); err != nil {
			return nil, fmt.Errorf("unexpected model list response: %w", err)
		}
		for _, d := range body.Data {
			add(d.ID)
		}
		for _, m := range body.Models {
			if len(m.SupportedGenerationMethods) > 0 && !contains(m.SupportedGenerationMethods, "generateContent") {
				continue // embeddings, AQA…
			}
			add(strings.TrimPrefix(m.Name, "models/"))
		}
		switch {
		case proto == providers.ListAnthropic && body.HasMore && body.LastID != "":
			next = body.LastID
		case proto == providers.ListGemini && body.NextPageToken != "":
			next = body.NextPageToken
		default:
			sort.Strings(out)
			if out == nil {
				out = []string{}
			}
			return out, nil
		}
	}
	sort.Strings(out)
	return out, nil
}

func contains(xs []string, x string) bool {
	for _, v := range xs {
		if v == x {
			return true
		}
	}
	return false
}

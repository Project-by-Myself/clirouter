package proxy

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/tidwall/gjson"

	"github.com/Project-by-Myself/clirouter/internal/config"
	"github.com/Project-by-Myself/clirouter/internal/ir"
	"github.com/Project-by-Myself/clirouter/internal/router"
	"github.com/Project-by-Myself/clirouter/internal/upstream"
)

func TestApplyExtraBody(t *testing.T) {
	in := []byte(`{"model":"m","messages":[],"temperature":0.2}`)
	orig := string(in)
	out, err := applyExtraBody(in, map[string]any{
		"reasoning_split": true,
		"temperature":     1,
		"a.b":             "literal",
		"nested":          map[string]any{"x": []any{1, "y"}},
	})
	if err != nil {
		t.Fatal(err)
	}
	if string(in) != orig {
		t.Fatalf("input modified: %s", in)
	}
	var got map[string]any
	if err := json.Unmarshal(out, &got); err != nil {
		t.Fatalf("invalid JSON %s: %v", out, err)
	}
	if got["reasoning_split"] != true || got["temperature"] != float64(1) || got["a.b"] != "literal" || got["model"] != "m" {
		t.Fatalf("unexpected body: %s", out)
	}
	if n, _ := got["nested"].(map[string]any); n == nil || len(n["x"].([]any)) != 2 {
		t.Fatalf("nested value lost: %s", out)
	}
}

// TestExtraBodyReachesUpstream checks both paths: an OpenAI client to an
// OpenAI-compatible provider (passthrough) and an Anthropic client, whose
// request is translated.
func TestExtraBodyReachesUpstream(t *testing.T) {
	var last atomic.Value
	up := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		last.Store(string(b))
		if gjson.GetBytes(b, "stream").Bool() {
			w.Header().Set("Content-Type", "text/event-stream")
			io.WriteString(w, "data: {\"id\":\"c1\",\"model\":\"m\",\"choices\":[{\"index\":0,\"delta\":{\"content\":\"pong\"},\"finish_reason\":\"stop\"}]}\n\ndata: [DONE]\n\n")
			return
		}
		w.Header().Set("Content-Type", "application/json")
		io.WriteString(w, euChatOK)
	}))
	t.Cleanup(up.Close)
	cfg := config.Default()
	cfg.Providers = []config.Provider{{ID: "mm", Type: "openai-compatible", BaseURL: up.URL, Keys: []string{"k-aaaaaaaaaaaaaaaa"}, Models: []string{"m"},
		ExtraBody: map[string]any{"reasoning_split": true}}}
	if err := cfg.Validate(); err != nil {
		t.Fatal(err)
	}
	h := NewHandler(NewRuntime(cfg, router.New(cfg, nil, nil), upstream.NewClients(time.Second)), nil)
	mux := http.NewServeMux()
	mux.HandleFunc("POST /chat", func(w http.ResponseWriter, r *http.Request) { h.Serve(w, r, ir.FormatChat, "", false, "") })
	mux.HandleFunc("POST /messages", func(w http.ResponseWriter, r *http.Request) { h.Serve(w, r, ir.FormatAnthropic, "", false, "") })
	s := httptest.NewServer(mux)
	t.Cleanup(s.Close)

	for path, body := range map[string]string{
		"/chat":     `{"model":"m","messages":[{"role":"user","content":"hi"}]}`,
		"/messages": `{"model":"m","max_tokens":50,"messages":[{"role":"user","content":"hi"}]}`,
	} {
		last.Store("")
		resp, err := http.Post(s.URL+path, "application/json", strings.NewReader(body))
		if err != nil {
			t.Fatal(err)
		}
		b, _ := io.ReadAll(resp.Body)
		resp.Body.Close()
		if resp.StatusCode != 200 {
			t.Fatalf("%s: status %d: %s", path, resp.StatusCode, b)
		}
		sent, _ := last.Load().(string)
		if !gjson.Get(sent, "reasoning_split").Bool() || gjson.Get(sent, "model").String() != "m" {
			t.Fatalf("%s: upstream got %s", path, sent)
		}
	}
}

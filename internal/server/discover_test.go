package server

import (
	"context"
	"encoding/hex"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"

	"github.com/Project-by-Myself/clirouter/internal/providers"
)

func TestListModelsProtocols(t *testing.T) {
	mux := http.NewServeMux()
	mux.HandleFunc("/v1/models", func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("X-Api-Key") != "k" {
			http.Error(w, "nope", 401)
			return
		}
		if r.URL.Query().Get("after_id") == "" {
			io.WriteString(w, `{"data":[{"id":"claude-b"}],"has_more":true,"last_id":"claude-b"}`)
			return
		}
		io.WriteString(w, `{"data":[{"id":"claude-a"}],"has_more":false}`)
	})
	mux.HandleFunc("/openai/models", func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer k" {
			http.Error(w, "nope", 401)
			return
		}
		io.WriteString(w, `{"object":"list","data":[{"id":"gpt-x"},{"id":"gpt-x"},{"id":"gpt-a"}]}`)
	})
	mux.HandleFunc("/v1beta/models", func(w http.ResponseWriter, r *http.Request) {
		io.WriteString(w, `{"models":[{"name":"models/gemini-x","supportedGenerationMethods":["generateContent"]},{"name":"models/embed","supportedGenerationMethods":["embedContent"]}]}`)
	})
	up := httptest.NewServer(mux)
	defer up.Close()
	ctx := context.Background()
	for _, tc := range []struct {
		proto, base string
		want        []string
	}{
		{providers.ListAnthropic, up.URL, []string{"claude-a", "claude-b"}},
		{providers.ListOpenAI, up.URL + "/openai", []string{"gpt-a", "gpt-x"}},
		{providers.ListGemini, up.URL, []string{"gemini-x"}},
	} {
		got, err := listModels(ctx, http.DefaultClient, tc.proto, tc.base, "k", nil)
		if err != nil || !reflect.DeepEqual(got, tc.want) {
			t.Errorf("%s: got %v, %v; want %v", tc.proto, got, err, tc.want)
		}
	}
	if _, err := listModels(ctx, http.DefaultClient, providers.ListOpenAI, up.URL+"/openai", "bad", nil); err == nil || !strings.Contains(err.Error(), "401") {
		t.Errorf("bad key: err = %v", err)
	}
}

// The dashboard sends saved keys as placeholders; discovery must use the
// real key from the running config without ever returning it.
func TestDiscoverRestoresSavedKey(t *testing.T) {
	var gotKey string
	up := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotKey = r.Header.Get("X-Api-Key")
		io.WriteString(w, `{"data":[{"id":"claude-x"}]}`)
	}))
	defer up.Close()
	_, hs := newTestServer(t)
	body, _ := json.Marshal(map[string]any{
		"id": "ant", "type": "anthropic", "base_url": up.URL,
		"keys": []string{keepSecret + ":0@" + hex.EncodeToString([]byte("ant")) + ":…3456"},
	})
	resp, err := http.Post(hs.URL+"/admin/api/providers/discover", "application/json", strings.NewReader(string(body)))
	if err != nil {
		t.Fatal(err)
	}
	b, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	if resp.StatusCode != 200 || !strings.Contains(string(b), "claude-x") {
		t.Fatalf("status=%d body=%s", resp.StatusCode, b)
	}
	if gotKey != "sk-ant-secret-123456" {
		t.Fatalf("upstream saw key %q", gotKey)
	}

	code, out := get(t, hs.URL+"/admin/api/provider-types")
	if code != 200 || !strings.Contains(out, `"openrouter"`) || !strings.Contains(out, `"claude-oauth"`) {
		t.Fatalf("provider-types: %d %s", code, out)
	}
}

func TestDiscoverUnsupportedType(t *testing.T) {
	_, hs := newTestServer(t)
	resp, err := http.Post(hs.URL+"/admin/api/providers/discover", "application/json", strings.NewReader(`{"type":"bedrock","keys":["aws:env"]}`))
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode != 400 {
		t.Fatalf("status = %d, want 400", resp.StatusCode)
	}
}

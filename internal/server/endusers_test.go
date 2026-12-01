package server

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/Project-by-Myself/clirouter/internal/config"
	"github.com/Project-by-Myself/clirouter/internal/store"
)

// endUserServer runs a full server (with a SQLite store) whose "svc" key
// serves end users against a mock OpenAI-compatible upstream.
func endUserServer(t *testing.T, dir string) (*Server, *httptest.Server, *store.Store) {
	t.Helper()
	up := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		io.WriteString(w, `{"id":"c","object":"chat.completion","model":"m","choices":[{"index":0,"message":{"role":"assistant","content":"ok"},"finish_reason":"stop"}],"usage":{"prompt_tokens":70,"completion_tokens":30,"total_tokens":100}}`)
	}))
	t.Cleanup(up.Close)
	path := filepath.Join(dir, "config.yaml")
	cfg := config.Default()
	cfg.DataDir = dir
	cfg.APIKeys = []config.ClientKey{{Name: "svc", Key: "sk-svc", EndUsers: config.EndUsersOn}}
	cfg.Providers = []config.Provider{{ID: "mm", Type: "openai-compatible", BaseURL: up.URL, Keys: []string{"k-aaaaaaaaaaaaaaaa"}, Models: []string{"fm-smart"}}}
	cfg.EndUsers = config.EndUsers{DefaultTier: "light", Tiers: []config.Tier{{Name: "light", BudgetTokens: 150}, {Name: "power"}}}
	if err := cfg.Validate(); err != nil {
		t.Fatal(err)
	}
	if err := config.Save(path, cfg); err != nil {
		t.Fatal(err)
	}
	st, err := store.Open(dir, 14)
	if err != nil {
		t.Fatal(err)
	}
	s := New(path, cfg, st, slog.New(slog.NewTextHandler(io.Discard, nil)), http.NotFoundHandler(), nil)
	hs := httptest.NewServer(s.Handler())
	t.Cleanup(hs.Close)
	return s, hs, st
}

func chat(t *testing.T, base, user string) int {
	t.Helper()
	req, _ := http.NewRequest("POST", base+"/v1/chat/completions", strings.NewReader(`{"model":"fm-smart","user":"`+user+`","messages":[{"role":"user","content":"hi"}]}`))
	req.Header.Set("Authorization", "Bearer sk-svc")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	io.Copy(io.Discard, resp.Body)
	resp.Body.Close()
	return resp.StatusCode
}

func doJSON(t *testing.T, method, url, body string) (int, map[string]any) {
	t.Helper()
	req, _ := http.NewRequest(method, url, strings.NewReader(body))
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	var m map[string]any
	_ = json.NewDecoder(resp.Body).Decode(&m)
	return resp.StatusCode, m
}

func TestEndUserAdminAndPersistence(t *testing.T) {
	dir := t.TempDir()
	_, hs, st := endUserServer(t, dir)
	// 150-token budget at 100 tokens per call: 2 calls pass, the 3rd is refused.
	for i, want := range []int{200, 200, 402} {
		if got := chat(t, hs.URL, "an@filmore.com.vn"); got != want {
			t.Fatalf("call %d: status %d, want %d", i+1, got, want)
		}
	}
	// Moving the person to "power" (no limits) lifts the block at once.
	code, out := doJSON(t, "PUT", hs.URL+"/admin/api/end-users/AN@filmore.com.vn", `{"tier":"power","note":"sales lead"}`)
	if code != 200 || out["id"] != "an@filmore.com.vn" || out["tier"] != "power" {
		t.Fatalf("put: %d %v", code, out)
	}
	if got := chat(t, hs.URL, "an@filmore.com.vn"); got != 200 {
		t.Fatalf("after upgrade: %d", got)
	}
	if code, _ := doJSON(t, "PUT", hs.URL+"/admin/api/end-users/x@y", `{"tier":"gold"}`); code != 400 {
		t.Fatalf("unknown tier accepted: %d", code)
	}
	// Block, then list.
	doJSON(t, "PUT", hs.URL+"/admin/api/end-users/an@filmore.com.vn", `{"blocked":true}`)
	if got := chat(t, hs.URL, "an@filmore.com.vn"); got != 403 {
		t.Fatalf("blocked: %d", got)
	}
	time.Sleep(400 * time.Millisecond) // store flushes every 250ms
	code, out = doJSON(t, "GET", hs.URL+"/admin/api/end-users?range=7d", "")
	if code != 200 {
		t.Fatalf("list: %d", code)
	}
	users, _ := out["users"].([]any)
	if len(users) != 1 {
		t.Fatalf("users = %v", out["users"])
	}
	u := users[0].(map[string]any)
	if u["status"] != "blocked" || u["requests"].(float64) < 3 || u["note"] != "sales lead" {
		t.Fatalf("user view = %v", u)
	}
	recs, err := st.Requests(t.Context(), store.Query{EndUser: "an@filmore.com.vn"})
	if err != nil || len(recs) < 3 {
		t.Fatalf("request log filter: %d records, %v", len(recs), err)
	}
	if code, _ := doJSON(t, "DELETE", hs.URL+"/admin/api/end-users/an@filmore.com.vn", ""); code != 200 {
		t.Fatalf("delete: %d", code)
	}
	st.Close()

	// A restart reloads usage from the store: a light-tier person who used
	// up the budget stays blocked.
	_, hs2, st2 := endUserServer(t, dir)
	defer st2.Close()
	if got := chat(t, hs2.URL, "an@filmore.com.vn"); got != 402 {
		t.Fatalf("after restart: %d, want 402 (budget carried over)", got)
	}
}

// The dashboard Playground is authorized by the admin session, not a client
// key, and bypasses key limits.
func TestAdminPlaygroundNoClientKey(t *testing.T) {
	_, hs, st := endUserServer(t, t.TempDir())
	defer st.Close()
	body := `{"model":"fm-smart","messages":[{"role":"user","content":"hi"}]}`
	// /v1 without a client key is refused…
	if code, _ := doJSON(t, "POST", hs.URL+"/v1/chat/completions", body); code != 401 {
		t.Fatalf("/v1 without key: %d, want 401", code)
	}
	// …the admin playground route answers without one.
	code, out := doJSON(t, "POST", hs.URL+"/admin/api/playground/chat", body)
	if code != 200 || out["object"] != "chat.completion" {
		t.Fatalf("playground: %d %v", code, out)
	}
}

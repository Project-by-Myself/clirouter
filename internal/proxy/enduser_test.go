package proxy

import (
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
	"github.com/Project-by-Myself/clirouter/internal/usage"
)

const euChatOK = `{"id":"c1","object":"chat.completion","model":"m","choices":[{"index":0,"message":{"role":"assistant","content":"pong"},"finish_reason":"stop"}],"usage":{"prompt_tokens":60,"completion_tokens":40,"total_tokens":100}}`

type euEnv struct {
	url      string
	h        *Handler
	lastBody atomic.Value // string
}

// euFront serves chat completions as client key "svc" (end_users mode) or
// "dev" (end users off) against a mock OpenAI-compatible upstream.
func euFront(t *testing.T, mode string, eu config.EndUsers) *euEnv {
	t.Helper()
	env := &euEnv{}
	up := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		env.lastBody.Store(string(b))
		w.Header().Set("Content-Type", "application/json")
		io.WriteString(w, euChatOK)
	}))
	t.Cleanup(up.Close)
	cfg := config.Default()
	cfg.Providers = []config.Provider{{ID: "mm", Type: "openai-compatible", BaseURL: up.URL, Keys: []string{"k-aaaaaaaaaaaaaaaa"}, Models: []string{"fm-smart", "fm-expert"}}}
	cfg.APIKeys = []config.ClientKey{{Name: "svc", Key: "x", EndUsers: mode}, {Name: "dev", Key: "y"}}
	cfg.EndUsers = eu
	if err := cfg.Validate(); err != nil {
		t.Fatal(err)
	}
	rt := NewRuntime(cfg, router.New(cfg, nil, nil), upstream.NewClients(time.Second))
	env.h = NewHandler(rt, nil)
	mux := http.NewServeMux()
	mux.HandleFunc("POST /svc", func(w http.ResponseWriter, r *http.Request) { env.h.Serve(w, r, ir.FormatChat, "", false, "svc") })
	mux.HandleFunc("POST /dev", func(w http.ResponseWriter, r *http.Request) { env.h.Serve(w, r, ir.FormatChat, "", false, "dev") })
	s := httptest.NewServer(mux)
	t.Cleanup(s.Close)
	env.url = s.URL
	return env
}

func (e *euEnv) call(t *testing.T, path, user, model string, hdr ...string) (int, string) {
	t.Helper()
	body := `{"model":"` + model + `","messages":[{"role":"user","content":"hi"}]`
	if user != "" {
		body += `,"user":"` + user + `"`
	}
	body += "}"
	req, _ := http.NewRequest("POST", e.url+path, strings.NewReader(body))
	for i := 0; i+1 < len(hdr); i += 2 {
		req.Header.Set(hdr[i], hdr[i+1])
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	b, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	return resp.StatusCode, string(b)
}

var tiers = config.EndUsers{
	DefaultTier: "light",
	Tiers: []config.Tier{
		{Name: "light", BudgetTokens: 250, RPM: 100, Models: []string{"fm-smart"}},
		{Name: "power", RPM: 2},
	},
	Users: []config.EndUser{
		{ID: "An@Filmore.com.vn", Tier: "power"},
		{ID: "left@filmore.com.vn", Blocked: true},
	},
}

func TestEndUserRequiredAndBlocked(t *testing.T) {
	e := euFront(t, config.EndUsersRequired, tiers)
	if code, body := e.call(t, "/svc", "", "fm-smart"); code != 400 || !strings.Contains(body, "end user") {
		t.Fatalf("missing user: %d %s", code, body)
	}
	if code, _ := e.call(t, "/svc", "left@filmore.com.vn", "fm-smart"); code != 403 {
		t.Fatalf("blocked user: %d", code)
	}
	// The header works for any format and wins over the body.
	if code, body := e.call(t, "/svc", "", "fm-smart", EndUserHeader, "an@filmore.com.vn"); code != 200 {
		t.Fatalf("header user: %d %s", code, body)
	}
	// Keys without end_users ignore the field entirely.
	if code, _ := e.call(t, "/dev", "left@filmore.com.vn", "fm-smart"); code != 200 {
		t.Fatalf("dev key: %d", code)
	}
}

func TestEndUserTierLimits(t *testing.T) {
	e := euFront(t, config.EndUsersOn, tiers)
	// Unlisted person → default tier "light": fm-expert is not allowed.
	if code, body := e.call(t, "/svc", "new@filmore.com.vn", "fm-expert"); code != 403 || !strings.Contains(body, "light") {
		t.Fatalf("tier model: %d %s", code, body)
	}
	// 250-token budget, 100 tokens per call: the 4th call is refused.
	for i := 1; i <= 3; i++ {
		if code, body := e.call(t, "/svc", "new@filmore.com.vn", "fm-smart"); code != 200 {
			t.Fatalf("call %d: %d %s", i, code, body)
		}
	}
	if code, body := e.call(t, "/svc", "NEW@filmore.com.vn", "fm-smart"); code != 402 || !strings.Contains(body, "budget") {
		t.Fatalf("over budget (case-insensitive id): %d %s", code, body)
	}
	// Another person is unaffected; "power" allows any model but 2 rpm.
	for i := 1; i <= 2; i++ {
		if code, _ := e.call(t, "/svc", "an@filmore.com.vn", "fm-expert"); code != 200 {
			t.Fatalf("power call %d: %d", i, code)
		}
	}
	if code, _ := e.call(t, "/svc", "an@filmore.com.vn", "fm-expert"); code != 429 {
		t.Fatalf("power rpm: %d", code)
	}
	if got := e.h.Usage.Snapshot(usage.EndUser, "new@filmore.com.vn"); got.Requests != 3 || got.Input+got.Output != 300 {
		t.Fatalf("usage = %+v", got)
	}
}

func TestEndUserRequireKnownAndPrivacy(t *testing.T) {
	eu := tiers
	eu.RequireKnown = true
	e := euFront(t, config.EndUsersOn, eu)
	if code, _ := e.call(t, "/svc", "stranger@x.com", "fm-smart"); code != 403 {
		t.Fatalf("unknown user: %d", code)
	}
	if code, _ := e.call(t, "/svc", "an@filmore.com.vn", "fm-smart"); code != 200 {
		t.Fatalf("known user: %d", code)
	}
	if b, _ := e.lastBody.Load().(string); gjson.Get(b, "user").Exists() {
		t.Fatalf("end-user id forwarded upstream: %s", b)
	}

	eu.ForwardIDs = true
	e = euFront(t, config.EndUsersOn, eu)
	e.call(t, "/svc", "an@filmore.com.vn", "fm-smart")
	if b, _ := e.lastBody.Load().(string); gjson.Get(b, "user").String() != "an@filmore.com.vn" {
		t.Fatalf("forward_ids: body %s", b)
	}
}

func TestEndUserConfigValidation(t *testing.T) {
	bad := []config.EndUsers{
		{DefaultTier: "nope"},
		{Tiers: []config.Tier{{Name: "a"}, {Name: "a"}}},
		{Tiers: []config.Tier{{Name: "a", BudgetPeriod: "yearly"}}},
		{Users: []config.EndUser{{ID: "x", Tier: "missing"}}},
		{Users: []config.EndUser{{ID: "X"}, {ID: "x"}}},
	}
	for i, eu := range bad {
		c := config.Default()
		c.EndUsers = eu
		if c.Validate() == nil {
			t.Errorf("case %d: invalid end_users accepted", i)
		}
	}
	c := config.Default()
	c.APIKeys = []config.ClientKey{{Name: "k", Key: "x", EndUsers: "sometimes"}}
	if c.Validate() == nil {
		t.Error("invalid key end_users mode accepted")
	}
}

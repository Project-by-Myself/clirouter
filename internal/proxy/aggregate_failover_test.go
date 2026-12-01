package proxy

import (
	"net/http"
	"strings"
	"testing"

	"github.com/Project-by-Myself/clirouter/internal/config"
)

// A non-streaming client on a translated route has received nothing when
// the upstream stream fails mid-way, so the request must fail over instead
// of returning 502.
func TestNonStreamTranslatedFailsOverMidStream(t *testing.T) {
	partial := anthropicOK[:strings.Index(anthropicOK, "event: content_block_stop")] +
		"event: error\ndata: {\"type\":\"error\",\"error\":{\"type\":\"api_error\",\"message\":\"Internal server error\"}}\n\n"
	m := newMock(t, func(n int64, w http.ResponseWriter, r *http.Request) {
		if n == 1 {
			sseWrite(w, partial)
			return
		}
		sseWrite(w, anthropicOK)
	})
	cfg := testCfg(config.Provider{ID: "a", Type: "anthropic", BaseURL: m.URL, Keys: []string{"k1-aaaaaaaaaaaa", "k2-bbbbbbbbbbbb"}})
	s, _ := front(t, cfg)
	resp, body := post(t, s.URL+"/v1/chat/completions", `{"model":"claude-x","messages":[{"role":"user","content":"hi"}]}`)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, "Hello") {
		t.Fatalf("status=%d body=%s", resp.StatusCode, body)
	}
	if got := m.hits.Load(); got != 2 {
		t.Fatalf("upstream hits = %d, want 2 (failover)", got)
	}
}

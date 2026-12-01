package server

import (
	"io"
	"log/slog"
	"net/http"
	"path/filepath"
	"testing"

	"github.com/Project-by-Myself/clirouter/internal/config"
)

func TestModelNamesDedupe(t *testing.T) {
	cfg := config.Default()
	cfg.Providers = []config.Provider{
		{ID: "a", Type: "openai-compatible", BaseURL: "http://127.0.0.1:1/v1", Keys: []string{"k-aaaaaaaaaaaaaaaa"}, Models: []string{"x", "y"}},
		{ID: "b", Type: "openai-compatible", BaseURL: "http://127.0.0.1:2/v1", Keys: []string{"k-bbbbbbbbbbbbbbbb"}, Models: []string{"y"}, ModelMap: map[string]string{"short": "y"}},
		{ID: "c", Type: "openai-compatible", BaseURL: "http://127.0.0.1:3/v1", Keys: []string{"k-cccccccccccccccc"}, Models: []string{"z"}, Disabled: true},
	}
	cfg.Combos = []config.Combo{{Name: "smart", Strategy: "fallback", Targets: []string{"a/x", "b/y"}}}
	cfg.Aliases = map[string]string{"fast": "b/y"}
	if err := cfg.Validate(); err != nil {
		t.Fatal(err)
	}
	s := New(filepath.Join(t.TempDir(), "c.yaml"), cfg, nil, slog.New(slog.NewTextHandler(io.Discard, nil)), http.NotFoundHandler(), nil)
	got := map[string]modelName{}
	var ids []string
	for _, n := range s.modelNames() {
		got[n.id] = n
		ids = append(ids, n.id)
	}
	want := []string{"smart", "fast", "x", "y", "short", "a/y", "b/y"}
	if len(ids) != len(want) {
		t.Fatalf("ids = %v, want %v", ids, want)
	}
	for i := range want {
		if ids[i] != want[i] {
			t.Fatalf("ids = %v, want %v", ids, want)
		}
	}
	if got["smart"].kind != "combo" || got["fast"].kind != "alias" || got["fast"].target != "b/y" {
		t.Errorf("combo/alias kinds: %+v %+v", got["smart"], got["fast"])
	}
	if y := got["y"]; y.kind != "model" || len(y.providers) != 2 || y.providers[0] != "a" {
		t.Errorf("y = %+v, want served by a then b", y)
	}
	if _, dup := got["a/x"]; dup {
		t.Error("a/x listed although only one provider serves x")
	}
	if _, off := got["z"]; off {
		t.Error("model of a disabled provider listed")
	}
}

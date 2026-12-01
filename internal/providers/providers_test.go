package providers

import (
	"net/url"
	"testing"

	"github.com/Project-by-Myself/clirouter/internal/ir"
)

func TestRegistryConsistency(t *testing.T) {
	for _, s := range Types() {
		if s.Label == "" {
			t.Errorf("%s: missing label", s.Type)
		}
		if s.DefaultBaseURL == "" && s.BaseURLHint == "" {
			t.Errorf("%s: needs a default base URL or a hint", s.Type)
		}
	}
	seen := map[string]bool{}
	for _, p := range Presets() {
		if seen[p.ID] {
			t.Errorf("duplicate preset %s", p.ID)
		}
		seen[p.ID] = true
		if !Known(p.Type) {
			t.Errorf("preset %s: unknown type %s", p.ID, p.Type)
		}
		if u, err := url.Parse(p.BaseURL); err != nil || u.Host == "" {
			t.Errorf("preset %s: bad base URL %q", p.ID, p.BaseURL)
		}
		if _, ok := groupOrder[p.Group]; !ok {
			t.Errorf("preset %s: unknown group %q", p.ID, p.Group)
		}
		if s, _ := Lookup(p.Type); s.OAuth != (p.Group == GroupSubscription) {
			t.Errorf("preset %s: subscription group must match OAuth type", p.ID)
		}
	}
	// Claude, GPT and Gemini lead the picker.
	ps := Presets()
	if ps[0].Type != "anthropic" || ps[1].Type != "openai" || ps[2].Type != "gemini" {
		t.Errorf("major vendors not first: %s %s %s", ps[0].ID, ps[1].ID, ps[2].ID)
	}
}

func TestNative(t *testing.T) {
	if f := Native("vertex", true); f[0] != ir.FormatAnthropic {
		t.Errorf("vertex claude: %v", f)
	}
	if f := Native("vertex", false); f[0] != ir.FormatGemini {
		t.Errorf("vertex gemini: %v", f)
	}
	if f := Native("unknown", false); f[0] != ir.FormatChat {
		t.Errorf("unknown: %v", f)
	}
	if Family("azure-openai") != FamilyOpenAI || Family("bedrock") != FamilyOther {
		t.Error("family mismatch")
	}
	if !KeyOptional("ollama") || KeyOptional("openai") {
		t.Error("key optional mismatch")
	}
}

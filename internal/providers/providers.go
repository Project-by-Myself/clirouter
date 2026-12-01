// Package providers is the single registry of upstream provider types: their
// default endpoint, model family, wire formats, credential kind and how their
// model list is discovered. Config validation, the router, the upstream
// request builder and the dashboard all read it, so a new provider type is
// one Spec here plus its request specifics in internal/upstream.
//
// Presets are vendors that speak an existing type (mostly the OpenAI Chat
// Completions API) at a known base URL; adding one is data only.
package providers

import (
	"sort"

	"github.com/Project-by-Myself/clirouter/internal/ir"
)

// Model families: requests for a model id with a family prefix (claude-*,
// gpt-*, gemini-*) can reach a provider of the same family that has no
// explicit model list.
const (
	FamilyAnthropic = "anthropic"
	FamilyOpenAI    = "openai"
	FamilyGemini    = "gemini"
	FamilyOther     = "other"
)

// Model listing protocols used by Discover.
const (
	ListNone      = ""
	ListOpenAI    = "openai"    // GET {base}/models, Bearer key
	ListAnthropic = "anthropic" // GET {base}/v1/models, x-api-key
	ListGemini    = "gemini"    // GET {base}/v1beta/models?key=
)

// Spec describes one provider type.
type Spec struct {
	Type           string      `json:"type"`
	Label          string      `json:"label"`
	DefaultBaseURL string      `json:"default_base_url"`
	Family         string      `json:"family"`
	Formats        []ir.Format `json:"formats"`         // native wire formats, preferred first
	KeyOptional    bool        `json:"key_optional"`    // works without credentials (local servers)
	OAuth          bool        `json:"oauth"`           // credentials come from a subscription login
	Region         bool        `json:"region"`          // has a region/location setting
	ListModels     string      `json:"list_models"`     // discovery protocol, ListNone if unsupported
	BaseURLHint    string      `json:"base_url_hint"`   // placeholder for types without a default
	ModelsRequired bool        `json:"models_required"` // ids are vendor-specific; list them
}

// Preset is a known vendor reachable through an existing type.
type Preset struct {
	ID      string   `json:"id"`
	Label   string   `json:"label"`
	Type    string   `json:"type"`
	BaseURL string   `json:"base_url"`
	Models  []string `json:"models,omitempty"` // a starting list; Discover fetches the full one
	KeyURL  string   `json:"key_url,omitempty"`
	Local   bool     `json:"local,omitempty"` // runs on the user's machine, key usually not needed
	// Group orders the picker: GroupMajor first, then subscriptions, other
	// vendors and local runtimes.
	Group string `json:"group"`
	// ExtraBody is a suggested extra_body for the provider (see
	// config.Provider.ExtraBody).
	ExtraBody map[string]any `json:"extra_body,omitempty"`
}

// Preset groups, in display order.
const (
	GroupMajor        = "major"
	GroupSubscription = "subscription"
	GroupOther        = "other"
	GroupLocal        = "local"
)

var groupOrder = map[string]int{GroupMajor: 0, GroupSubscription: 1, GroupOther: 2, GroupLocal: 3}

var (
	fAnthropic = []ir.Format{ir.FormatAnthropic}
	fOpenAI    = []ir.Format{ir.FormatChat, ir.FormatResponses}
	fResponses = []ir.Format{ir.FormatResponses}
	fGemini    = []ir.Format{ir.FormatGemini}
	fChat      = []ir.Format{ir.FormatChat}
)

var specs = map[string]*Spec{}

func init() {
	for _, s := range []Spec{
		{Type: "anthropic", Label: "Anthropic", DefaultBaseURL: "https://api.anthropic.com", Family: FamilyAnthropic, Formats: fAnthropic, ListModels: ListAnthropic},
		{Type: "openai", Label: "OpenAI", DefaultBaseURL: "https://api.openai.com/v1", Family: FamilyOpenAI, Formats: fOpenAI, ListModels: ListOpenAI},
		{Type: "openai-compatible", Label: "OpenAI-compatible", Family: FamilyOther, Formats: fChat, ListModels: ListOpenAI, BaseURLHint: "https://api.example.com/v1", ModelsRequired: true},
		{Type: "gemini", Label: "Google Gemini", DefaultBaseURL: "https://generativelanguage.googleapis.com", Family: FamilyGemini, Formats: fGemini, ListModels: ListGemini},
		// Vertex speaks Anthropic Messages for Claude models, Gemini otherwise (see Native).
		{Type: "vertex", Label: "Google Vertex AI", DefaultBaseURL: "https://aiplatform.googleapis.com", Family: FamilyGemini, Formats: fGemini, Region: true},
		{Type: "azure-openai", Label: "Azure OpenAI", Family: FamilyOpenAI, Formats: fOpenAI, BaseURLHint: "https://<resource>.openai.azure.com/openai/v1"},
		{Type: "bedrock", Label: "Amazon Bedrock", Family: FamilyOther, Formats: fAnthropic, Region: true, BaseURLHint: "https://bedrock-runtime.us-east-1.amazonaws.com", ModelsRequired: true},
		{Type: "ollama", Label: "Ollama", DefaultBaseURL: "http://127.0.0.1:11434/v1", Family: FamilyOther, Formats: fChat, KeyOptional: true, ListModels: ListOpenAI, ModelsRequired: true},
		{Type: "codex", Label: "ChatGPT (Codex) subscription", DefaultBaseURL: "https://chatgpt.com/backend-api/codex", Family: FamilyOpenAI, Formats: fResponses, OAuth: true},
		{Type: "claude-oauth", Label: "Claude subscription", DefaultBaseURL: "https://api.anthropic.com", Family: FamilyAnthropic, Formats: fAnthropic, OAuth: true},
		{Type: "copilot", Label: "GitHub Copilot", DefaultBaseURL: "https://api.githubcopilot.com", Family: FamilyOther, Formats: fChat, OAuth: true},
		{Type: "gemini-cli", Label: "Gemini CLI (Code Assist)", DefaultBaseURL: "https://cloudcode-pa.googleapis.com", Family: FamilyGemini, Formats: fGemini, OAuth: true},
	} {
		Register(s)
	}
}

// Register adds or replaces a provider type. It is meant for package init
// (built-in types, or a build that links extra types); it is not safe to
// call concurrently with lookups.
func Register(s Spec) {
	if s.Family == "" {
		s.Family = FamilyOther
	}
	if len(s.Formats) == 0 {
		s.Formats = fChat
	}
	specs[s.Type] = &s
}

// Lookup returns the spec of a provider type.
func Lookup(t string) (*Spec, bool) {
	s, ok := specs[t]
	return s, ok
}

// Known reports a registered provider type.
func Known(t string) bool { _, ok := specs[t]; return ok }

// DefaultBaseURL returns the type's default endpoint ("" when it has none).
func DefaultBaseURL(t string) string {
	if s, ok := specs[t]; ok {
		return s.DefaultBaseURL
	}
	return ""
}

// KeyOptional reports types that work without credentials.
func KeyOptional(t string) bool { s, ok := specs[t]; return ok && s.KeyOptional }

// Family returns the model family a type serves without a model list.
func Family(t string) string {
	if s, ok := specs[t]; ok {
		return s.Family
	}
	return FamilyOther
}

// Native lists the wire formats a provider type speaks for model, in
// preference order. Only vertex depends on the model.
func Native(t string, isClaude bool) []ir.Format {
	if t == "vertex" && isClaude {
		return fAnthropic
	}
	if s, ok := specs[t]; ok {
		return s.Formats
	}
	return fChat
}

// Types returns all specs ordered: API-key types first, then subscriptions,
// each alphabetically by label.
func Types() []Spec {
	out := make([]Spec, 0, len(specs))
	for _, s := range specs {
		out = append(out, *s)
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].OAuth != out[j].OAuth {
			return !out[i].OAuth
		}
		return out[i].Label < out[j].Label
	})
	return out
}

// Presets returns the known vendors grouped (major, subscription, other,
// local). The major and subscription groups keep their listed order (Claude,
// GPT, Gemini); the rest are ordered by label.
func Presets() []Preset {
	out := make([]Preset, len(presets))
	for i, p := range presets {
		if p.Group == "" {
			p.Group = GroupOther
			if p.Local {
				p.Group = GroupLocal
			}
		}
		out[i] = p
	}
	sort.SliceStable(out, func(i, j int) bool {
		gi, gj := groupOrder[out[i].Group], groupOrder[out[j].Group]
		if gi != gj {
			return gi < gj
		}
		if out[i].Group == GroupMajor || out[i].Group == GroupSubscription {
			return false // keep listed order
		}
		return out[i].Label < out[j].Label
	})
	return out
}

var presets = []Preset{
	// Major vendors with their own API (keys from their consoles).
	{ID: "anthropic", Label: "Anthropic (Claude)", Type: "anthropic", BaseURL: "https://api.anthropic.com", KeyURL: "https://console.anthropic.com/settings/keys", Group: GroupMajor},
	{ID: "openai", Label: "OpenAI (GPT)", Type: "openai", BaseURL: "https://api.openai.com/v1", KeyURL: "https://platform.openai.com/api-keys", Group: GroupMajor},
	{ID: "gemini", Label: "Google Gemini", Type: "gemini", BaseURL: "https://generativelanguage.googleapis.com", KeyURL: "https://aistudio.google.com/apikey", Group: GroupMajor},
	// Subscriptions: sign in instead of pasting a key.
	{ID: "claude-sub", Label: "Claude Pro/Max", Type: "claude-oauth", BaseURL: "https://api.anthropic.com", Group: GroupSubscription},
	{ID: "chatgpt-sub", Label: "ChatGPT Plus/Pro", Type: "codex", BaseURL: "https://chatgpt.com/backend-api/codex", Group: GroupSubscription},
	{ID: "gemini-cli", Label: "Gemini CLI", Type: "gemini-cli", BaseURL: "https://cloudcode-pa.googleapis.com", Group: GroupSubscription},
	{ID: "copilot", Label: "GitHub Copilot", Type: "copilot", BaseURL: "https://api.githubcopilot.com", Group: GroupSubscription},
	{ID: "openrouter", Label: "OpenRouter", Type: "openai-compatible", BaseURL: "https://openrouter.ai/api/v1", KeyURL: "https://openrouter.ai/keys"},
	{ID: "deepseek", Label: "DeepSeek", Type: "openai-compatible", BaseURL: "https://api.deepseek.com/v1", Models: []string{"deepseek-chat", "deepseek-reasoner"}, KeyURL: "https://platform.deepseek.com/api_keys"},
	{ID: "groq", Label: "Groq", Type: "openai-compatible", BaseURL: "https://api.groq.com/openai/v1", KeyURL: "https://console.groq.com/keys"},
	{ID: "together", Label: "Together AI", Type: "openai-compatible", BaseURL: "https://api.together.xyz/v1", KeyURL: "https://api.together.ai/settings/api-keys"},
	{ID: "fireworks", Label: "Fireworks AI", Type: "openai-compatible", BaseURL: "https://api.fireworks.ai/inference/v1", KeyURL: "https://fireworks.ai/account/api-keys"},
	{ID: "mistral", Label: "Mistral", Type: "openai-compatible", BaseURL: "https://api.mistral.ai/v1", KeyURL: "https://console.mistral.ai/api-keys"},
	{ID: "xai", Label: "xAI (Grok)", Type: "openai-compatible", BaseURL: "https://api.x.ai/v1", KeyURL: "https://console.x.ai"},
	{ID: "cerebras", Label: "Cerebras", Type: "openai-compatible", BaseURL: "https://api.cerebras.ai/v1", KeyURL: "https://cloud.cerebras.ai"},
	{ID: "moonshot", Label: "Moonshot (Kimi)", Type: "openai-compatible", BaseURL: "https://api.moonshot.ai/v1", KeyURL: "https://platform.moonshot.ai/console/api-keys"},
	{ID: "zai", Label: "Z.ai (GLM)", Type: "openai-compatible", BaseURL: "https://api.z.ai/api/paas/v4", KeyURL: "https://z.ai/manage-apikey/apikey-list"},
	{ID: "minimax", Label: "MiniMax", Type: "openai-compatible", BaseURL: "https://api.minimax.io/v1", KeyURL: "https://platform.minimax.io",
		// Without it MiniMax-M2+ put their reasoning inside content as <think>…</think>.
		ExtraBody: map[string]any{"reasoning_split": true}},
	{ID: "dashscope", Label: "Qwen (DashScope)", Type: "openai-compatible", BaseURL: "https://dashscope-intl.aliyuncs.com/compatible-mode/v1", KeyURL: "https://modelstudio.console.alibabacloud.com"},
	{ID: "nvidia", Label: "NVIDIA NIM", Type: "openai-compatible", BaseURL: "https://integrate.api.nvidia.com/v1", KeyURL: "https://build.nvidia.com"},
	{ID: "lmstudio", Label: "LM Studio (local)", Type: "openai-compatible", BaseURL: "http://127.0.0.1:1234/v1", Local: true},
	{ID: "vllm", Label: "vLLM (local)", Type: "openai-compatible", BaseURL: "http://127.0.0.1:8000/v1", Local: true},
	{ID: "ollama", Label: "Ollama (local)", Type: "ollama", BaseURL: "http://127.0.0.1:11434/v1", Local: true},
}

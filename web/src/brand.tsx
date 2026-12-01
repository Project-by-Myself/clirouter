import { useId } from "react";
import { LOGOS } from "./logos";
import { useConfig } from "./store";

/**
 * The clirouter mark: one entry point fanning out to three providers, on an
 * indigo → violet → cyan tile. Keep in sync with index.html (favicon) and
 * docs/images/logo.svg.
 */
export function BrandMark({ size = 28 }: { size?: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#4f46e5" />
          <stop offset="0.55" stopColor="#7c3aed" />
          <stop offset="1" stopColor="#06b6d4" />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill={`url(#${id}g)`} />
      <rect width="32" height="32" rx="9" fill={`url(#${id}s)`} />
      <path d="M10.5 16h3.2c3.2 0 3.6-6.6 7.3-6.6h.6M13.7 16h8M13.7 16c3.2 0 3.6 6.6 7.3 6.6h.6" fill="none" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="9" cy="16" r="2.9" fill="#fff" />
      <circle cx="23.6" cy="9.4" r="2.1" fill="#fff" fillOpacity="0.95" />
      <circle cx="23.6" cy="16" r="2.1" fill="#fff" fillOpacity="0.95" />
      <circle cx="23.6" cy="22.6" r="2.1" fill="#fff" fillOpacity="0.95" />
    </svg>
  );
}

/** Mark + wordmark, as shown in the sidebar and on standalone pages. */
export function Brand({ size = 28 }: { size?: number }) {
  return (
    <span className="brand-lockup">
      <BrandMark size={size} />
      <span className="brand-word">
        <span className="bw-cli">cli</span>
        <span className="bw-router">router</span>
      </span>
    </span>
  );
}

// Provider type → logo for types that identify the vendor on their own.
const BY_TYPE: Record<string, string> = {
  anthropic: "claude",
  "claude-oauth": "claude",
  openai: "openai",
  codex: "codex",
  "azure-openai": "azure",
  gemini: "gemini",
  "gemini-cli": "geminicli",
  vertex: "vertex",
  bedrock: "bedrock",
  copilot: "copilot",
  ollama: "ollama",
};

// For OpenAI-compatible and other generic types: keywords in the id or base URL.
const BY_HINT: [RegExp, string][] = [
  [/minimax/, "minimax"],
  [/deepseek/, "deepseek"],
  [/openrouter/, "openrouter"],
  [/groq/, "groq"],
  [/together/, "together"],
  [/fireworks/, "fireworks"],
  [/mistral/, "mistral"],
  [/x\.ai|\bxai\b|grok/, "xai"],
  [/cerebras/, "cerebras"],
  [/moonshot|kimi/, "kimi"],
  [/z\.ai|\bzai\b|bigmodel|zhipu|glm/, "zai"],
  [/dashscope|qwen|aliyun|alibaba/, "qwen"],
  [/nvidia/, "nvidia"],
  [/lmstudio|lm-studio|:1234\b/, "lmstudio"],
  [/vllm|:8000\b/, "vllm"],
  [/ollama|:11434\b/, "ollama"],
  [/anthropic|claude/, "claude"],
  [/openai\.com|\bopenai\b|\bgpt/, "openai"],
  [/googleapis|gemini/, "gemini"],
];

/** Logo key for a provider, or "" when none is known. */
export function providerLogoKey(type: string, id = "", baseURL = ""): string {
  const hay = `${id} ${baseURL}`.toLowerCase();
  if (type === "openai-compatible" || !BY_TYPE[type]) {
    for (const [re, k] of BY_HINT) if (re.test(hay)) return k;
  }
  return BY_TYPE[type] || "";
}

const FALLBACK = ["#6366f1", "#0ea5e9", "#14b8a6", "#f59e0b", "#ec4899", "#8b5cf6", "#22c55e", "#ef4444"];

/**
 * A provider's logo on a neutral tile; vendors without a known logo get a
 * two-letter monogram in a stable color.
 */
export function ProviderLogo({ type, id = "", baseURL = "", size = 36, logo }: { type: string; id?: string; baseURL?: string; size?: number; logo?: string }) {
  const key = logo || providerLogoKey(type, id, baseURL);
  const svg = key ? LOGOS[key] : "";
  const style = { width: size, height: size, borderRadius: Math.round(size * 0.28) };
  if (svg) {
    // Vendored, sanitized SVG strings (see logos.ts), never user input.
    return <span className="plogo" style={style} aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />;
  }
  const letters = (id || type).replace(/[^a-z0-9]/gi, "").slice(0, 2).toUpperCase() || "?";
  let h = 0;
  for (const c of id || type) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <span className="plogo mono" style={{ ...style, background: FALLBACK[h % FALLBACK.length], fontSize: Math.round(size * 0.36) }} aria-hidden="true">
      {letters}
    </span>
  );
}

/** Logo for a configured provider, looked up by its id. */
export function ProviderLogoFor({ id, size = 24 }: { id: string; size?: number }) {
  const { config } = useConfig();
  const p = config?.providers.find((x) => x.id === id);
  return <ProviderLogo type={p?.type || ""} id={id} baseURL={p?.base_url || ""} size={size} />;
}

import type { Key } from "./dict";
import { useT, type TFn } from "./i18n";
import type { ModelInfo } from "./types";

const GROUPS: { kind: NonNullable<ModelInfo["kind"]>; label: Key }[] = [
  { kind: "combo", label: "msel.combos" },
  { kind: "alias", label: "msel.aliases" },
  { kind: "model", label: "msel.models" },
  { kind: "pinned", label: "msel.pinned" },
];

function kindOf(m: ModelInfo): NonNullable<ModelInfo["kind"]> {
  if (m.kind) return m.kind;
  // Older servers: infer from the owner.
  if (m.owner === "combo" || m.owner === "alias") return m.owner;
  return m.id.includes("/") ? "pinned" : "model";
}

/** Human label for one routable name, e.g. "MiniMax-M3 · minimax". */
export function modelLabel(m: ModelInfo, t: TFn): string {
  switch (kindOf(m)) {
    case "combo":
      return m.id;
    case "alias":
      return m.target ? `${m.id} → ${m.target}` : m.id;
    case "pinned":
      return m.id;
    default: {
      const ps = m.providers?.length ? m.providers : [m.owner];
      return ps.length > 1 ? `${m.id} · ${ps.join(", ")} (${t("msel.auto")})` : `${m.id} · ${ps[0]}`;
    }
  }
}

/** Names a client would send: combos, aliases and plain models (no pinned duplicates). */
export function clientModelIds(models: ModelInfo[]): string[] {
  return models.filter((m) => kindOf(m) !== "pinned").map((m) => m.id);
}

/**
 * Model dropdown grouped into Combos / Aliases / Models / Pinned to a
 * provider. A value that is no longer listed stays selectable so a stale
 * choice is visible instead of silently switching.
 */
export function ModelSelect({ id, value, onChange, models, className = "input mono", emptyLabel }: { id?: string; value: string; onChange: (v: string) => void; models: ModelInfo[]; className?: string; emptyLabel?: string }) {
  const t = useT();
  const known = models.some((m) => m.id === value);
  return (
    <select id={id} className={className} value={value} onChange={(e) => onChange(e.target.value)}>
      {models.length === 0 && <option value="">{emptyLabel || t("msel.none")}</option>}
      {value && !known && models.length > 0 && <option value={value}>{t("msel.unlisted", { m: value })}</option>}
      {GROUPS.map((g) => {
        const list = models.filter((m) => kindOf(m) === g.kind);
        if (!list.length) return null;
        return (
          <optgroup key={g.kind} label={t(g.label)}>
            {list.map((m) => (
              <option key={m.id} value={m.id}>
                {modelLabel(m, t)}
              </option>
            ))}
          </optgroup>
        );
      })}
    </select>
  );
}

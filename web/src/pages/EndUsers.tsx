import { useMemo, useState } from "react";
import { api } from "../api";
import type { Key } from "../dict";
import { usePoll } from "../hooks";
import { useT } from "../i18n";
import { Icon, type IconName } from "../icons";
import { useConfig } from "../store";
import {
  BUDGET_PERIODS,
  type BudgetPeriod,
  type EndUserView,
  type Tier,
} from "../types";
import {
  Badge,
  Empty,
  ErrorNote,
  Field,
  Switch,
  useConfirm,
  useToast,
} from "../ui";
import { clone, fmtNum, fmtUsd } from "../util";

const RANGE = 30;

const STATUS_TONE: Record<
  EndUserView["status"],
  "ok" | "err" | "warn" | "neutral"
> = {
  active: "ok",
  blocked: "err",
  over_budget: "warn",
  unregistered: "neutral",
};

/** Tier rows edited as strings so empty means "unlimited". */
interface TierRow {
  name: string;
  budget_usd: string;
  budget_tokens: string;
  budget_period: BudgetPeriod;
  rpm: string;
  models: string;
}

const toRow = (t: Tier): TierRow => ({
  name: t.name,
  budget_usd: t.budget_usd ? String(t.budget_usd) : "",
  budget_tokens: t.budget_tokens ? String(t.budget_tokens) : "",
  budget_period: t.budget_period || "monthly",
  rpm: t.rpm ? String(t.rpm) : "",
  models: (t.models || []).join(", "),
});

const num = (s: string) => (s.trim() === "" ? 0 : Number(s));

const fromRow = (r: TierRow, prev?: Tier): Tier => ({
  ...(prev || {}),
  name: r.name.trim(),
  budget_usd: num(r.budget_usd) || undefined,
  budget_tokens: Math.round(num(r.budget_tokens)) || undefined,
  budget_period: r.budget_period,
  rpm: Math.round(num(r.rpm)) || undefined,
  models: r.models
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean),
});

export default function EndUsers() {
  const t = useT();
  const toast = useToast();
  const confirm = useConfirm();
  const { config, save, reload } = useConfig();
  const report = usePoll((s) => api.endUsers(`${RANGE}d`, s), 10000);
  const [q, setQ] = useState("");
  const [newId, setNewId] = useState("");
  const [newTier, setNewTier] = useState("");

  const users = report.data?.users || [];
  const tiers = report.data?.tiers || [];
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return users.filter(
      (u) => !s || u.id.includes(s) || (u.note || "").toLowerCase().includes(s),
    );
  }, [users, q]);
  const keysOn = (config?.api_keys || []).filter((k) => k.end_users).length;

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      toast({ kind: "ok", title: ok });
      report.refresh();
      reload();
      return true;
    } catch (e) {
      toast({ kind: "err", title: t("save.fail"), body: (e as Error).message });
      return false;
    }
  };

  const add = async () => {
    const id = newId.trim().toLowerCase();
    if (!id) return;
    if (
      await run(
        () => api.putEndUser(id, { tier: newTier }),
        t("eu.addedToast", { id }),
      )
    )
      setNewId("");
  };

  const remove = async (u: EndUserView) => {
    if (
      !(await confirm({
        title: t("eu.removeTitle", { id: u.id }),
        body: t("eu.removeBody"),
        confirm: t("common.delete"),
        danger: true,
      }))
    )
      return;
    await run(
      () => api.deleteEndUser(u.id),
      t("eu.removedToast", { id: u.id }),
    );
  };

  const blocked = users.filter((u) => u.status === "blocked").length;
  const over = users.filter((u) => u.status === "over_budget").length;
  const cost = users.reduce((a, u) => a + u.cost_usd, 0);

  return (
    <div className="stack-lg">
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div className="grow">
          <h1>{t("nav.endUsers")}</h1>
          <div className="desc">{t("eu.desc")}</div>
        </div>
      </div>

      {config && keysOn === 0 && (
        <div className="card card-body small">
          <Icon name="info" size={14} /> {t("eu.noKeyOn")}
        </div>
      )}

      <div className="mini-stats">
        <Stat
          icon="accounts"
          label={t("eu.people")}
          value={report.data ? fmtNum(users.length) : "–"}
        />
        <Stat
          icon="lock"
          label={t("eu.blockedN")}
          value={report.data ? fmtNum(blocked) : "–"}
        />
        <Stat
          icon="alert"
          label={t("eu.overN")}
          value={report.data ? fmtNum(over) : "–"}
        />
        <Stat
          icon="bolt"
          label={t("eu.cost", { n: RANGE })}
          value={report.data ? fmtUsd(cost) : "–"}
        />
      </div>

      {report.error && !report.data && <ErrorNote error={report.error} />}

      <div className="card">
        <div className="card-head" style={{ flexWrap: "wrap", gap: 8 }}>
          <input
            className="input grow"
            style={{ minWidth: 180, flex: "1 1 200px" }}
            value={q}
            placeholder={t("eu.search")}
            aria-label={t("eu.search")}
            onChange={(e) => setQ(e.target.value)}
          />
          <form
            className="row"
            style={{ gap: 8, flex: "2 1 420px" }}
            onSubmit={(e) => {
              e.preventDefault();
              add();
            }}
          >
            <input
              className="input mono grow"
              style={{ minWidth: 0 }}
              value={newId}
              placeholder={t("eu.addPh")}
              aria-label={t("eu.add")}
              onChange={(e) => setNewId(e.target.value)}
            />
            <select
              className="input"
              style={{ width: "auto" }}
              value={newTier}
              aria-label={t("eu.colTier")}
              onChange={(e) => setNewTier(e.target.value)}
            >
              <option value="">
                {report.data?.default_tier
                  ? t("eu.default", { t: report.data.default_tier })
                  : t("eu.noDefault")}
              </option>
              {tiers.map((x) => (
                <option key={x.name} value={x.name}>
                  {x.name}
                </option>
              ))}
            </select>
            <button
              className="btn primary nowrap"
              type="submit"
              disabled={!newId.trim()}
            >
              <Icon name="plus" size={14} /> {t("eu.add")}
            </button>
          </form>
        </div>

        {report.data && users.length === 0 ? (
          <Empty
            icon="accounts"
            title={t("eu.emptyTitle")}
            body={t("eu.emptyBody")}
          />
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>{t("eu.colUser")}</th>
                  <th>{t("eu.colTier")}</th>
                  <th>{t("eu.colUsed")}</th>
                  <th className="hide-sm r">
                    {t("eu.colRange", { n: RANGE })}
                  </th>
                  <th className="hide-sm">{t("eu.colLast")}</th>
                  <th className="r">
                    <span className="sr-only">{t("common.actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((u) => (
                  <tr
                    key={u.id}
                    className={u.status === "blocked" ? "dim" : undefined}
                  >
                    <td style={{ maxWidth: 280 }}>
                      <div className="row" style={{ gap: 8 }}>
                        <span className="mono ellipsis" title={u.id}>
                          {u.id}
                        </span>
                        <Badge tone={STATUS_TONE[u.status]}>
                          {t(`eu.st.${u.status}` as Key)}
                        </Badge>
                      </div>
                      {u.note && (
                        <div className="key-note ellipsis">{u.note}</div>
                      )}
                    </td>
                    <td>
                      <select
                        className="input sm"
                        value={u.tier || ""}
                        aria-label={t("eu.colTier")}
                        onChange={(e) =>
                          run(
                            () =>
                              api.putEndUser(u.id, { tier: e.target.value }),
                            t("eu.tierToast", {
                              id: u.id,
                              t:
                                e.target.value ||
                                report.data?.default_tier ||
                                "–",
                            }),
                          )
                        }
                      >
                        <option value="">
                          {report.data?.default_tier
                            ? t("eu.default", { t: report.data.default_tier })
                            : t("eu.noDefault")}
                        </option>
                        {tiers.map((x) => (
                          <option key={x.name} value={x.name}>
                            {x.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="small nowrap">
                      <Used u={u} />
                    </td>
                    <td className="hide-sm r small nowrap">
                      {fmtUsd(u.cost_usd)}
                      <div className="faint">{fmtNum(u.requests)} req</div>
                    </td>
                    <td className="hide-sm small faint nowrap">
                      {u.last_day || "–"}
                    </td>
                    <td className="r nowrap">
                      <button
                        className="btn sm ghost"
                        onClick={() =>
                          run(
                            () => api.putEndUser(u.id, { blocked: !u.blocked }),
                            u.blocked
                              ? t("eu.unblockedToast", { id: u.id })
                              : t("eu.blockedToast", { id: u.id }),
                          )
                        }
                      >
                        <Icon name="lock" size={13} />{" "}
                        {u.blocked ? t("eu.unblock") : t("eu.block")}
                      </button>
                      {u.listed && (
                        <button
                          className="btn sm ghost icon danger"
                          aria-label={t("eu.removeTitle", { id: u.id })}
                          onClick={() => remove(u)}
                        >
                          <Icon name="trash" size={13} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {config && (
        <TierEditor
          key={
            JSON.stringify(config.end_users.tiers) +
            config.end_users.default_tier
          }
          onSaved={report.refresh}
          save={save}
        />
      )}
    </div>
  );
}

function Used({ u }: { u: EndUserView }) {
  const t = useT();
  const limit = u.budget_usd
    ? `${fmtUsd(u.used_usd)} / ${fmtUsd(u.budget_usd)}`
    : u.budget_tokens
      ? `${fmtNum(u.used_tokens)} / ${fmtNum(u.budget_tokens)} tok`
      : null;
  const pct = u.budget_usd
    ? u.used_usd / u.budget_usd
    : u.budget_tokens
      ? u.used_tokens / u.budget_tokens
      : 0;
  return (
    <div className="col" style={{ gap: 2 }}>
      <span>{limit || `${fmtUsd(u.used_usd)} · ${t("eu.unlimited")}`}</span>
      {limit && (
        <div
          className="meter"
          role="progressbar"
          aria-valuenow={Math.round(pct * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
          style={{ height: 4 }}
        >
          <div
            style={{
              width: `${Math.min(100, pct * 100)}%`,
              height: "100%",
              background:
                pct >= 1
                  ? "var(--err)"
                  : pct >= 0.8
                    ? "var(--warn)"
                    : "var(--accent)",
              borderRadius: 2,
            }}
          />
        </div>
      )}
      <span className="faint">
        {u.applied || "–"}
        {u.rpm ? ` · ${u.rpm} rpm` : ""}
      </span>
    </div>
  );
}

function TierEditor({
  save,
  onSaved,
}: {
  save: ReturnType<typeof useConfig>["save"];
  onSaved: () => void;
}) {
  const t = useT();
  const toast = useToast();
  const { config } = useConfig();
  const eu = config!.end_users;
  const [rows, setRows] = useState<TierRow[]>(() => eu.tiers.map(toRow));
  const [def, setDef] = useState(eu.default_tier || "");
  const [requireKnown, setRequireKnown] = useState(!!eu.require_known);
  const [forward, setForward] = useState(!!eu.forward_ids);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();
  const setRow = (i: number, k: keyof TierRow, v: string) =>
    setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const names = rows.map((r) => r.name.trim()).filter(Boolean);

  const submit = async () => {
    setBusy(true);
    setErr(undefined);
    const next = clone(config!);
    next.end_users = {
      ...next.end_users,
      tiers: rows
        .filter((r) => r.name.trim())
        .map((r) =>
          fromRow(
            r,
            eu.tiers.find((x) => x.name === r.name.trim()),
          ),
        ),
      default_tier: names.includes(def) ? def : "",
      require_known: requireKnown,
      forward_ids: forward,
    };
    const r = await save(next);
    setBusy(false);
    if (r.ok) {
      toast({ kind: "ok", title: t("eu.savedTiers") });
      onSaved();
    } else setErr(r.error);
  };

  return (
    <div className="card">
      <div className="card-head">
        <h2 className="grow">{t("eu.tiersSec")}</h2>
        <button
          type="button"
          className="btn sm"
          onClick={() =>
            setRows([
              ...rows,
              {
                name: "",
                budget_usd: "",
                budget_tokens: "",
                budget_period: "monthly",
                rpm: "",
                models: "",
              },
            ])
          }
        >
          <Icon name="plus" size={13} /> {t("eu.addTier")}
        </button>
      </div>
      {err && (
        <div className="card-body">
          <ErrorNote error={err} />
        </div>
      )}
      <div className="table-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <th>{t("eu.tierName")}</th>
              <th>{t("eu.budgetUsd")}</th>
              <th>{t("eu.budgetTokens")}</th>
              <th>{t("eu.period")}</th>
              <th>{t("eu.rpm")}</th>
              <th>{t("eu.models")}</th>
              <th className="r">
                <span className="sr-only">{t("common.actions")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td>
                  <input
                    className="input sm mono"
                    value={r.name}
                    aria-label={t("eu.tierName")}
                    placeholder="standard"
                    onChange={(e) => setRow(i, "name", e.target.value)}
                  />
                </td>
                <td>
                  <input
                    className="input sm num"
                    inputMode="decimal"
                    value={r.budget_usd}
                    aria-label={t("eu.budgetUsd")}
                    placeholder="0"
                    onChange={(e) => setRow(i, "budget_usd", e.target.value)}
                  />
                </td>
                <td>
                  <input
                    className="input sm num"
                    inputMode="numeric"
                    value={r.budget_tokens}
                    aria-label={t("eu.budgetTokens")}
                    placeholder="0"
                    onChange={(e) => setRow(i, "budget_tokens", e.target.value)}
                  />
                </td>
                <td>
                  <select
                    className="input sm"
                    value={r.budget_period}
                    aria-label={t("eu.period")}
                    onChange={(e) => setRow(i, "budget_period", e.target.value)}
                  >
                    {BUDGET_PERIODS.map((p) => (
                      <option key={p} value={p}>
                        {t(`keys.perL.${p}` as Key)}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <input
                    className="input sm num"
                    inputMode="numeric"
                    value={r.rpm}
                    aria-label={t("eu.rpm")}
                    placeholder="0"
                    onChange={(e) => setRow(i, "rpm", e.target.value)}
                  />
                </td>
                <td>
                  <input
                    className="input sm mono"
                    value={r.models}
                    aria-label={t("eu.models")}
                    placeholder={t("eu.modelsPh")}
                    onChange={(e) => setRow(i, "models", e.target.value)}
                  />
                </td>
                <td className="r">
                  <button
                    type="button"
                    className="btn ghost icon sm"
                    aria-label={t("common.removeX", {
                      x: r.name || `#${i + 1}`,
                    })}
                    onClick={() => setRows(rows.filter((_, j) => j !== i))}
                  >
                    <Icon name="trash" size={13} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card-body stack">
        <Field label={t("eu.defaultTier")} hint={t("eu.defaultTierHint")}>
          {(id, d) => (
            <select
              id={id}
              aria-describedby={d}
              className="input"
              value={names.includes(def) ? def : ""}
              onChange={(e) => setDef(e.target.value)}
            >
              <option value="">{t("eu.noDefault")}</option>
              {names.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          )}
        </Field>
        <div className="col" style={{ gap: 4 }}>
          <Switch
            checked={requireKnown}
            onChange={setRequireKnown}
            label={t("eu.requireKnown")}
          />
          <span className="hint">{t("eu.requireKnownHint")}</span>
        </div>
        <div className="col" style={{ gap: 4 }}>
          <Switch
            checked={forward}
            onChange={setForward}
            label={t("eu.forwardIds")}
          />
          <span className="hint">{t("eu.forwardIdsHint")}</span>
        </div>
        <div>
          <button className="btn primary" onClick={submit} disabled={busy}>
            {busy ? t("common.saving") : t("eu.saveTiers")}
          </button>
        </div>
      </div>
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
}: {
  icon: IconName;
  label: string;
  value: string;
}) {
  return (
    <div className="mini-stat">
      <Icon name={icon} size={16} />
      <div className="grow">
        <div className="ms-label">{label}</div>
        <div className="ms-value">{value}</div>
      </div>
    </div>
  );
}

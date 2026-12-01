import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import type { Key } from "../dict";
import { GUIDE, type GuideContent } from "../guide";
import { PageHelpBody, Rich, slug } from "../help";
import { useStored } from "../hooks";
import { useI18n } from "../i18n";
import { Icon } from "../icons";
import { useConfig, useStatus } from "../store";

/** Lowercased, accent-free text for search ("khoá" matches "khoa"). */
function fold(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d");
}

function matches(q: string, ...texts: (string | string[] | undefined)[]): boolean {
  if (!q) return true;
  return fold(texts.flat().filter(Boolean).join(" ")).includes(q);
}

/** Live checklist: each step links to the page where it is done. */
function GettingStarted() {
  const { t } = useI18n();
  const { status } = useStatus();
  const { config } = useConfig();
  const [visitedInt] = useStored<"0" | "1">("clr.visitedIntegrations", "0");
  if (!status || !config) return null;
  const steps: { done: boolean; optional?: boolean; to: string; title: Key; body: Key }[] = [
    { done: status.providers > 0, to: "/providers", title: "setup.s1", body: "setup.s1b" },
    { done: config.combos.length > 0, optional: true, to: "/combos", title: "guide.stepCombo", body: "guide.stepComboBody" },
    { done: config.api_keys.length > 0, to: "/keys", title: "setup.s2", body: "setup.s2b" },
    { done: status.metrics.total > 0, to: "/playground", title: "setup.s3", body: "setup.s3b" },
    { done: visitedInt === "1", to: "/integrations", title: "setup.s4", body: "setup.s4b" },
  ];
  const n = steps.filter((s) => s.done).length;
  return (
    <section className="card" aria-labelledby="g-start">
      <div className="card-head">
        <h2 id="g-start" className="grow">
          {t("guide.start")}
        </h2>
        <span className="faint small">{t("guide.progress", { n, total: steps.length })}</span>
      </div>
      <ol className="g-steps">
        {steps.map((s, i) => (
          <li key={s.to} className={s.done ? "done" : ""}>
            <span className="s-num" aria-hidden="true">
              {s.done ? <Icon name="check" size={13} strokeWidth={3} /> : i + 1}
            </span>
            <div className="grow">
              <div className="g-step-title">
                {t(s.title)}
                {s.optional && <span className="faint small"> · {t("guide.optional")}</span>}
              </div>
              <div className="muted small">{t(s.body)}</div>
            </div>
            {s.done ? (
              <span className="g-done small">
                <Icon name="check" size={13} /> {t("setup.done")}
              </span>
            ) : (
              <Link className="btn sm primary" to={s.to}>
                {t("guide.goThere")} <Icon name="right" size={13} />
              </Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function HowItWorks({ g }: { g: GuideContent }) {
  const { t } = useI18n();
  return (
    <section className="card" aria-labelledby="g-how">
      <div className="card-head">
        <h2 id="g-how">{t("guide.how")}</h2>
      </div>
      <div className="card-body stack">
        <p>
          <Rich text={g.intro} />
        </p>
        <div className="g-flow" aria-hidden="true">
          {g.flow.map((label, i) => (
            <div key={label} className="g-flow-item">
              <div className={`g-box ${i === 1 ? "mid" : ""}`}>
                <strong>{label}</strong>
                <span>{g.flowSub[i]}</span>
              </div>
              {i < 2 && <Icon name="right" size={18} className="g-arrow" />}
            </div>
          ))}
        </div>
        <dl className="g-concepts">
          {g.concepts.map((c) => (
            <div key={c.term}>
              <dt>{c.term}</dt>
              <dd>
                <Rich text={c.desc} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

export default function Guide() {
  const { t, lang } = useI18n();
  const g = GUIDE[lang];
  const loc = useLocation();
  const [query, setQuery] = useState("");
  const q = fold(query.trim());

  // Deep links from the help panel (#page-keys) open and scroll to that page.
  const hash = decodeURIComponent(loc.hash.replace(/^#/, ""));
  useEffect(() => {
    if (!hash) return;
    const el = document.getElementById(hash);
    if (el instanceof HTMLDetailsElement) el.open = true;
    el?.scrollIntoView({ block: "start" });
  }, [hash]);

  const recipes = useMemo(() => g.recipes.filter((r) => matches(q, r.title, r.when, r.steps)), [g, q]);
  const pages = useMemo(() => g.pages.filter((p) => matches(q, p.title, p.what, p.tasks.flatMap((x) => [x.title, ...x.steps]), p.tips)), [g, q]);
  const errors = useMemo(() => g.errors.filter((e) => matches(q, e.code, e.meaning, e.fix)), [g, q]);
  const faq = useMemo(() => g.faq.filter((f) => matches(q, f.q, f.a)), [g, q]);
  const nothing = q && !recipes.length && !pages.length && !errors.length && !faq.length;

  return (
    <div className="stack-lg guide">
      <div className="page-head">
        <div className="grow">
          <h1>{t("guide.title")}</h1>
          <div className="desc">{t("guide.desc")}</div>
        </div>
        <label className="g-search">
          <Icon name="search" size={14} />
          <input className="input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("guide.search")} aria-label={t("guide.search")} />
        </label>
      </div>

      {!q && <GettingStarted />}
      {!q && <HowItWorks g={g} />}

      {nothing && <div className="card card-body muted">{t("guide.noMatch", { q: query.trim() })}</div>}

      {recipes.length > 0 && (
        <section aria-labelledby="g-recipes">
          <h2 id="g-recipes" className="g-h2">
            {t("guide.recipes")}
          </h2>
          <div className="g-recipes">
            {recipes.map((r) => (
              <details key={r.id} id={`recipe-${r.id}`} className="card g-recipe" open={!!q || hash === `recipe-${r.id}`}>
                <summary>
                  <span className="g-ico">
                    <Icon name={r.icon} size={16} />
                  </span>
                  <span className="grow">
                    <strong>{r.title}</strong>
                    <span className="muted small">{r.when}</span>
                  </span>
                  <Icon name="down" size={14} className="g-chev" />
                </summary>
                <ol className="g-ol">
                  {r.steps.map((s) => (
                    <li key={s}>
                      <Rich text={s} />
                    </li>
                  ))}
                </ol>
              </details>
            ))}
          </div>
        </section>
      )}

      {pages.length > 0 && (
        <section aria-labelledby="g-pages">
          <h2 id="g-pages" className="g-h2">
            {t("guide.byPage")}
          </h2>
          <div className="stack">
            {pages.map((p) => (
              <details key={p.route} id={`page-${slug(p.route)}`} className="card g-page" open={!!q || hash === `page-${slug(p.route)}`}>
                <summary>
                  <span className="g-ico">
                    <Icon name={p.icon} size={16} />
                  </span>
                  <span className="grow">
                    <strong>{p.title}</strong>
                    <span className="muted small">
                      <Rich text={p.what} />
                    </span>
                  </span>
                  <Icon name="down" size={14} className="g-chev" />
                </summary>
                <div className="g-page-body">
                  <PageHelpBody help={{ ...p, what: "" }} />
                  <Link className="btn sm" to={p.route}>
                    {t("guide.openPage", { page: p.title })} <Icon name="right" size={13} />
                  </Link>
                </div>
              </details>
            ))}
          </div>
        </section>
      )}

      {errors.length > 0 && (
        <section className="card" aria-labelledby="g-errors" id="errors">
          <div className="card-head">
            <h2 id="g-errors">{t("guide.errors")}</h2>
            <span className="sub">{t("guide.errorsSub")}</span>
          </div>
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>{t("guide.colCode")}</th>
                  <th>{t("guide.colMeaning")}</th>
                  <th>{t("guide.colFix")}</th>
                </tr>
              </thead>
              <tbody>
                {errors.map((e) => (
                  <tr key={e.code}>
                    <td>
                      <code className="g-code">{e.code}</code>
                    </td>
                    <td>
                      <Rich text={e.meaning} />
                    </td>
                    <td>
                      <Rich text={e.fix} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {faq.length > 0 && (
        <section aria-labelledby="g-faq">
          <h2 id="g-faq" className="g-h2">
            {t("guide.faq")}
          </h2>
          <div className="card g-faq">
            {faq.map((f) => (
              <details key={f.q} open={!!q}>
                <summary>
                  <span className="grow">{f.q}</span>
                  <Icon name="down" size={14} className="g-chev" />
                </summary>
                <p>
                  <Rich text={f.a} />
                </p>
              </details>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

import { Fragment, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { PageHelp } from "./guide";
import { useT } from "./i18n";
import { Icon } from "./icons";
import { Drawer } from "./ui";

const TOKEN = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g;

/** Renders guide text: **bold**, `code` and [label](/route) dashboard links. */
export function Rich({ text, onNavigate }: { text: string; onNavigate?: () => void }) {
  const parts = text.split(TOKEN);
  return (
    <>
      {parts.map((p, i) => {
        if (p.startsWith("**") && p.endsWith("**")) return <strong key={i}>{p.slice(2, -2)}</strong>;
        if (p.startsWith("`") && p.endsWith("`")) return <code key={i}>{p.slice(1, -1)}</code>;
        const m = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(p);
        if (m) {
          return (
            <Link key={i} to={m[2]} onClick={onNavigate}>
              {m[1]}
            </Link>
          );
        }
        return <Fragment key={i}>{p}</Fragment>;
      })}
    </>
  );
}

/** The how-to for one page: what it is for, step-by-step tasks and tips. */
export function PageHelpBody({ help, onNavigate }: { help: PageHelp; onNavigate?: () => void }) {
  const t = useT();
  return (
    <div className="help-body">
      <p className="help-what">
        <Rich text={help.what} onNavigate={onNavigate} />
      </p>
      {help.tasks.map((task) => (
        <section key={task.title} className="help-task">
          <h3>{task.title}</h3>
          <ol>
            {task.steps.map((s) => (
              <li key={s}>
                <Rich text={s} onNavigate={onNavigate} />
              </li>
            ))}
          </ol>
        </section>
      ))}
      {help.tips && help.tips.length > 0 && (
        <aside className="help-tips">
          <div className="help-tips-title">
            <Icon name="info" size={14} /> {t("guide.tips")}
          </div>
          <ul>
            {help.tips.map((s) => (
              <li key={s}>
                <Rich text={s} onNavigate={onNavigate} />
              </li>
            ))}
          </ul>
        </aside>
      )}
    </div>
  );
}

/** Side panel with the current page's help, opened from the topbar "?" button. */
export function HelpDrawer({ help, open, onClose }: { help?: PageHelp; open: boolean; onClose: () => void }) {
  const t = useT();
  let body: ReactNode;
  if (help) body = <PageHelpBody help={help} onNavigate={onClose} />;
  else body = <p className="muted">{t("guide.noPageHelp")}</p>;
  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={520}
      title={
        <span className="row" style={{ gap: 8 }}>
          <Icon name="help" size={16} />
          {help ? t("guide.helpFor", { page: help.title }) : t("nav.guide")}
        </span>
      }
      footer={
        <>
          <span className="grow faint small">{t("guide.kbdHint")}</span>
          <Link className="btn sm" to={help ? `/guide#page-${slug(help.route)}` : "/guide"} onClick={onClose}>
            <Icon name="book" size={13} /> {t("guide.openFull")}
          </Link>
        </>
      }
    >
      {body}
    </Drawer>
  );
}

/** Anchor id for a page's section on the Guide page. */
export function slug(route: string): string {
  return route === "/" ? "overview" : route.replace(/^\//, "").replace(/\//g, "-");
}

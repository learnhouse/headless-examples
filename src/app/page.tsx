import Link from "next/link";
import { THEMES } from "@/lib/themes";

const accent: Record<
  string,
  { bg: string; dot: string; text: string }
> = {
  kids: { bg: "bg-rose", dot: "#f43f5e", text: "#9f1239" },
  mobile: { bg: "bg-blue", dot: "#0a84ff", text: "#1e40af" },
  vr: { bg: "bg-cyan", dot: "#06b6d4", text: "#155e75" },
  retro: { bg: "bg-emerald", dot: "#10b981", text: "#065f46" },
  luxe: { bg: "bg-amber", dot: "#f59e0b", text: "#92400e" },
};

const blurb: Record<string, string> = {
  kids: "Playful, neo-brutalist UI for children's learning platforms.",
  mobile: "Live iOS preview inside a pixel-perfect iPhone frame.",
  vr: "Real 3D living room with an Apple Vision Pro-style floating window.",
  retro: "CRT phosphor terminal with scan lines and blinking cursor.",
  luxe: "Editorial serif magazine for masterclasses and lifestyle courses.",
};

export default function LandingPage() {
  return (
    <div className="portal">
      <div className="portal-pattern" aria-hidden="true" />

      <header className="portal-nav">
        <div className="portal-nav__brand">
          <img
            src="/learnhouse-dark.svg"
            alt="LearnHouse"
            className="portal-nav__logo"
          />
          <span className="portal-nav__divider" />
          <span className="portal-nav__label">Demo portal</span>
        </div>
        <nav className="portal-nav__right">
          <a
            href="https://github.com/learnhouse"
            className="portal-nav__link"
          >
            GitHub
          </a>
          <a
            href="https://learnhouse.app"
            className="portal-nav__link"
          >
            learnhouse.app
          </a>
        </nav>
      </header>

      <main className="portal-main">
        <section className="portal-intro">
          <span className="portal-intro__eyebrow">
            <span className="portal-intro__dot" />
            Frontend themes
          </span>
          <h1 className="portal-intro__title">
            Five frontends, one API.
          </h1>
          <p className="portal-intro__sub">
            LearnHouse is headless. Pick a theme below to see how the same
            courses, chapters and lessons can be rendered in wildly different
            experiences — every demo hits the same LearnHouse backend.
          </p>
        </section>

        <section className="portal-grid">
          {THEMES.map((t) => {
            const a = accent[t.id];
            return (
              <Link
                key={t.id}
                href={`/${t.id}`}
                className="portal-card"
              >
                <div className={`portal-card__icon ${a.bg}`}>
                  <span className="portal-card__emoji">{t.emoji}</span>
                </div>
                <div className="portal-card__body">
                  <div className="portal-card__row">
                    <h2 className="portal-card__title">{t.brandName}</h2>
                    <span
                      className="portal-card__pill"
                      style={{ color: a.text, background: `${a.dot}14` }}
                    >
                      <span
                        className="portal-card__pill-dot"
                        style={{ background: a.dot }}
                      />
                      {t.tagline}
                    </span>
                  </div>
                  <p className="portal-card__desc">{blurb[t.id]}</p>
                  <div className="portal-card__footer">
                    <span className="portal-card__theme">
                      /{t.id}
                    </span>
                    <span className="portal-card__arrow">
                      Open demo
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <line x1="5" y1="12" x2="19" y2="12" />
                        <polyline points="12 5 19 12 12 19" />
                      </svg>
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}

          <a
            href="https://university.learnhouse.io"
            target="_blank"
            rel="noopener noreferrer"
            className="portal-card portal-card--official"
          >
            <div className="portal-card__icon bg-slate">
              <img
                src="/learnhouse-icon.svg"
                alt=""
                className="portal-card__logo"
              />
            </div>
            <div className="portal-card__body">
              <div className="portal-card__row">
                <h2 className="portal-card__title">LearnHouse University</h2>
                <span
                  className="portal-card__pill"
                  style={{ color: "#334155", background: "#64748b14" }}
                >
                  <span
                    className="portal-card__pill-dot"
                    style={{ background: "#64748b" }}
                  />
                  Official
                </span>
              </div>
              <p className="portal-card__desc">
                The original LearnHouse UI — the battle-tested, feature-complete
                platform running in production.
              </p>
              <div className="portal-card__footer">
                <span className="portal-card__theme">
                  university.learnhouse.io
                </span>
                <span className="portal-card__arrow">
                  Visit
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                    <polyline points="15 3 21 3 21 9" />
                    <line x1="10" y1="14" x2="21" y2="3" />
                  </svg>
                </span>
              </div>
            </div>
          </a>
        </section>

      </main>
    </div>
  );
}

"use client";

import {
  ArrowClockwise,
  ArrowLeft,
  ArrowRight,
  BookOpenText,
  DotsThreeVertical,
  LockSimple,
  Plus,
  PuzzlePiece,
  Star,
  X,
} from "@phosphor-icons/react";
import { useState } from "react";
import BackToDemos from "@/components/back-to-demos";
import SidekickPanel from "./panel";

/**
 * A mock browser showing an article on a fictional site, with the
 * Sidekick extension's side panel docked on the right. The toolbar
 * button toggles it, the way a real extension's action does.
 */
export default function Sidekick() {
  const [open, setOpen] = useState(true);

  return (
    <div className="sk-page">
      <div className="sk-demobar">
        <BackToDemos className="sk-back" />
        <p>
          <strong>Sidekick</strong> keeps your current lesson beside whatever you are reading. Toggle it with the
          toolbar button.
        </p>
      </div>

      <div className={`sk-window${open ? " is-open" : ""}`}>
        <div className="sk-tabs" aria-hidden="true">
          <span className="sk-dots">
            <i />
            <i />
            <i />
          </span>
          <span className="sk-tab is-active">
            <span className="sk-favicon">F</span>
            What new hires remember from week one
            <X size={11} />
          </span>
          <span className="sk-tab">
            <span className="sk-favicon sk-favicon--b">P</span>
            Q4 planning notes
            <X size={11} />
          </span>
          <Plus size={13} className="sk-newtab" />
        </div>

        <div className="sk-toolbar">
          <span className="sk-nav-icons" aria-hidden="true">
            <ArrowLeft size={16} />
            <ArrowRight size={16} />
            <ArrowClockwise size={16} />
          </span>
          <div className="sk-url" aria-label="Address">
            <LockSimple size={13} aria-hidden="true" />
            <span>
              fieldwork.example<span className="sk-url__path">/essays/new-hires-week-one</span>
            </span>
            <Star size={14} className="sk-url__star" aria-hidden="true" />
          </div>
          <span className="sk-toolbar__ext" aria-hidden="true">
            <PuzzlePiece size={17} />
          </span>
          <button
            type="button"
            className="sk-action"
            aria-pressed={open}
            aria-label={open ? "Hide Sidekick" : "Show Sidekick"}
            title="Sidekick"
            onClick={() => setOpen((o) => !o)}
          >
            <BookOpenText size={16} weight="fill" />
          </button>
          <span className="sk-profile" aria-hidden="true">
            DK
          </span>
          <DotsThreeVertical size={18} className="sk-more" aria-hidden="true" />
        </div>

        <div className="sk-viewport">
          <HostArticle />
          {open && <SidekickPanel onClose={() => setOpen(false)} />}
        </div>
      </div>
    </div>
  );
}

function HostArticle() {
  return (
    <div className="sk-site">
      <header className="sk-site__nav">
        <span className="sk-site__logo">Fieldwork</span>
        <span className="sk-site__links">
          <span>Essays</span>
          <span>Interviews</span>
          <span>Subscribe</span>
        </span>
      </header>
      <article className="sk-article">
        <p className="sk-article__kicker">Teams · 7 min read</p>
        <h1>What new hires remember from week one</h1>
        <p className="sk-article__dek">
          We asked forty people what stuck from their first week at a new job. Almost none of it was in the
          onboarding deck.
        </p>
        <p className="sk-article__by">By Dana Kowal · October 28, 2026</p>
        <div className="sk-article__art" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <p>
          Ask someone about their first week and they rarely mention the welcome video. They remember who answered
          their first question, the first thing they shipped, and the moment they realized where everything lived.
        </p>
        <p>
          That last one matters more than it sounds. Most first weeks are spent looking for things: the right tool,
          the right doc, the person who knows. Every minute spent searching is a minute not spent learning the job.
        </p>
        <h2>Teach in the flow of work</h2>
        <p>
          The teams that onboard well do not pull people out of their work to train them. They put short, focused
          lessons next to the work itself, so the answer is one click away from the question.
        </p>
        <p>
          One engineering lead described it simply: the training should be open in the same window as the thing
          you are trying to do. If it lives in another tab, it does not get read.
        </p>
        <blockquote>“If it lives in another tab, it does not get read.”</blockquote>
        <h2>Make progress visible</h2>
        <p>
          New hires want to know how far along they are. A simple checklist of lessons, each marked done as they go,
          beats any onboarding score. It gives them something to point to in their first one-on-one.
        </p>
        <p>
          It also tells you, the person who wrote the training, which lessons people skip. Those are the ones to
          rewrite, shorten, or cut.
        </p>
        <h2>Keep it short</h2>
        <p>
          The best onboarding material we saw was made of lessons that take a minute or two. Long courses got
          bookmarked and forgotten. Short ones got finished, and then shared.
        </p>
      </article>
    </div>
  );
}

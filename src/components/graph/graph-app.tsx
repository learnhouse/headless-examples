"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowSquareOut,
  ArrowsOutSimple,
  CaretDown,
  Graph as GraphIcon,
  MagnifyingGlassMinus,
  MagnifyingGlassPlus,
  X,
} from "@phosphor-icons/react";
import BackToDemos from "@/components/back-to-demos";
import ActivityBody from "@/components/lesson/activity-body";
import { useCorpus } from "@/components/ask/kit/corpus";
import { useCourses } from "@/lib/client";
import { COURSE_COLORS, type GNode, type Graph, bounds, buildGraph, tick } from "./model";

const ALL = "all";
const TERM_NEUTRAL = "#e2e8f0";

interface Runtime {
  graph: Graph | null;
  alpha: number;
  cam: { x: number; y: number; k: number };
  userMoved: boolean;
  hover: number;
  selected: number;
  panTo: number;
  dirty: boolean;
}

export default function GraphApp() {
  const { data: catalog, error: catalogError } = useCourses();
  const [filter, setFilter] = useState<string>(ALL);
  const [selected, setSelected] = useState(-1);
  const courses = useMemo(() => catalog?.courses ?? [], [catalog]);
  const uuids = useMemo(
    () => (courses.length ? (filter === ALL ? courses.map((c) => c.course_uuid) : [filter]) : null),
    [courses, filter]
  );
  const corpus = useCorpus(uuids);
  const graph = useMemo(() => (corpus.done ? buildGraph(corpus.courses, filter === ALL ? 48 : 30) : null), [
    corpus.done,
    corpus.courses,
    filter,
  ]);

  // A new graph means old selections point at nothing.
  const [graphSeen, setGraphSeen] = useState<Graph | null>(null);
  if (graph !== graphSeen) {
    setGraphSeen(graph);
    setSelected(-1);
  }

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rt = useRef<Runtime>({
    graph: null,
    alpha: 0,
    cam: { x: 0, y: 0, k: 1 },
    userMoved: false,
    hover: -1,
    selected: -1,
    panTo: -1,
    dirty: true,
  });

  useEffect(() => {
    rt.current.selected = selected;
    rt.current.dirty = true;
  }, [selected]);

  /* ── Simulation, drawing and pointer input ── */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !graph) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const r = rt.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    r.graph = graph;
    r.alpha = 1;
    r.userMoved = false;
    r.hover = -1;
    r.panTo = -1;
    r.dirty = true;
    if (reduce) {
      // Settle the layout before the first frame instead of animating it.
      for (let i = 0; i < 360; i++) tick(graph, Math.max(0.02, Math.pow(0.985, i)));
      r.alpha = 0;
    }

    let w = 0;
    let h = 0;
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      r.dirty = true;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const toScreen = (x: number, y: number) => ({
      x: (x - r.cam.x) * r.cam.k + w / 2,
      y: (y - r.cam.y) * r.cam.k + h / 2,
    });
    const toWorld = (x: number, y: number) => ({
      x: (x - w / 2) / r.cam.k + r.cam.x,
      y: (y - h / 2) / r.cam.k + r.cam.y,
    });
    // The part of the canvas not covered by the floating panels.
    const visible = () => {
      const c = canvas.getBoundingClientRect();
      const panel = canvas.parentElement?.querySelector(".cm-panel")?.getBoundingClientRect();
      const legend = canvas.parentElement?.querySelector(".cm-legend")?.getBoundingClientRect();
      let left = 0;
      let right = w;
      let top = 0;
      let bottom = h;
      if (panel && panel.width) {
        if (panel.left - c.left > w / 2) right = panel.left - c.left - 8;
        else bottom = panel.top - c.top - 8;
      }
      if (legend && legend.width) {
        if (bottom < h) top = legend.bottom - c.top + 8;
        else left = legend.right - c.left + 8;
      }
      return { left, right, top, bottom, cx: (left + right) / 2, cy: (top + bottom) / 2 };
    };
    const fit = () => {
      const v = visible();
      const right = v.right - Math.min(110, w * 0.2); // room for labels drawn right of nodes
      const aw = Math.max(120, right - v.left);
      const ah = Math.max(120, v.bottom - v.top);
      const b = bounds(graph);
      const k = Math.min(2.2, Math.max(0.15, Math.min(aw / (b.x1 - b.x0 + 60), ah / (b.y1 - b.y0 + 60))));
      const cx = (v.left + right) / 2;
      r.cam = { x: (b.x0 + b.x1) / 2 - (cx - w / 2) / k, y: (b.y0 + b.y1) / 2 - (v.cy - h / 2) / k, k };
    };
    const nodeAt = (sx: number, sy: number) => {
      const p = toWorld(sx, sy);
      for (let i = graph.nodes.length - 1; i >= 0; i--) {
        const n = graph.nodes[i];
        const hit = n.r + 6 / r.cam.k;
        if ((n.x - p.x) ** 2 + (n.y - p.y) ** 2 <= hit * hit) return i;
      }
      return -1;
    };

    // Canvas fonts can't read CSS variables, so resolve the families once.
    const rootStyle = getComputedStyle(document.documentElement);
    const sans = `${rootStyle.getPropertyValue("--font-corporate").trim() || "system-ui"}, system-ui, sans-serif`;
    const mono = `${rootStyle.getPropertyValue("--font-code").trim() || "ui-monospace"}, ui-monospace, monospace`;

    // When zoomed out, only the most shared terms get a label.
    const weights = graph.nodes.filter((n) => n.kind === "term").map((n) => n.weight ?? 0).sort((a, b) => b - a);
    const labelWeight = Math.max(3, weights[11] ?? 0);

    const colorOf = (n: GNode) => (n.course < 0 ? TERM_NEUTRAL : COURSE_COLORS[n.course % COURSE_COLORS.length]);

    const draw = () => {
      const { nodes, links, adj } = graph;
      const k = r.cam.k;
      ctx.clearRect(0, 0, w, h);
      const focus = r.hover >= 0 ? r.hover : r.selected;
      const near = new Set<number>(focus >= 0 ? [focus, ...adj[focus]] : []);
      const dim = focus >= 0;

      // Links
      ctx.lineCap = "round";
      for (const l of links) {
        const a = toScreen(nodes[l.s].x, nodes[l.s].y);
        const b = toScreen(nodes[l.t].x, nodes[l.t].y);
        const termLink = nodes[l.t].kind === "term";
        const on = dim && (l.s === focus || l.t === focus);
        ctx.globalAlpha = dim ? (on ? 0.9 : 0.05) : termLink ? 0.18 : 0.32;
        ctx.strokeStyle = termLink ? colorOf(nodes[l.t]) : "#94a3b8";
        ctx.lineWidth = on ? 1.6 : 1;
        ctx.setLineDash(termLink ? [3, 4] : []);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Nodes
      nodes.forEach((n, i) => {
        const p = toScreen(n.x, n.y);
        const rad = Math.max(n.kind === "lesson" ? 2.5 : 3, n.r * Math.min(1.4, Math.max(0.55, k)));
        if (p.x < -40 || p.y < -40 || p.x > w + 40 || p.y > h + 40) return;
        ctx.globalAlpha = dim && !near.has(i) ? 0.14 : 1;
        const c = colorOf(n);
        ctx.beginPath();
        if (n.kind === "term") {
          ctx.moveTo(p.x, p.y - rad);
          ctx.lineTo(p.x + rad, p.y);
          ctx.lineTo(p.x, p.y + rad);
          ctx.lineTo(p.x - rad, p.y);
          ctx.closePath();
          ctx.fillStyle = "#0b1417";
          ctx.fill();
          ctx.strokeStyle = c;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        } else {
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
          if (n.kind === "chapter") {
            ctx.fillStyle = "#0b1417";
            ctx.fill();
            ctx.strokeStyle = c;
            ctx.lineWidth = 2.2;
            ctx.stroke();
          } else {
            ctx.fillStyle = c;
            ctx.fill();
            if (n.kind === "course") {
              ctx.strokeStyle = "rgba(255,255,255,0.85)";
              ctx.lineWidth = 2;
              ctx.stroke();
            }
          }
        }
        if (i === r.selected) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad + 5, 0, Math.PI * 2);
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      });

      // Labels, in screen space so they stay readable at any zoom.
      ctx.textBaseline = "middle";
      nodes.forEach((n, i) => {
        // Fewer labels when zoomed out: courses and the busiest terms.
        const show =
          near.has(i) ||
          n.kind === "course" ||
          (n.kind === "chapter" && k > 0.95) ||
          (n.kind === "term" && (k > 1.05 || ((n.weight ?? 0) >= labelWeight && k > 0.45))) ||
          (n.kind === "lesson" && k > 1.6);
        if (!show) return;
        if (dim && !near.has(i) && n.kind !== "course") return;
        const p = toScreen(n.x, n.y);
        if (p.x < -200 || p.y < -20 || p.x > w + 200 || p.y > h + 20) return;
        const rad = Math.max(3, n.r * Math.min(1.4, Math.max(0.55, k)));
        let text = n.label;
        if (n.kind === "lesson" && text.length > 30 && !near.has(i)) text = `${text.slice(0, 28)}…`;
        ctx.globalAlpha = dim && !near.has(i) ? 0.25 : 1;
        ctx.font =
          n.kind === "course"
            ? `700 13px ${sans}`
            : n.kind === "term"
              ? `500 11px ${mono}`
              : `${n.kind === "chapter" ? 600 : 400} 11.5px ${sans}`;
        const x = p.x + rad + 6;
        const tw = ctx.measureText(text).width;
        // Dark halo keeps labels legible over links.
        ctx.fillStyle = "rgba(11,20,23,0.78)";
        ctx.fillRect(x - 3, p.y - 8, tw + 6, 16);
        ctx.fillStyle = n.kind === "term" ? colorOf(n) : n.kind === "lesson" ? "#cbd5e1" : "#f1f5f9";
        ctx.fillText(text, x, p.y + 0.5);
      });
      ctx.globalAlpha = 1;
    };

    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (r.alpha > 0.004) {
        tick(graph, r.alpha);
        tick(graph, r.alpha);
        r.alpha *= 0.975;
        r.dirty = true;
      }
      if (!r.userMoved && r.dirty) fit();
      if (r.panTo >= 0) {
        const n = graph.nodes[r.panTo];
        const v = visible();
        const k = Math.max(r.cam.k, 1.1);
        // Land the node in the middle of the uncovered area.
        const target = { x: n.x - (v.cx - w / 2) / k, y: n.y - (v.cy - h / 2) / k, k };
        const t = reduce ? 1 : 0.18;
        r.cam = {
          x: r.cam.x + (target.x - r.cam.x) * t,
          y: r.cam.y + (target.y - r.cam.y) * t,
          k: r.cam.k + (target.k - r.cam.k) * t,
        };
        if (Math.abs(target.x - r.cam.x) + Math.abs(target.y - r.cam.y) < 1) r.panTo = -1;
        r.userMoved = true;
        r.dirty = true;
      }
      if (r.dirty) {
        r.dirty = false;
        draw();
      }
    };
    raf = requestAnimationFrame(loop);

    /* Pointer input: drag nodes, pan the background, pinch and wheel zoom. */
    const pointers = new Map<number, { x: number; y: number }>();
    let drag: { node: number; moved: boolean; sx: number; sy: number; cam: { x: number; y: number } } | null = null;
    let pinch: { d: number; k: number } | null = null;
    const local = (e: PointerEvent | WheelEvent) => {
      const b = canvas.getBoundingClientRect();
      return { x: e.clientX - b.left, y: e.clientY - b.top };
    };
    const zoomAt = (sx: number, sy: number, k: number) => {
      const before = toWorld(sx, sy);
      r.cam.k = Math.min(4, Math.max(0.12, k));
      const after = toWorld(sx, sy);
      r.cam.x += before.x - after.x;
      r.cam.y += before.y - after.y;
      r.userMoved = true;
      r.dirty = true;
    };

    const onDown = (e: PointerEvent) => {
      const p = local(e);
      pointers.set(e.pointerId, p);
      canvas.setPointerCapture(e.pointerId);
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k: r.cam.k };
        if (drag && drag.node >= 0) graph.nodes[drag.node].fixed = false;
        drag = null;
        return;
      }
      const node = nodeAt(p.x, p.y);
      drag = { node, moved: false, sx: p.x, sy: p.y, cam: { x: r.cam.x, y: r.cam.y } };
      if (node >= 0) graph.nodes[node].fixed = true;
      r.panTo = -1;
    };
    const onMove = (e: PointerEvent) => {
      const p = local(e);
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, p);
      if (pinch && pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, (pinch.k * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.d);
        return;
      }
      if (drag) {
        if (Math.hypot(p.x - drag.sx, p.y - drag.sy) > 4) drag.moved = true;
        if (!drag.moved) return;
        if (drag.node >= 0) {
          const wpt = toWorld(p.x, p.y);
          const n = graph.nodes[drag.node];
          n.x = wpt.x;
          n.y = wpt.y;
          r.alpha = Math.max(r.alpha, 0.12);
          r.userMoved = true;
        } else {
          r.cam.x = drag.cam.x - (p.x - drag.sx) / r.cam.k;
          r.cam.y = drag.cam.y - (p.y - drag.sy) / r.cam.k;
          r.userMoved = true;
        }
        r.dirty = true;
        return;
      }
      if (e.pointerType === "mouse") {
        const hov = nodeAt(p.x, p.y);
        if (hov !== r.hover) {
          r.hover = hov;
          r.dirty = true;
          canvas.style.cursor = hov >= 0 ? "pointer" : "grab";
        }
      }
    };
    const onUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = null;
      if (!drag) return;
      if (drag.node >= 0) graph.nodes[drag.node].fixed = false;
      if (!drag.moved) setSelected(drag.node);
      drag = null;
    };
    const onLeave = () => {
      if (r.hover !== -1) {
        r.hover = -1;
        r.dirty = true;
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = local(e);
      zoomAt(p.x, p.y, r.cam.k * Math.exp(-e.deltaY * 0.0015));
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("wheel", onWheel);
    };
  }, [graph]);

  const zoomBy = (f: number) => {
    const r = rt.current;
    r.cam.k = Math.min(4, Math.max(0.12, r.cam.k * f));
    r.userMoved = true;
    r.dirty = true;
  };
  const refit = () => {
    rt.current.userMoved = false;
    rt.current.panTo = -1;
    rt.current.dirty = true;
  };
  const focusNode = useCallback((i: number, pan = false) => {
    setSelected(i);
    if (pan) rt.current.panTo = i;
  }, []);
  const preview = (i: number) => {
    rt.current.hover = i;
    rt.current.dirty = true;
  };

  const terms = useMemo(
    () =>
      graph
        ? graph.nodes
            .map((n, i) => ({ n, i }))
            .filter(({ n }) => n.kind === "term")
            .sort((a, b) => (b.n.weight ?? 0) - (a.n.weight ?? 0))
        : [],
    [graph]
  );
  const counts = useMemo(() => {
    const c = { chapter: 0, lesson: 0, term: 0 };
    graph?.nodes.forEach((n) => {
      if (n.kind !== "course") c[n.kind] += 1;
    });
    return c;
  }, [graph]);

  const sel = graph && selected >= 0 ? graph.nodes[selected] : null;
  const loading = !graph;

  return (
    <div className="cm">
      <header className="cm-top">
        <BackToDemos className="cm-back" />
        <span className="cm-brand">
          <GraphIcon weight="bold" aria-hidden="true" /> Concept map
        </span>
        <label className="cm-filter">
          <span className="cm-sr">Show</span>
          <select value={filter} onChange={(e) => setFilter(e.target.value)} disabled={!courses.length}>
            <option value={ALL}>All courses</option>
            {courses.map((c) => (
              <option key={c.course_uuid} value={c.course_uuid}>
                {c.name}
              </option>
            ))}
          </select>
          <CaretDown aria-hidden="true" />
        </label>
      </header>

      <main className="cm-stage" id="main">
        <canvas
          ref={canvasRef}
          className="cm-canvas"
          role="img"
          aria-label={
            graph
              ? `Concept map with ${corpus.courses.length} courses, ${counts.chapter} chapters, ${counts.lesson} lessons and ${counts.term} shared terms. Use the term list to explore with a keyboard.`
              : "Concept map loading"
          }
        />

        {loading && (
          <div className="cm-loading" role="status">
            <span className="cm-loading__dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            {catalogError || corpus.error
              ? `Couldn't load the courses: ${catalogError || corpus.error}`
              : corpus.total
                ? `Reading lessons… ${corpus.loaded} of ${corpus.total}`
                : "Loading courses…"}
          </div>
        )}

        {graph && (
          <div className="cm-legend" aria-label="Legend">
            <p className="cm-legend__stats">
              {counts.chapter} chapters · {counts.lesson} lessons · {counts.term} shared terms
            </p>
            <ul className="cm-legend__kinds">
              <li>
                <span className="cm-key cm-key--course" /> Course
              </li>
              <li>
                <span className="cm-key cm-key--chapter" /> Chapter
              </li>
              <li>
                <span className="cm-key cm-key--lesson" /> Lesson
              </li>
              <li>
                <span className="cm-key cm-key--term" /> Term shared by 2+ lessons
              </li>
            </ul>
            {filter === ALL && (
              <ul className="cm-legend__courses">
                {corpus.courses.map((c, i) => (
                  <li key={c.course.course_uuid}>
                    <button type="button" onClick={() => setFilter(c.course.course_uuid)}>
                      <span style={{ background: COURSE_COLORS[i % COURSE_COLORS.length] }} />
                      {c.course.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="cm-zoom" role="group" aria-label="Zoom">
          <button type="button" onClick={() => zoomBy(1.3)} aria-label="Zoom in">
            <MagnifyingGlassPlus />
          </button>
          <button type="button" onClick={() => zoomBy(1 / 1.3)} aria-label="Zoom out">
            <MagnifyingGlassMinus />
          </button>
          <button type="button" onClick={refit} aria-label="Fit to screen">
            <ArrowsOutSimple />
          </button>
        </div>

        <aside className={`cm-panel${sel ? " is-open" : ""}`} aria-label="Details">
          {sel && graph ? (
            <Inspector
              node={sel}
              graph={graph}
              index={selected}
              orgUuid={catalog?.orgUuid ?? ""}
              onPick={(i) => focusNode(i, true)}
              onClose={() => setSelected(-1)}
              onHover={preview}
            />
          ) : graph ? (
            <div className="cm-browse">
              <h2 className="cm-h">Shared terms</h2>
              <p className="cm-muted">
                Words and phrases that are key terms (TF-IDF) in more than one lesson. Hover a node to see its
                neighbours, drag to rearrange, click a lesson to read it.
              </p>
              <ul className="cm-termlist">
                {terms.map(({ n, i }) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => focusNode(i, true)}
                      onMouseEnter={() => preview(i)}
                      onMouseLeave={() => preview(-1)}
                      onFocus={() => preview(i)}
                      onBlur={() => preview(-1)}
                    >
                      <span>{n.label}</span>
                      <span className="cm-count">{n.weight} lessons</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </aside>
      </main>
    </div>
  );
}

function Inspector({
  node,
  graph,
  index,
  orgUuid,
  onPick,
  onClose,
  onHover,
}: {
  node: GNode;
  graph: Graph;
  index: number;
  orgUuid: string;
  onPick: (i: number) => void;
  onClose: () => void;
  onHover: (i: number) => void;
}) {
  const neighbours = graph.adj[index].map((i) => ({ n: graph.nodes[i], i }));
  const of = (kind: GNode["kind"]) => neighbours.filter((x) => x.n.kind === kind);
  const color = node.course < 0 ? TERM_NEUTRAL : COURSE_COLORS[node.course % COURSE_COLORS.length];
  const kindLabel = { course: "Course", chapter: "Chapter", lesson: "Lesson", term: "Shared term" }[node.kind];

  const list = (items: { n: GNode; i: number }[]) => (
    <ul className="cm-links">
      {items.map(({ n, i }) => (
        <li key={n.id}>
          <button
            type="button"
            onClick={() => onPick(i)}
            onMouseEnter={() => onHover(i)}
            onMouseLeave={() => onHover(-1)}
          >
            <span
              className={`cm-dot cm-dot--${n.kind}`}
              style={{ ["--dot" as string]: COURSE_COLORS[Math.max(0, n.course) % COURSE_COLORS.length] }}
            />
            <span>
              {n.label}
              {n.lesson && node.kind === "term" && <small>{n.lesson.courseName}</small>}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="cm-inspect">
      <div className="cm-inspect__head">
        <span className="cm-kind" style={{ color }}>
          {kindLabel}
        </span>
        <button type="button" className="cm-close" onClick={onClose} aria-label="Close details">
          <X />
        </button>
      </div>
      <h2 className="cm-inspect__title">{node.label}</h2>

      {node.kind === "lesson" && node.lesson && (
        <>
          <p className="cm-muted">
            {node.lesson.courseName} · {node.lesson.chapterName}
          </p>
          {of("term").length > 0 && (
            <div className="cm-chips">
              {of("term").map(({ n, i }) => (
                <button key={n.id} type="button" onClick={() => onPick(i)}>
                  {n.label}
                </button>
              ))}
            </div>
          )}
          <Link className="cm-open" href={`/docs/${node.lesson.courseUuid}/${node.lesson.activityUuid}`}>
            Open in the docs <ArrowSquareOut aria-hidden="true" />
          </Link>
          <div className="cm-lesson">
            {node.lesson.detail && orgUuid ? (
              <ActivityBody activity={node.lesson.detail} orgUuid={orgUuid} courseUuid={node.lesson.courseUuid} />
            ) : (
              <p className="cm-muted">This lesson&apos;s content isn&apos;t available.</p>
            )}
          </div>
        </>
      )}

      {node.kind === "term" && (
        <>
          <p className="cm-muted">A key term in {of("lesson").length} lessons:</p>
          {list(of("lesson"))}
        </>
      )}

      {node.kind === "chapter" && (
        <>
          <p className="cm-muted">{of("lesson").length} lessons in this chapter:</p>
          {list(of("lesson"))}
        </>
      )}

      {node.kind === "course" && (
        <>
          <p className="cm-muted">{of("chapter").length} chapters:</p>
          {list(of("chapter"))}
        </>
      )}
    </div>
  );
}

import React, { Component, createElement, Fragment, Suspense, type ReactNode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import islandModules from 'virtual:lh-islands';
import { bridgedContext } from './bridge';
import { BRIDGE_ATTR, ISLAND_TAG, SLOT_TAG, TAG, type Encoded } from './shared';
import { matchPattern, paramPlaceholder, RouteProvider, type RouteInfo } from '../route-context';

// Browser half of the island system: finds <lh-island> elements, loads their
// modules and hydrates each one as its own React root. Islands in view
// hydrate first, the rest when the browser is idle, so every island is live
// shortly after load (the old Next.js app hydrated the whole page at once).

type PageData = { route: RouteInfo & { pattern: string; shell: boolean } };
type Mod = Record<string, unknown>;

const modCache = new Map<string, Promise<Mod>>();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Load an island's module, retrying a failed chunk request (flaky networks). */
function loadModule(id: string): Promise<Mod> {
  let p = modCache.get(id);
  if (!p) {
    const loader = (islandModules as Record<string, () => Promise<Mod>>)[id];
    if (!loader) return Promise.reject(new Error(`Unknown island module ${id}`));
    p = (async () => {
      for (let attempt = 0; ; attempt++) {
        try {
          return await loader();
        } catch (err) {
          if (attempt >= 2) throw err;
          await wait(400 * (attempt + 1));
        }
      }
    })();
    p.catch(() => modCache.delete(id));
    modCache.set(id, p);
  }
  return p;
}

let pageData: PageData | null = null;
let fill: ((s: string) => string) | null = null;
function page(): PageData {
  if (!pageData) {
    const el = document.getElementById('lh-page');
    pageData = el
      ? JSON.parse(el.textContent || '{}')
      : { route: { pathname: location.pathname, params: {}, pattern: location.pathname, shell: false } };
    const route = pageData!.route;
    if (route.shell) {
      // One HTML file serves every value of the dynamic segments: read the
      // real ones from the URL and put them where the placeholders are.
      const params = matchPattern(route.pattern, location.pathname) ?? {};
      const pairs = Object.entries(params).map(([k, v]) => [paramPlaceholder(k), v] as const);
      fill = (s) => pairs.reduce((acc, [ph, v]) => acc.split(ph).join(v), s);
      route.params = params;
      route.pathname = location.pathname;
    }
  }
  return pageData!;
}

/** Placeholders in server HTML outside islands (links, text) of a page shell. */
function fillStatic(root: ParentNode) {
  if (!fill) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === 3) {
      if (n.nodeValue && n.nodeValue.includes('__lh_param_')) n.nodeValue = fill(n.nodeValue);
      continue;
    }
    for (const a of [...(n as Element).attributes]) {
      if (a.value.includes('__lh_param_') && a.name !== 'data-p') a.value = fill(a.value);
    }
  }
}

/** Static HTML rendered on the server; React never touches its contents. */
class StaticHtml extends Component<{ id: string; html: string }> {
  shouldComponentUpdate() {
    return false;
  }
  render() {
    return createElement(SLOT_TAG, {
      'data-s': this.props.id,
      suppressHydrationWarning: true,
      dangerouslySetInnerHTML: { __html: this.props.html },
    });
  }
}

function slotHtml(id: string): string {
  const live = document.querySelector(`${SLOT_TAG}[data-s="${CSS.escape(id)}"]`);
  const tpl = live ? null : (document.querySelector(`template[data-lh-t="${CSS.escape(id)}"]`) as HTMLTemplateElement | null);
  const html = live ? live.innerHTML : tpl ? tpl.innerHTML : '';
  return fill ? fill(html) : html;
}

function collectModules(value: Encoded, out: Set<string>) {
  if (Array.isArray(value)) value.forEach((v) => collectModules(v, out));
  else if (value && typeof value === 'object') {
    if ((value as Record<string, unknown>)[TAG] === 'c') out.add((value as { m: string }).m);
    Object.values(value).forEach((v) => collectModules(v as Encoded, out));
  }
}

function decode(value: Encoded, mods: Map<string, Mod>): unknown {
  if (Array.isArray(value)) return value.map((v) => decode(v, mods));
  if (typeof value === 'string') return fill ? fill(value) : value;
  if (value === null || typeof value !== 'object') return value;
  const tag = (value as Record<string, unknown>)[TAG];
  if (tag === undefined) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = decode(v, mods);
    return out;
  }
  const t = value as any;
  switch (tag) {
    case 'u':
      return undefined;
    case 'd':
      return new Date(t.v);
    case 'n':
      return Number(t.v);
    case 'm':
      return new Map(t.v.map(([k, v]: [Encoded, Encoded]) => [decode(k, mods), decode(v, mods)]));
    case 's':
      return new Set(t.v.map((v: Encoded) => decode(v, mods)));
    case 'o':
      return Object.fromEntries(Object.entries(t.v).map(([k, v]) => [k, decode(v as Encoded, mods)]));
    case 'slot':
      return createElement(StaticHtml, { id: t.id, html: slotHtml(t.id) });
    case 'c': {
      const type = mods.get(t.m)?.[t.x] as React.ComponentType;
      return createElement(type, { key: t.k ?? undefined, ...(decode(t.p, mods) as object) });
    }
    case 'h':
      return createElement(t.t === '$suspense' ? Suspense : t.t, { key: t.k ?? undefined, ...(decode(t.p, mods) as object) });
    case 'f':
      return createElement(Fragment, { key: t.k ?? undefined }, decode(t.c, mods) as ReactNode);
    case 'p': {
      // Already resolved: React's use() reads it without suspending.
      const v = decode(t.v, mods);
      const p = Promise.resolve(v) as Promise<unknown> & { status: string; value: unknown };
      p.status = 'fulfilled';
      p.value = v;
      return p;
    }
  }
  return value;
}

async function hydrate(el: HTMLElement) {
  if (el.dataset.lhState) return;
  el.dataset.lhState = 'loading';
  try {
    const props = JSON.parse(el.dataset.p || '{}') as Encoded;
    const needed = new Set<string>([el.dataset.c!]);
    collectModules(props, needed);
    const mods = new Map<string, Mod>();
    await Promise.all([...needed].map(async (id) => mods.set(id, await loadModule(id))));
    const Comp = mods.get(el.dataset.c!)![el.dataset.x!] as React.ComponentType;
    if (!Comp) throw new Error(`Island export ${el.dataset.c}#${el.dataset.x} not found`);
    let tree: ReactNode = createElement(Comp, decode(props, mods) as object);
    const bridged = el.getAttribute(BRIDGE_ATTR);
    if (bridged) {
      for (const [id, value] of Object.entries(JSON.parse(bridged) as Record<string, Encoded>)) {
        const b = bridgedContext(id);
        if (b) tree = createElement(b.context.Provider, { value: decode(value, mods) }, tree);
      }
    }
    const { route } = page();
    tree = createElement(RouteProvider, { value: { pathname: route.pathname, params: route.params } }, tree);
    if (route.shell) {
      // A shell's server HTML was rendered for placeholders, not this URL.
      createRoot(el).render(tree);
    } else {
      hydrateRoot(el, tree, {
        onRecoverableError(error) {
          console.warn('[islands] hydration mismatch in', el.dataset.c, error);
        },
      });
    }
    el.dataset.lhState = 'live';
  } catch (err) {
    el.dataset.lhState = 'error';
    console.error('[islands] failed to hydrate', el.dataset.c, err);
  }
}

function isInsideTemplate(el: Element) {
  return !!el.closest('template');
}

const idle = (cb: () => void) =>
  'requestIdleCallback' in window ? (window as any).requestIdleCallback(cb, { timeout: 2000 }) : setTimeout(cb, 200);

const observed = new WeakMap<Element, HTMLElement>();
let io: IntersectionObserver | null = null;
function observer() {
  io ??= new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io!.unobserve(e.target);
        const island = observed.get(e.target);
        if (island) void hydrate(island);
      }
    },
    { rootMargin: '200px' },
  );
  return io;
}

function start(root: ParentNode = document) {
  const islands = [...root.querySelectorAll<HTMLElement>(ISLAND_TAG)].filter(
    (el) => !el.dataset.lhState && !isInsideTemplate(el),
  );
  if (islands.length === 0) return;
  for (const el of islands) {
    // <lh-island> is display: contents and has no box; watch its first child.
    const target = [...el.children].find((c) => c.tagName !== 'TEMPLATE');
    if (target) {
      observed.set(target, el);
      observer().observe(target);
    }
  }
  idle(() => islands.forEach((el) => void hydrate(el)));
}

// Islands added later (slot HTML put into the page from a <template>).
function watch() {
  new MutationObserver((records) => {
    for (const r of records) {
      r.addedNodes.forEach((n) => {
        if (n.nodeType !== 1) return;
        const el = n as Element;
        if (el.matches(ISLAND_TAG) || el.querySelector(ISLAND_TAG)) start(el.parentNode ?? document);
      });
    }
  }).observe(document.body, { childList: true, subtree: true });
}

export function boot() {
  page();
  fillStatic(document.body);
  start();
  watch();
}

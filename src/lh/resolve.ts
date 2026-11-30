import { cloneElement, Fragment, isValidElement, type ReactElement, type ReactNode } from "react";
import { islandMeta, settled } from "./islands/server";

// Runs server components ahead of rendering, the way React Server Components
// do: what's left is host elements and client components (islands) with
// their props. A client provider and the client components a server page
// puts inside it (FloorShell → SafetyCheck → useKiosk) then end up in one
// React tree in the browser, as they were under Next.js.

const FORWARD_REF = Symbol.for("react.forward_ref");
const MEMO = Symbol.for("react.memo");

async function resolveValue(value: unknown): Promise<unknown> {
  if (Array.isArray(value)) return Promise.all(value.map(resolveValue));
  if (isValidElement(value)) return resolve(value);
  return value;
}

async function resolveProps(el: ReactElement): Promise<ReactElement> {
  const props = el.props as Record<string, unknown>;
  const next: Record<string, unknown> = {};
  let changed = false;
  const client = !!islandMeta(el.type);
  for (const [k, v] of Object.entries(props)) {
    if (client && v instanceof Promise) {
      // Promises (params) passed to a client component arrive resolved.
      next[k] = settled(await v);
      changed = true;
    } else if (Array.isArray(v) || isValidElement(v)) {
      next[k] = await resolveValue(v);
      changed = true;
    }
  }
  return changed ? cloneElement(el, next) : el;
}

export async function resolve(node: ReactNode): Promise<ReactNode> {
  if (Array.isArray(node)) return Promise.all(node.map(resolve)) as Promise<ReactNode>;
  if (!isValidElement(node)) return node;
  const type = node.type as any;

  if (islandMeta(type) || typeof type === "string" || type === Fragment) return resolveProps(node);

  if (typeof type === "function" && !type.prototype?.isReactComponent) {
    let out: ReactNode;
    try {
      out = await type(node.props);
    } catch (err) {
      // Uses hooks or context: leave it for the renderer.
      if (/hook|useContext|Invalid hook call|Cannot read properties of null/i.test(String((err as Error)?.message))) return resolveProps(node);
      throw err;
    }
    return resolve(out);
  }
  if (type && typeof type === "object" && type.$$typeof === FORWARD_REF) {
    try {
      return resolve(type.render(node.props, (node as any).ref ?? null));
    } catch {
      return resolveProps(node);
    }
  }
  if (type && typeof type === "object" && type.$$typeof === MEMO) {
    return resolve({ ...node, type: type.type } as ReactElement);
  }
  return resolveProps(node);
}

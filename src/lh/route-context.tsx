import { createContext, useContext } from "react";

export type RouteInfo = {
  /** Path of the page, e.g. `/practice/abc`. */
  pathname: string;
  /** Dynamic segments, e.g. `{ courseUuid: "abc" }`. */
  params: Record<string, string>;
};

const RouteContext = createContext<RouteInfo>({ pathname: "/", params: {} });

export const RouteProvider = RouteContext.Provider;

export function useRoute(): RouteInfo {
  return useContext(RouteContext);
}

/** Placeholder a page shell is built with for a dynamic segment. */
export const paramPlaceholder = (name: string) => `__lh_param_${name}__`;

/** Route patterns use Next.js folder names: `/practice/[courseUuid]`. */
export function matchPattern(pattern: string, pathname: string): Record<string, string> | null {
  const a = pattern.split("/").filter(Boolean);
  const b = pathname.split("/").filter(Boolean);
  if (a.length !== b.length) return null;
  const out: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    const m = /^\[(\w+)\]$/.exec(a[i]);
    if (m) {
      try {
        out[m[1]] = decodeURIComponent(b[i]);
      } catch {
        return null;
      }
    } else if (a[i] !== b[i]) return null;
  }
  return out;
}

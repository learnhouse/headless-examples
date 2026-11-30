import { useSyncExternalStore } from "react";
import { useRoute } from "@/src/lh/route-context";

// next/navigation without a client router. Pages are separate HTML files;
// moving to another page is a normal navigation. Changing only the query
// string (filters, search boxes) updates the URL in place, as before.

const NAV_EVENT = "lh:navigate";

function subscribe(cb: () => void) {
  window.addEventListener("popstate", cb);
  window.addEventListener(NAV_EVENT, cb);
  return () => {
    window.removeEventListener("popstate", cb);
    window.removeEventListener(NAV_EVENT, cb);
  };
}

export function usePathname(): string {
  return useRoute().pathname;
}

/** Thrown while prerendering, as in Next.js: the nearest <Suspense> renders its
 * fallback in the HTML and the browser renders that part with the real URL. */
export const BAILOUT_DIGEST = "BAILOUT_TO_CLIENT_SIDE_RENDERING";

export function useSearchParams(): URLSearchParams {
  if (typeof window === "undefined") {
    throw Object.assign(new Error("Bail out to client-side rendering: useSearchParams()"), { digest: BAILOUT_DIGEST });
  }
  const read = () => window.location.search;
  const search = useSyncExternalStore(subscribe, read, read);
  return new URLSearchParams(search);
}

export function useParams<T extends Record<string, string> = Record<string, string>>(): T {
  return useRoute().params as T;
}

function go(href: string, replace: boolean) {
  const url = new URL(href, window.location.href);
  if (url.origin === window.location.origin && url.pathname === window.location.pathname) {
    // Same page: change the URL without reloading, like the App Router.
    const next = url.pathname + url.search + url.hash;
    if (replace) window.history.replaceState(window.history.state, "", next);
    else window.history.pushState(null, "", next);
    window.dispatchEvent(new Event(NAV_EVENT));
    return;
  }
  if (replace) window.location.replace(url.href);
  else window.location.assign(url.href);
}

export function useRouter() {
  return {
    push: (href: string, _opts?: { scroll?: boolean }) => go(href, false),
    replace: (href: string, _opts?: { scroll?: boolean }) => go(href, true),
    back: () => window.history.back(),
    forward: () => window.history.forward(),
    refresh: () => window.location.reload(),
    prefetch: (_href?: string) => {},
  };
}

export class NotFoundError extends Error {
  constructor() {
    super("NEXT_NOT_FOUND");
  }
}

export function notFound(): never {
  throw new NotFoundError();
}

export function redirect(url: string): never {
  if (typeof window !== "undefined") window.location.replace(url);
  throw new Error(`redirect(${url})`);
}

export const permanentRedirect = redirect;

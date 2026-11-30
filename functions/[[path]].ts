// Course and lesson URLs (/practice/<courseUuid>, /docs/<id>/<id>…) have one
// prebuilt page per route, its "shell" (src/pages/[...path].astro). Files are
// served first; a path that isn't one is matched against the shells.
import shells from "./_shells.generated.json";

type Shell = { pattern: string; file: string };

function matches(pattern: string, pathname: string): boolean {
  const a = pattern.split("/").filter(Boolean);
  const b = pathname.split("/").filter(Boolean);
  return a.length === b.length && a.every((seg, i) => /^\[\w+\]$/.test(seg) || seg === b[i]);
}

export const onRequest: PagesFunction<{ ASSETS: Fetcher }> = async ({ request, env, next }) => {
  const res = await next();
  if (res.status !== 404 || (request.method !== "GET" && request.method !== "HEAD")) return res;
  const url = new URL(request.url);
  const shell = (shells as Shell[]).find((s) => matches(s.pattern, url.pathname.replace(/\/$/, "")));
  if (!shell) return res;
  const page = await env.ASSETS.fetch(new URL(shell.file, url.origin));
  return new Response(page.body, { status: page.status, headers: page.headers });
};

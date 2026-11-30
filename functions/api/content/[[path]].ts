import { API_URL, authHeaders } from "../../../src/lib/learnhouse";

// GET /api/content/… → streams a file from LearnHouse /content with the
// API token attached server-side. Forwards Range so video/audio can seek.
export const onRequestGet: PagesFunction = async ({ request, params }) => {
  const path = ([] as string[]).concat(params.path ?? []);
  if (path.length === 0 || path.some((p) => p === ".." || p.includes("\\"))) {
    return new Response(null, { status: 400 });
  }

  const headers = new Headers(authHeaders());
  const range = request.headers.get("range");
  if (range) headers.set("Range", range);

  try {
    const res = await fetch(`${API_URL}/content/${path.map(encodeURIComponent).join("/")}`, { headers });
    if (!res.ok && res.status !== 206) return new Response(null, { status: res.status });

    const out = new Headers({
      "Content-Type": res.headers.get("Content-Type") || "application/octet-stream",
      "Cache-Control": "public, max-age=3600, immutable",
    });
    for (const h of ["Content-Length", "Content-Range", "Accept-Ranges"]) {
      const v = res.headers.get(h);
      if (v) out.set(h, v);
    }
    return new Response(res.body, { status: res.status, headers: out });
  } catch {
    return new Response(null, { status: 502 });
  }
};

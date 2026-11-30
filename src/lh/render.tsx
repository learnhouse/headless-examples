import React, { type ComponentType, type ReactNode } from "react";
import { renderToReadableStream } from "react-dom/server";
import { PageIslands, PageIslandsContext } from "./islands/server";
import { HeadCollector, HeadContext } from "./head";
import { RouteProvider } from "./route-context";
import { mergeMetadata, renderMetadata, ROOT_METADATA } from "./metadata";
import { ThemeProvider } from "@/components/theme-provider";
import { resolve } from "./resolve";

// Renders one page to HTML with React 19's streaming renderer, which runs
// async server components, the way the Next.js App Router rendered them.
// 'use client' components become islands (src/lh/islands).

export type PageParams = Record<string, string>;

export type RouteModule = {
  default: ComponentType<any>;
  generateMetadata?: (props: any) => Promise<Record<string, any>> | Record<string, any>;
  metadata?: Record<string, any>;
};

export type RenderedPage = { head: string; body: string; pageData: string };

function scriptJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(new RegExp(String.fromCharCode(0x2028), "g"), "\\u2028")
    .replace(new RegExp(String.fromCharCode(0x2029), "g"), "\\u2029");
}

async function toHtml(tree: ReactNode, label: string): Promise<string> {
  let failure: unknown = null;
  const stream = await renderToReadableStream(tree, {
    onError(error) {
      // useSearchParams() during prerender: client-rendered, as in Next.js.
      if ((error as { digest?: string })?.digest === "BAILOUT_TO_CLIENT_SIDE_RENDERING") return;
      failure ??= error;
    },
  });
  await stream.allReady;
  const html = await new Response(stream).text();
  if (failure) throw new Error(`Render failed for ${label}: ${(failure as Error)?.stack ?? failure}`);
  return html;
}

export async function renderPage(opts: {
  page: RouteModule;
  /** Layouts between the root and the page, outermost first. */
  layouts: RouteModule[];
  params: PageParams;
  /** Path the page is served at (with placeholders for a shell). */
  pathname: string;
  /** Next.js-style route, e.g. `/practice/[courseUuid]`. */
  pattern: string;
  /** Built once for every value of its dynamic segments (filled in the browser). */
  shell: boolean;
}): Promise<RenderedPage> {
  const { page, layouts, params, pathname, pattern, shell } = opts;
  const props = { params: Promise.resolve(params), searchParams: Promise.resolve({}) };
  const metadata = mergeMetadata(
    ROOT_METADATA,
    ...layouts.map((l) => l.metadata),
    page.metadata,
    page.generateMetadata ? await page.generateMetadata(props) : undefined,
  );

  const islands = new PageIslands();
  const head = new HeadCollector();
  const Page = page.default;
  let content: ReactNode = <Page {...props} />;
  for (const { default: Layout } of [...layouts].reverse()) content = <Layout params={props.params}>{content}</Layout>;

  const tree = await resolve(<ThemeProvider>{content}</ThemeProvider>);
  const body = await toHtml(
    <PageIslandsContext.Provider value={islands}>
      <HeadContext.Provider value={head}>
        <RouteProvider value={{ pathname, params }}>
          {tree}
        </RouteProvider>
      </HeadContext.Provider>
    </PageIslandsContext.Provider>,
    pattern,
  );

  return {
    head: renderMetadata(metadata) + head.html(),
    body,
    pageData: scriptJson({ route: { pathname, params, pattern, shell } }),
  };
}

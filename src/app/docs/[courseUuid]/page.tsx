import DocsArticle from "@/components/docs/article";

// Renders the docs shell and swaps in the collection's first article.
export default async function Page({ params }: { params: Promise<{ courseUuid: string }> }) {
  const { courseUuid } = await params;
  return <DocsArticle courseUuid={courseUuid} />;
}

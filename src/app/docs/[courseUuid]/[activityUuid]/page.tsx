import DocsArticle from "@/components/docs/article";

export default async function Page({
  params,
}: {
  params: Promise<{ courseUuid: string; activityUuid: string }>;
}) {
  const { courseUuid, activityUuid } = await params;
  return <DocsArticle courseUuid={courseUuid} activityUuid={activityUuid} />;
}

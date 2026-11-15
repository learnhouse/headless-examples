import Presenter from "../_components/presenter";

export default async function SlidesDeckPage({
  params,
}: {
  params: Promise<{ courseUuid: string }>;
}) {
  const { courseUuid } = await params;
  return <Presenter courseUuid={courseUuid} />;
}

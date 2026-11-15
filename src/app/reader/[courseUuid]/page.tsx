import SeriesPage from "../_components/series-page";

export default async function Page({ params }: { params: Promise<{ courseUuid: string }> }) {
  const { courseUuid } = await params;
  return <SeriesPage courseUuid={courseUuid} />;
}

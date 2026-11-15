import Dashboard from "@/components/bootcamp/dashboard";

export default async function Page({ params }: { params: Promise<{ courseUuid: string }> }) {
  const { courseUuid } = await params;
  return <Dashboard courseUuid={courseUuid} />;
}

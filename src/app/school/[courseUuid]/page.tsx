import { redirect } from "next/navigation";

// A unit has no page of its own; its weeks live on the class page.
export default function Page() {
  redirect("/school");
}

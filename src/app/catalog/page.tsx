import type { Metadata } from "next";
import Storefront from "@/components/catalog/storefront";

export const metadata: Metadata = {
  title: "Shelf: course store",
  description: "A course storefront with filters by topic, length and depth, built on the LearnHouse API.",
};

export default function CatalogPage() {
  return <Storefront />;
}

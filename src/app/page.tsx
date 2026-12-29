import MenuPage from "@/app/menu/page";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ table?: string }>;
}) {
  return <MenuPage searchParams={searchParams} />;
}

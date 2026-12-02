import type { Metadata } from "next";
import { Suspense } from "react";
import { PropertyDetailModule } from "@/components/properties/PropertyDetailModule";
import { GlobalLoader } from "@/components/ui/GlobalLoader";

export const metadata: Metadata = { title: "Property Details" };

async function PropertyDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PropertyDetailModule propertyId={Number(id)} />;
}

export default function PropertyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<GlobalLoader variant="content" />}>
      <PropertyDetailContent params={params} />
    </Suspense>
  );
}

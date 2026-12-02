import type { Metadata } from "next";
import { Suspense } from "react";
import { AddEditPropertyModule } from "@/components/properties/AddEditPropertyModule";
import { GlobalLoader } from "@/components/ui/GlobalLoader";

export const metadata: Metadata = { title: "Add/Edit Property" };

export default function Page() {
  return (
    <Suspense fallback={<GlobalLoader variant="content" />}>
      <AddEditPropertyModule />
    </Suspense>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { ManagePropertiesModule } from "@/components/properties/ManagePropertiesModule";
import { GlobalLoader } from "@/components/ui/GlobalLoader";

export const metadata: Metadata = { title: "Manage Properties" };

export default function Page() {
  return (
    <Suspense fallback={<GlobalLoader variant="content" />}>
      <ManagePropertiesModule />
    </Suspense>
  );
}

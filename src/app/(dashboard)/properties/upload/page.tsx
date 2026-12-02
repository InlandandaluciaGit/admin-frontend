import type { Metadata } from "next";
import { Suspense } from "react";
import { UploadPropertyModule } from "@/components/properties/UploadPropertyModule";
import { GlobalLoader } from "@/components/ui/GlobalLoader";

export const metadata: Metadata = { title: "Upload Property" };

export default function Page() {
  return (
    <Suspense fallback={<GlobalLoader variant="content" />}>
      <UploadPropertyModule />
    </Suspense>
  );
}

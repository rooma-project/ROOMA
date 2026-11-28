import type { Metadata } from "next";
import DesignSystemPreview from "@/components/ui/DesignSystemPreview";

export const metadata: Metadata = {
  title: "Design Lab | ROOMA",
  description: "Internal preview of the ROOMA 2027 design system.",
  robots: { index: false, follow: false },
};

export default function DesignLabPage() {
  return <DesignSystemPreview />;
}

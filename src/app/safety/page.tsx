
import type { Metadata } from "next";

import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";

import SafetyExperience from "@/components/ui/TrustPanels";
import SafetyCenter from "@/components/ui/SafetyCenter";

export const metadata: Metadata = {
  title: "Safety center | ROOMA",
  description:
    "Manage safety reports, blocked users, listing verification and accommodation reviews.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function SafetyPage() {
  return (
    <>
      <Navbar />

      <SafetyCenter />

      <SafetyExperience />

      <Footer />
    </>
  );
}

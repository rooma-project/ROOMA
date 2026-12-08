
import type { Metadata } from "next";

import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import ModerationPanel from "@/components/ui/ModerationPanel";

export const metadata: Metadata = {
  title: "Moderation center | ROOMA",
  description: "Authorized safety and trust management.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function ModerationPage() {
  return (
    <>
      <Navbar />

      <main
        id="main-content"
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8"
      >
        <ModerationPanel />
      </main>

      <Footer />
    </>
  );
}

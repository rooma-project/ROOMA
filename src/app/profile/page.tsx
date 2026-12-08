
import type { Metadata } from "next";

import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import ProfileForm from "@/components/profile/ProfileForm";
import SafetyQuickLinks from "@/components/ui/SafetyQuickLinks";

export const metadata: Metadata = {
  title: "Your profile | ROOMA",
  description: "Manage your ROOMA profile.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function ProfilePage() {
  return (
    <>
      <Navbar />

      <main
        id="main-content"
        className="bg-[var(--rooma-canvas)]"
      >
        <ProfileForm />

        <SafetyQuickLinks variant="profile" />
      </main>

      <Footer />
    </>
  );
}

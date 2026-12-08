
import type { Metadata } from "next";

import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import LandlordDashboard from "@/components/dashboard/LandlordDashboard";
import SafetyQuickLinks from "@/components/ui/SafetyQuickLinks";

export const metadata: Metadata = {
  title: "Landlord Dashboard | ROOMA",
  description:
    "Manage your student accommodation listings.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function DashboardPage() {
  return (
    <>
      <Navbar />

      <main id="main-content">
        <LandlordDashboard />

        <SafetyQuickLinks variant="dashboard" />
      </main>

      <Footer />
    </>
  );
}

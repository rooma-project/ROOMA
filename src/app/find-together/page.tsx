
import type { Metadata } from "next";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import GroupExperience from "@/components/discovery/GroupExperience";

export const metadata: Metadata = {
  title: "Find Together | ROOMA",
  description:
    "Plan a shared home, compare budgets and shortlist listings.",
};

export default function FindTogetherPage() {
  return (
    <>
      <Navbar />
      <GroupExperience />
      <Footer />
    </>
  );
}

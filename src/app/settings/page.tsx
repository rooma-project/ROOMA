import type { Metadata } from "next";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import GlobalPreferences from "@/components/ui/GlobalPreferences";

export const metadata: Metadata = {
  title: "Global preferences | ROOMA",
  description: "Manage your region, language and display preferences.",
};

export default function SettingsPage() {
  return <><Navbar/><GlobalPreferences/><Footer/></>;
}

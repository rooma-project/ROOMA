import type { Metadata } from "next";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import RegisterExperience from "@/components/ui/RegisterExperience";

export const metadata: Metadata = {
  title: "Join ROOMA",
  description: "Explore the ROOMA registration experience.",
  robots: { index: false, follow: false },
};
export default function RegisterPage() {
  return <><Navbar/><RegisterExperience/><Footer/></>;
}

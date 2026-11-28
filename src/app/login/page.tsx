import type { Metadata } from "next";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import LoginExperience from "@/components/ui/LoginExperience";

export const metadata: Metadata = {
  title: "Sign in | ROOMA",
  description: "Explore the ROOMA sign-in experience.",
  robots: { index: false, follow: false },
};
export default function LoginPage() {
  return <><Navbar/><LoginExperience/><Footer/></>;
}

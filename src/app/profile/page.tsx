import type { Metadata } from "next";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import ProfileForm from "@/components/profile/ProfileForm";
export const metadata: Metadata = { title: "Your profile | ROOMA", description: "Explore your demo profile.", robots: { index: false, follow: false } };
export default function ProfilePage() { return <><Navbar/><main id="main-content" className="bg-[#FAF7F2]"><ProfileForm/></main><Footer/></>; }

import type { Metadata } from "next";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import PreferencesForm from "@/components/roommates/PreferencesForm";
export const metadata: Metadata = { title: "Living preferences | ROOMA", description: "Tell ROOMA about your lifestyle and roommate preferences.", robots: { index: false, follow: false } };
export default function PreferencesPage() { return <><Navbar/><main id="main-content" className="bg-[#FAF7F2]"><PreferencesForm/></main><Footer/></>; }

import type { Metadata } from "next";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import LivingDnaCard from "@/components/roommates/LivingDnaCard";

export const metadata: Metadata = { title: "Living DNA | ROOMA", description: "Discover your living style through your saved roommate preferences." };
export default function LivingDnaPage() {
  return <><Navbar/><main id="main-content" style={{background:"#FAF7F2"}}><LivingDnaCard/></main><Footer/></>;
}

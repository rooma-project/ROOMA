import type { Metadata } from "next";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import CompareExplorer from "@/components/rooms/CompareExplorer";

export const metadata: Metadata = { title: "Smart Compare | ROOMA", description: "Compare sample rooms and their estimated costs side by side." };
export default function ComparePage() {
  return <><Navbar/><main id="main-content" className="bg-[#FAF7F2]"><CompareExplorer/></main><Footer/></>;
}

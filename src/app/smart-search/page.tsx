import type { Metadata } from "next";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import SmartSearchExplorer from "@/components/discovery/SmartSearchExplorer";
export const metadata: Metadata = { title: "Smart Search | ROOMA", description: "Find sample student rooms using your own words." };
export default function SmartSearchPage() { return <><Navbar/><main id="main-content" style={{background:"#FAF7F2"}}><SmartSearchExplorer/></main><Footer/></>; }

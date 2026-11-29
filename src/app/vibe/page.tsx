import type { Metadata } from "next";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import VibeExplorer from "@/components/discovery/VibeExplorer";
export const metadata: Metadata = { title: "Find My Vibe | ROOMA", description: "Explore sample student rooms through your lifestyle preferences." };
export default function VibePage(){return <><Navbar/><main id="main-content" style={{background:"#FAF7F2"}}><VibeExplorer/></main><Footer/></>}

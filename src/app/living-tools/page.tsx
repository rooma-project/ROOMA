import type { Metadata } from "next";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import LivingTools from "@/components/ui/LivingTools";
export const metadata: Metadata = { title: "Home planning | ROOMA", description: "Plan student housing costs and prepare for moving in." };
export default function LivingToolsPage(){return <><Navbar/><LivingTools/><Footer/></>;}

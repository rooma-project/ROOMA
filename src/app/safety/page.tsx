import type {Metadata} from "next";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import SafetyExperience from "@/components/ui/TrustPanels";
export const metadata:Metadata={title:"Safety center | ROOMA",description:"Safety guidance and local report drafts."};
export default function SafetyPage(){return <><Navbar/><SafetyExperience/><Footer/></>;}

import type { Metadata } from "next";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import CitiesExperience from "@/components/ui/CitiesExperience";
export const metadata: Metadata = {title:"Choose your region | ROOMA", description:"Choose where you want to discover student housing and roommates."};
export default function CitiesPage() {
  return <><Navbar/><CitiesExperience/><Footer/></>;
}

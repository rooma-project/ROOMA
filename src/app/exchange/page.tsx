import type {Metadata} from "next";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import ExchangeExperience from "@/components/discovery/ExchangeExperience";
export const metadata:Metadata={title:"Exchange & Erasmus | ROOMA",description:"Plan your student stay abroad, estimate housing costs and compare stay dates."};
export default function ExchangePage(){return <><Navbar/><ExchangeExperience/><Footer/></>;}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import RoommateDetail from "@/components/roommates/RoommateDetail";
import { getDemoRoommates } from "@/lib/supabase/demoData";

export const metadata: Metadata = {
  title: "Roommate Profile | ROOMA",
  description: "Compare student lifestyle preferences in Istanbul.",
};

// Next.js 16 Cache Components: resolve route params before rendering.
export const instant = false;

export default async function RoommateDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const roommates = await getDemoRoommates();
  const roommate = roommates.find((person) => String(person.id) === id);
  if (!roommate) notFound();
  return (
    <>
      <Navbar />
      <main><RoommateDetail roommate={roommate} /></main>
      <Footer />
    </>
  );
}


import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import RoommateDetail from "@/components/roommates/RoommateDetail";

export const metadata: Metadata = {
  title: "Roommate Profile | ROOMA",
  description: "Compare student lifestyle preferences.",
};

export const instant = false;

export default async function RoommateDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (!uuidPattern.test(id)) {
    notFound();
  }

  return (
    <>
      <Navbar />

      <main>
        <RoommateDetail roommateId={id} />
      </main>

      <Footer />
    </>
  );
}

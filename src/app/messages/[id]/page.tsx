
import type { Metadata } from "next";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import MessageCenter from "@/components/messages/MessageCenter";

export const metadata: Metadata = {
  title: "Conversation | ROOMA",
};

export const instant = false;

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <>
      <Navbar />

      <main>
        <MessageCenter selectedId={id} />
      </main>

      <Footer />
    </>
  );
}

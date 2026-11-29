
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";

import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import RoomDetailExperience from "@/components/rooms/RoomDetailExperience";
import { rooms } from "@/data/rooms";
import { getPublishedRooms } from "@/lib/supabase/rooms";

export const instant = false;

export function generateStaticParams() {
  return rooms.map((room) => ({ id: String(room.id) }));
}

export default async function RoomDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Eski örnek ilanların mevcut detay tasarımını koruyoruz.
  const sample = rooms.find((item) => String(item.id) === id);

  if (sample) {
    const demoRoom = {
      ...sample,
      image: `/images/room-${sample.id}.jpeg`,
    };

    return (
      <>
        <Navbar />
        <RoomDetailExperience
          room={demoRoom}
          allRooms={rooms.map((room) => ({
            ...room,
            image: `/images/room-${room.id}.jpeg`,
          }))}
        />
        <Footer />
      </>
    );
  }

  // UUID'li yeni ilanları Supabase'den getiriyoruz.
  const listings = await getPublishedRooms();
  const room = listings.find((item) => item.id === id);

  if (!room) notFound();

  const formatMoney = (value: number) =>
    new Intl.NumberFormat("tr-TR", {
      style: "currency",
      currency: room.currency,
      maximumFractionDigits: 0,
    }).format(value);

  return (
    <>
      <Navbar />

      <main className="min-h-screen bg-[#FAF7F2] px-4 py-10 text-[#202820] sm:px-8">
        <div className="mx-auto max-w-[1200px]">
          <Link
            href="/rooms"
            className="mb-7 inline-block text-sm font-semibold hover:underline"
          >
            ← Tüm ilanlar
          </Link>

          <div className="grid items-start gap-8 lg:grid-cols-[1.6fr_1fr]">
            <div className="min-w-0">
              <p className="mb-2 text-sm text-[#666E61]">
                {room.location}
              </p>

              <h1 className="mb-6 break-words text-4xl font-bold tracking-tight">
                {room.title}
              </h1>

              <div className="overflow-hidden rounded-[26px] bg-[#E8EAE0]">
                {room.imageUrl ? (
                  <Image
                    src={room.imageUrl}
                    alt={room.title}
                    width={1000}
                    height={750}
                    sizes="(max-width: 1024px) 100vw, 65vw"
                    unoptimized
                    className="aspect-[4/3] w-full object-cover"
                  />
                ) : (
                  <div className="grid aspect-[4/3] place-items-center">
                    Fotoğraf bulunamadı
                  </div>
                )}
              </div>

              <section className="mt-8">
                <h2 className="mb-3 text-2xl font-bold">
                  İlan açıklaması
                </h2>

                <p className="whitespace-pre-wrap leading-7 text-[#424C3F]">
                  {room.description}
                </p>
              </section>

              <section className="mt-8">
                <h2 className="mb-3 text-2xl font-bold">
                  Özellikler
                </h2>

                <div className="mb-4 flex flex-wrap gap-2">
                  <span className="rounded-full bg-white px-4 py-2">
                    {room.size} m²
                  </span>
                  <span className="rounded-full bg-white px-4 py-2">
                    {room.furnished ? "Eşyalı" : "Eşyasız"}
                  </span>
                </div>

                <ul className="grid gap-3 sm:grid-cols-2">
                  {room.amenities.map((item) => (
                    <li
                      key={item}
                      className="rounded-xl bg-white p-4"
                    >
                      ✓ {item}
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            <aside className="rounded-[26px] border border-[#D5D8CB] bg-white p-6 lg:sticky lg:top-6">
              <p className="text-sm text-[#666E61]">
                Aylık kira
              </p>

              <p className="mt-1 text-3xl font-bold">
                {formatMoney(room.rent)}
              </p>

              <div className="mt-6 grid gap-4 border-t border-[#D5D8CB] pt-5">
                <div className="flex justify-between gap-3">
                  <span>Faturalar</span>
                  <strong>{formatMoney(room.utilities)}</strong>
                </div>

                <div className="flex justify-between gap-3">
                  <span>Depozito</span>
                  <strong>{formatMoney(room.deposit)}</strong>
                </div>

                <div className="flex justify-between gap-3 border-t border-[#D5D8CB] pt-4">
                  <span>Aylık toplam</span>
                  <strong>
                    {formatMoney(room.rent + room.utilities)}
                  </strong>
                </div>
              </div>

              <p className="mt-6 text-sm text-[#666E61]">
                İlan sahibiyle mesajlaşma özelliğini
                sonraki aşamada bağlayacağız.
              </p>
            </aside>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}

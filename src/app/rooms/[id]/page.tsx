
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";

import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";

import RoomDetailExperience from "@/components/rooms/RoomDetailExperience";
import CloudViewingPanel from "@/components/rooms/CloudViewingPanel";
import CloudRentalPanel from "@/components/rooms/CloudRentalPanel";
import ContactHostButton from "@/components/rooms/ContactHostButton";

import { rooms } from "@/data/rooms";
import { getPublishedRooms } from "@/lib/supabase/rooms";

export const instant = false;
export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return rooms.map((room) => ({
    id: String(room.id),
  }));
}

export default async function RoomDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // ==========================================
  // 1. DEMO İLANLARI KORU
  // ==========================================

  const sample = rooms.find(
    (item) => String(item.id) === id
  );

  if (sample) {
    return (
      <>
        <Navbar />

        <RoomDetailExperience
          room={sample}
          allRooms={rooms}
        />

        <Footer />
      </>
    );
  }

  // ==========================================
  // 2. GERÇEK SUPABASE İLANLARI
  // ==========================================

  const listings = await getPublishedRooms();

  const room = listings.find(
    (item) => item.id === id
  );

  if (!room) {
    notFound();
  }

  // Supabase demo ilan UUID'lerini
  // orijinal frontend ilanlarıyla eşleştir.

  const demoMatch = room.isDemo
    ? rooms.find(
        (item) =>
          room.id ===
          `b8f0dc11-0000-4000-8000-${String(item.id).padStart(12, "0")}`
      )
    : undefined;

  if (demoMatch) {
    return (
      <>
        <Navbar />

        <RoomDetailExperience
          room={demoMatch}
          allRooms={rooms}
        />

        <Footer />
      </>
    );
  }

  // ==========================================
  // 3. FİYAT FORMATLAMA
  // ==========================================

  const formatMoney = (value: number) =>
    new Intl.NumberFormat("tr-TR", {
      style: "currency",
      currency: room.currency,
      maximumFractionDigits: 2,
    }).format(value);

  const monthlyTotal =
    room.rent + room.utilities;

  // ==========================================
  // 4. GERÇEK İLAN DETAY SAYFASI
  // ==========================================

  return (
    <>
      <Navbar />

      <main className="min-h-screen bg-[var(--rooma-canvas)] px-4 py-10 text-[var(--rooma-ink)] sm:px-8">
        <div className="mx-auto max-w-[1200px]">
          <Link
            href="/rooms"
            className="mb-7 inline-block text-sm font-semibold hover:underline"
          >
            ← Tüm ilanlar
          </Link>

          <div className="grid items-start gap-8 lg:grid-cols-[1.6fr_1fr]">
            <div className="min-w-0">

              {/* İlan başlığı */}

              <p
                className="mb-2 text-sm text-[var(--rooma-muted)]"
                dir="auto"
              >
                {room.location}
              </p>

              <h1
                className="mb-6 break-words text-3xl font-bold tracking-tight sm:text-4xl"
                dir="auto"
              >
                {room.title}
              </h1>

              {/* İlan fotoğrafı */}

              <div className="overflow-hidden rounded-[26px] bg-[var(--rooma-raised)]">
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

              {/* İlan açıklaması */}

              <section className="mt-8">
                <h2 className="mb-3 text-2xl font-bold">
                  İlan açıklaması
                </h2>

                <p
                  className="whitespace-pre-wrap break-words leading-7"
                  dir="auto"
                >
                  {room.description}
                </p>
              </section>

              {/* İlan özellikleri */}

              <section className="mt-8">
                <h2 className="mb-3 text-2xl font-bold">
                  Özellikler
                </h2>

                <div className="mb-4 flex flex-wrap gap-2">
                  <span className="rounded-full border border-[var(--rooma-line)] bg-[var(--rooma-surface)] px-4 py-2">
                    {room.size} m²
                  </span>

                  <span className="rounded-full border border-[var(--rooma-line)] bg-[var(--rooma-surface)] px-4 py-2">
                    {room.furnished
                      ? "Eşyalı"
                      : "Eşyasız"}
                  </span>

                  <span className="rounded-full border border-[var(--rooma-line)] bg-[var(--rooma-surface)] px-4 py-2">
                    {room.city}
                  </span>
                </div>

                {room.amenities.length > 0 ? (
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {room.amenities.map((item, index) => (
                      <li
                        key={`${item}:${index}`}
                        className="rounded-xl border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-4"
                      >
                        ✓ {item}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-[var(--rooma-muted)]">
                    Ek özellik belirtilmemiş.
                  </p>
                )}
              </section>
            </div>

            {/* =================================
                5. KİRA VE MALİYET BİLGİLERİ
                ================================= */}

            <aside className="min-w-0 rounded-[26px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-5 sm:p-6">
              <p className="text-sm text-[var(--rooma-muted)]">
                Aylık kira
              </p>

              <p className="mt-1 break-words text-3xl font-bold">
                <bdi>{formatMoney(room.rent)}</bdi>
              </p>

              <div className="mt-6 grid gap-4 border-t border-[var(--rooma-line)] pt-5">
                <div className="flex justify-between gap-3">
                  <span>Faturalar</span>

                  <strong>
                    <bdi>
                      {formatMoney(room.utilities)}
                    </bdi>
                  </strong>
                </div>

                <div className="flex justify-between gap-3">
                  <span>Depozito</span>

                  <strong>
                    <bdi>
                      {formatMoney(room.deposit)}
                    </bdi>
                  </strong>
                </div>

                <div className="flex justify-between gap-3 border-t border-[var(--rooma-line)] pt-4">
                  <span>Aylık toplam</span>

                  <strong>
                    <bdi>
                      {formatMoney(monthlyTotal)}
                    </bdi>
                  </strong>
                </div>
              </div>

              {/* =================================
                  6. GERÇEK İLAN İŞLEMLERİ
                  ================================= */}

              {room.isDemo ? (
                <p className="mt-6 text-sm text-[var(--rooma-muted)]">
                  Bu örnek ilan gerçek kiralama
                  başvurusu veya randevu talebi
                  kabul etmez.
                </p>
              ) : (
                <>
                <div className="mt-6">
                  <ContactHostButton roomId={room.id} />
                </div>
                  {/* Kiralama sistemi */}

                  <div
                    id="rental"
                    className="mt-7 scroll-mt-24 border-t border-[var(--rooma-line)] pt-6"
                  >
                    <CloudRentalPanel
                      key={`rental:${room.id}`}
                      roomId={room.id}
                    />
                  </div>

                  {/* Görüntüleme randevusu */}

                  <div
                    id="viewing"
                    className="mt-7 scroll-mt-24 border-t border-[var(--rooma-line)] pt-6"
                  >
                    <CloudViewingPanel
                      key={`viewing:${room.id}`}
                      roomId={room.id}
                    />
                  </div>

                  {/* Başvuru yönetim bağlantıları */}

                  <div className="mt-7 grid gap-3 border-t border-[var(--rooma-line)] pt-6">
                    <Link
                      href="/dashboard#rental-requests"
                      className="rounded-xl border border-[var(--rooma-line)] px-4 py-3 text-center text-sm font-semibold hover:bg-[var(--rooma-raised)]"
                    >
                      Kiralama başvurularım
                    </Link>

                    <Link
                      href="/dashboard#viewing-requests"
                      className="rounded-xl border border-[var(--rooma-line)] px-4 py-3 text-center text-sm font-semibold hover:bg-[var(--rooma-raised)]"
                    >
                      Görüntüleme randevularım
                    </Link>
                  </div>
                </>
              )}

              {/* Bilgilendirme */}

              <p className="mt-6 text-sm leading-6 text-[var(--rooma-muted)]">
                ROOMA üzerinden gönderilen
                kiralama başvuruları ve görüntüleme
                randevuları ödeme, para transferi
                veya hukuki kira sözleşmesi oluşturmaz.
              </p>
            </aside>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}

'use client';
import { useEffect, useState } from 'react';
import { localizeRoomTitle, localizedNumber, localizedPrice } from '@/lib/sampleContentCopy';
import Link from 'next/link';
import Image from 'next/image';
import type { Room } from '@/data/rooms';
import { useLanguage } from '@/lib/useLanguage';
import { collectionCopy } from '@/lib/collectionCopy';
import { listingCopy } from '@/lib/listingCopy';
import { formatPrice } from '@/lib/formatPrice';
import { supabase } from '@/lib/supabase/client';
import { getEditableRoomListing, type EditableRoomListing } from '@/lib/supabase/roomListings';
import ListingIcon from '@/components/ui/ListingIcon';
import CreateRoomForm from '@/components/rooms/CreateRoomForm';

type Props = { room: Room; roomId?: never } | { room?: never; roomId: string };
type LoadState = { roomId: string; listing: EditableRoomListing | null; error: string | null; loading: boolean };

export default function EditRoomExperience({ room, roomId }: Props) {
  const { locale, dir, t } = useLanguage();
  const c = collectionCopy(locale);
  const l = listingCopy[locale];
  const tr = locale === 'tr';
  const [state, setState] = useState<LoadState | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!roomId) return;
    let active = true;
    let generation = 0;
    let known = false;
    let owner: string | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const userId = session?.user.id ?? null;
      if (known && owner === userId) return;
      known = true;
      owner = userId;
      const request = ++generation;
      clearTimeout(timer);
      setState({ roomId, listing: null, loading: Boolean(userId), error: userId ? null : 'auth' });
      if (!userId) return;
      timer = setTimeout(() => {
        void getEditableRoomListing(roomId, userId).then(listing => {
          if (active && request === generation) setState({ roomId, listing, loading: false, error: null });
        }).catch(error => {
          if (active && request === generation) setState({ roomId, listing: null, loading: false, error: error instanceof Error ? error.message : 'load' });
        });
      }, 0);
    });
    return () => {
      active = false;
      generation++;
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, [roomId, retry]);

  const current = state?.roomId === roomId ? state : null;
  const listing = roomId ? current?.listing : null;
  const draft = listing?.draft;
  const title = room ? localizeRoomTitle(locale, room) : draft?.title ?? '';
  const image = room?.image ?? listing?.photos[0]?.url;
  const location = room?.location ?? [draft?.neighbourhood, draft?.city].filter(Boolean).join(', ');

  return <section dir={dir} lang={locale} className="space-y-5 text-[#202820]">
    <div className="flex flex-wrap gap-3">
      <Link href="/dashboard" className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-[#D5D8CB] bg-white px-4 py-2 text-sm font-semibold"><ListingIcon name="back"/>{t('dashboard')}</Link>
      {(room || listing?.status === 'published') && <Link href={`/rooms/${room?.id ?? listing?.id}`} className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-[#D5D8CB] bg-white px-4 py-2 text-sm font-semibold"><ListingIcon name="view"/>{l.view}</Link>}
    </div>
    {!room && (!listing || !draft) ? <div className="rounded-[14px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-5 sm:p-8">
      {!current || current.loading ? <p role="status">{tr ? 'İlan yükleniyor...' : 'Loading listing...'}</p> : <>
        <p role="alert">{current.error === 'auth' ? (tr ? 'İlan düzenlemek için giriş yapmalısın.' : 'Sign in to edit your listing.') : (tr ? 'İlan yüklenemedi veya düzenleme yetkin yok.' : 'Unable to load listing or access denied.')}</p>
        <button type="button" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-[#D5D8CB] bg-white px-4 py-2 text-sm font-semibold" onClick={() => {setState(null); setRetry(n => n + 1);}}>{tr ? 'Tekrar dene' : 'Try again'}</button>
      </>}
    </div> : <>
      <header className="rounded-[14px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-5 sm:p-8">
        <div className="grid items-center gap-5 sm:grid-cols-[180px_1fr]">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[12px]">{image ? <Image src={image} alt={title} fill unoptimized={Boolean(listing)} sizes="(max-width:640px) 100vw, 180px" className="object-cover"/> : <span>{tr ? 'Fotoğraf bulunamadı' : 'No photo available'}</span>}</div>
          <div className="min-w-0">
            <p className="text-xs font-bold">{room ? `${c.original} · ${t('sampleListing')}` : c.original}</p>
            <h1 className="mt-2 break-words text-3xl font-bold sm:text-4xl" dir="auto">{title}</h1>
            <p dir="auto" className="mt-2 text-sm">{location}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="rounded-full bg-[var(--rooma-raised)] px-3 py-2 text-sm font-bold"><bdi>{room ? localizedPrice(locale, room.price) : formatPrice(Number(draft?.rent), { locale, currency: draft?.currency })}</bdi> {t('monthRent')}</span>
              <span className="rounded-full bg-[var(--rooma-raised)] px-3 py-2 text-sm"><bdi>{localizedNumber(locale, room?.size ?? Number(draft?.size))} m²</bdi></span>
              <span className="rounded-full bg-[var(--rooma-raised)] px-3 py-2 text-sm">{t((room ? room.furnished : draft?.furnished === 'yes') ? 'furnished' : 'unfurnished')}</span>
            </div>
          </div>
        </div>
        <p className="mt-4 text-sm">{room ? c.editIntro : tr ? 'Mevcut ilan bilgilerini aşağıdaki formdan düzenleyebilirsin.' : 'Edit your existing listing using the form below.'}</p>
      </header>
      <div className="flex items-start gap-3 rounded-[12px] border border-[#D5D8CB] bg-white p-4 text-sm"><ListingIcon name="info"/><p>{room ? c.editNotice : tr ? 'Değişiklikler mevcut ilanına kaydedilir. İlan kimliği ve yayın durumu korunur.' : 'Changes are saved to your existing listing. Its ID and publication status are preserved.'}</p></div>
      {room ? <CreateRoomForm key={room.id} initialRoom={room}/> : listing ? <CreateRoomForm key={`${listing.id}:${listing.ownerId}:${listing.updatedAt}`} editableListing={listing}/> : null}
    </>}
  </section>;
}

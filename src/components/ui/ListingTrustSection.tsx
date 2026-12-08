
"use client";

import {
  RoomReviews,
  ReportPanel,
  VerificationPanel,
} from "@/components/ui/TrustPanels";

import {
  CloudReportPanel,
  CloudVerificationPanel,
  CloudSafetyTips,
} from "@/components/ui/CloudTrustPanels";

import {
  CloudRoomReviews,
} from "@/components/ui/CloudReviewPanel";

type Props = {
  roomId: string | number;
  title: string;
  hostId?: string | null;
  isDemo?: boolean;
  demoId?: number;
};

const demoRooms: Record<string, number> = {
  "b8f0dc11-0000-4000-8000-000000000001": 1,
  "b8f0dc11-0000-4000-8000-000000000002": 2,
  "b8f0dc11-0000-4000-8000-000000000003": 3,
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function ListingTrustSection({
  roomId,
  title,
  hostId,
  isDemo = false,
  demoId,
}: Props) {
  const id = String(roomId);

  const normalizedId = id.toLowerCase();

  const localId =
    demoId ??
    demoRooms[normalizedId] ??
    (
      /^\d+$/.test(id)
        ? Number(id)
        : undefined
    );

  const localMode =
    isDemo ||
    localId !== undefined;

  // Demo ilanlar orijinal yerel
  // güvenlik sistemini kullanmaya devam eder.

  if (localMode) {
    if (
      localId === undefined ||
      !Number.isSafeInteger(localId) ||
      localId < 0
    ) {
      return <CloudSafetyTips />;
    }

    return (
      <section className="r21-section grid min-w-0 gap-4">
        <RoomReviews
          key={`reviews:${localId}`}
          id={localId}
        />

        <VerificationPanel
          kinds={["listing", "stay"]}
        />

        <ReportPanel
          key={`report:${localId}`}
          target={`/rooms/${localId}`}
        />
      </section>
    );
  }

  // Geçersiz ilan kimliğiyle
  // Supabase işlemi gerçekleştirilmez.

  if (!uuidPattern.test(id)) {
    return <CloudSafetyTips />;
  }

  const validHostId =
    hostId &&
    uuidPattern.test(hostId)
      ? hostId.toLowerCase()
      : undefined;

  // Gerçek ilanlar Supabase
  // güvenlik sistemini kullanır.

  return (
    <section
      id="listing-trust"
      className="r21-section grid min-w-0 scroll-mt-24 gap-4"
    >
      <CloudVerificationPanel
        key={`verification:${normalizedId}`}
        roomId={normalizedId}
      />

      <CloudRoomReviews
        key={`reviews:${normalizedId}`}
        roomId={normalizedId}
        hostId={validHostId}
      />

      <CloudReportPanel
        key={`report:${normalizedId}`}
        target={{
          kind: "room",
          roomId: normalizedId,
        }}
        label={title}
      />

      <CloudSafetyTips />
    </section>
  );
}

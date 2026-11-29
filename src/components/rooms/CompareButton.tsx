
"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/useLanguage";
import {
  useCompare,
  type CompareRoomId,
} from "@/lib/useCompare";
import { MAX_COMPARE_ROOMS } from "@/lib/roomComparison";
import { toast } from "@/lib/toast";

export default function CompareButton({
  roomId,
  className = "",
}: {
  roomId: CompareRoomId;
  className?: string;
}) {
  const { t } = useLanguage();

  const {
    compareIds,
    toggle,
    loading,
    busy,
  } = useCompare();

  const selected = compareIds.includes(roomId);

  async function change() {
    if (loading || busy) return;

    const result = await toggle(roomId);

    if (result === "added") {
      toast.success(
        t("compareAdded"),
        t("compareAddedDesc")
      );
    } else if (result === "removed") {
      toast.info(t("compareRemoved"));
    } else if (result === "limit") {
      toast.info(
        t("compareFull"),
        t("compareFullDesc")
      );
    } else {
      toast.error(
        t("compareError"),
        t("storageError")
      );
    }
  }

  return (
    <div className={`grid gap-2 ${className}`}>
      <button
        type="button"
        aria-pressed={selected}
        disabled={loading || busy}
        onClick={() => {
          void change();
        }}
        className={`rooma-motion-press flex min-h-11 w-full items-center justify-center gap-2 rounded-full border px-4 py-2.5 text-center text-sm font-semibold transition-colors motion-reduce:transition-none disabled:opacity-60 ${
          selected
            ? "border-[#202820] bg-[#DCD6FA] text-[#202820]"
            : "border-[#D5D8CB] bg-white text-[#202820] hover:bg-[#FAF7F2]"
        }`}
      >
        <svg
          aria-hidden="true"
          width="19"
          height="19"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {selected ? (
            <path d="m5 12 4 4L19 6" />
          ) : (
            <>
              <rect
                x="3"
                y="5"
                width="8"
                height="14"
                rx="2"
              />
              <rect
                x="13"
                y="5"
                width="8"
                height="14"
                rx="2"
              />
            </>
          )}
        </svg>

        {selected
          ? t("inCompare")
          : t("addCompare")}
      </button>

      {selected && (
        <Link
          href="/compare"
          className="text-center text-xs font-semibold text-[#527118] underline decoration-[#A4B582] underline-offset-4"
        >
          {t("viewCompare")} ({compareIds.length}/{MAX_COMPARE_ROOMS}) ↗
        </Link>
      )}
    </div>
  );
}

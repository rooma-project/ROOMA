
"use client";

import {
  useState,
  type FormEvent,
} from "react";

import Link from "next/link";

import DesignSelect from "@/components/ui/DesignSelect";
import DesignCalendar from "@/components/ui/DesignCalendar";
import DesignDateRange from "@/components/ui/DesignDateRange";
import RoomaIcon from "@/components/ui/RoomaIcon";

import { useLanguage } from "@/lib/useLanguage";
import { backupCopy } from "@/lib/backupCopy";
import { exchangeCopy } from "@/lib/exchangeCopy";
import { groupCopy } from "@/lib/groupCopy";
import { planningCopy } from "@/lib/planningCopy";

import {
  backupKinds,
  type BackupCandidate,
} from "@/lib/backupPlan";

import {
  parseAmount,
} from "@/lib/groupPlan";

import {
  type CalendarRange,
} from "@/lib/calendarDate";

import {
  type GroupLegacyArchive,
} from "@/lib/supabase/groups";

import {
  useBackupPlan,
} from "@/lib/useBackupPlan";

// ============================================
// 1. BİLEŞEN VERİ MODELİ
// ============================================

type Props = {
  groupId: string;
  archives?: GroupLegacyArchive[];
};

type Controller =
  ReturnType<typeof useBackupPlan>;

const emptyDates = (): CalendarRange => ({
  start: "",
  end: "",
});

function newCandidateId(): string {
  return Array.from(
    crypto.getRandomValues(
      new Uint8Array(16)
    ),
    (value) =>
      value.toString(16).padStart(2, "0")
  ).join("");
}

// ============================================
// 2. BACKUP PLAN BAĞLANTISI
// ============================================

export default function CloudBackupPanel({
  groupId,
  archives = [],
}: Props) {
  const state = useBackupPlan(groupId);

  const { locale } = useLanguage();

  const tr = locale === "tr";

  if (state.loading || state.mode === "loading") {
    return (
      <section
        className="ft-panel"
        aria-busy="true"
      >
        <p role="status">
          {tr
            ? "Backup Plan yükleniyor..."
            : "Loading Backup Plan..."}
        </p>
      </section>
    );
  }

  if (!state.authenticated) {
    return (
      <section className="ft-panel">
        <p>
          {tr
            ? "Grup planına erişmek için giriş yap."
            : "Sign in to access the group backup plan."}
        </p>

        <Link
          href="/login"
          className="ft-button"
        >
          {tr ? "Giriş yap" : "Sign in"}
        </Link>
      </section>
    );
  }

  if (!state.group || !state.plan) {
    return (
      <section className="ft-panel">
        <p role="alert">
          {state.error ??
            (
              tr
                ? "Backup Plan yüklenemedi."
                : "Unable to load Backup Plan."
            )}
        </p>

        <button
          type="button"
          className="ft-button"
          disabled={state.busy}
          onClick={() => {
            void state.refresh();
          }}
        >
          {tr ? "Tekrar dene" : "Try again"}
        </button>
      </section>
    );
  }

  return (
    <BackupWorkspace
      key={`${state.userId}:${groupId}`}
      state={state}
      archives={archives}
    />
  );
}

// ============================================
// 3. BACKUP PLAN ÇALIŞMA ALANI
// ============================================

function BackupWorkspace({
  state,
  archives,
}: {
  state: Controller;
  archives: GroupLegacyArchive[];
}) {
  const { locale, t } = useLanguage();

  const c = backupCopy(locale);
  const g = groupCopy[locale];
  const e = exchangeCopy[locale];
  const p = planningCopy[locale];

  const tr = locale === "tr";

  const group = state.group!;
  const plan = state.plan!;

  const impact = state.impact;

  const [name, setName] =
    useState("");

  const [budget, setBudget] =
    useState("");

  const [candidateDates, setCandidateDates] =
    useState<CalendarRange>(emptyDates);

  const [editingCandidateId, setEditingCandidateId] =
    useState<string | null>(null);

  const [notice, setNotice] =
    useState("");

  const [archiveId, setArchiveId] =
    useState("");

  const [mappedMemberId, setMappedMemberId] =
    useState("");

  const [confirmImport, setConfirmImport] =
    useState(false);

  const [replaceExisting, setReplaceExisting] =
    useState(false);

  const [adaptDates, setAdaptDates] =
    useState<CalendarRange>({
      ...group.dates,
    });

  const [adaptMemberId, setAdaptMemberId] =
    useState("");

  const [alternativesSearched, setAlternativesSearched] =
    useState(false);

  const locked =
    !state.canEdit;

  const isDeparture =
    plan.kind === "departure" ||
    plan.kind === "takeover";

  function money(
    value: number | null,
    currency = group.currency
  ) {
    if (value === null) {
      return "—";
    }

    try {
      return new Intl.NumberFormat(
        locale,
        {
          style: "currency",
          currency,
          currencyDisplay: "code",
          maximumFractionDigits: 2,
        }
      ).format(value);
    } catch {
      return `${value} ${currency}`;
    }
  }

  function formatDate(value: string) {
    const date =
      new Date(`${value}T00:00:00Z`);

    if (!Number.isFinite(date.getTime())) {
      return "—";
    }

    return new Intl.DateTimeFormat(
      locale,
      {
        dateStyle: "medium",
        calendar: "gregory",
        timeZone: "UTC",
      }
    ).format(date);
  }

  function formatTimestamp(value: string) {
    const date = new Date(value);

    if (!Number.isFinite(date.getTime())) {
      return "—";
    }

    return new Intl.DateTimeFormat(
      locale,
      {
        dateStyle: "medium",
        timeStyle: "short",
      }
    ).format(date);
  }

  function confirm(message: string) {
    return window.confirm(message);
  }

  // ==========================================
  // 4. ADAY FORMUNU TEMİZLE
  // ==========================================

  function clearCandidateForm() {
    setName("");
    setBudget("");
    setCandidateDates(emptyDates());
    setEditingCandidateId(null);
  }

  // ==========================================
  // 5. ADAY EKLE VEYA DÜZENLE
  // ==========================================

  function submitCandidate(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (locked || !state.valid) {
      return;
    }

    const amount = parseAmount(budget);

    if (
      amount === null ||
      !name.trim()
    ) {
      setNotice(g[20]);
      return;
    }

    const candidate: BackupCandidate = {
      id:
        editingCandidateId ??
        newCandidateId(),

      name: name.trim(),

      budget: amount,

      dates: {
        ...candidateDates,
      },
    };

    const success =
      editingCandidateId

        ? state.updateCandidate(
            editingCandidateId,
            candidate
          )

        : state.addCandidate(
            candidate
          );

    if (!success) {
      setNotice(g[20]);
      return;
    }

    clearCandidateForm();

    setAlternativesSearched(false);

    setNotice(
      tr
        ? "Aday taslağa eklendi. Kalıcı kayıt için planı kaydet."
        : "Candidate changes are in your draft. Save the plan to retain them."
    );
  }

  function editCandidate(
    candidate: BackupCandidate
  ) {
    if (locked) {
      return;
    }

    setEditingCandidateId(candidate.id);

    setName(candidate.name);

    setBudget(String(candidate.budget));

    setCandidateDates({
      ...candidate.dates,
    });

    setNotice("");
  }

  function removeCandidate(
    candidateId: string
  ) {
    if (locked) {
      return;
    }

    if (
      !confirm(
        tr
          ? "Bu aday aktif plandan kaldırılsın mı? Kayıtlı önceki sürüm korunacak."
          : "Remove this candidate from the active plan? The previously saved version will be retained."
      )
    ) {
      return;
    }

    const success =
      state.removeCandidate(
        candidateId,
        true
      );

    if (success) {
      if (
        editingCandidateId === candidateId
      ) {
        clearCandidateForm();
      }

      setAlternativesSearched(false);

      setNotice(
        tr
          ? "Aday taslaktan kaldırıldı. Değişiklikleri kaydet."
          : "Candidate removed from the draft. Save your changes."
      );
    }
  }

  // ==========================================
  // 6. BACKUP PLANINI KAYDET
  // ==========================================

  async function savePlan() {
    if (!state.canSave) {
      return;
    }

    setNotice("");

    const success =
      await state.savePlan();

    if (success) {
      setAlternativesSearched(false);

      setNotice(
        tr
          ? "Backup Plan grup hesabına kaydedildi."
          : "Backup Plan saved to the group workspace."
      );
    }
  }

  // ==========================================
  // 7. TASLAĞI İPTAL ET
  // ==========================================

  function discardDraft() {
    if (
      !confirm(
        tr
          ? "Kaydedilmemiş plan değişiklikleri iptal edilsin mi?"
          : "Discard unsaved plan changes?"
      )
    ) {
      return;
    }

    if (state.discardDraft(true)) {
      clearCandidateForm();

      setAlternativesSearched(false);

      setNotice(
        tr
          ? "Taslak iptal edildi. Kayıtlı plan değişmedi."
          : "Draft discarded. The saved plan was not changed."
      );
    }
  }

  // ==========================================
  // 8. BACKUP PLANINI SIFIRLA
  // ==========================================

  async function resetPlan() {
    if (locked) {
      return;
    }

    if (
      !confirm(
        tr
          ? "Aktif Backup Plan sıfırlanacak. Kayıtlı önceki sürüm geçmişte korunacak. Kaydedilmemiş taslak iptal edilecek. Onaylıyor musun?"
          : "The active Backup Plan will be reset. The previous saved version will be retained in history. Unsaved changes will be discarded. Continue?"
      )
    ) {
      return;
    }

    const success =
      await state.resetPlan(
        true,
        true
      );

    if (success) {
      clearCandidateForm();
      setAlternativesSearched(false);

      setNotice(
        tr
          ? "Plan sıfırlandı. Önceki kayıtlı sürüm korundu."
          : "Plan reset. The previous saved version was retained."
      );
    }
  }

  // ==========================================
  // 9. PLAN GEÇMİŞİNDEN GERİ YÜKLE
  // ==========================================

  async function restoreHistory(
    historyId: string
  ) {
    if (locked) {
      return;
    }

    if (
      !confirm(
        tr
          ? "Bu eski sürüm aktif plan olarak geri yüklensin mi? Mevcut kayıtlı plan yedeklenecek ve kaydedilmemiş değişiklikler iptal edilecek."
          : "Restore this version as the active plan? The current saved version will be backed up and unsaved changes discarded."
      )
    ) {
      return;
    }

    const success =
      await state.restoreHistory(
        historyId,
        true,
        true
      );

    if (success) {
      clearCandidateForm();

      setAlternativesSearched(false);

      setNotice(
        tr
          ? "Önceki plan sürümü geri yüklendi."
          : "Previous plan version restored."
      );
    }
  }

  // ==========================================
  // 10. GRUP BAĞLAMI DEĞİŞTİĞİNDE UYARLA
  // ==========================================

  function adaptPlan() {
    if (locked) {
      return;
    }

    if (
      !confirm(
        tr
          ? "Eski plan mevcut grup bilgilerine uyarlansın mı? Kaydettiğinde önceki sürüm korunacak."
          : "Adapt the previous plan to the current group settings? The old version will be retained when saved."
      )
    ) {
      return;
    }

    const success =
      state.adaptToCurrentGroup(
        adaptDates,
        adaptMemberId,
        true
      );

    if (success) {
      setNotice(
        tr
          ? "Plan yeni grup bilgilerine uyarlandı. Kontrol edip kaydet."
          : "Plan adapted to current group settings. Review and save it."
      );
    }
  }

  // ==========================================
  // 11. ESKİ BACKUP PLANINI ÖNİZLE
  // ==========================================

  async function previewArchive() {
    if (
      !archiveId ||
      locked ||
      state.hasDraft
    ) {
      return;
    }

    setConfirmImport(false);
    setReplaceExisting(false);
    setMappedMemberId("");
    setNotice("");

    state.clearLegacyPreview();

    await state.previewLegacy(
      archiveId
    );
  }

  // ==========================================
  // 12. ESKİ BACKUP PLANINI AKTAR
  // ==========================================

  async function importArchive() {
    const preview =
      state.legacyPreview;

    if (
      !preview ||
      !state.userId ||
      !confirmImport ||
      locked ||
      state.hasDraft ||
      preview.archiveId !== archiveId
    ) {
      return;
    }

    if (
      state.saved &&
      !replaceExisting
    ) {
      return;
    }

    if (
      preview.requiresMemberMapping &&
      !mappedMemberId
    ) {
      return;
    }

    const success =
      await state.importLegacy({
        archiveId:
          preview.archiveId,

        confirmed: true,

        replaceExisting,

        mappedMemberId:
          mappedMemberId || undefined,

        confirmedUserId:
          state.userId,

        confirmedGroupId:
          group.id,
      });

    if (success) {
      setArchiveId("");
      setConfirmImport(false);
      setReplaceExisting(false);
      setMappedMemberId("");

      clearCandidateForm();

      setAlternativesSearched(false);

      setNotice(
        tr
          ? "Eski Backup Plan aktarıldı. Orijinal arşiv korunuyor."
          : "Previous Backup Plan imported. The original archive is retained."
      );
    }
  }

  // ==========================================
  // 13. VERİLERİ YENİDEN YÜKLE
  // ==========================================

  async function refresh() {
    if (
      state.hasDraft &&
      !confirm(
        tr
          ? "Kaydedilmemiş taslak iptal edilsin ve güncel plan yüklensin mi?"
          : "Discard the unsaved draft and reload the current plan?"
      )
    ) {
      return;
    }

    const success =
      await state.refresh(
        state.hasDraft
      );

    if (success) {
      clearCandidateForm();

      setConfirmImport(false);
      setReplaceExisting(false);
      setMappedMemberId("");
      setAlternativesSearched(false);
      setNotice("");
    }
  }

  // ==========================================
  // 14. İŞLEM BİLDİRİMLERİ
  // ==========================================

  const notices: Record<string, string> = {
    saved: tr
      ? "Plan kaydedildi."
      : "Plan saved.",

    reset: tr
      ? "Plan sıfırlandı."
      : "Plan reset.",

    restored: tr
      ? "Önceki plan geri yüklendi."
      : "Previous plan restored.",

    legacy_imported: tr
      ? "Eski plan aktarıldı."
      : "Previous plan imported.",

    legacy_preview_ready: tr
      ? "Eski plan önizlemeye hazır."
      : "Previous plan is ready to preview.",

    invalid_candidate: g[20],

    unsaved_changes: tr
      ? "Kaydedilmemiş değişikliklerin var."
      : "You have unsaved changes.",

    refreshed: tr
      ? "Plan güncellendi."
      : "Plan refreshed.",
  };

  const visibleNotice =
    notice ||
    (
      state.notice
        ? notices[state.notice] ?? ""
        : ""
    );

  const preview =
    state.legacyPreview;

  const previewCompatible =
    Boolean(
      preview &&
      preview.context.city
        .trim()
        .toLocaleLowerCase("tr-TR") ===
      group.city
        .trim()
        .toLocaleLowerCase("tr-TR") &&
      preview.context.currency === group.currency &&
      preview.context.dates.start === group.dates.start &&
      preview.context.dates.end === group.dates.end
    );

  // ==========================================
  // 15. BACKUP PLAN ARAYÜZÜ
  // ==========================================

  return (
    <section
      className="ft-panel rb-root"
      aria-labelledby="rooma-cloud-backup-title"
      aria-busy={state.busy}
    >
      <style>{styles}</style>

      {/* Başlık */}

      <div className="rb-heading">
        <div>
          <h2 id="rooma-cloud-backup-title">
            <RoomaIcon name="home" />

            {c.title}
          </h2>

          <p className="ft-muted">
            {tr
              ? "Grubunu değiştirmeden alternatif konaklama senaryoları oluştur. Planların Supabase üzerinde grup hesabına bağlı olarak saklanır."
              : "Plan alternative accommodation scenarios without changing your group. Plans are saved in your shared workspace."}
          </p>
        </div>

        <span
          className="rb-context"
          dir="auto"
        >
          {group.city}

          {" · "}

          <bdi>{group.currency}</bdi>
        </span>
      </div>

      {/* Sürüm bilgisi */}

      <div className="rb-storage">
        <div>
          <strong>
            {tr
              ? "Grup planı"
              : "Shared plan"}

            {" · "}

            {state.revision > 0

              ? `${tr ? "Sürüm" : "Revision"} ${state.revision}`

              : tr
                ? "Henüz kaydedilmedi"
                : "Not saved yet"}
          </strong>

          {state.saved && (
            <p className="ft-muted">
              {tr
                ? "Son güncelleme"
                : "Last updated"}

              {": "}

              {formatTimestamp(
                state.saved.updatedAt
              )}
            </p>
          )}
        </div>

        <button
          type="button"
          className="ft-button"
          disabled={
            state.busy ||
            state.loading
          }
          onClick={() => {
            void refresh();
          }}
        >
          {tr ? "Yenile" : "Refresh"}
        </button>
      </div>

      {/* Yetki bilgisi */}

      {!state.isOwner && (
        <p className="ft-notice">
          <RoomaIcon name="info" />

          {tr
            ? "Bu planı görüntüleyebilirsin. Düzenleme yetkisi grup sahibine aittir."
            : "You can view this plan. Only the group owner can edit it."}
        </p>
      )}

      {state.archived && (
        <p className="ft-notice">
          <RoomaIcon name="info" />

          {tr
            ? "Grup arşivlenmiş. Backup Plan salt okunur durumdadır."
            : "This group is archived. Backup Plan is read-only."}
        </p>
      )}

      {/* Bağlantı hatası */}

      {state.error && (
        <div
          className="rb-error"
          role="alert"
        >
          <strong>
            {tr
              ? "İşlem tamamlanamadı."
              : "Operation could not be completed."}
          </strong>

          <p>{state.error}</p>

          <button
            type="button"
            className="ft-button"
            disabled={state.busy}
            onClick={() => {
              void refresh();
            }}
          >
            {tr
              ? "Güncel planı yeniden yükle"
              : "Reload current plan"}
          </button>

          {state.hasDraft && (
            <button
              type="button"
              className="ft-button"
              disabled={state.busy}
              onClick={state.clearError}
            >
              {tr
                ? "Taslağı koru ve hatayı kapat"
                : "Keep draft and dismiss error"}
            </button>
          )}
        </div>
      )}

      {/* ====================================
          DEĞİŞEN GRUP BAĞLAMI
          ==================================== */}

      {!state.contextMatches &&
        state.saved &&
        !state.hasDraft && (
          <div className="rb-card rb-warning">
            <h3>
              <RoomaIcon name="info" />

              {tr
                ? "Grup bilgileri değişmiş"
                : "Group settings changed"}
            </h3>

            <p>
              {tr
                ? "Kayıtlı alternatif plan önceki grup bilgilerine ait. Eski plan otomatik olarak silinmedi."
                : "The saved backup belongs to previous group settings. It has not been automatically deleted."}
            </p>

            <div className="rb-context-grid">
              <div>
                <small>
                  {tr ? "Önceki grup" : "Previous group"}
                </small>

                <strong>
                  {state.saved.context.name}
                </strong>

                <span>
                  {state.saved.context.city}

                  {" · "}

                  {state.saved.context.currency}
                </span>

                <small>
                  {formatDate(
                    state.saved.context.dates.start
                  )}

                  {" — "}

                  {formatDate(
                    state.saved.context.dates.end
                  )}
                </small>
              </div>

              <div>
                <small>
                  {tr ? "Mevcut grup" : "Current group"}
                </small>

                <strong>
                  {group.name}
                </strong>

                <span>
                  {group.city}

                  {" · "}

                  {group.currency}
                </span>

                <small>
                  {formatDate(group.dates.start)}

                  {" — "}

                  {formatDate(group.dates.end)}
                </small>
              </div>
            </div>

            {state.isOwner && !state.archived && (
              <fieldset
                className="rb-fields"
                disabled={locked}
              >
                {isDeparture && (
                  <>
                    <DesignSelect
                      label={c.member}
                      icon="location"
                      value={adaptMemberId}
                      options={[
                        {
                          value: "",
                          label: "—",
                        },

                        ...group.members.map(
                          (member) => ({
                            value: member.id,
                            label: member.name,
                          })
                        ),
                      ]}
                      onChange={setAdaptMemberId}
                    />

                    <DesignCalendar
                      label={e[8]}
                      value={adaptDates.start}
                      min={group.dates.start}
                      max={group.dates.end}
                      onChange={(start) =>
                        setAdaptDates({
                          start,
                          end: group.dates.end,
                        })
                      }
                    />
                  </>
                )}

                {plan.kind === "dates" && (
                  <DesignDateRange
                    startLabel={e[8]}
                    endLabel={e[9]}
                    value={adaptDates}
                    allowSameDay={false}
                    onChange={setAdaptDates}
                  />
                )}

                <button
                  type="button"
                  className="ft-primary"
                  disabled={
                    locked ||

                    (
                      isDeparture &&
                      !adaptMemberId
                    ) ||

                    (
                      state.saved.context.currency !==
                        group.currency &&

                      plan.candidates.length > 0
                    )
                  }
                  onClick={adaptPlan}
                >
                  {tr
                    ? "Planı mevcut gruba uyarla"
                    : "Adapt plan to current group"}
                </button>

                {state.saved.context.currency !==
                  group.currency &&
                  plan.candidates.length > 0 && (
                    <p className="ft-muted">
                      {tr
                        ? "Para birimi değiştiği için eski aday bütçeleri otomatik olarak aktarılamaz. Eski planı koruyarak yeni bir plan oluşturabilirsin."
                        : "Candidate budgets cannot be automatically reused after a currency change. You can reset the plan while retaining its previous version."}
                    </p>
                  )}
              </fieldset>
            )}
          </div>
        )}

      {/* ====================================
          SENARYO VE BÜTÇE ANALİZİ
          ==================================== */}

      <div className="rb-grid">

        {/* Senaryo seçimi */}

        <div className="rb-card">
          <fieldset
            className="rb-fields"
            disabled={
              locked ||
              !state.contextMatches
            }
          >
            <DesignSelect
              label={c.scenario}
              icon="location"
              value={plan.kind}
              options={backupKinds.map(
                (kind) => ({
                  value: kind,
                  label: c[kind],
                })
              )}
              onChange={(value) => {
                const kind =
                  backupKinds.find(
                    (item) => item === value
                  );

                if (kind) {
                  state.setKind(kind);
                  setAlternativesSearched(false);
                  setNotice("");
                }
              }}
            />

            {isDeparture && (
              <>
                <DesignSelect
                  label={c.member}
                  icon="location"
                  value={plan.memberId}
                  options={[
                    {
                      value: "",
                      label: "—",
                    },

                    ...group.members.map(
                      (member) => ({
                        value: member.id,
                        label: member.name,
                      })
                    ),
                  ]}
                  onChange={(value) => {
                    state.setMember(value);

                    setAlternativesSearched(false);
                  }}
                />

                <DesignCalendar
                  label={e[8]}
                  value={plan.dates.start}
                  min={group.dates.start}
                  max={group.dates.end}
                  onChange={(start) => {
                    state.setDates({
                      start,
                      end: group.dates.end,
                    });

                    setAlternativesSearched(false);
                  }}
                />
              </>
            )}

            {plan.kind === "dates" && (
              <DesignDateRange
                startLabel={e[8]}
                endLabel={e[9]}
                value={plan.dates}
                allowSameDay={false}
                onChange={(dates) => {
                  state.setDates(dates);

                  setAlternativesSearched(false);
                }}
              />
            )}
          </fieldset>

          <p className="rb-dates">
            <RoomaIcon
              name="calendar"
              size={18}
            />

            <bdi>
              {formatDate(plan.dates.start)}

              {" — "}

              {formatDate(plan.dates.end)}
            </bdi>
          </p>

          {!state.valid && (
            <p className="ft-muted">
              {tr
                ? "Senaryo bilgilerini ve tarihleri kontrol et."
                : "Review the scenario details and dates."}
            </p>
          )}

          {state.hasDraft && (
            <p className="rb-draft">
              {tr
                ? "Kaydedilmemiş plan taslağı"
                : "Unsaved plan draft"}
            </p>
          )}
        </div>

        {/* Orijinal bütçe hesaplamaları */}

        <div className="rb-card">
          <div className="rb-grid-stats">
            <div>
              <small>{g[21]}</small>

              <strong>
                <bdi>
                  {money(group.monthlyCost)}
                </bdi>
              </strong>
            </div>

            <div>
              <small>{g[16]}</small>

              <strong>
                {impact &&
                  plan.kind !== "cancel"

                  ? impact.vacancies

                  : "—"}
              </strong>
            </div>

            <div>
              <small>{c.before}</small>

              <strong>
                <bdi>
                  {money(
                    impact?.before ?? null
                  )}
                </bdi>
              </strong>
            </div>

            <div>
              <small>{c.after}</small>

              <strong>
                <bdi>
                  {money(
                    impact?.after ?? null
                  )}
                </bdi>
              </strong>
            </div>

            <div>
              <small>{c.replacement}</small>

              <strong>
                <bdi>
                  {money(
                    impact?.replacement ?? null
                  )}
                </bdi>
              </strong>
            </div>
          </div>

          {impact?.affordable != null && (
            <p className="ft-notice">
              <RoomaIcon
                name={
                  impact.affordable
                    ? "check"
                    : "info"
                }
              />

              {impact.affordable
                ? g[17]
                : g[18]}
            </p>
          )}

          <p className="ft-muted">
            {p.costNote}
          </p>
        </div>
      </div>

      {/* ====================================
          YEDEK ADAYLAR
          ==================================== */}

      <div className="rb-grid rb-divider">

        {/* Aday oluşturma ve düzenleme */}

        {state.isOwner &&
          !state.archived && (
            <div className="rb-card">
              <h3>
                <RoomaIcon name="people" />

                {c.waitlist}

                {" · "}

                {plan.candidates.length}

                {"/30"}
              </h3>

              <p className="ft-muted">
                {tr
                  ? "Aday isimleri, bütçeleri ve tarihleri grup üyeleri tarafından görülebilir. Yalnızca paylaşma iznin olan bilgileri ekle."
                  : "Candidate names, budgets and dates are visible to group members. Only add information you have permission to share."}
              </p>

              <form
                className="ft-form"
                onSubmit={submitCandidate}
              >
                <fieldset
                  className="rb-fields"
                  disabled={
                    locked ||
                    !state.valid
                  }
                >
                  {editingCandidateId && (
                    <p className="rb-draft">
                      {tr
                        ? "Aday düzenleniyor"
                        : "Editing candidate"}
                    </p>
                  )}

                  <label>
                    {g[5]}

                    <input
                      value={name}
                      maxLength={60}
                      dir="auto"
                      required
                      onChange={(event) =>
                        setName(
                          event.target.value
                        )
                      }
                    />
                  </label>

                  <label>
                    {g[7]}

                    {" ("}

                    {group.currency}

                    {")"}

                    <input
                      value={budget}
                      inputMode="decimal"
                      maxLength={15}
                      required
                      onChange={(event) =>
                        setBudget(
                          event.target.value
                        )
                      }
                    />
                  </label>

                  <button
                    type="button"
                    className="ft-button"
                    disabled={!state.valid}
                    onClick={() =>
                      setCandidateDates({
                        ...plan.dates,
                      })
                    }
                  >
                    <RoomaIcon name="calendar" />

                    {c.useDates}
                  </button>

                  <DesignDateRange
                    startLabel={e[8]}
                    endLabel={e[9]}
                    value={candidateDates}
                    allowSameDay={false}
                    onChange={setCandidateDates}
                  />

                  <button
                    type="submit"
                    className="ft-button"
                    disabled={
                      locked ||

                      !state.valid ||

                      (
                        !editingCandidateId &&
                        plan.candidates.length >= 30
                      )
                    }
                  >
                    <RoomaIcon
                      name={
                        editingCandidateId
                          ? "check"
                          : "plus"
                      }
                    />

                    {editingCandidateId

                      ? tr
                        ? "Adayı güncelle"
                        : "Update candidate"

                      : g[6]}
                  </button>

                  {editingCandidateId && (
                    <button
                      type="button"
                      className="ft-button"
                      onClick={clearCandidateForm}
                    >
                      {tr
                        ? "Düzenlemeyi iptal et"
                        : "Cancel editing"}
                    </button>
                  )}
                </fieldset>
              </form>
            </div>
          )}

        {/* Orijinal Replacement Match algoritması */}

        <div className="rb-card">
          <h3>
            <RoomaIcon name="search" />

            Replacement Match
          </h3>

          {plan.candidates.length === 0 && (
            <p className="ft-muted">
              {c.empty}
            </p>
          )}

          {!state.valid &&
            plan.candidates.length > 0 && (
              <>
                <p className="ft-muted">
                  {tr
                    ? "Plan doğrulanmadan aday uyumluluğu hesaplanamaz. Mevcut adaylar korunuyor."
                    : "Candidate compatibility cannot be calculated until the plan is valid. Existing candidates are retained."}
                </p>

                {plan.candidates.map(
                  (candidate) => (
                    <article
                      key={candidate.id}
                      className="rb-candidate"
                    >
                      <strong dir="auto">
                        {candidate.name}
                      </strong>

                      <small>
                        <bdi>
                          {money(
                            candidate.budget,

                            state.saved?.context.currency ??
                              group.currency
                          )}
                        </bdi>
                      </small>

                      <small>
                        {formatDate(
                          candidate.dates.start
                        )}

                        {" — "}

                        {formatDate(
                          candidate.dates.end
                        )}
                      </small>
                    </article>
                  )
                )}
              </>
            )}

          {state.rankedCandidates.map(
            (result) => (
              <article
                key={result.candidate.id}
                className="rb-candidate"
              >
                <div className="rb-candidate-head">
                  <strong dir="auto">
                    {result.candidate.name}
                  </strong>

                  {state.canEdit && (
                    <div className="ft-actions">
                      <button
                        type="button"
                        className="ft-button"
                        onClick={() =>
                          editCandidate(
                            result.candidate
                          )
                        }
                      >
                        {tr
                          ? "Düzenle"
                          : "Edit"}
                      </button>

                      <button
                        type="button"
                        className="ft-button"
                        aria-label={
                          `${p.remove} ${result.candidate.name}`
                        }
                        onClick={() =>
                          removeCandidate(
                            result.candidate.id
                          )
                        }
                      >
                        <RoomaIcon name="trash" />
                      </button>
                    </div>
                  )}
                </div>

                <small>
                  <bdi>
                    {formatDate(
                      result.candidate.dates.start
                    )}

                    {" — "}

                    {formatDate(
                      result.candidate.dates.end
                    )}
                  </bdi>
                </small>

                <small>
                  <bdi>
                    {money(
                      result.candidate.budget
                    )}
                  </bdi>

                  {" · "}

                  {c.overlap}

                  {": "}

                  {result.nights ?? "—"}
                </small>

                <p
                  className="rb-fit"
                  data-fit={result.eligible}
                >
                  <RoomaIcon
                    name={
                      result.eligible
                        ? "check"
                        : "info"
                    }
                    size={18}
                  />

                  {result.eligible
                    ? c.fit
                    : c.notFit}
                </p>

                {result.eligible &&
                  state.isOwner && (
                    <p className="ft-muted">
                      {tr
                        ? "Aday otomatik olarak gruba eklenmez. Gerçek üyelik için Find Together davet sistemi kullanılmalıdır."
                        : "Candidates are not automatically added to the group. Use Find Together invitations for actual membership."}
                    </p>
                  )}
              </article>
            )
          )}
        </div>
      </div>

      {/* ====================================
          PLAN KAYIT İŞLEMLERİ
          ==================================== */}

      {state.isOwner &&
        !state.archived && (
          <div className="rb-divider">
            <div className="ft-actions">
              <button
                type="button"
                className="ft-primary"
                disabled={!state.canSave}
                onClick={() => {
                  void savePlan();
                }}
              >
                <RoomaIcon name="check" />

                {state.saving

                  ? tr
                    ? "Kaydediliyor..."
                    : "Saving..."

                  : e[13]}
              </button>

              {state.hasDraft && (
                <button
                  type="button"
                  className="ft-button"
                  disabled={
                    state.busy ||
                    state.loading
                  }
                  onClick={discardDraft}
                >
                  {tr
                    ? "Taslağı iptal et"
                    : "Discard draft"}
                </button>
              )}

              {(state.saved || state.hasDraft) && (
                <button
                  type="button"
                  className="ft-button"
                  disabled={locked}
                  onClick={() => {
                    void resetPlan();
                  }}
                >
                  {state.resetting

                    ? tr
                      ? "Sıfırlanıyor..."
                      : "Resetting..."

                    : p.reset}
                </button>
              )}
            </div>

            <p className="ft-muted rb-save-note">
              {tr
                ? "Değişiklikler kaydedildiğinde önceki kayıtlı sürüm otomatik olarak geçmişe alınır."
                : "Saving changes automatically retains the previous saved version in history."}
            </p>
          </div>
        )}

      {/* ====================================
          GERÇEK ALTERNATİF İLANLAR
          ==================================== */}

      <div className="rb-divider rb-section">
        <h3>
          <RoomaIcon name="search" />

          {c.alternatives}
        </h3>

        <p className="ft-muted">
          {tr
            ? "Alternatif ilanlar şehir, para birimi ve kalan üyelerin bütçelerine göre filtrelenir. Konaklama tarihlerindeki müsaitlik henüz doğrulanmaz."
            : "Alternative listings are filtered by city, currency and remaining members' budgets. Availability for the requested dates is not yet verified."}
        </p>

        <div className="ft-actions">
          <button
            type="button"
            className="ft-button"
            disabled={
              !state.valid ||
              state.busy ||
              state.loading ||
              state.alternativesLoading
            }
            onClick={async () => {
              setAlternativesSearched(false);

              const success =
                await state.loadAlternatives();

              setAlternativesSearched(success);
            }}
          >
            <RoomaIcon name="search" />

            {state.alternativesLoading

              ? tr
                ? "İlanlar aranıyor..."
                : "Searching listings..."

              : tr
                ? "Alternatif ilanları bul"
                : "Find alternative listings"}
          </button>

          <Link
            href="/rooms"
            className="ft-button"
          >
            {t("rooms")}
          </Link>
        </div>

        {state.alternativesError && (
          <p role="alert">
            {state.alternativesError}
          </p>
        )}

        {alternativesSearched &&
          !state.alternativesLoading &&
          !state.alternativesError &&
          state.alternatives.length === 0 && (
            <p className="ft-muted">
              {tr
                ? "Mevcut bütçeye uygun yayımlanmış alternatif ilan bulunamadı."
                : "No published alternative listings match the current budget."}
            </p>
          )}

        <div className="rb-alternatives">
          {state.alternatives.map(
            (room) => (
              <article
                key={room.id}
                className="rb-card"
              >
                <h3 dir="auto">
                  {room.title}
                </h3>

                <p className="ft-muted">
                  {room.location}
                </p>

                <div className="rb-price">
                  <strong>
                    <bdi>
                      {money(
                        room.rent +
                          room.utilities,

                        room.currency
                      )}
                    </bdi>
                  </strong>

                  <small>
                    {t("estimatedTotal")}
                  </small>
                </div>

                <p className="ft-muted">
                  {room.size}

                  {" m²"}
                </p>

                <Link
                  href={`/rooms/${encodeURIComponent(room.id)}`}
                  className="ft-button"
                >
                  {tr
                    ? "İlanı incele"
                    : "View listing"}
                </Link>
              </article>
            )
          )}
        </div>
      </div>

      {/* ====================================
          ESKİ BACKUP PLANINI AKTAR
          ==================================== */}

      {state.isOwner &&
        !state.archived &&
        archives.length > 0 && (
          <div className="rb-divider rb-section">
            <h3>
              <RoomaIcon name="calendar" />

              {tr
                ? "Önceki Backup Plan kayıtların"
                : "Previous Backup Plan archives"}
            </h3>

            <p className="ft-muted">
              {tr
                ? "Eski grup arşivlerinde bulunan alternatif planları inceleyebilir ve onaylayarak aktarabilirsin. Orijinal kayıtlar silinmez."
                : "Review backup plans from previous group archives and import them with your approval. Original records are not deleted."}
            </p>

            <fieldset
              className="rb-fields"
              disabled={
                locked ||
                state.hasDraft
              }
            >
              <DesignSelect
                label={
                  tr
                    ? "Grup arşivi"
                    : "Group archive"
                }
                icon="clock"
                value={archiveId}
                options={[
                  {
                    value: "",

                    label: tr
                      ? "Arşiv seç"
                      : "Select archive",
                  },

                  ...archives.map(
                    (archive) => ({
                      value: archive.id,

                      label:
                        formatTimestamp(
                          archive.createdAt
                        ),

                      detail:
                        archive.importedGroupId ===
                          group.id

                          ? tr
                            ? "Bu grupla ilişkili"
                            : "Linked to this group"

                          : undefined,
                    })
                  ),
                ]}
                onChange={(value) => {
                  setArchiveId(value);

                  setConfirmImport(false);
                  setReplaceExisting(false);
                  setMappedMemberId("");

                  state.clearLegacyPreview();
                }}
              />

              <button
                type="button"
                className="ft-button"
                disabled={
                  locked ||
                  state.hasDraft ||
                  !archiveId
                }
                onClick={() => {
                  void previewArchive();
                }}
              >
                {state.previewing

                  ? tr
                    ? "Arşiv okunuyor..."
                    : "Reading archive..."

                  : tr
                    ? "Eski planı önizle"
                    : "Preview previous plan"}
              </button>
            </fieldset>

            {state.hasDraft && (
              <p className="ft-muted">
                {tr
                  ? "Aktarımdan önce taslağını kaydet veya iptal et."
                  : "Save or discard your draft before importing."}
              </p>
            )}

            {/* Eski planın önizlemesi */}

            {preview && (
              <div className="rb-card">
                <strong dir="auto">
                  {preview.sourceGroup}
                </strong>

                <p>
                  {preview.context.city}

                  {" · "}

                  {preview.context.currency}
                </p>

                <p>
                  {c[preview.plan.kind]}
                </p>

                <p>
                  {formatDate(
                    preview.plan.dates.start
                  )}

                  {" — "}

                  {formatDate(
                    preview.plan.dates.end
                  )}
                </p>

                <p>
                  {c.waitlist}

                  {": "}

                  {preview.plan.candidates.length}
                </p>

                {preview.plan.candidates.map(
                  (candidate) => (
                    <article
                      key={candidate.id}
                      className="rb-preview-candidate"
                    >
                      <strong dir="auto">
                        {candidate.name}
                      </strong>

                      <small>
                        <bdi>
                          {money(
                            candidate.budget,
                            preview.context.currency
                          )}
                        </bdi>
                      </small>

                      <small>
                        {formatDate(
                          candidate.dates.start
                        )}

                        {" — "}

                        {formatDate(
                          candidate.dates.end
                        )}
                      </small>
                    </article>
                  )
                )}

                {!previewCompatible && (
                  <p className="rb-warning">
                    {tr
                      ? "Eski grubun şehir, para birimi veya konaklama tarihleri mevcut grupla aynı değil. Aktarım engellendi. Orijinal arşiv korunuyor."
                      : "The previous group's city, currency or accommodation dates differ from the current group. Import is blocked and the original archive is retained."}
                  </p>
                )}

                {preview.requiresMemberMapping && (
                  <>
                    <p className="ft-muted">
                      {tr
                        ? "Eski plandaki üye"
                        : "Member in the previous plan"}

                      {": "}

                      {preview.previousMemberName ??
                        "—"}
                    </p>

                    <fieldset
                      className="rb-fields"
                      disabled={locked}
                    >
                      <DesignSelect
                        label={
                          tr
                            ? "Gerçek grup üyesini seç"
                            : "Select real group member"
                        }
                        icon="location"
                        value={mappedMemberId}
                        options={[
                          {
                            value: "",
                            label: "—",
                          },

                          ...group.members.map(
                            (member) => ({
                              value: member.id,
                              label: member.name,
                            })
                          ),
                        ]}
                        onChange={(value) => {
                          setMappedMemberId(value);

                          setConfirmImport(false);
                        }}
                      />
                    </fieldset>
                  </>
                )}

                <label className="rb-checkbox">
                  <input
                    type="checkbox"
                    checked={confirmImport}
                    disabled={
                      locked ||
                      !previewCompatible
                    }
                    onChange={(event) =>
                      setConfirmImport(
                        event.target.checked
                      )
                    }
                  />

                  <span>
                    {tr
                      ? "Bu eski planı ve aday bilgilerini mevcut grubumla paylaşmaya yetkili olduğumu onaylıyorum."
                      : "I confirm that I have permission to share this previous plan and its candidate information with my current group."}
                  </span>
                </label>

                {state.saved && (
                  <label className="rb-checkbox">
                    <input
                      type="checkbox"
                      checked={replaceExisting}
                      disabled={locked}
                      onChange={(event) =>
                        setReplaceExisting(
                          event.target.checked
                        )
                      }
                    />

                    <span>
                      {tr
                        ? "Mevcut aktif planın yedeklenerek eski arşivdeki planla değiştirilmesini onaylıyorum."
                        : "I approve replacing the active plan after retaining its previous version in history."}
                    </span>
                  </label>
                )}

                <div className="ft-actions">
                  <button
                    type="button"
                    className="ft-primary"
                    disabled={
                      locked ||

                      state.hasDraft ||

                      !previewCompatible ||

                      !confirmImport ||

                      (
                        Boolean(state.saved) &&
                        !replaceExisting
                      ) ||

                      (
                        preview.requiresMemberMapping &&
                        !mappedMemberId
                      )
                    }
                    onClick={() => {
                      void importArchive();
                    }}
                  >
                    {state.importing

                      ? tr
                        ? "Aktarılıyor..."
                        : "Importing..."

                      : tr
                        ? "Eski planı aktar"
                        : "Import previous plan"}
                  </button>

                  <button
                    type="button"
                    className="ft-button"
                    disabled={state.busy}
                    onClick={() => {
                      state.clearLegacyPreview();

                      setConfirmImport(false);
                      setReplaceExisting(false);
                      setMappedMemberId("");
                    }}
                  >
                    {tr
                      ? "Vazgeç"
                      : "Cancel"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

      {/* ====================================
          BACKUP PLAN SÜRÜM GEÇMİŞİ
          ==================================== */}

      {state.isOwner && (
        <div className="rb-divider rb-section">
          <h3>
            <RoomaIcon name="calendar" />

            {tr
              ? "Plan geçmişi"
              : "Plan history"}

            {" · "}

            {state.history.length}
          </h3>

          <p className="ft-muted">
            {tr
              ? "Önceki kayıtlı sürümler korunur. Bir sürümü geri yüklediğinde mevcut planın da yedeği oluşturulur."
              : "Previous saved versions are retained. Restoring a version also preserves the current plan."}
          </p>

          {state.history.length === 0 && (
            <p className="ft-muted">
              {tr
                ? "Henüz önceki plan sürümü bulunmuyor."
                : "No previous plan versions yet."}
            </p>
          )}

          <div className="rb-history">
            {state.history.map((entry) => {
              const old =
                entry.snapshot;

              const compatible =
                old.context.name === group.name &&

                old.context.city === group.city &&

                old.context.currency === group.currency &&

                old.context.dates.start === group.dates.start &&

                old.context.dates.end === group.dates.end;

              const memberAvailable =
                old.plan.kind !== "departure" &&
                old.plan.kind !== "takeover"

                  ? true

                  : group.members.some(
                      (member) =>
                        member.id === old.plan.memberId
                    );

              return (
                <details
                  key={entry.id}
                  className="rb-history-item"
                >
                  <summary>
                    <strong>
                      {tr ? "Sürüm" : "Revision"}

                      {" "}

                      {entry.revision}
                    </strong>

                    <small>
                      {formatTimestamp(
                        entry.createdAt
                      )}
                    </small>
                  </summary>

                  <div className="rb-history-body">
                    <span className="rb-context">
                      {entry.reason === "before_reset"

                        ? tr
                          ? "Sıfırlama öncesi"
                          : "Before reset"

                        : entry.reason === "before_restore"

                          ? tr
                            ? "Geri yükleme öncesi"
                            : "Before restore"

                          : entry.reason === "before_import"

                            ? tr
                              ? "Aktarım öncesi"
                              : "Before import"

                            : tr
                              ? "Güncelleme öncesi"
                              : "Before update"}
                    </span>

                    <strong dir="auto">
                      {old.context.name}
                    </strong>

                    <p>
                      {c[old.plan.kind]}
                    </p>

                    <p>
                      {old.context.city}

                      {" · "}

                      {old.context.currency}
                    </p>

                    <p className="ft-muted">
                      {formatDate(
                        old.plan.dates.start
                      )}

                      {" — "}

                      {formatDate(
                        old.plan.dates.end
                      )}
                    </p>

                    <p>
                      {c.waitlist}

                      {": "}

                      {old.plan.candidates.length}
                    </p>

                    {old.plan.candidates.map(
                      (candidate) => (
                        <div
                          key={candidate.id}
                          className="rb-preview-candidate"
                        >
                          <strong dir="auto">
                            {candidate.name}
                          </strong>

                          <small>
                            {money(
                              candidate.budget,
                              old.context.currency
                            )}
                          </small>

                          <small>
                            {formatDate(
                              candidate.dates.start
                            )}

                            {" — "}

                            {formatDate(
                              candidate.dates.end
                            )}
                          </small>
                        </div>
                      )
                    )}

                    {(!compatible ||
                      !memberAvailable) && (
                        <p className="ft-muted">
                          {tr
                            ? "Bu sürüm mevcut grup bilgileriyle uyumlu değil. Silinmeden geçmişte korunuyor."
                            : "This version is incompatible with the current group settings. It remains preserved in history."}
                        </p>
                      )}

                    <button
                      type="button"
                      className="ft-button"
                      disabled={
                        locked ||
                        !compatible ||
                        !memberAvailable
                      }
                      onClick={() => {
                        void restoreHistory(
                          entry.id
                        );
                      }}
                    >
                      {state.restoring

                        ? tr
                          ? "Yükleniyor..."
                          : "Restoring..."

                        : tr
                          ? "Bu sürümü geri yükle"
                          : "Restore this version"}
                    </button>
                  </div>
                </details>
              );
            })}
          </div>
        </div>
      )}

      {/* Orijinal güvenli kullanım açıklaması */}

      <p className="ft-notice">
        <RoomaIcon name="info" />

        {c.caution}
      </p>

      {/* İşlem bildirimleri */}

      <p
        role="status"
        aria-live="polite"
        className="ft-muted"
      >
        {state.busy

          ? tr
            ? "İşlem gerçekleştiriliyor..."
            : "Processing..."

          : visibleNotice}
      </p>
    </section>
  );
}

// ============================================
// 16. FRONTEND V2.2 BACKUP TASARIMI
// ============================================

const styles = `
.rb-root,
.rb-card,
.rb-grid,
.rb-grid-stats{
  min-width:0;
  overflow-wrap:anywhere
}

.rb-heading,
.rb-candidate-head{
  display:flex;
  align-items:flex-start;
  justify-content:space-between;
  gap:12px;
  flex-wrap:wrap
}

.rb-heading p{
  margin-top:6px
}

.rb-context{
  font-size:.8rem;
  background:var(--rooma-raised);
  padding:8px 12px;
  border-radius:10px
}

.rb-grid{
  display:grid;
  gap:16px;
  align-items:start
}

.rb-card{
  display:grid;
  gap:12px;
  border:1px solid var(--rooma-line);
  padding:16px;
  border-radius:12px;
  background:var(--rooma-surface)
}

.rb-grid-stats{
  display:grid;
  grid-template-columns:
    repeat(
      auto-fit,
      minmax(min(100%,140px),1fr)
    );
  gap:8px
}

.rb-grid-stats>div{
  display:grid;
  gap:5px;
  min-width:0;
  border-radius:10px;
  background:var(--rooma-raised);
  padding:12px
}

.rb-grid-stats small,
.rb-candidate small{
  color:var(--rooma-muted);
  font-size:.8rem
}

.rb-grid-stats strong{
  font-size:1.25rem;
  font-weight:650;
  line-height:1.35
}

.rb-dates,
.rb-fit,
.rb-root h3{
  display:flex;
  align-items:center;
  gap:8px;
  min-width:0
}

.rb-root h3{
  font-weight:650;
  margin-bottom:4px
}

.rb-root svg{
  flex:none
}

.rb-dates{
  font-size:.85rem;
  color:var(--rooma-muted)
}

.rb-divider{
  border-top:1px solid var(--rooma-line);
  padding-top:16px
}

.rb-candidate{
  display:grid;
  gap:8px;
  border-bottom:1px solid var(--rooma-line);
  padding-bottom:14px;
  min-width:0
}

.rb-candidate-head{
  align-items:center
}

.rb-fit{
  background:var(--rooma-raised);
  padding:8px 10px;
  border-radius:8px;
  font-size:.8rem
}

.rb-fit[data-fit=true]{
  background:var(--rooma-soft);
  color:var(--rooma-link)
}

.rb-root button:disabled{
  opacity:.5;
  cursor:not-allowed
}

/* Yeni backend kayıt bilgisi */

.rb-storage{
  display:flex;
  align-items:center;
  justify-content:space-between;
  flex-wrap:wrap;
  gap:12px;
  border:1px solid var(--rooma-line);
  border-radius:10px;
  background:var(--rooma-raised);
  padding:14px
}

.rb-storage strong{
  font-size:.875rem
}

.rb-fields{
  display:grid;
  gap:12px;
  padding:0;
  margin:0;
  border:0;
  min-width:0
}

.rb-fields:disabled{
  opacity:.65
}

.rb-draft{
  padding:10px 12px;
  border-inline-start:3px solid
    var(--rooma-focus);
  background:var(--rooma-raised);
  font-size:.8rem
}

.rb-save-note{
  margin-top:12px
}

.rb-section{
  display:grid;
  gap:14px
}

.rb-context-grid{
  display:grid;
  grid-template-columns:
    repeat(2,minmax(0,1fr));
  gap:10px
}

.rb-context-grid>div{
  display:grid;
  align-content:start;
  gap:6px;
  background:var(--rooma-raised);
  padding:12px;
  border-radius:10px;
  border:1px solid var(--rooma-line);
  font-size:.85rem
}

.rb-context-grid small{
  color:var(--rooma-muted);
  font-size:.8rem
}

.rb-warning{
  padding:14px;
  border:1px solid var(--rooma-control);
  border-radius:10px;
  background:var(--rooma-raised);
  font-size:.875rem;
  line-height:1.5
}

.rb-error{
  display:grid;
  gap:12px;
  padding:14px;
  border:1px solid #fecaca;
  border-radius:10px;
  color:#991b1b;
  background:#fef2f2;
  font-size:.875rem
}

.rb-checkbox{
  display:flex;
  align-items:flex-start;
  gap:10px;
  font-size:.875rem;
  line-height:1.5
}

.rb-checkbox input{
  flex:none;
  width:19px;
  height:19px;
  accent-color:var(--rooma-focus)
}

/* Alternatif ilanlar */

.rb-alternatives{
  display:grid;
  grid-template-columns:
    repeat(2,minmax(0,1fr));
  gap:12px
}

.rb-price{
  display:grid;
  gap:4px
}

.rb-price strong{
  font-size:1.2rem;
  font-weight:650
}

.rb-price small{
  color:var(--rooma-muted);
  font-size:.8rem
}

/* Önceki plan sürümleri */

.rb-history{
  display:grid;
  gap:10px
}

.rb-history-item{
  border:1px solid var(--rooma-line);
  border-radius:10px;
  background:var(--rooma-surface)
}

.rb-history-item>summary{
  display:flex;
  align-items:center;
  justify-content:space-between;
  flex-wrap:wrap;
  gap:10px;
  padding:14px;
  cursor:pointer;
  font-size:.875rem
}

.rb-history-item>summary small{
  color:var(--rooma-muted);
  font-size:.8rem
}

.rb-history-body{
  display:grid;
  gap:12px;
  border-top:1px solid var(--rooma-line);
  padding:14px;
  font-size:.875rem
}

.rb-preview-candidate{
  display:grid;
  gap:6px;
  padding:10px 12px;
  border:1px solid var(--rooma-line);
  border-radius:8px;
  background:var(--rooma-raised);
  font-size:.85rem
}

.rb-preview-candidate small{
  color:var(--rooma-muted)
}

.rb-root :is(
  button,
  a,
  input,
  summary
):focus-visible{
  outline:2px solid var(--rooma-focus);
  outline-offset:3px
}

/* Responsive */

@media(min-width:850px){
  .rb-grid{
    grid-template-columns:
      minmax(0,1fr)
      minmax(0,1.2fr)
  }
}

@media(max-width:560px){
  .rb-context-grid,
  .rb-alternatives{
    grid-template-columns:minmax(0,1fr)
  }

  .rb-card{
    padding:12px
  }

  .rb-candidate-head{
    align-items:flex-start
  }
}
`;

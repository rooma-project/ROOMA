
"use client";

import {
  useEffect,
  useState,
  type FormEvent,
} from "react";

import Link from "next/link";

import LocalGroupExperience from "./LocalGroupExperience";
import CloudBackupPanel from "./CloudBackupPanel";
import CloudHouseholdPanel from "@/components/discovery/CloudHouseholdPanel";

import RoomCard from "@/components/rooms/RoomCard";
import RoomaIcon from "@/components/ui/RoomaIcon";
import DesignSelect from "@/components/ui/DesignSelect";
import DesignDateRange from "@/components/ui/DesignDateRange";

import { useLanguage } from "@/lib/useLanguage";
import { groupCopy } from "@/lib/groupCopy";
import { exchangeCopy } from "@/lib/exchangeCopy";
import { planningCopy } from "@/lib/planningCopy";

import { exchangeCurrencies } from "@/lib/exchangePlan";
import { parseAmount } from "@/lib/groupPlan";
import { foldCity } from "@/lib/markets";

import {
  getPublishedRooms,
  type PublishedRoom,
} from "@/lib/supabase/rooms";

import {
  getCloudExchangePlan,
} from "@/lib/supabase/exchange";

import {
  favoriteRoomDisplayId,
} from "@/lib/useFavorites";

import {
  getHousingGroupRoomVotes,
  isHousingInviteActive,
  type CloudGroupSettings,
  type CloudHousingGroup,
} from "@/lib/supabase/groups";

import {
  useHousingGroups,
} from "@/lib/useHousingGroups";

type Controller =
  ReturnType<typeof useHousingGroups>;

type View =
  | "overview"
  | "members"
  | "homes"
  | "chat"
  | "backup"
  | "household"
  | "plan";
type GroupDraft = {
  name: string;
  city: string;
  currency: string;
  dates: {
    start: string;
    end: string;
  };
  capacity: number;
  monthlyCost: string;
};

function blankDraft(): GroupDraft {
  return {
    name: "",
    city: "",
    currency: "",
    dates: {
      start: "",
      end: "",
    },
    capacity: 4,
    monthlyCost: "",
  };
}

function draftFromGroup(
  group: CloudHousingGroup
): GroupDraft {
  return {
    name: group.name,
    city: group.city,
    currency: group.currency,
    dates: { ...group.dates },
    capacity: group.capacity,
    monthlyCost:
      group.monthlyCost === null
        ? ""
        : String(group.monthlyCost),
  };
}

function toSettings(
  draft: GroupDraft
): CloudGroupSettings | null {
  const cost =
    draft.monthlyCost.trim() === ""
      ? null
      : parseAmount(draft.monthlyCost);

  if (
    !draft.name.trim() ||
    !draft.city.trim() ||
    !draft.currency ||
    (
      draft.monthlyCost.trim() !== "" &&
      cost === null
    )
  ) {
    return null;
  }

  return {
    name: draft.name.trim(),
    city: draft.city.trim(),
    currency: draft.currency,
    dates: { ...draft.dates },
    capacity: draft.capacity,
    monthlyCost: cost,
  };
}

function toCardRoom(
  room: PublishedRoom
) {
  return {
    id: room.isDemo
      ? favoriteRoomDisplayId(room.id)
      : room.id,

    title: room.isDemo
      ? room.title.replace(
          /^ÖRNEK\s*-\s*/i,
          ""
        )
      : room.title,

    location: room.location,
    price: room.rent,
    size: room.size,
    furnished: room.furnished,

    image:
      room.imageUrl ??
      "/images/main3.webp",

    description: room.description,
    deposit: room.deposit,
    utilities: room.utilities,
    amenities: room.amenities,
    currency: room.currency,
    isDemo: room.isDemo,
  };
}

// ============================================
// 1. OTURUMA GÖRE DOĞRU ARAYÜZÜ AÇ
// ============================================

export default function GroupExperience() {
  const state = useHousingGroups();

  const { locale } = useLanguage();

  if (state.mode === "loading") {
    return (
      <main
        id="main-content"
        className="mx-auto max-w-6xl p-8"
      >
        <p role="status">
          {locale === "tr"
            ? "Oturum kontrol ediliyor..."
            : "Checking your session..."}
        </p>
      </main>
    );
  }

  // Orijinal misafir deneyimini koru.

  if (state.mode === "guest") {
    return (
      <LocalGroupExperience />
    );
  }

  // Hesap değiştiğinde eski hesabın
  // bütün form taslaklarını kaldır.

  return (
    <CloudGroupExperience
      key={state.userId}
      state={state}
    />
  );
}

// ============================================
// 2. GERÇEK SUPABASE GRUP EKRANI
// ============================================

function CloudGroupExperience({
  state,
}: {
  state: Controller;
}) {
  const {
    locale,
    dir,
    t,
  } = useLanguage();

  const c = groupCopy[locale];
  const e = exchangeCopy[locale];
  const p = planningCopy[locale];

  const tr = locale === "tr";

  const [creating, setCreating] =
    useState(false);

  const [joining, setJoining] =
    useState(false);

  const [confirmImport, setConfirmImport] =
    useState(false);

  const [archiveId, setArchiveId] =
    useState<string | null>(null);

  const [alias, setAlias] =
    useState("");

  const [limit, setLimit] =
    useState("0");

  const [token, setToken] =
    useState("");

  const [status, setStatus] =
    useState("");

  const disabled =
    state.loading || state.busy;

  const activeGroup = state.group;

  async function join(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    const budget =
      parseAmount(limit);

    if (
      budget === null ||
      !alias.trim() ||
      !token.trim()
    ) {
      setStatus(c[20]);
      return;
    }

    const success =
      await state.joinGroup(
        token.trim(),
        alias.trim(),
        budget
      );

    if (success) {
      setJoining(false);
      setToken("");
      setStatus(p.saved);
    } else {
      setStatus(p.error);
    }
  }

  async function importLegacy() {
    if (
      !state.userId ||
      !confirmImport ||
      disabled
    ) {
      return;
    }

    const success =
      await state.importLegacy(
        true,
        state.userId
      );

    if (success) {
      setConfirmImport(false);

      setStatus(
        tr
          ? "Eski grup verilerin arşivlendi."
          : "Your previous group data was archived."
      );
    } else {
      setStatus(p.error);
    }
  }

  async function convertLegacy() {
    const budget =
      parseAmount(limit);

    if (
      !archiveId ||
      !state.userId ||
      !alias.trim() ||
      budget === null ||
      disabled
    ) {
      setStatus(c[20]);
      return;
    }

    const success =
      await state.convertLegacy(
        archiveId,
        alias.trim(),
        budget,
        true,
        state.userId
      );

    if (success) {
      setArchiveId(null);

      setStatus(
        tr
          ? "Eski planından gerçek bir grup oluşturuldu."
          : "A real group was created from your previous plan."
      );
    } else {
      setStatus(p.error);
    }
  }

  const notices: Record<string, string> = {
    created: tr
      ? "Grup oluşturuldu."
      : "Group created.",

    updated: tr
      ? "Grup güncellendi."
      : "Group updated.",

    joined: tr
      ? "Gruba katıldın."
      : "You joined the group.",

    archived: tr
      ? "Grup arşivlendi."
      : "Group archived.",

    reopened: tr
      ? "Grup yeniden açıldı."
      : "Group reopened.",

    invite_created: tr
      ? "Davet kodu oluşturuldu."
      : "Invitation created.",

    invite_revoked: tr
      ? "Davet iptal edildi."
      : "Invitation revoked.",

    membership_updated: p.saved,
    room_added: p.saved,
    room_removed: p.saved,
    vote_saved: p.saved,
    vote_removed: p.saved,

    message_sent: tr
      ? "Mesaj kaydedildi."
      : "Message sent.",

    legacy_archived: tr
      ? "Eski veriler arşivlendi."
      : "Previous data archived.",

    legacy_converted: tr
      ? "Grup oluşturuldu. Eski arşiv korundu."
      : "Group created. Previous archive retained.",
  };

  return (
    <main
      id="main-content"
      className="ft-root"
      lang={locale}
      dir={dir}
    >
      <style>{styles}</style>

      <header className="ft-header">
        <div>
          <h1>{c[0]}</h1>
          <p>{c[1]}</p>
        </div>

        <Link
          href="/exchange"
          className="ft-button"
        >
          <RoomaIcon name="globe" />
          {e[0]}
        </Link>
      </header>

      <div className="ft-notice">
        <RoomaIcon name="info" />

        <span>
          {tr
            ? "Gerçek grup çalışma alanı. Her üye kendi ROOMA hesabıyla katılır ve işlem yapar."
            : "Shared group workspace. Each member joins and participates using their own ROOMA account."}
        </span>
      </div>

      {state.loading && (
        <p role="status">
          {tr
            ? "Gruplar yükleniyor..."
            : "Loading groups..."}
        </p>
      )}

      {state.error && (
        <section
          className="ft-panel ft-error"
          role="alert"
        >
          <strong>
            {p.error}
          </strong>

          <p>{state.error}</p>

          <button
            type="button"
            className="ft-button"
            disabled={disabled}
            onClick={() => {
              void state.refresh();
            }}
          >
            {tr
              ? "Verileri yeniden yükle"
              : "Reload data"}
          </button>
        </section>
      )}

      <div
        className="ft-status"
        role="status"
        aria-live="polite"
      >
        {state.busy
          ? tr
            ? "İşlem gerçekleştiriliyor..."
            : "Processing..."
          : state.notice
            ? notices[state.notice] ?? status
            : status}
      </div>

      {/* Grup seçimi */}

      <section className="ft-panel ft-space">
        <h2>
          <RoomaIcon name="people" />
          {tr ? "Gruplarım" : "My groups"}
        </h2>

        {state.groups.length > 0 && (
          <DesignSelect
            label={
              tr ? "Grup seç" : "Select group"
            }
            value={
              state.selectedGroupId ?? ""
            }
            options={state.groups.map(
              (group) => ({
                value: group.id,
                label:
                  group.name +
                  (
                    group.archived
                      ? tr
                        ? " (Arşiv)"
                        : " (Archived)"
                      : ""
                  ),
              })
            )}
            icon="location"
            onChange={(value) => {
              if (disabled) return;

              setCreating(false);
              setJoining(false);
              setStatus("");

              void state.selectGroup(value);
            }}
          />
        )}

        {!state.loading &&
          !state.error &&
          !state.groups.length && (
            <p className="ft-muted">
              {tr
                ? "Henüz bir gruba üye değilsin."
                : "You are not a member of a group yet."}
            </p>
          )}

        <div className="ft-actions">
          <button
            type="button"
            className="ft-primary"
            disabled={disabled}
            onClick={() => {
              setCreating(!creating);
              setJoining(false);
            }}
          >
            <RoomaIcon name="plus" />

            {tr
              ? "Yeni grup oluştur"
              : "Create a group"}
          </button>

          <button
            type="button"
            className="ft-button"
            disabled={disabled}
            onClick={() => {
              setJoining(!joining);
              setCreating(false);
            }}
          >
            {tr
              ? "Davetle katıl"
              : "Join with an invitation"}
          </button>

          <button
            type="button"
            className="ft-button"
            disabled={disabled}
            onClick={() => {
              void state.refresh();
            }}
          >
            {tr ? "Yenile" : "Refresh"}
          </button>
        </div>
      </section>

      {/* Yeni grup oluşturma */}

      {creating && (
        <section className="ft-panel ft-space">
          <h2>
            {tr
              ? "Yeni grup oluştur"
              : "Create a group"}
          </h2>

          <GroupSettingsForm
            state={state}
            group={null}
            onDone={() => {
              setCreating(false);
            }}
          />
        </section>
      )}

      {/* Davet koduyla gruba katılma */}

      {joining && (
        <section className="ft-panel ft-space">
          <h2>
            {tr
              ? "Davet ile gruba katıl"
              : "Join a group"}
          </h2>

          <form
            className="ft-form"
            onSubmit={join}
          >
            <label>
              {tr
                ? "Davet kodu"
                : "Invitation code"}

              <input
                value={token}
                maxLength={36}
                required
                autoComplete="off"
                dir="ltr"
                disabled={disabled}
                onChange={(event) =>
                  setToken(event.target.value)
                }
              />
            </label>

            <label>
              {c[5]}

              <input
                value={alias}
                maxLength={60}
                required
                disabled={disabled}
                onChange={(event) =>
                  setAlias(event.target.value)
                }
              />
            </label>

            <label>
              {c[7]}

              <input
                value={limit}
                inputMode="decimal"
                disabled={disabled}
                onChange={(event) =>
                  setLimit(event.target.value)
                }
              />
            </label>

            <p className="ft-muted">
              {tr
                ? "Bütçeni davet edildiğin grubun para birimiyle gir."
                : "Enter your budget in the invited group's currency."}
            </p>

            <button
              type="submit"
              className="ft-primary"
              disabled={disabled}
            >
              {tr ? "Gruba katıl" : "Join group"}
            </button>
          </form>
        </section>
      )}

      {/* Eski yerel verileri koruma */}

      {state.migrationAvailable && (
        <section className="ft-panel ft-space">
          <h2>
            <RoomaIcon name="info" />

            {tr
              ? "Eski grup verilerini hesabına aktar"
              : "Import your previous group data"}
          </h2>

          <p className="ft-muted">
            {tr
              ? "Eski üyeler, bütçeler, oylar, mesajlar ve alternatif planlar orijinal biçimleriyle arşivlenecek. Tarayıcıdaki kayıtlar silinmeyecek."
              : "Previous members, budgets, votes, messages and backup plans will be archived in their original format. Browser records will not be removed."}
          </p>

          <label className="ft-checkbox">
            <input
              type="checkbox"
              checked={confirmImport}
              disabled={disabled}
              onChange={(event) =>
                setConfirmImport(
                  event.target.checked
                )
              }
            />

            <span>
              {tr
                ? "Bu kayıtların bana ait olduğunu ve hesabıma aktarılmasını onaylıyorum."
                : "I confirm that this data belongs to me and approve importing it into my account."}
            </span>
          </label>

          <button
            type="button"
            className="ft-primary"
            disabled={
              disabled || !confirmImport
            }
            onClick={() => {
              void importLegacy();
            }}
          >
            {state.migrating
              ? tr
                ? "Arşivleniyor..."
                : "Archiving..."
              : tr
                ? "Eski verilerimi koru"
                : "Archive previous data"}
          </button>
        </section>
      )}

      {/* Gerçek grup çalışma alanı */}

      {activeGroup && (
        <GroupWorkspace
          key={activeGroup.id}
          state={state}
          group={activeGroup}
        />
      )}

      {/* Eski grup arşivleri */}

      {state.archives.length > 0 && (
        <section className="ft-panel ft-space">
          <h2>
            {tr
              ? "Önceki grup kayıtların"
              : "Previous group archives"}
          </h2>

          <p className="ft-muted">
            {tr
              ? "Arşivleri JSON olarak dışa aktarabilir veya eski planından gerçek bir grup oluşturabilirsin. Eski üyeler otomatik olarak gerçek üyeliğe dönüştürülmez."
              : "Export archives as JSON or create a real group from a previous plan. Previous members are not automatically converted to real memberships."}
          </p>

          {state.archives.map((archive) => (
            <article
              key={archive.id}
              className="ft-subpanel"
            >
              <strong>
                {new Date(
                  archive.createdAt
                ).toLocaleString(locale)}
              </strong>

              <p className="ft-muted">
                {archive.importedGroupId
                  ? tr
                    ? "Bir grupla ilişkilendirildi."
                    : "Linked to a group."
                  : tr
                    ? "Orijinal veri arşivi"
                    : "Original data archive"}
              </p>

              <div className="ft-actions">
                <button
                  type="button"
                  className="ft-button"
                  disabled={disabled}
                  onClick={() => {
                    const success =
                      state.exportLegacyArchive(
                        archive.id
                      );

                    if (!success) {
                      setStatus(p.error);
                    }
                  }}
                >
                  {tr
                    ? "JSON olarak dışa aktar"
                    : "Export JSON"}
                </button>

                {!archive.importedGroupId && (
                  <button
                    type="button"
                    className="ft-button"
                    disabled={disabled}
                    onClick={() => {
                      setArchiveId(archive.id);
                      setAlias("");
                      setLimit("0");
                    }}
                  >
                    {tr
                      ? "Bu plandan grup oluştur"
                      : "Create group from this plan"}
                  </button>
                )}
              </div>

              {archiveId === archive.id && (
                <div className="ft-form">
                  <p className="ft-muted">
                    {tr
                      ? "Yalnızca kendi gerçek üyeliğin oluşturulacak. Eski oylar ve mesajlar arşivde kalacak."
                      : "Only your real membership will be created. Previous votes and messages remain in the archive."}
                  </p>

                  <label>
                    {c[5]}

                    <input
                      value={alias}
                      maxLength={60}
                      disabled={disabled}
                      onChange={(event) =>
                        setAlias(event.target.value)
                      }
                    />
                  </label>

                  <label>
                    {c[7]}

                    <input
                      value={limit}
                      inputMode="decimal"
                      disabled={disabled}
                      onChange={(event) =>
                        setLimit(event.target.value)
                      }
                    />
                  </label>

                  <div className="ft-actions">
                    <button
                      type="button"
                      className="ft-primary"
                      disabled={disabled}
                      onClick={() => {
                        void convertLegacy();
                      }}
                    >
                      {tr
                        ? "Onayla ve oluştur"
                        : "Confirm and create"}
                    </button>

                    <button
                      type="button"
                      className="ft-button"
                      disabled={disabled}
                      onClick={() =>
                        setArchiveId(null)
                      }
                    >
                      {c[10]}
                    </button>
                  </div>
                </div>
              )}
            </article>
          ))}

          {state.skippedRooms.length > 0 && (
            <p role="status">
              {tr
                ? "Bazı eski ilanlar aktarılamadı. İlan kimlikleri orijinal arşivde korunuyor:"
                : "Some previous listings could not be imported. Their IDs remain in the original archive:"}

              {" "}

              {state.skippedRooms.join(", ")}
            </p>
          )}
        </section>
      )}
    </main>
  );
}

// ============================================
// 3. GRUP OLUŞTURMA VE AYAR FORMU
// ============================================

function GroupSettingsForm({
  state,
  group,
  onDone,
}: {
  state: Controller;
  group: CloudHousingGroup | null;
  onDone?: () => void;
}) {
  const { locale, t } = useLanguage();

  const c = groupCopy[locale];
  const e = exchangeCopy[locale];
  const p = planningCopy[locale];

  const tr = locale === "tr";

  const [draft, setDraft] =
    useState<GroupDraft | null>(null);

  const [version, setVersion] =
    useState<string | null>(null);

  const [alias, setAlias] =
    useState("");

  const [budget, setBudget] =
    useState("0");

  const [status, setStatus] =
    useState("");

  const [importing, setImporting] =
    useState(false);

  const details =
    draft ??
    (
      group
        ? draftFromGroup(group)
        : blankDraft()
    );

  const disabled =
    state.busy ||
    state.loading ||
    importing ||
    Boolean(
      group &&
      (
        !state.isOwner ||
        group.archived
      )
    );

  function update(
    patch: Partial<GroupDraft>
  ) {
    if (disabled) return;

    if (draft === null) {
      setVersion(
        group?.updatedAt ?? null
      );
    }

    setDraft({
      ...details,
      ...patch,
    });

    setStatus("");
  }

  // Exchange planını artık localStorage
  // yerine gerçek hesaptan getir.

  async function importExchange() {
    if (
      !state.userId ||
      disabled
    ) {
      return;
    }

    setImporting(true);

    try {
      const exchange =
        await getCloudExchangePlan(
          state.userId
        );

      if (!exchange) {
        setStatus(
          tr
            ? "Hesabında kayıtlı Exchange planı bulunamadı."
            : "No saved Exchange plan was found."
        );

        return;
      }

      setVersion(
        draft !== null
          ? version
          : group?.updatedAt ?? null
      );

      setDraft({
        ...details,
        city: exchange.plan.city,
        currency: exchange.plan.currency,
        dates: {
          ...exchange.plan.dates,
        },
      });

      setStatus("");
    } catch {
      setStatus(p.error);
    } finally {
      setImporting(false);
    }
  }

  async function submit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (disabled) return;

    const settings =
      toSettings(details);

    if (!settings) {
      setStatus(c[20]);
      return;
    }

    let success = false;

    if (group) {
      success =
        await state.updateGroup(
          settings,

          version ??
            group.updatedAt
        );
    } else {
      const amount =
        parseAmount(budget);

      if (
        amount === null ||
        !alias.trim()
      ) {
        setStatus(c[20]);
        return;
      }

      success =
        await state.createGroup(
          settings,
          alias.trim(),
          amount
        );
    }

    if (success) {
      setDraft(null);
      setVersion(null);
      setStatus(p.saved);

      onDone?.();
    } else {
      setStatus(p.error);
    }
  }

  return (
    <form
      className="ft-form"
      onSubmit={submit}
    >
      <fieldset disabled={disabled}>
        <label>
          {c[2]}

          <input
            value={details.name}
            maxLength={80}
            required
            onChange={(event) =>
              update({
                name: event.target.value,
              })
            }
          />
        </label>

        <label>
          {e[2]}

          <input
            value={details.city}
            maxLength={120}
            required
            onChange={(event) =>
              update({
                city: event.target.value,
              })
            }
          />
        </label>

        <button
          type="button"
          className="ft-button"
          disabled={disabled}
          onClick={() => {
            void importExchange();
          }}
        >
          <RoomaIcon name="calendar" />
          {c[13]}
        </button>

        <DesignDateRange
          startLabel={e[8]}
          endLabel={e[9]}
          value={details.dates}
          allowSameDay={false}
          onChange={(dates) =>
            update({ dates })
          }
        />

        <div className="ft-two">
          <DesignSelect
            label={t("currencyTitle")}
            value={details.currency}
            options={[
              {
                value: "",
                label: e[11],
              },
              ...exchangeCurrencies.map(
                (value) => ({
                  value,
                  label: value,
                })
              ),
            ]}
            icon="wallet"
            onChange={(currency) =>
              update({ currency })
            }
          />

          <DesignSelect
            label={c[3]}
            value={String(details.capacity)}
            options={Array.from(
              { length: 7 },
              (_, index) => index + 2
            )
              .filter(
                (capacity) =>
                  capacity >=
                    (group?.members.length ?? 0)
              )
              .map((capacity) => ({
                value: String(capacity),
                label: String(capacity),
              }))}
            icon="location"
            onChange={(value) =>
              update({
                capacity: Number(value),
              })
            }
          />
        </div>

        <label>
          {c[21]}

          <input
            value={details.monthlyCost}
            inputMode="decimal"
            maxLength={15}
            onChange={(event) =>
              update({
                monthlyCost:
                  event.target.value,
              })
            }
          />
        </label>

        {!group && (
          <>
            <label>
              {c[5]}

              <input
                value={alias}
                maxLength={60}
                required
                onChange={(event) =>
                  setAlias(event.target.value)
                }
              />
            </label>

            <label>
              {c[7]}

              <input
                value={budget}
                inputMode="decimal"
                required
                onChange={(event) =>
                  setBudget(event.target.value)
                }
              />
            </label>
          </>
        )}

        {group &&
          details.currency !== group.currency && (
            <p className="ft-muted">
              {tr
                ? "Kayıtlı bütçeler varsa para birimi değiştirilemez. Mevcut bütçeler otomatik olarak sıfırlanmaz."
                : "Currency cannot be changed while budgets exist. Existing budgets are not automatically reset."}
            </p>
          )}

        <div className="ft-actions">
          <button
            type="submit"
            className="ft-primary"
            disabled={disabled}
          >
            <RoomaIcon name="check" />
            {e[13]}
          </button>

          {draft !== null && (
            <button
              type="button"
              className="ft-button"
              disabled={disabled}
              onClick={() => {
                setDraft(null);
                setVersion(null);
                setStatus("");
              }}
            >
              {c[10]}
            </button>
          )}
        </div>
      </fieldset>

      {draft !== null && (
        <p className="ft-muted">
          {tr
            ? "Kaydedilmemiş değişikliklerin var."
            : "You have unsaved changes."}
        </p>
      )}

      <p role="status">{status}</p>
    </form>
  );
}

// ============================================
// 4. GRUP ÇALIŞMA ALANI
// ============================================

function GroupWorkspace({
  state,
  group,
}: {
  state: Controller;
  group: CloudHousingGroup;
}) {
  const { locale } = useLanguage();

  const c = groupCopy[locale];
  const p = planningCopy[locale];

  const tr = locale === "tr";

  const [view, setView] =
    useState<View>("overview");

  const [confirmArchive, setConfirmArchive] =
    useState(false);

  const disabled =
    state.loading || state.busy;

  const budget = state.budget;

  const tabs: {
  id: View;
  label: string;
}[] = [
  {
    id: "overview",
    label: tr ? "Genel bakış" : "Overview",
  },
  {
    id: "members",
    label: c[4],
  },
  {
    id: "homes",
    label: tr ? "Ortak ilanlar" : "Shared listings",
  },
  {
    id: "chat",
    label: c[11],
  },
  {
    id: "backup",
    label: "ROOMA Backup",
  },
  {
    id: "household",
    label: tr ? "Ev yönetimi" : "Household",
  },
  {
    id: "plan",
    label: tr ? "Plan ayarları" : "Plan settings",
  },
];

  function money(amount: number) {
    return new Intl.NumberFormat(
      locale,
      {
        style: "currency",
        currency: group.currency,
        maximumFractionDigits: 2,
      }
    ).format(amount);
  }

  const checklist = [
    {
      label: tr
        ? "Grup bilgilerini oluştur"
        : "Create group details",
      done: true,
      view: "plan" as View,
    },
    {
      label: tr
        ? "Grup üyelerini davet et"
        : "Invite group members",
      done: group.members.length >= 2,
      view: "members" as View,
    },
    {
      label: c[21],
      done:
        group.monthlyCost !== null &&
        group.monthlyCost > 0 &&
        budget?.affordable === true,
      view: "plan" as View,
    },
    {
      label: tr
        ? "Ortak ilan listesini oluştur"
        : "Create a shared shortlist",
      done: group.shortlist.length > 0,
      view: "homes" as View,
    },
  ];

  const completed =
    checklist.filter(
      (item) => item.done
    ).length;

  return (
    <>
      <section className="ft-summary">
        <div className="ft-summary-main">
          <div className="ft-summary-icon">
            <RoomaIcon
              name="home"
              size={29}
            />
          </div>

          <div className="ft-summary-text">
            <h2 dir="auto">
              {group.name}
            </h2>

            <p>
              <RoomaIcon
                name="pin"
                size={16}
              />

              <bdi>{group.city}</bdi>
            </p>

            <p>
              <RoomaIcon
                name="calendar"
                size={16}
              />

              <bdi>
                {group.dates.start}
                {" — "}
                {group.dates.end}
              </bdi>
            </p>

            <p>
              {group.archived
                ? tr
                  ? "Arşivlenmiş grup"
                  : "Archived group"
                : state.isOwner
                  ? tr
                    ? "Grup sahibi"
                    : "Group owner"
                  : tr
                    ? "Grup üyesi"
                    : "Group member"}
            </p>
          </div>
        </div>

        <div className="ft-summary-stats">
          <div>
            <small>{c[4]}</small>

            <strong>
              {group.members.length}
              {" / "}
              {group.capacity}
            </strong>
          </div>

          <div>
            <small>{c[15]}</small>

            <strong>
              <bdi>
                {money(budget?.total ?? 0)}
              </bdi>
            </strong>
          </div>

          <div>
            <small>{c[16]}</small>

            <strong>
              {budget?.open ?? 0}
            </strong>
          </div>

          <div>
            <small>{p.perPerson}</small>

            <strong>
              <bdi>
                {budget?.perPerson == null
                  ? "—"
                  : money(budget.perPerson)}
              </bdi>
            </strong>
          </div>
        </div>
      </section>

      <div className="ft-workspace">
        <nav
          className="ft-nav"
          aria-label={c[0]}
        >
          {tabs.map((tab) => (
            <button
              type="button"
              key={tab.id}
              aria-current={
                view === tab.id
                  ? "page"
                  : undefined
              }
              onClick={() =>
                setView(tab.id)
              }
            >
              {tab.label}
            </button>
          ))}

          <Link
            className="ft-button"
            href="/living-tools"
          >
            ROOMA Living
          </Link>
        </nav>

        <div className="ft-content">
          {view === "overview" && (
            <>
              <section className="ft-panel">
                <h2>
                  {tr
                    ? "Planlama adımları"
                    : "Planning checklist"}
                </h2>

                <progress
                  value={completed}
                  max={checklist.length}
                  aria-label={
                    tr
                      ? "Planlama ilerlemesi"
                      : "Planning progress"
                  }
                />

                <p>
                  {completed}
                  {" / "}
                  {checklist.length}
                </p>

                {checklist.map((item) => (
                  <button
                    key={item.view + item.label}
                    type="button"
                    className="ft-check-step"
                    onClick={() =>
                      setView(item.view)
                    }
                  >
                    <RoomaIcon
                      name={
                        item.done
                          ? "check"
                          : "arrow"
                      }
                    />

                    {item.label}
                  </button>
                ))}

                {budget?.affordable != null && (
                  <p className="ft-notice">
                    {budget.affordable
                      ? c[17]
                      : c[18]}
                  </p>
                )}

                <p className="ft-muted">
                  {p.costNote}
                </p>
              </section>
            </>
          )}

          {view === "members" && (
            <GroupMembers
              state={state}
              group={group}
            />
          )}

          {view === "homes" && (
            <GroupHomes
              state={state}
              group={group}
            />
          )}

          {view === "chat" && (
            <GroupChat
              state={state}
              group={group}
            />
          )}
{view === "backup" && (
  <CloudBackupPanel
    key={`${state.userId}:${group.id}`}
    groupId={group.id}
    archives={state.archives}
  />
)}

{view === "household" && (
  <CloudHouseholdPanel
    key={`${state.userId}:${group.id}:household`}
    preferredGroupId={group.id}
  />
)}

          {view === "plan" && (
            <section className="ft-panel">
              <h2>
                {tr
                  ? "Grup ayarları"
                  : "Group settings"}
              </h2>

              <GroupSettingsForm
                state={state}
                group={group}
              />

              {state.isOwner && (
                <div className="ft-subpanel">
                  <button
                    type="button"
                    className="ft-button"
                    disabled={disabled}
                    onClick={() =>
                      setConfirmArchive(
                        !confirmArchive
                      )
                    }
                  >
                    {group.archived
                      ? tr
                        ? "Grubu yeniden aç"
                        : "Reopen group"
                      : tr
                        ? "Grubu arşivle"
                        : "Archive group"}
                  </button>

                  {confirmArchive && (
                    <>
                      <p className="ft-muted">
                        {tr
                          ? "Grup ve mevcut kayıtları silinmeyecek. Arşivlenen grupta yeni katılım işlemleri kapatılır."
                          : "The group and its records will not be deleted. Archived groups do not accept new participation."}
                      </p>

                      <div className="ft-actions">
                        <button
                          type="button"
                          className="ft-primary"
                          disabled={disabled}
                          onClick={async () => {
                            const success =
                              await state.archiveGroup(
                                !group.archived,
                                true,
                                group.id
                              );

                            if (success) {
                              setConfirmArchive(false);
                            }
                          }}
                        >
                          {tr
                            ? "Onayla"
                            : "Confirm"}
                        </button>

                        <button
                          type="button"
                          className="ft-button"
                          onClick={() =>
                            setConfirmArchive(false)
                          }
                        >
                          {c[10]}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </>
  );
}

// ============================================
// 5. ÜYELER, BÜTÇELER VE DAVETLER
// ============================================

function GroupMembers({
  state,
  group,
}: {
  state: Controller;
  group: CloudHousingGroup;
}) {
  const { locale } = useLanguage();

  const c = groupCopy[locale];
  const p = planningCopy[locale];

  const tr = locale === "tr";

  const [alias, setAlias] =
    useState<string | null>(null);

  const [limit, setLimit] =
    useState<string | null>(null);

  const [status, setStatus] =
    useState("");

  const mine =
    state.myMembership;

  const name =
    alias ?? mine?.name ?? "";

  const budgetText =
    limit ?? String(mine?.budget ?? 0);

  function money(amount: number) {
    return new Intl.NumberFormat(
      locale,
      {
        style: "currency",
        currency: group.currency,
        maximumFractionDigits: 2,
      }
    ).format(amount);
  }

  async function saveMembership(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    const amount =
      parseAmount(budgetText);

    if (
      amount === null ||
      !name.trim()
    ) {
      setStatus(c[20]);
      return;
    }

    const success =
      await state.updateMembership(
        name.trim(),
        amount
      );

    if (success) {
      setAlias(null);
      setLimit(null);
    }

    setStatus(
      success ? p.saved : p.error
    );
  }

  async function copyToken(
    token: string
  ) {
    try {
      await navigator.clipboard.writeText(
        token
      );

      setStatus(p.copied);
    } catch {
      setStatus(p.copyFallback);
    }
  }

  return (
    <>
      <section className="ft-panel">
        <h2>
          <RoomaIcon name="people" />

          {c[4]}
          {" · "}
          {group.members.length}
          {" / "}
          {group.capacity}
        </h2>

        {group.members.map((member) => (
          <article
            key={member.id}
            className="ft-member"
          >
            <div>
              <strong dir="auto">
                {member.name}
              </strong>

              {member.id === group.ownerId && (
                <p className="ft-muted">
                  {tr
                    ? "Grup sahibi"
                    : "Group owner"}
                </p>
              )}

              {member.id === state.userId && (
                <p className="ft-muted">
                  {tr ? "Sen" : "You"}
                </p>
              )}
            </div>

            <bdi>
              {money(member.budget)}
            </bdi>
          </article>
        ))}

        {mine && (
          <form
            className="ft-form"
            onSubmit={saveMembership}
          >
            <h3>
              {tr
                ? "Kendi üyelik bilgilerin"
                : "Your membership details"}
            </h3>

            <label>
              {c[5]}

              <input
                value={name}
                maxLength={60}
                required
                disabled={
                  !state.canParticipate
                }
                onChange={(event) =>
                  setAlias(event.target.value)
                }
              />
            </label>

            <label>
              {c[7]}
              {" · "}
              {group.currency}

              <input
                value={budgetText}
                inputMode="decimal"
                disabled={
                  !state.canParticipate
                }
                onChange={(event) =>
                  setLimit(event.target.value)
                }
              />
            </label>

            <button
              type="submit"
              className="ft-primary"
              disabled={!state.canParticipate}
            >
              {tr ? "Kaydet" : "Save"}
            </button>
          </form>
        )}

        <p role="status">{status}</p>
      </section>

      {/* Sadece grup sahibi davet oluşturabilir */}

      {state.isOwner && (
        <section className="ft-panel">
          <h2>
            {tr
              ? "Grup davetleri"
              : "Group invitations"}
          </h2>

          <p className="ft-muted">
            {tr
              ? "Davet kodları tek kullanımlıktır ve 7 gün geçerlidir. Yalnızca katılmasını istediğin kişilerle paylaş."
              : "Invitation codes are single-use and valid for seven days. Share only with people you want to invite."}
          </p>

          <button
            type="button"
            className="ft-primary"
            disabled={
              !state.canEdit ||
              group.members.length >=
                group.capacity
            }
            onClick={() => {
              void state.createInvite();
            }}
          >
            <RoomaIcon name="plus" />

            {tr
              ? "Davet kodu oluştur"
              : "Create invitation"}
          </button>

          {state.invitationToken && (
            <div className="ft-subpanel">
              <input
                readOnly
                dir="ltr"
                aria-label={
                  tr
                    ? "Yeni davet kodu"
                    : "New invitation code"
                }
                value={state.invitationToken}
              />

              <button
                type="button"
                className="ft-button"
                onClick={() => {
                  void copyToken(
                    state.invitationToken!
                  );
                }}
              >
                {p.copy}
              </button>
            </div>
          )}

          {state.invites.map((invite) => {
            const active =
              isHousingInviteActive(invite);

            return (
              <article
                className="ft-subpanel"
                key={invite.id}
              >
                <strong>
                  {active
                    ? tr
                      ? "Aktif davet"
                      : "Active invitation"
                    : invite.usedAt
                      ? tr
                        ? "Kullanılmış"
                        : "Used"
                      : tr
                        ? "Geçersiz"
                        : "Unavailable"}
                </strong>

                <p className="ft-muted">
                  {new Date(
                    invite.expiresAt
                  ).toLocaleString(locale)}
                </p>

                {active && (
                  <>
                    <input
                      readOnly
                      dir="ltr"
                      value={invite.token}
                      aria-label={
                        tr
                          ? "Davet kodu"
                          : "Invitation code"
                      }
                    />

                    <div className="ft-actions">
                      <button
                        type="button"
                        className="ft-button"
                        onClick={() => {
                          void copyToken(
                            invite.token
                          );
                        }}
                      >
                        {p.copy}
                      </button>

                      <button
                        type="button"
                        className="ft-button"
                        disabled={
                          state.busy ||
                          state.loading
                        }
                        onClick={() => {
                          if (
                            window.confirm(
                              tr
                                ? "Davet iptal edilsin mi?"
                                : "Revoke this invitation?"
                            )
                          ) {
                            void state.revokeInvite(
                              invite.id,
                              true
                            );
                          }
                        }}
                      >
                        {tr
                          ? "Daveti iptal et"
                          : "Revoke invitation"}
                      </button>
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </section>
      )}
    </>
  );
}

// ============================================
// 6. GERÇEK İLANLAR VE ORTAK OYLAMALAR
// ============================================

function GroupHomes({
  state,
  group,
}: {
  state: Controller;
  group: CloudHousingGroup;
}) {
  const { locale, t } = useLanguage();

  const c = groupCopy[locale];
  const p = planningCopy[locale];

  const tr = locale === "tr";

  const [rooms, setRooms] =
    useState<PublishedRoom[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [reload, setReload] =
    useState(0);

  const [onlySaved, setOnlySaved] =
    useState(false);

  useEffect(() => {
    let active = true;

    getPublishedRooms()
      .then((data) => {
        if (active) {
          setRooms(data);
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(
            reason instanceof Error
              ? reason.message
              : p.error
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [reload, p.error]);

  const shortlisted =
    new Set(
      group.shortlist.map(String)
    );

  const publishedIds =
    new Set(
      rooms.map(
        (room) =>
          String(
            favoriteRoomDisplayId(
              room.id
            )
          )
      )
    );

  const unavailable =
    group.shortlist.filter(
      (id) =>
        !publishedIds.has(String(id))
    );

  const visible = rooms
    .filter((room) => {
      const selected =
        shortlisted.has(
          String(
            favoriteRoomDisplayId(
              room.id
            )
          )
        );

      if (onlySaved) {
        return selected;
      }

      return (
        selected ||
        foldCity(room.city) ===
          foldCity(group.city)
      );
    })
    .sort((a, b) => {
      const selectedA =
        shortlisted.has(
          String(
            favoriteRoomDisplayId(a.id)
          )
        );

      const selectedB =
        shortlisted.has(
          String(
            favoriteRoomDisplayId(b.id)
          )
        );

      return (
        Number(selectedB) -
        Number(selectedA)
      );
    });

  return (
    <section className="ft-panel">
      <h2>
        <RoomaIcon name="heart" />

        {tr
          ? "Ortak ilan listesi"
          : "Shared shortlist"}

        {" · "}

        {group.shortlist.length}
        {" / 20"}
      </h2>

      <div className="ft-actions">
        <button
          type="button"
          className="ft-button"
          aria-pressed={!onlySaved}
          onClick={() =>
            setOnlySaved(false)
          }
        >
          {tr
            ? "Tüm şehir ilanları"
            : "All city listings"}
        </button>

        <button
          type="button"
          className="ft-button"
          aria-pressed={onlySaved}
          onClick={() =>
            setOnlySaved(true)
          }
        >
          {tr
            ? "Seçilen ilanlar"
            : "Shortlisted listings"}
        </button>
      </div>

      {loading && (
        <p role="status">
          {tr
            ? "İlanlar yükleniyor..."
            : "Loading listings..."}
        </p>
      )}

      {error && (
        <div role="alert">
          <p>{error}</p>

          <button
            type="button"
            className="ft-button"
            onClick={() => {
              setError("");
              setLoading(true);
              setReload(
                (value) => value + 1
              );
            }}
          >
            {tr
              ? "Tekrar dene"
              : "Try again"}
          </button>
        </div>
      )}

      {!loading &&
        !error &&
        !visible.length && (
          <p className="ft-muted">
            {tr
              ? "Gösterilebilecek ilan bulunamadı."
              : "No listings available."}
          </p>
        )}

      <div className="ft-rooms">
        {!loading &&
          !error &&
          visible.map((room) => {
            const card =
              toCardRoom(room);

            const selected =
              shortlisted.has(
                String(card.id)
              );

            const votes =
              getHousingGroupRoomVotes(
                group,
                card.id,
                state.userId ?? undefined
              );

            return (
              <article
                key={room.id}
                className="ft-room"
              >
                <RoomCard room={card} />

                {room.currency !==
                  group.currency && (
                    <p className="ft-muted">
                      {tr
                        ? "Bu ilanın para birimi grup bütçesinden farklıdır."
                        : "This listing uses a different currency from the group budget."}
                    </p>
                  )}

                <button
                  type="button"
                  className="ft-button"
                  aria-pressed={selected}
                  disabled={
                    !state.canParticipate ||
                    (
                      !selected &&
                      group.shortlist.length >= 20
                    )
                  }
                  onClick={() => {
                    if (selected) {
                      void state.removeRoom(
                        card.id
                      );
                    } else {
                      void state.addRoom(
                        card.id
                      );
                    }
                  }}
                >
                  <RoomaIcon
                    name={
                      selected
                        ? "check"
                        : "plus"
                    }
                  />

                  {selected
                    ? p.remove
                    : p.shortlist}
                </button>

                {selected && (
                  <>
                    <div className="ft-votes">
                      <button
                        type="button"
                        className="ft-button"
                        disabled={
                          !state.canParticipate
                        }
                        aria-pressed={
                          votes.myVote === "yes"
                        }
                        onClick={() => {
                          void state.toggleVote(
                            card.id,
                            "yes"
                          );
                        }}
                      >
                        {c[9]}
                        {" · "}
                        {votes.yes}
                      </button>

                      <button
                        type="button"
                        className="ft-button"
                        disabled={
                          !state.canParticipate
                        }
                        aria-pressed={
                          votes.myVote === "no"
                        }
                        onClick={() => {
                          void state.toggleVote(
                            card.id,
                            "no"
                          );
                        }}
                      >
                        {c[10]}
                        {" · "}
                        {votes.no}
                      </button>
                    </div>

                    <p className="ft-muted">
                      {tr
                        ? "Oy bekleyen üyeler"
                        : "Pending votes"}

                      {": "}

                      {votes.pending}
                    </p>
                  </>
                )}

                {room.isDemo && (
                  <p className="ft-muted">
                    {t("sampleListings")}
                  </p>
                )}
              </article>
            );
          })}
      </div>

      {!loading &&
        !error &&
        unavailable.length > 0 && (
          <div className="ft-subpanel">
            <h3>
              {tr
                ? "Şu anda erişilemeyen ilanlar"
                : "Unavailable listings"}
            </h3>

            {unavailable.map((id) => (
              <div
                key={String(id)}
                className="ft-member"
              >
                <span>
                  {tr ? "İlan" : "Listing"}
                  {" · "}
                  {String(id)}
                </span>

                <button
                  type="button"
                  className="ft-button"
                  disabled={
                    !state.canParticipate
                  }
                  onClick={() => {
                    void state.removeRoom(id);
                  }}
                >
                  {p.remove}
                </button>
              </div>
            ))}
          </div>
        )}
    </section>
  );
}

// ============================================
// 7. GERÇEK GRUP MESAJLAŞMASI
// ============================================

function GroupChat({
  state,
  group,
}: {
  state: Controller;
  group: CloudHousingGroup;
}) {
  const { locale } = useLanguage();

  const c = groupCopy[locale];
  const p = planningCopy[locale];

  const tr = locale === "tr";

  const [message, setMessage] =
    useState("");

  const [status, setStatus] =
    useState("");

  async function send(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      !state.canParticipate ||
      !message.trim()
    ) {
      return;
    }

    const success =
      await state.sendMessage(
        message.trim()
      );

    if (success) {
      setMessage("");
    }

    setStatus(
      success ? p.saved : p.error
    );
  }

  return (
    <section className="ft-panel">
      <h2>
        <RoomaIcon name="chat" />
        {c[11]}
      </h2>

      <p className="ft-muted">
        {tr
          ? "Mesajlar gerçek grup üyeleriyle paylaşılır. Açık grup ekranı yaklaşık 15 saniyede bir güncellenir."
          : "Messages are shared with real group members. The open workspace refreshes approximately every 15 seconds."}
      </p>

      <div
        className="ft-chat"
        role="log"
        aria-live="polite"
      >
        {!group.notes.length && (
          <p className="ft-muted">
            {tr
              ? "Henüz mesaj yok."
              : "No messages yet."}
          </p>
        )}

        {group.notes.map((note) => (
          <article
            key={note.id}
            data-mine={
              note.memberId === state.userId
            }
          >
            <strong dir="auto">
              {group.members.find(
                (member) =>
                  member.id === note.memberId
              )?.name ??
                (
                  tr
                    ? "Önceki üye"
                    : "Former member"
                )}
            </strong>

            <time dateTime={note.at}>
              {new Date(
                note.at
              ).toLocaleString(
                locale,
                {
                  dateStyle: "short",
                  timeStyle: "short",
                }
              )}
            </time>

            <p dir="auto">
              {note.text}
            </p>
          </article>
        ))}
      </div>

      <form
        className="ft-form"
        onSubmit={send}
      >
        <label>
          {c[12]}

          <textarea
            rows={3}
            dir="auto"
            maxLength={1000}
            value={message}
            disabled={
              !state.canParticipate
            }
            onChange={(event) =>
              setMessage(event.target.value)
            }
          />
        </label>

        <p className="ft-muted">
          {message.length}
          {" / 1000"}
        </p>

        <button
          type="submit"
          className="ft-primary"
          disabled={
            !state.canParticipate ||
            !message.trim()
          }
        >
          <RoomaIcon name="chat" />

          {state.sending
            ? tr
              ? "Gönderiliyor..."
              : "Sending..."
            : tr
              ? "Mesaj gönder"
              : "Send message"}
        </button>
      </form>

      <p role="status">{status}</p>
    </section>
  );
}

// ============================================
// 8. CLOUD FIND TOGETHER CSS
// ============================================

const styles = `
.ft-root{
  width:min(100%,1280px);
  margin-inline:auto;
  padding:28px clamp(14px,3vw,36px) 56px;
  color:var(--rooma-ink);
  min-width:0;
  overflow-wrap:anywhere
}

.ft-root *{
  box-sizing:border-box
}

.ft-header{
  display:flex;
  align-items:end;
  justify-content:space-between;
  flex-wrap:wrap;
  gap:16px;
  padding-bottom:20px;
  border-bottom:1px solid var(--rooma-line)
}

.ft-header h1{
  font-size:clamp(1.9rem,4vw,2.65rem);
  font-weight:650;
  line-height:1.2;
  letter-spacing:-.035em
}

.ft-header p,
.ft-muted{
  color:var(--rooma-muted);
  font-size:.875rem;
  line-height:1.6
}

.ft-header p{
  margin-top:8px
}

.ft-panel{
  display:grid;
  align-content:start;
  gap:16px;
  min-width:0;
  border:1px solid var(--rooma-line);
  border-radius:14px;
  background:var(--rooma-surface);
  padding:clamp(14px,2.5vw,24px)
}

.ft-panel h2{
  display:flex;
  align-items:center;
  gap:10px;
  font-size:1.15rem;
  line-height:1.4;
  font-weight:650
}

.ft-panel h3{
  font-size:1rem;
  font-weight:600
}

.ft-space{
  margin-block:16px
}

.ft-subpanel{
  display:grid;
  gap:12px;
  padding:14px;
  border:1px solid var(--rooma-line);
  border-radius:10px;
  background:var(--rooma-raised);
  min-width:0
}

.ft-notice{
  display:flex;
  align-items:start;
  gap:10px;
  margin-block:16px;
  padding:14px;
  border:1px solid var(--rooma-line);
  border-radius:10px;
  background:var(--rooma-raised);
  font-size:.875rem;
  line-height:1.6
}

.ft-notice svg{
  flex:none
}

.ft-status{
  min-height:24px;
  margin-block:8px;
  font-size:.875rem;
  color:var(--rooma-muted)
}

.ft-actions{
  display:flex;
  flex-wrap:wrap;
  align-items:center;
  gap:8px
}

.ft-button,
.ft-primary{
  display:inline-flex;
  align-items:center;
  justify-content:center;
  gap:8px;
  min-height:46px;
  border-radius:10px;
  padding:10px 15px;
  font:inherit;
  font-size:.875rem;
  font-weight:600;
  text-decoration:none;
  cursor:pointer
}

.ft-button{
  color:var(--rooma-ink);
  border:1px solid var(--rooma-control);
  background:var(--rooma-surface)
}

.ft-primary{
  color:var(--rooma-on-accent,#242424);
  background:var(--rooma-lime,#c8e66b);
  border:1px solid transparent
}

.ft-button[aria-pressed=true]{
  background:var(--rooma-soft);
  border-color:var(--rooma-focus)
}

.ft-root button:disabled{
  opacity:.5;
  cursor:not-allowed
}

.ft-root :is(a,button,input,textarea):focus-visible{
  outline:2px solid var(--rooma-focus);
  outline-offset:3px
}

.ft-form,
.ft-form>fieldset{
  display:grid;
  gap:16px;
  min-width:0;
  padding:0;
  margin:0;
  border:0
}

.ft-form label{
  display:grid;
  gap:8px;
  font-size:.875rem;
  font-weight:550
}

.ft-form input:not([type=checkbox]),
.ft-form textarea,
.ft-subpanel>input{
  min-width:0;
  width:100%;
  border:1px solid var(--rooma-control);
  border-radius:10px;
  padding:12px;
  background:var(--rooma-canvas);
  color:var(--rooma-ink);
  min-height:48px;
  font:inherit
}

.ft-form textarea{
  resize:vertical
}

.ft-checkbox{
  display:flex;
  align-items:start;
  gap:10px;
  font-size:.875rem;
  line-height:1.5
}

.ft-checkbox input{
  flex:none;
  width:20px;
  height:20px;
  accent-color:var(--rooma-focus)
}

.ft-two{
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:12px
}

.ft-summary{
  display:grid;
  gap:18px;
  padding:20px;
  margin-block:20px;
  border:1px solid var(--rooma-line);
  border-radius:14px;
  background:var(--rooma-surface)
}

.ft-summary-main{
  display:flex;
  align-items:center;
  gap:14px
}

.ft-summary-icon{
  display:grid;
  place-items:center;
  width:64px;
  height:64px;
  flex:none;
  border-radius:14px;
  background:var(--rooma-soft)
}

.ft-summary-text{
  min-width:0
}

.ft-summary-text h2{
  font-size:1.4rem;
  font-weight:650
}

.ft-summary-text p{
  display:flex;
  align-items:center;
  gap:7px;
  margin-top:4px;
  font-size:.85rem;
  color:var(--rooma-muted)
}

.ft-summary-stats{
  display:grid;
  grid-template-columns:repeat(4,minmax(0,1fr));
  gap:12px
}

.ft-summary-stats>div{
  display:grid;
  gap:6px;
  padding:12px;
  border:1px solid var(--rooma-line);
  border-radius:10px;
  min-width:0
}

.ft-summary-stats small{
  color:var(--rooma-muted);
  font-size:.8rem
}

.ft-summary-stats strong{
  font-size:1.1rem;
  font-weight:650;
  font-variant-numeric:tabular-nums
}

.ft-workspace{
  display:grid;
  grid-template-columns:220px minmax(0,1fr);
  gap:20px;
  align-items:start
}

.ft-nav{
  display:grid;
  gap:5px;
  padding:8px;
  border:1px solid var(--rooma-line);
  border-radius:12px;
  background:var(--rooma-surface)
}

.ft-nav>button{
  text-align:start;
  font:inherit;
  font-size:.875rem;
  font-weight:550;
  border-radius:8px;
  min-height:46px;
  padding:12px;
  cursor:pointer
}

.ft-nav>button[aria-current=page]{
  background:var(--rooma-soft);
  font-weight:650
}

.ft-content{
  display:grid;
  gap:16px;
  min-width:0
}

.ft-root progress{
  width:100%;
  height:9px;
  accent-color:#78983f
}

.ft-check-step{
  display:flex;
  align-items:center;
  gap:12px;
  min-height:50px;
  padding:12px;
  border:1px solid var(--rooma-line);
  border-radius:10px;
  text-align:start;
  font-size:.875rem;
  cursor:pointer
}

.ft-member{
  display:flex;
  align-items:center;
  justify-content:space-between;
  flex-wrap:wrap;
  gap:12px;
  border-bottom:1px solid var(--rooma-line);
  padding-block:12px;
  font-size:.875rem
}

.ft-rooms{
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:16px
}

.ft-room{
  display:grid;
  align-content:start;
  gap:10px;
  min-width:0
}

.ft-votes{
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:8px
}

.ft-chat{
  display:grid;
  align-content:start;
  gap:10px;
  max-height:520px;
  min-height:180px;
  overflow-y:auto;
  padding:10px;
  background:var(--rooma-canvas);
  border-radius:12px
}

.ft-chat article{
  display:grid;
  gap:6px;
  width:fit-content;
  max-width:88%;
  padding:12px 14px;
  border-radius:12px;
  background:var(--rooma-surface);
  border:1px solid var(--rooma-line)
}

.ft-chat article[data-mine=true]{
  justify-self:end;
  background:var(--rooma-soft)
}

.ft-chat article strong{
  font-size:.8rem;
  font-weight:650
}

.ft-chat article time{
  color:var(--rooma-muted);
  font-size:.72rem
}

.ft-chat article p{
  white-space:pre-wrap;
  overflow-wrap:anywhere;
  font-size:.875rem;
  line-height:1.5
}

.ft-error{
  color:#991b1b;
  background:#fef2f2;
  border-color:#fecaca;
  margin-block:16px
}

/* Takvim ve tasarım seçicileri */

.ft-root .rh-select{
  position:relative;
  min-width:0;
  display:grid;
  gap:8px
}

.ft-root .rh-selectLabel{
  font-size:.875rem;
  font-weight:600
}

.ft-root .rh-selectTrigger{
  display:flex;
  align-items:center;
  gap:10px;
  width:100%;
  min-height:48px;
  padding:12px;
  border:1px solid var(--rooma-control);
  border-radius:10px;
  background:var(--rooma-canvas);
  color:var(--rooma-ink);
  font:inherit;
  text-align:start
}

.ft-root .rh-selectValue{
  flex:1;
  min-width:0
}

.ft-root .rh-selectMenu{
  position:absolute;
  inset-inline:0;
  top:100%;
  z-index:30;
  max-height:280px;
  overflow-y:auto;
  padding:4px;
  border:1px solid var(--rooma-line);
  border-radius:10px;
  background:var(--rooma-surface);
  box-shadow:0 8px 20px #0002
}

.ft-root .rh-selectMenu[hidden]{
  display:none
}

.ft-root .rh-selectOption{
  display:flex;
  align-items:center;
  justify-content:space-between;
  padding:10px;
  min-height:44px;
  border-radius:8px;
  cursor:pointer
}

.ft-root .rh-selectOption[aria-selected=true],
.ft-root .rh-selectOption[data-active=true]{
  background:var(--rooma-soft)
}

@media(hover:hover){
  .ft-button:hover,
  .ft-nav>button:hover{
    background:var(--rooma-raised)
  }

  .ft-primary:hover{
    background:var(--rooma-accent-hover)
  }
}

@media(max-width:850px){
  .ft-workspace{
    grid-template-columns:minmax(0,1fr)
  }

  .ft-nav{
    display:flex;
    flex-wrap:wrap
  }

  .ft-summary-stats{
    grid-template-columns:repeat(2,minmax(0,1fr))
  }
}

@media(max-width:560px){
  .ft-root{
    padding-block:20px 36px
  }

  .ft-rooms,
  .ft-two{
    grid-template-columns:minmax(0,1fr)
  }

  .ft-summary-icon{
    width:48px;
    height:48px
  }

  .ft-actions>button{
    flex:1
  }

  .ft-nav>button{
    flex:1 1 120px
  }
}
`;

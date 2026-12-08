
"use client";

import {
  useState,
  type FormEvent,
} from "react";

import Link from "next/link";

import HouseholdPanel from "@/components/ui/HouseholdPanel";
import DesignSelect from "@/components/ui/DesignSelect";
import DesignCalendar from "@/components/ui/DesignCalendar";
import RoomaIcon from "@/components/ui/RoomaIcon";

import { useLanguage } from "@/lib/useLanguage";

import {
  householdCopy,
  expenseCopy,
} from "@/lib/householdCopy";

import {
  parseCents,
  parseUnits,
  calculateSplit,
  splitModes,
  shares,
  contributions,
  moveOutIds,
  itemKinds,
  type Expense,
  type SplitMode,
  type ItemKind,
  type HouseItem,
} from "@/lib/householdPlan";

import {
  parseCalendarDate,
} from "@/lib/calendarDate";

import {
  type CloudExpense,
  type CloudHouseItem,
  type CloudSettlement,
} from "@/lib/supabase/household";

import {
  useHousehold,
} from "@/lib/useHousehold";

// ============================================
// 1. BİLEŞEN MODELLERİ
// ============================================

type Props = {
  preferredGroupId?: string | null;
};

type Controller =
  ReturnType<typeof useHousehold>;

type Tab =
  | "expenses"
  | "calendar"
  | "board"
  | "rules"
  | "moveOut"
  | "history";

function newId(): string {
  return Array.from(
    crypto.getRandomValues(new Uint8Array(16)),
    (value) => value.toString(16).padStart(2, "0")
  ).join("");
}

function units(cents: number): string {
  return (cents / 100).toFixed(2);
}

function money(
  cents: number,
  currency: string,
  locale: string
): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

function displayDate(
  value: string,
  locale: string
): string {
  const date = parseCalendarDate(value);

  if (!date) return "—";

  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}

function displayTimestamp(
  value: string,
  locale: string
): string {
  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

// ============================================
// 2. OTURUMA GÖRE HOUSEHOLD SEÇİMİ
// ============================================

export default function CloudHouseholdPanel({
  preferredGroupId,
}: Props) {
  const state = useHousehold(preferredGroupId);
  const { locale } = useLanguage();

  if (state.mode === "loading") {
    return (
      <section aria-busy="true">
        <p role="status">
          {locale === "tr"
            ? "Oturum kontrol ediliyor..."
            : "Checking your session..."}
        </p>
      </section>
    );
  }

  // Misafir kullanıcılar için orijinal
  // localStorage bileşeni çalışmaya devam eder.

  if (state.mode === "guest") {
    return <HouseholdPanel />;
  }

  return (
    <CloudHousehold
      key={state.userId}
      state={state}
    />
  );
}

// ============================================
// 3. HOUSEHOLD ANA EKRANI
// ============================================

function CloudHousehold({
  state,
}: {
  state: Controller;
}) {
  const { locale, dir } = useLanguage();

  const c = householdCopy[locale];
  const tr = locale === "tr";

  const [groupId, setGroupId] = useState("");
  const [confirmImport, setConfirmImport] = useState(false);
  const [status, setStatus] = useState("");

  const disabled = state.loading || state.busy;

  const household = state.household;

  const selectedGroup =
    state.eligibleGroups.find(
      (group) => group.id === groupId
    );

  async function create() {
    if (!selectedGroup || disabled) return;

    const confirmed = window.confirm(
      tr
        ? "Bu grubun mevcut üyeleriyle ortak ev çalışma alanı oluşturulsun mu?"
        : "Create a shared household with the current members of this group?"
    );

    if (!confirmed) return;

    const success = await state.createFromGroup(
      selectedGroup.id,
      true
    );

    if (success) {
      setGroupId("");
      setStatus(
        tr
          ? "Ev çalışma alanı oluşturuldu."
          : "Household created."
      );
    }
  }

  async function importLegacy() {
    if (
      !confirmImport ||
      !state.userId ||
      disabled
    ) return;

    const success = await state.importLegacy(
      true,
      state.userId
    );

    if (success) {
      setConfirmImport(false);

      setStatus(
        tr
          ? "Eski ev kayıtların arşivlendi."
          : "Previous household records archived."
      );
    }
  }

  const notices: Record<string, string> = {
    household_created: tr
      ? "Ev oluşturuldu."
      : "Household created.",

    household_archived: tr
      ? "Ev arşivlendi."
      : "Household archived.",

    household_reopened: tr
      ? "Ev yeniden açıldı."
      : "Household reopened.",

    expense_saved: tr
      ? "Harcama kaydedildi."
      : "Expense saved.",

    expense_voided: tr
      ? "Harcama kaldırıldı. Geçmiş kayıt korundu."
      : "Expense removed. Historical record retained.",

    payment_reported: tr
      ? "Ödeme bildirildi. Alıcının onayı bekleniyor."
      : "Payment reported. Awaiting recipient confirmation.",

    payment_confirmed: tr
      ? "Ödeme onaylandı."
      : "Payment confirmed.",

    payment_rejected: tr
      ? "Ödeme bildirimi reddedildi."
      : "Payment rejected.",

    payment_cancelled: tr
      ? "Ödeme bildirimi iptal edildi."
      : "Payment cancelled.",

    item_saved: c.save,
    item_updated: c.save,
    item_archived: c.remove,
    item_restored: c.save,

    rules_saved: c.save,

    rules_accepted: tr
      ? "Kuralları kabul ettin."
      : "Rules accepted.",

    rules_revoked: tr
      ? "Kural onayı geri alındı."
      : "Rules acceptance revoked.",

    move_out_updated: c.save,

    legacy_archived: tr
      ? "Eski kayıtların arşivlendi."
      : "Previous records archived.",

    refreshed: tr
      ? "Veriler güncellendi."
      : "Data refreshed.",
  };

  return (
    <section
      className="hh-cloud"
      lang={locale}
      dir={dir}
      aria-labelledby="hh-cloud-title"
      aria-busy={state.busy}
    >
      <style>{styles}</style>

      <header className="hh-heading">
        <div>
          <h2 id="hh-cloud-title">
            {c.title}
          </h2>

          <p>
            {tr
              ? "Gerçek ev arkadaşlarınla ortak giderleri, görevleri ve ev düzenini yönet."
              : "Manage shared expenses, chores and household arrangements with your housemates."}
          </p>
        </div>

        <Link
          href="/find-together"
          className="hh-btn"
        >
          <RoomaIcon name="people" />
          Find Together
        </Link>
      </header>

      <div className="hh-notice">
        <RoomaIcon name="info" />

        <span>
          {tr
            ? "ROOMA yalnızca ortak gider ve ödeme kayıtlarını yönetir. Banka üzerinden para transferi veya hukuki sözleşme oluşturmaz."
            : "ROOMA records shared expenses and payments. It does not transfer money or create legal contracts."}
        </span>
      </div>

      {state.loading && (
        <p role="status">
          {tr
            ? "Ev kayıtları yükleniyor..."
            : "Loading households..."}
        </p>
      )}

      {state.error && (
        <div className="hh-error" role="alert">
          <strong>
            {tr
              ? "İşlem tamamlanamadı."
              : "Operation could not be completed."}
          </strong>

          <p>{state.error}</p>

          <button
            type="button"
            className="hh-btn"
            disabled={disabled}
            onClick={() => {
              void state.refresh();
            }}
          >
            {tr
              ? "Verileri yeniden yükle"
              : "Reload data"}
          </button>
        </div>
      )}

      {/* Ev seçimi */}

      <section className="hh-panel">
        <h3>
          <RoomaIcon name="home" />

          {tr ? "Evlerim" : "My households"}
        </h3>

        {state.households.length > 0 && (
          <DesignSelect
            label={tr ? "Ev seç" : "Select household"}
            icon="location"
            value={state.selectedHouseholdId ?? ""}
            options={state.households.map((item) => ({
              value: item.id,
              label:
                item.name +
                (item.archived
                  ? tr
                    ? " (Arşiv)"
                    : " (Archived)"
                  : ""),
            }))}
            onChange={(value) => {
              if (!disabled) {
                void state.selectHousehold(value);
              }
            }}
          />
        )}

        {!state.households.length &&
          !state.loading &&
          !state.error && (
            <p>{c.needGroup}</p>
          )}

        <div className="hh-actions">
          <button
            type="button"
            className="hh-btn"
            disabled={disabled}
            onClick={() => {
              void state.refresh();
            }}
          >
            {tr ? "Yenile" : "Refresh"}
          </button>

          {household && (
            <button
              type="button"
              className="hh-btn"
              disabled={disabled || Boolean(state.error)}
              onClick={() => {
                const success = state.exportHousehold();

                if (success) {
                  setStatus(
                    tr
                      ? "JSON dışa aktarma başlatıldı."
                      : "JSON export started."
                  );
                }
              }}
            >
              {tr ? "JSON dışa aktar" : "Export JSON"}
            </button>
          )}
        </div>

        {state.eligibleGroups.length > 0 && (
          <div className="hh-subpanel">
            <h3>
              {tr
                ? "Yeni ortak ev oluştur"
                : "Create a household"}
            </h3>

            <DesignSelect
              label={c.import}
              icon="location"
              value={groupId}
              options={[
                {
                  value: "",
                  label: "—",
                },
                ...state.eligibleGroups.map((group) => ({
                  value: group.id,
                  label: group.name,
                })),
              ]}
              onChange={setGroupId}
            />

            {selectedGroup && (
              <>
                <p dir="auto">
                  {selectedGroup.city}
                  {" · "}
                  {selectedGroup.currency}
                </p>

                <p className="hh-muted">
                  {c.snapshot}
                </p>
              </>
            )}

            <button
              type="button"
              className="hh-primary"
              disabled={
                disabled ||
                !selectedGroup ||
                Boolean(state.error)
              }
              onClick={() => {
                void create();
              }}
            >
              <RoomaIcon name="plus" />

              {state.creating
                ? tr
                  ? "Oluşturuluyor..."
                  : "Creating..."
                : c.import}
            </button>
          </div>
        )}
      </section>

      {/* Eski yerel veri arşivleme */}

      {state.migrationAvailable && (
        <section className="hh-panel">
          <h3>
            {tr
              ? "Eski ev kayıtlarını koru"
              : "Preserve previous household records"}
          </h3>

          <p>
            {tr
              ? "Eski giderlerin, ödemelerin, görevlerin ve kuralların ham JSON olarak hesabına arşivlenecek. Tarayıcı kayıtların silinmeyecek ve gerçek kullanıcılara otomatik borç yazılmayacak."
              : "Your previous expenses, payments, tasks and rules will be archived as original JSON. Browser records will not be removed and no debts will automatically be assigned to real users."}
          </p>

          <label className="hh-check">
            <input
              type="checkbox"
              checked={confirmImport}
              disabled={disabled}
              onChange={(event) =>
                setConfirmImport(event.target.checked)
              }
            />

            <span>
              {tr
                ? "Bu kayıtların hesabıma arşivlenmesini onaylıyorum."
                : "I approve archiving these records in my account."}
            </span>
          </label>

          <button
            type="button"
            className="hh-primary"
            disabled={disabled || !confirmImport}
            onClick={() => {
              void importLegacy();
            }}
          >
            {state.migrating
              ? tr
                ? "Arşivleniyor..."
                : "Archiving..."
              : tr
                ? "Eski verilerimi arşivle"
                : "Archive previous data"}
          </button>
        </section>
      )}

      {/* Gerçek ev çalışma alanı */}

      {household && (
        <HouseholdWorkspace
          key={`${state.userId}:${household.id}`}
          state={state}
        />
      )}

      {/* Eski veri arşivleri */}

      {state.archives.length > 0 && (
        <section className="hh-panel">
          <h3>
            {tr
              ? "Önceki ev arşivlerin"
              : "Previous household archives"}
          </h3>

          {state.archives.map((archive) => (
            <article
              className="hh-line"
              key={archive.id}
            >
              <div>
                <strong>
                  {displayTimestamp(
                    archive.createdAt,
                    locale
                  )}
                </strong>

                <p className="hh-muted">
                  {tr
                    ? "Orijinal kayıt arşivi"
                    : "Original data archive"}
                </p>
              </div>

              <button
                type="button"
                className="hh-btn"
                disabled={disabled}
                onClick={() => {
                  state.exportLegacyArchive(archive.id);
                }}
              >
                {tr ? "JSON dışa aktar" : "Export JSON"}
              </button>
            </article>
          ))}
        </section>
      )}

      <p
        role="status"
        aria-live="polite"
        className="hh-status"
      >
        {state.busy
          ? tr
            ? "İşlem gerçekleştiriliyor..."
            : "Processing..."
          : state.notice
            ? notices[state.notice] ?? status
            : status}
      </p>
    </section>
  );
}

// ============================================
// 4. HOUSEHOLD ÇALIŞMA ALANI
// ============================================

function HouseholdWorkspace({
  state,
}: {
  state: Controller;
}) {
  const { locale } = useLanguage();

  const c = householdCopy[locale];
  const tr = locale === "tr";

  const household = state.household!;

  const [tab, setTab] = useState<Tab>("expenses");

  const tabs: Tab[] = [
    "expenses",
    "calendar",
    "board",
    "rules",
    "moveOut",
    "history",
  ];

  const sourceGroup = state.groups.find(
    (group) => group.id === household.groupId
  );

  const groupChanged =
    Boolean(
      sourceGroup &&
      (
        sourceGroup.name !== household.name ||
        sourceGroup.city !== household.city ||
        sourceGroup.currency !== household.currency ||
        sourceGroup.dates.start !== household.dates.start ||
        sourceGroup.dates.end !== household.dates.end
      )
    );

  async function archive() {
    const archived = !household.archived;

    const confirmed = window.confirm(
      archived
        ? tr
          ? "Ev arşivlensin mi? Finansal kayıtlar ve görevler korunacak."
          : "Archive this household? Financial records and tasks will be retained."
        : tr
          ? "Ev yeniden düzenlemeye açılsın mı?"
          : "Reopen this household for editing?"
    );

    if (!confirmed) return;

    await state.setArchived(
      archived,
      true,
      household.id
    );
  }

  return (
    <>
      <section className="hh-panel hh-house">
        <div>
          <h3 dir="auto">
            {household.name}
          </h3>

          <p dir="auto">
            {household.city}
            {" · "}
            <bdi>{household.currency}</bdi>
            {" · "}
            {state.activeMembers.length}
            {" "}
            {tr ? "üye" : "members"}
          </p>
        </div>

        <p className="hh-muted">
          {displayDate(household.dates.start, locale)}
          {" — "}
          {displayDate(household.dates.end, locale)}
        </p>

        <div className="hh-member-list">
          {household.members.map((member) => (
            <span
              className="hh-member-chip"
              key={member.id}
            >
              {member.name}

              {member.id === state.userId
                ? tr
                  ? " (Sen)"
                  : " (You)"
                : ""}
            </span>
          ))}
        </div>

        <p>{c.snapshot}</p>

        {groupChanged && (
          <p className="hh-notice">
            {c.groupChanged}
          </p>
        )}

        {household.archived && (
          <p className="hh-notice">
            {tr
              ? "Bu ev arşivlenmiş ve salt okunur durumdadır."
              : "This household is archived and read-only."}
          </p>
        )}
      </section>

      <div className="hh-summary">
        <div>
          <small>{c.total}</small>

          <strong>
            <bdi>
              {money(
                state.balance.total,
                household.currency,
                locale
              )}
            </bdi>
          </strong>
        </div>

        <div>
          <small>
            {tr ? "Benim bakiyem" : "My balance"}
          </small>

          <strong>
            <bdi>
              {money(
                Math.abs(state.myBalance),
                household.currency,
                locale
              )}
            </bdi>
          </strong>

          <small>
            {state.myBalance > 0
              ? c.receivable
              : state.myBalance < 0
                ? c.payable
                : c.even}
          </small>
        </div>

        <div>
          <small>
            {tr ? "Bekleyen ödemeler" : "Pending payments"}
          </small>

          <strong>
            {state.pendingPayments.all.length}
          </strong>
        </div>

        <div>
          <small>
            {tr ? "Açık görevler" : "Open tasks"}
          </small>

          <strong>
            {state.activeItems.filter(
              (item) => !item.done
            ).length}
          </strong>
        </div>
      </div>

      <nav
        className="hh-tabs"
        aria-label={c.title}
      >
        {tabs.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={tab === item}
            onClick={() => setTab(item)}
          >
            {item === "history"
              ? tr
                ? "Kayıt geçmişi"
                : "History"
              : c[item]}
          </button>
        ))}
      </nav>

      {/* Taslakları sekme değişiminde korumak
          için bölümler mounted kalır. */}

      <div hidden={tab !== "expenses"}>
        <ExpenseWorkspace state={state} />
      </div>

      <div hidden={tab !== "calendar"}>
        <ItemsWorkspace
          state={state}
          section="calendar"
        />
      </div>

      <div hidden={tab !== "board"}>
        <ItemsWorkspace
          state={state}
          section="board"
        />
      </div>

      <div hidden={tab !== "rules"}>
        <RulesWorkspace state={state} />
      </div>

      <div hidden={tab !== "moveOut"}>
        <MoveOutWorkspace state={state} />
      </div>

      {tab === "history" && (
        <HistoryWorkspace state={state} />
      )}

      {state.isOwner && (
        <section className="hh-panel">
          <h3>
            {tr ? "Ev yönetimi" : "Household settings"}
          </h3>

          <p className="hh-muted">
            {tr
              ? "Arşivleme mevcut giderleri, ödemeleri ve görevleri silmez."
              : "Archiving does not delete existing expenses, payments or tasks."}
          </p>

          <button
            type="button"
            className="hh-btn"
            disabled={
              state.busy ||
              state.loading ||
              Boolean(state.error) ||
              (
                !household.archived &&
                state.pendingPayments.all.length > 0
              )
            }
            onClick={() => {
              void archive();
            }}
          >
            {household.archived
              ? tr
                ? "Evi yeniden aç"
                : "Reopen household"
              : tr
                ? "Evi arşivle"
                : "Archive household"}
          </button>

          {!household.archived &&
            state.pendingPayments.all.length > 0 && (
              <p className="hh-muted">
                {tr
                  ? "Arşivlemeden önce bekleyen ödeme bildirimlerini sonuçlandır."
                  : "Resolve pending payments before archiving."}
              </p>
            )}
        </section>
      )}
    </>
  );
}

// ============================================
// 5. ORTAK GİDER FORMU VE HESAPLAMA
// ============================================

function ExpenseWorkspace({
  state,
}: {
  state: Controller;
}) {
  const { locale } = useLanguage();

  const c = householdCopy[locale];
  const s = expenseCopy[locale];

  const tr = locale === "tr";

  const household = state.household!;

  const members = state.activeMembers;
  const ids = members.map((member) => member.id);

  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");

  const [payer, setPayer] = useState(
    state.userId ?? ids[0] ?? ""
  );

  const [participants, setParticipants] = useState<string[]>(ids);

  const [method, setMethod] = useState<SplitMode>("equal");

  const [values, setValues] = useState<Record<string, string>>({});

  const [multiple, setMultiple] = useState(false);

  const [paidValues, setPaidValues] = useState<Record<string, string>>({});

  const [editing, setEditing] = useState<{
    id: string;
    revision: number;
  } | null>(null);

  const [status, setStatus] = useState("");

  const cents = parseCents(amount);

  const selected = ids.filter(
    (id) => participants.includes(id)
  );

  const splitInputs = Object.fromEntries(
    selected.map((id) => [
      id,
      values[id] ??
        (method === "shares"
          ? "1"
          : method === "adjustment"
            ? "0"
            : ""),
    ])
  );

  const split =
    cents !== null
      ? calculateSplit(
          cents,
          selected,
          method,
          splitInputs
        )
      : null;

  const parsedPaid = ids.map((id) => ({
    id,
    amount: parseUnits(paidValues[id] || "0"),
  }));

  const paidTotal = parsedPaid.reduce(
    (sum, entry) => sum + (entry.amount ?? 0),
    0
  );

  const paidValid =
    cents !== null &&
    (
      multiple
        ? parsedPaid.every(
            (entry) =>
              entry.amount !== null &&
              entry.amount >= 0
          ) &&
          paidTotal === cents
        : ids.includes(payer)
    );

  const paid: Record<string, number> =
    multiple
      ? Object.fromEntries(
          parsedPaid
            .filter(
              (entry) =>
                entry.amount !== null &&
                entry.amount > 0
            )
            .map((entry) => [
              entry.id,
              entry.amount!,
            ])
        )
      : cents !== null && payer
        ? { [payer]: cents }
        : {};

  const mainPayer = multiple
    ? Object.keys(paid)[0] ?? ""
    : payer;

  const ownContribution =
    state.isOwner ||
    Boolean(
      state.userId &&
      (paid[state.userId] ?? 0) > 0
    );

  const valid =
    state.canEdit &&
    Boolean(title.trim()) &&
    cents !== null &&
    Boolean(date) &&
    split !== null &&
    paidValid &&
    Boolean(mainPayer) &&
    (editing !== null || ownContribution);

  function resetExpense() {
    setTitle("");
    setAmount("");
    setDate("");
    setPayer(state.userId ?? ids[0] ?? "");
    setParticipants(ids);
    setMethod("equal");
    setValues({});
    setPaidValues({});
    setMultiple(false);
    setEditing(null);
    setStatus("");
  }

  async function submit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      !valid ||
      cents === null ||
      split === null
    ) {
      setStatus(c.invalid);
      return;
    }

    const expense: Expense = {
      id: editing?.id ?? newId(),
      title: title.trim(),
      date,
      cents,
      payer: mainPayer,
      participants: selected,
      allocations: split,
      paid,
      mode: method,
    };

    const success = await state.saveExpense(
      expense,
      editing?.revision ?? 0
    );

    if (success) {
      resetExpense();
    }
  }

  function editExpense(expense: CloudExpense) {
    if (!state.canEditExpense(expense)) return;

    setTitle(expense.title);
    setAmount(units(expense.cents));
    setDate(expense.date);
    setPayer(expense.payer);
    setParticipants([...expense.participants]);

    // Kaydedilmiş kesin dağılım korunur.
    // Önceki yüzde/pay girdileri SQL'de ayrıca
    // tutulmadığı için düzenleme exact modunda açılır.

    setMethod("exact");

    setValues(
      Object.fromEntries(
        Object.entries(shares(expense)).map(
          ([id, value]) => [id, units(value)]
        )
      )
    );

    const contributionsMap = contributions(expense);

    setMultiple(
      Object.values(contributionsMap).filter(
        (value) => value > 0
      ).length > 1
    );

    setPaidValues(
      Object.fromEntries(
        Object.entries(contributionsMap).map(
          ([id, value]) => [id, units(value)]
        )
      )
    );

    setEditing({
      id: expense.id,
      revision: expense.revision,
    });

    setStatus("");
  }

  async function removeExpense(expense: CloudExpense) {
    if (!state.canEditExpense(expense)) return;

    const confirmed = window.confirm(
      tr
        ? "Bu harcama aktif giderlerden kaldırılsın mı? Önceki kayıt korunacak."
        : "Remove this expense from active expenses? Its historical record will be retained."
    );

    if (!confirmed) return;

    const success = await state.removeExpense(
      expense.id,
      expense.revision,
      true
    );

    if (
      success &&
      editing?.id === expense.id
    ) {
      resetExpense();
    }
  }

  function name(id: string) {
    return household.members.find(
      (member) => member.id === id
    )?.name ?? c.unassigned;
  }

  function format(cents: number) {
    return money(
      cents,
      household.currency,
      locale
    );
  }

  return (
    <>
      <div className="hh-grid">
        <section className="hh-panel">
          <h3>
            <RoomaIcon name="wallet" />

            {editing
              ? tr
                ? "Harcamayı düzenle"
                : "Edit expense"
              : c.expenses}
          </h3>

          <form
            className="hh-form"
            onSubmit={submit}
          >
            <fieldset
              className="hh-fields"
              disabled={!state.canEdit}
            >
              <label>
                {c.description}

                <input
                  required
                  maxLength={120}
                  dir="auto"
                  value={title}
                  onChange={(event) =>
                    setTitle(event.target.value)
                  }
                />
              </label>

              <label>
                {c.amount}
                {" ("}
                {household.currency}
                {")"}

                <input
                  required
                  inputMode="decimal"
                  maxLength={14}
                  value={amount}
                  onChange={(event) =>
                    setAmount(event.target.value)
                  }
                />
              </label>

              <DesignCalendar
                label={c.date}
                value={date}
                onChange={setDate}
                required
                popover
              />

              <label className="hh-check">
                <input
                  type="checkbox"
                  checked={multiple}
                  onChange={(event) =>
                    setMultiple(event.target.checked)
                  }
                />

                <span>{s.multiple}</span>
              </label>

              {!multiple ? (
                <DesignSelect
                  label={c.payer}
                  icon="wallet"
                  value={payer}
                  options={members.map((member) => ({
                    value: member.id,
                    label: member.name,
                  }))}
                  onChange={setPayer}
                />
              ) : (
                <fieldset className="hh-checks">
                  <legend>
                    {s.contributed}
                    {" ("}
                    {household.currency}
                    {")"}
                  </legend>

                  {members.map((member) => (
                    <label
                      className="hh-moneyrow"
                      key={member.id}
                    >
                      <span dir="auto">
                        {member.name}
                      </span>

                      <input
                        aria-label={`${s.contributed}: ${member.name}`}
                        inputMode="decimal"
                        maxLength={14}
                        placeholder="0"
                        value={paidValues[member.id] ?? ""}
                        onChange={(event) =>
                          setPaidValues((old) => ({
                            ...old,
                            [member.id]: event.target.value,
                          }))
                        }
                      />
                    </label>
                  ))}

                  <p>
                    {s.remaining}
                    {": "}
                    <bdi>
                      {format((cents ?? 0) - paidTotal)}
                    </bdi>
                  </p>

                  {!paidValid && (
                    <p role="status">
                      {s.paidInvalid}
                    </p>
                  )}

                  <p className="hh-muted">
                    {tr
                      ? "Diğer üyelerin katkılarını yalnızca doğruluğundan emin olduğunda kaydet."
                      : "Record other members' contributions only when you have verified them."}
                  </p>
                </fieldset>
              )}

              <fieldset className="hh-checks">
                <legend>
                  {c.participants}
                </legend>

                {members.map((member) => (
                  <label key={member.id}>
                    <input
                      type="checkbox"
                      checked={participants.includes(member.id)}
                      onChange={(event) =>
                        setParticipants((old) =>
                          event.target.checked
                            ? [...old, member.id]
                            : old.filter(
                                (id) => id !== member.id
                              )
                        )
                      }
                    />

                    <span dir="auto">
                      {member.name}
                    </span>
                  </label>
                ))}
              </fieldset>

              <DesignSelect
                label={s.method}
                icon="wallet"
                value={method}
                options={splitModes.map((item) => ({
                  value: item,
                  label: s[item],
                }))}
                onChange={(value) => {
                  const next = splitModes.find(
                    (item) => item === value
                  );

                  if (next) {
                    setMethod(next);
                    setValues({});
                  }
                }}
              />

              {method === "adjustment" && (
                <p className="hh-muted">
                  {s.adjustHint}
                </p>
              )}

              {method !== "equal" && (
                <fieldset className="hh-checks">
                  <legend>
                    {s[method]}
                    {" "}
                    {method === "percent"
                      ? "(%)"
                      : method === "shares"
                        ? ""
                        : `(${household.currency})`}
                  </legend>

                  {selected.map((id) => (
                    <label
                      key={id}
                      className="hh-moneyrow"
                    >
                      <span dir="auto">
                        {name(id)}
                      </span>

                      <input
                        aria-label={`${s[method]}: ${name(id)}`}
                        inputMode={
                          method === "adjustment"
                            ? "text"
                            : "decimal"
                        }
                        maxLength={14}
                        value={splitInputs[id] ?? ""}
                        onChange={(event) =>
                          setValues((old) => ({
                            ...old,
                            [id]: event.target.value,
                          }))
                        }
                      />
                    </label>
                  ))}

                  {!split && (
                    <p role="status">
                      {s.splitInvalid}
                    </p>
                  )}
                </fieldset>
              )}

              {split && (
                <div className="hh-splitPreview">
                  <h4>{s.allocated}</h4>

                  {selected.map((id) => (
                    <div key={id}>
                      <span dir="auto">{name(id)}</span>

                      <bdi>
                        {format(split[id] ?? 0)}
                      </bdi>
                    </div>
                  ))}
                </div>
              )}

              {!ownContribution && !editing && (
                <p className="hh-muted">
                  {tr
                    ? "Yeni bir gider kaydetmek için ödeme katkın bulunmalıdır."
                    : "You must have contributed to a new expense to record it."}
                </p>
              )}

              <button
                type="submit"
                className="hh-primary"
                disabled={!valid}
              >
                <RoomaIcon
                  name={editing ? "check" : "plus"}
                />

                {state.savingExpense
                  ? tr
                    ? "Kaydediliyor..."
                    : "Saving..."
                  : editing
                    ? c.save
                    : c.add}
              </button>
            </fieldset>

            {editing && (
              <button
                type="button"
                className="hh-btn"
                disabled={state.busy}
                onClick={resetExpense}
              >
                {c.cancel}
              </button>
            )}
          </form>

          <p role="status">{status}</p>
        </section>

        <div className="hh-stack">
          <BalanceWorkspace state={state} />

          <section className="hh-panel">
            <h3>{c.expenses}</h3>

            {state.activeExpenses.length === 0 && (
              <p>{c.empty}</p>
            )}

            {[...state.activeExpenses]
              .sort((a, b) =>
                b.date.localeCompare(a.date)
              )
              .map((expense) => (
                <article
                  key={expense.id}
                  className="hh-expense"
                >
                  <div className="hh-line">
                    <div>
                      <strong dir="auto">
                        {expense.title}
                      </strong>

                      <p className="hh-muted">
                        {displayDate(expense.date, locale)}
                      </p>
                    </div>

                    <strong>
                      <bdi>{format(expense.cents)}</bdi>
                    </strong>
                  </div>

                  <p className="hh-muted">
                    {c.payer}
                    {": "}
                    {name(expense.payer)}
                  </p>

                  <p className="hh-muted">
                    {s.method}
                    {": "}
                    {s[expense.mode]}
                  </p>

                  <details className="hh-details">
                    <summary>
                      {s.allocated}
                    </summary>

                    {Object.entries(shares(expense)).map(
                      ([id, value]) => (
                        <div
                          className="hh-line"
                          key={id}
                        >
                          <span dir="auto">
                            {name(id)}
                          </span>

                          <bdi>{format(value)}</bdi>
                        </div>
                      )
                    )}

                    <h4>{s.contributed}</h4>

                    {Object.entries(contributions(expense)).map(
                      ([id, value]) => (
                        <div
                          className="hh-line"
                          key={id}
                        >
                          <span dir="auto">{name(id)}</span>

                          <bdi>{format(value)}</bdi>
                        </div>
                      )
                    )}
                  </details>

                  {state.canEditExpense(expense) && (
                    <div className="hh-actions">
                      <button
                        type="button"
                        className="hh-btn"
                        onClick={() =>
                          editExpense(expense)
                        }
                      >
                        {tr ? "Düzenle" : "Edit"}
                      </button>

                      <button
                        type="button"
                        className="hh-btn"
                        onClick={() => {
                          void removeExpense(expense);
                        }}
                      >
                        <RoomaIcon name="trash" />
                        {c.remove}
                      </button>
                    </div>
                  )}
                </article>
              ))}

            {state.voidedExpenses.length > 0 && (
              <details className="hh-details">
                <summary>
                  {tr
                    ? "Kaldırılan giderler"
                    : "Removed expenses"}
                  {" · "}
                  {state.voidedExpenses.length}
                </summary>

                {state.voidedExpenses.map((expense) => (
                  <div
                    key={expense.id}
                    className="hh-line"
                  >
                    <span dir="auto">
                      {expense.title}
                    </span>

                    <bdi>
                      {format(expense.cents)}
                    </bdi>
                  </div>
                ))}
              </details>
            )}

            {household.settlements.some(
              (payment) =>
                payment.status === "pending" ||
                payment.status === "confirmed"
            ) && (
              <p className="hh-notice">
                {tr
                  ? "Bekleyen veya onaylanmış ödeme kayıtları bulunduğu için mevcut giderleri değiştirme ve kaldırma işlemleri kısıtlandı."
                  : "Editing and removing existing expenses is restricted while pending or confirmed payments exist."}
              </p>
            )}
          </section>
        </div>
      </div>

      <PaymentWorkspace state={state} />
    </>
  );
}

// ============================================
// 6. BORÇ VE ALACAK ÖZETİ
// ============================================

function BalanceWorkspace({
  state,
}: {
  state: Controller;
}) {
  const { locale } = useLanguage();

  const c = householdCopy[locale];

  const household = state.household!;

  return (
    <section className="hh-panel">
      <h3>{c.balances}</h3>

      <div className="hh-total">
        <p>{c.total}</p>

        <strong>
          <bdi>
            {money(
              state.balance.total,
              household.currency,
              locale
            )}
          </bdi>
        </strong>
      </div>

      {state.balance.balances.map((balance) => (
        <div
          className="hh-line"
          key={balance.id}
        >
          <div>
            <strong dir="auto">
              {balance.name}
            </strong>

            <p className="hh-muted">
              {balance.cents > 0
                ? c.receivable
                : balance.cents < 0
                  ? c.payable
                  : c.even}
            </p>
          </div>

          <strong
            className="hh-balance"
            data-positive={balance.cents > 0}
          >
            <bdi>
              {money(
                Math.abs(balance.cents),
                household.currency,
                locale
              )}
            </bdi>
          </strong>
        </div>
      ))}

      <p className="hh-muted">
        {locale === "tr"
          ? "Bekleyen ödeme bildirimleri bakiyeye dahil edilmez."
          : "Pending payment reports are not included in balances."}
      </p>
    </section>
  );
}

// ============================================
// 7. GERÇEK ÖDEME BİLDİRİMLERİ
// ============================================

function PaymentWorkspace({
  state,
}: {
  state: Controller;
}) {
  const { locale } = useLanguage();

  const c = householdCopy[locale];
  const s = expenseCopy[locale];

  const tr = locale === "tr";

  const household = state.household!;

  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");

  const [confirmed, setConfirmed] = useState(false);

  const available =
    recipient
      ? state.availablePayment(recipient)
      : 0;

  const cents = parseCents(amount);

  const valid =
    state.canEdit &&
    Boolean(recipient) &&
    Boolean(date) &&
    confirmed &&
    cents !== null &&
    cents <= available;

  const recipients = state.activeMembers.filter(
    (member) =>
      member.id !== state.userId &&
      state.availablePayment(member.id) > 0
  );

  function name(id: string) {
    return household.members.find(
      (member) => member.id === id
    )?.name ?? c.unassigned;
  }

  function format(cents: number) {
    return money(
      cents,
      household.currency,
      locale
    );
  }

  async function submit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!valid || cents === null) return;

    const success = await state.reportPayment(
      recipient,
      cents,
      date,
      true
    );

    if (success) {
      setRecipient("");
      setAmount("");
      setDate("");
      setConfirmed(false);
    }
  }

  async function decide(
    payment: CloudSettlement,
    decision: "confirmed" | "rejected" | "cancelled"
  ) {
    const message =
      decision === "confirmed"
        ? tr
          ? "Bu ödemeyi gerçekten aldığını onaylıyor musun? Borç ve alacak bakiyesi güncellenecek."
          : "Confirm that you received this payment? Debt and receivable balances will be updated."
        : decision === "rejected"
          ? tr
            ? "Bu ödeme bildirimi reddedilsin mi?"
            : "Reject this payment report?"
          : tr
            ? "Ödeme bildirimin iptal edilsin mi?"
            : "Cancel your payment report?";

    if (!window.confirm(message)) return;

    await state.resolvePayment(
      payment.id,
      decision,
      payment.revision,
      true
    );
  }

  const statusLabels = {
    pending: tr ? "Onay bekliyor" : "Pending",
    confirmed: tr ? "Onaylandı" : "Confirmed",
    rejected: tr ? "Reddedildi" : "Rejected",
    cancelled: tr ? "İptal edildi" : "Cancelled",
  };

  return (
    <div className="hh-grid">
      <section className="hh-panel">
        <h3>
          <RoomaIcon name="wallet" />
          {s.settle}
        </h3>

        <p>{s.suggested}</p>

        {state.suggestedPayments.length === 0 && (
          <p>{s.fullySettled}</p>
        )}

        {state.suggestedPayments.map((payment) => {
          const allowed = Math.min(
            payment.cents,
            state.availablePayment(payment.to)
          );

          return (
            <article
              className="hh-transfer"
              key={`${payment.from}:${payment.to}`}
            >
              <span dir="auto">
                {name(payment.from)}
                {" → "}
                {name(payment.to)}
              </span>

              <strong>
                <bdi>
                  {format(payment.cents)}
                </bdi>
              </strong>

              {payment.from === state.userId && (
                <button
                  type="button"
                  className="hh-btn"
                  disabled={!state.canEdit || allowed <= 0}
                  onClick={() => {
                    setRecipient(payment.to);
                    setAmount(units(allowed));
                    setConfirmed(false);
                  }}
                >
                  {s.record}
                </button>
              )}
            </article>
          );
        })}

        <form
          className="hh-form"
          onSubmit={submit}
        >
          <fieldset
            className="hh-fields"
            disabled={!state.canEdit}
          >
            <h3>
              {tr
                ? "Ödeme bildir"
                : "Report a payment"}
            </h3>

            <DesignSelect
              label={tr ? "Alıcı" : "Recipient"}
              icon="wallet"
              value={recipient}
              options={[
                {
                  value: "",
                  label: "—",
                },

                ...recipients.map((member) => ({
                  value: member.id,
                  label: member.name,
                })),
              ]}
              onChange={(value) => {
                setRecipient(value);
                setConfirmed(false);
              }}
            />

            <p className="hh-muted">
              {tr
                ? "Bildirilebilecek ödeme"
                : "Available payment"}

              {": "}

              <bdi>{format(available)}</bdi>
            </p>

            <label>
              {c.amount}

              <input
                required
                inputMode="decimal"
                maxLength={14}
                value={amount}
                onChange={(event) => {
                  setAmount(event.target.value);
                  setConfirmed(false);
                }}
              />
            </label>

            <DesignCalendar
              label={c.date}
              value={date}
              required
              popover
              onChange={(value) => {
                setDate(value);
                setConfirmed(false);
              }}
            />

            <label className="hh-check">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) =>
                  setConfirmed(event.target.checked)
                }
              />

              <span>
                {tr
                  ? "Bu ödemeyi ROOMA dışında gerçekleştirdiğimi onaylıyorum."
                  : "I confirm that I made this payment outside ROOMA."}
              </span>
            </label>

            <button
              type="submit"
              className="hh-primary"
              disabled={!valid}
            >
              {state.reportingPayment
                ? tr
                  ? "Bildiriliyor..."
                  : "Submitting..."
                : s.record}
            </button>
          </fieldset>
        </form>
      </section>

      <section className="hh-panel">
        <h3>
          {tr ? "Ödeme geçmişi" : "Payment history"}
        </h3>

        {household.settlements.length === 0 && (
          <p>{c.empty}</p>
        )}

        {[...household.settlements]
          .sort((a, b) =>
            b.createdAt.localeCompare(a.createdAt)
          )
          .map((payment) => (
            <article
              key={payment.id}
              className="hh-expense"
            >
              <div className="hh-line">
                <strong dir="auto">
                  {name(payment.from)}
                  {" → "}
                  {name(payment.to)}
                </strong>

                <strong>
                  <bdi>
                    {format(payment.cents)}
                  </bdi>
                </strong>
              </div>

              <p className="hh-muted">
                {displayDate(payment.date, locale)}
              </p>

              <span
                className="hh-payment-status"
                data-status={payment.status}
              >
                {statusLabels[payment.status]}
              </span>

              {state.canConfirmPayment(payment) && (
                <div className="hh-actions">
                  <button
                    type="button"
                    className="hh-primary"
                    onClick={() => {
                      void decide(payment, "confirmed");
                    }}
                  >
                    {tr ? "Ödemeyi onayla" : "Confirm payment"}
                  </button>

                  <button
                    type="button"
                    className="hh-btn"
                    onClick={() => {
                      void decide(payment, "rejected");
                    }}
                  >
                    {tr ? "Reddet" : "Reject"}
                  </button>
                </div>
              )}

              {state.canCancelPayment(payment) && (
                <button
                  type="button"
                  className="hh-btn"
                  onClick={() => {
                    void decide(payment, "cancelled");
                  }}
                >
                  {c.cancel}
                </button>
              )}
            </article>
          ))}
      </section>
    </div>
  );
}

// ============================================
// 8. TAKVİM, GÖREVLER VE ORTAK EV PANOSU
// ============================================

function ItemsWorkspace({
  state,
  section,
}: {
  state: Controller;
  section: "calendar" | "board";
}) {
  const { locale } = useLanguage();

  const c = householdCopy[locale];
  const tr = locale === "tr";

  const household = state.household!;

  const kinds: ItemKind[] =
    section === "calendar"
      ? ["event", "chore"]
      : ["shopping", "repair", "notice"];

  const [kind, setKind] = useState<ItemKind>(kinds[0]);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [assignee, setAssignee] = useState("");

  const [editing, setEditing] = useState<{
    id: string;
    revision: number;
    done: boolean;
  } | null>(null);

  const [showArchived, setShowArchived] = useState(false);

  const valid =
    state.canEdit &&
    Boolean(title.trim()) &&
    (
      !["event", "chore"].includes(kind) ||
      Boolean(date)
    );

  function reset() {
    setKind(kinds[0]);
    setTitle("");
    setDate("");
    setAssignee("");
    setEditing(null);
  }

  async function submit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!valid) return;

    const item: HouseItem = {
      id: editing?.id ?? newId(),
      kind,
      title: title.trim(),
      date,
      assignee,
      done: editing?.done ?? false,
    };

    const success = await state.saveItem(
      item,
      editing?.revision ?? 0
    );

    if (success) reset();
  }

  function edit(item: CloudHouseItem) {
    if (
      !state.canEditItem(item) ||
      item.archived
    ) return;

    setKind(item.kind);
    setTitle(item.title);
    setDate(item.date);
    setAssignee(item.assignee);

    setEditing({
      id: item.id,
      revision: item.revision,
      done: item.done,
    });
  }

  async function archive(
    item: CloudHouseItem
  ) {
    if (!state.canEditItem(item)) return;

    const confirmed = window.confirm(
      item.archived
        ? tr
          ? "Görev yeniden açılsın mı?"
          : "Restore this item?"
        : tr
          ? "Görev arşivlensin mi? Önceki kayıt korunacak."
          : "Archive this item? Its previous record will be retained."
    );

    if (!confirmed) return;

    const success = await state.archiveItem(
      item.id,
      !item.archived,
      item.revision,
      true
    );

    if (success && editing?.id === item.id) {
      reset();
    }
  }

  const items = (
    showArchived
      ? state.archivedItems
      : state.activeItems
  )
    .filter((item) =>
      section === "calendar"
        ? Boolean(item.date)
        : !["event", "chore"].includes(item.kind)
    )
    .sort((a, b) =>
      Number(a.done) - Number(b.done) ||
      (a.date || "9999").localeCompare(b.date || "9999")
    );

  return (
    <div className="hh-grid">
      <section className="hh-panel">
        <h3>
          <RoomaIcon
            name={section === "calendar" ? "calendar" : "note"}
          />

          {c[section]}
        </h3>

        <form
          className="hh-form"
          onSubmit={submit}
        >
          <fieldset
            className="hh-fields"
            disabled={!state.canEdit}
          >
            <DesignSelect
              label={c[section]}
              icon="location"
              value={kind}
              options={kinds.map((item) => ({
                value: item,
                label: c[item],
              }))}
              onChange={(value) => {
                const next = itemKinds.find(
                  (item) =>
                    item === value &&
                    kinds.includes(item)
                );

                if (next) setKind(next);
              }}
            />

            <label>
              {c.description}

              <input
                required
                maxLength={160}
                dir="auto"
                value={title}
                onChange={(event) =>
                  setTitle(event.target.value)
                }
              />
            </label>

            <DesignCalendar
              label={c.date}
              value={date}
              onChange={setDate}
              required={section === "calendar"}
              popover
            />

            <DesignSelect
              label={c.assignee}
              icon="location"
              value={assignee}
              options={[
                {
                  value: "",
                  label: c.unassigned,
                },

                ...state.activeMembers.map((member) => ({
                  value: member.id,
                  label: member.name,
                })),
              ]}
              onChange={setAssignee}
            />

            <button
              type="submit"
              className="hh-primary"
              disabled={!valid}
            >
              <RoomaIcon
                name={editing ? "check" : "plus"}
              />

              {editing ? c.save : c.add}
            </button>
          </fieldset>

          {editing && (
            <button
              type="button"
              className="hh-btn"
              disabled={state.busy}
              onClick={reset}
            >
              {c.cancel}
            </button>
          )}
        </form>
      </section>

      <section className="hh-panel">
        <h3>{c[section]}</h3>

        <div className="hh-actions">
          <button
            type="button"
            className="hh-btn"
            aria-pressed={!showArchived}
            onClick={() =>
              setShowArchived(false)
            }
          >
            {tr ? "Aktif kayıtlar" : "Active items"}
          </button>

          <button
            type="button"
            className="hh-btn"
            aria-pressed={showArchived}
            onClick={() =>
              setShowArchived(true)
            }
          >
            {tr ? "Arşiv" : "Archived"}
          </button>
        </div>

        {items.length === 0 && (
          <p>{c.empty}</p>
        )}

        {items.map((item) => (
          <article
            key={item.id}
            className="hh-task"
          >
            <label className="hh-check">
              <input
                type="checkbox"
                checked={item.done}
                disabled={!state.canCompleteItem(item)}
                onChange={(event) => {
                  void state.setItemDone(
                    item.id,
                    event.target.checked,
                    item.revision
                  );
                }}
              />

              <span>
                <strong
                  dir="auto"
                  className={item.done ? "hh-done" : ""}
                >
                  {item.title}
                </strong>

                <small className="hh-muted">
                  {c[item.kind]}

                  {item.date
                    ? ` · ${displayDate(item.date, locale)}`
                    : ""}

                  {" · "}

                  {household.members.find(
                    (member) => member.id === item.assignee
                  )?.name ?? c.unassigned}
                </small>
              </span>
            </label>

            {state.canEditItem(item) && (
              <div className="hh-actions">
                {!item.archived && (
                  <button
                    type="button"
                    className="hh-btn"
                    onClick={() => edit(item)}
                  >
                    {tr ? "Düzenle" : "Edit"}
                  </button>
                )}

                <button
                  type="button"
                  className="hh-btn"
                  onClick={() => {
                    void archive(item);
                  }}
                >
                  {item.archived
                    ? tr
                      ? "Geri yükle"
                      : "Restore"
                    : c.remove}
                </button>
              </div>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}

// ============================================
// 9. EV KURALLARI VE GERÇEK KULLANICI ONAYLARI
// ============================================

function RulesWorkspace({
  state,
}: {
  state: Controller;
}) {
  const { locale } = useLanguage();

  const c = householdCopy[locale];
  const tr = locale === "tr";

  const household = state.household!;

  const [draft, setDraft] = useState<string | null>(null);

  const [draftRevision, setDraftRevision] =
    useState<number | null>(null);

  const changed =
    draft !== null &&
    draftRevision !== household.rulesRevision;

  async function save() {
    if (
      !state.canEdit ||
      !state.isOwner ||
      draft === null ||
      draftRevision === null ||
      changed
    ) return;

    const success = await state.saveRules(
      draft,
      draftRevision
    );

    if (success) {
      setDraft(null);
      setDraftRevision(null);
    }
  }

  return (
    <section className="hh-panel">
      <h3>
        <RoomaIcon name="note" />
        {c.rules}
      </h3>

      <p>
        {tr
          ? "Kurallar değiştiğinde yeni bir sürüm oluşturulur. Önceki onaylar geçmişte korunur ancak yeni sürüm için yeniden onay gerekir."
          : "Changing the rules creates a new version. Previous acceptances remain in history, but the new version requires new acceptance."}
      </p>

      <p className="hh-muted">
        {tr ? "Kural sürümü" : "Rules version"}
        {": "}
        {household.rulesRevision}
      </p>

      {state.isOwner && !household.archived ? (
        <>
          <label className="hh-form">
            {c.rules}

            <textarea
              rows={6}
              maxLength={2000}
              dir="auto"
              value={draft ?? household.rules}
              disabled={!state.canEdit}
              onChange={(event) => {
                if (draft === null) {
                  setDraftRevision(household.rulesRevision);
                }

                setDraft(event.target.value);
              }}
            />
          </label>

          {changed && (
            <p className="hh-notice">
              {tr
                ? "Kurallar başka bir cihazda değiştirildi. Taslağını kontrol etmeden mevcut sürümün üzerine yazamazsın."
                : "Rules changed on another device. Review your draft before replacing the current version."}
            </p>
          )}

          <div className="hh-actions">
            <button
              type="button"
              className="hh-primary"
              disabled={
                !state.canEdit ||
                draft === null ||
                changed
              }
              onClick={() => {
                void save();
              }}
            >
              {c.save}
            </button>

            {draft !== null && (
              <button
                type="button"
                className="hh-btn"
                disabled={state.busy}
                onClick={() => {
                  if (window.confirm(
                    tr
                      ? "Kaydedilmemiş kural taslağı iptal edilsin mi?"
                      : "Discard the unsaved rules draft?"
                  )) {
                    setDraft(null);
                    setDraftRevision(null);
                  }
                }}
              >
                {c.cancel}
              </button>
            )}
          </div>
        </>
      ) : (
        <div
          className="hh-rules-text"
          dir="auto"
        >
          {household.rules || c.empty}
        </div>
      )}

      <h3>
        {tr ? "Üye onayları" : "Member acceptances"}
      </h3>

      <p className="hh-muted">
        {state.activeMembers.filter(
          (member) =>
            state.acceptedMemberIds.includes(member.id)
        ).length}

        {" / "}

        {state.activeMembers.length}
      </p>

      {state.activeMembers.map((member) => {
        const accepted =
          state.acceptedMemberIds.includes(member.id);

        return (
          <label
            className="hh-check"
            key={member.id}
          >
            <input
              type="checkbox"
              checked={accepted}
              disabled={
                !state.canEdit ||
                !household.rules.trim() ||
                draft !== null ||
                member.id !== state.userId
              }
              onChange={(event) => {
                void state.acceptRules(
                  event.target.checked,
                  household.rulesRevision
                );
              }}
            />

            <span dir="auto">
              {member.name}

              {member.id === state.userId
                ? tr
                  ? " (Sen)"
                  : " (You)"
                : ""}
            </span>
          </label>
        );
      })}

      <p className="hh-muted">
        {tr
          ? "Her kullanıcı yalnızca kendi onayını verebilir. Bu işlem hukuki sözleşme imzası değildir."
          : "Each user can only provide their own acceptance. This is not a legal contract signature."}
      </p>
    </section>
  );
}

// ============================================
// 10. EVDEN AYRILMA KONTROL LİSTESİ
// ============================================

function MoveOutWorkspace({
  state,
}: {
  state: Controller;
}) {
  const { locale } = useLanguage();

  const c = householdCopy[locale];
  const tr = locale === "tr";

  const household = state.household!;

  const labels = [
    c.noticeCheck,
    c.conditionCheck,
    c.billsCheck,
    c.keysCheck,
  ];

  return (
    <section className="hh-panel">
      <h3>
        <RoomaIcon name="check" />
        {c.moveOut}
      </h3>

      <p>
        {displayDate(household.dates.end, locale)}
      </p>

      <p className="hh-muted">
        {tr
          ? "Bu kontrol listesi kendi hesabına aittir."
          : "This checklist belongs to your account."}
      </p>

      <progress
        max={moveOutIds.length}
        value={state.myMoveOut.length}
        aria-label={c.moveOut}
      />

      <strong>
        {state.myMoveOut.length}
        {" / "}
        {moveOutIds.length}
      </strong>

      <div className="hh-checks">
        {moveOutIds.map((id, index) => (
          <label key={id}>
            <input
              type="checkbox"
              checked={state.myMoveOut.includes(id)}
              disabled={!state.canEdit}
              onChange={(event) => {
                void state.setMoveOutTask(
                  id,
                  event.target.checked
                );
              }}
            />

            <span>{labels[index]}</span>
          </label>
        ))}
      </div>
    </section>
  );
}

// ============================================
// 11. DEĞİŞİKLİK GEÇMİŞİ
// ============================================

function HistoryWorkspace({
  state,
}: {
  state: Controller;
}) {
  const { locale } = useLanguage();

  const c = householdCopy[locale];
  const tr = locale === "tr";

  const household = state.household!;

  const labels = {
    household: tr ? "Ev bilgileri" : "Household",
    expense: tr ? "Ortak gider" : "Expense",
    settlement: tr ? "Ödeme" : "Payment",
    item: tr ? "Görev" : "Task",
    acceptance: tr ? "Kural onayı" : "Acceptance",
    move_out: tr ? "Çıkış görevi" : "Move-out task",
  };

  return (
    <section className="hh-panel">
      <h3>
        {tr ? "Değişiklik geçmişi" : "Change history"}
      </h3>

      <p className="hh-muted">
        {tr
          ? "Güncellenen kayıtların önceki halleri burada görüntülenebilir. Geçmiş finansal kayıtlar doğrudan geri yüklenmez."
          : "Previous versions of updated records are available here. Historical financial records cannot be restored directly."}
      </p>

      <button
        type="button"
        className="hh-btn"
        disabled={state.loading || state.busy}
        onClick={() => {
          void state.loadHistory();
        }}
      >
        {state.loadingHistory
          ? tr
            ? "Yükleniyor..."
            : "Loading..."
          : tr
            ? "Kayıt geçmişini yükle"
            : "Load history"}
      </button>

      {state.historyLoaded &&
        state.history.length === 0 && (
          <p>{c.empty}</p>
        )}

      {state.history.map((entry) => (
        <details
          key={entry.id}
          className="hh-details"
        >
          <summary>
            <strong>
              {labels[entry.entityType]}
            </strong>

            {" · "}

            {displayTimestamp(
              entry.createdAt,
              locale
            )}
          </summary>

          <p className="hh-muted">
            {tr
              ? "Değiştiren"
              : "Changed by"}

            {": "}

            {household.members.find(
              (member) => member.id === entry.changedBy
            )?.name ?? "—"}
          </p>

          <pre className="hh-json" dir="ltr">
            {JSON.stringify(entry.snapshot, null, 2)}
          </pre>
        </details>
      ))}
    </section>
  );
}

// ============================================
// 12. HOUSEHOLD RESPONSIVE TASARIM
// ============================================

const styles = `
.hh-cloud{
  display:grid;
  gap:18px;
  min-width:0;
  color:var(--rooma-ink);
  overflow-wrap:anywhere;
  padding-block:8px 24px;
}

.hh-cloud *{
  box-sizing:border-box;
}

.hh-cloud [hidden]{
  display:none!important;
}

.hh-cloud .hh-heading{
  display:flex;
  align-items:flex-start;
  justify-content:space-between;
  flex-wrap:wrap;
  gap:16px;
}

.hh-cloud h2{
  font-size:clamp(1.4rem,3vw,2rem);
  font-weight:650;
  letter-spacing:-.025em;
}

.hh-cloud h3{
  display:flex;
  align-items:center;
  gap:8px;
  font-size:1rem;
  font-weight:650;
}

.hh-cloud h4{
  font-size:.875rem;
  font-weight:650;
}

.hh-cloud p{
  font-size:.875rem;
  line-height:1.6;
}

.hh-cloud svg{
  flex:none;
}

.hh-cloud .hh-muted{
  color:var(--rooma-muted);
  font-size:.8rem;
}

.hh-cloud .hh-panel{
  display:grid;
  align-content:start;
  gap:15px;
  min-width:0;
  padding:clamp(14px,2vw,22px);
  border:1px solid var(--rooma-line);
  border-radius:12px;
  background:var(--rooma-surface);
}

.hh-cloud .hh-subpanel{
  display:grid;
  gap:12px;
  padding:14px;
  border-radius:10px;
  border:1px solid var(--rooma-line);
  background:var(--rooma-raised);
}

.hh-cloud .hh-grid{
  display:grid;
  grid-template-columns:minmax(0,1fr);
  gap:16px;
  align-items:start;
}

.hh-cloud .hh-stack{
  display:grid;
  gap:16px;
  min-width:0;
}

.hh-cloud .hh-summary{
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:10px;
}

.hh-cloud .hh-summary>div{
  display:grid;
  gap:7px;
  min-width:0;
  padding:14px;
  border:1px solid var(--rooma-line);
  background:var(--rooma-surface);
  border-radius:10px;
}

.hh-cloud .hh-summary small{
  color:var(--rooma-muted);
  font-size:.8rem;
}

.hh-cloud .hh-summary strong{
  font-size:1.3rem;
  font-weight:650;
  font-variant-numeric:tabular-nums;
}

.hh-cloud .hh-member-list{
  display:flex;
  flex-wrap:wrap;
  gap:7px;
}

.hh-cloud .hh-member-chip{
  padding:7px 10px;
  background:var(--rooma-raised);
  border:1px solid var(--rooma-line);
  border-radius:8px;
  font-size:.8rem;
}

.hh-cloud .hh-tabs{
  display:flex;
  flex-wrap:wrap;
  gap:6px;
  padding:6px;
  border-radius:10px;
  border:1px solid var(--rooma-line);
  background:var(--rooma-surface);
}

.hh-cloud .hh-tabs>button{
  min-height:44px;
  padding:10px 13px;
  border-radius:8px;
  font:inherit;
  font-size:.85rem;
  cursor:pointer;
}

.hh-cloud .hh-tabs>button[aria-pressed=true]{
  background:var(--rooma-soft);
  font-weight:650;
}

.hh-cloud .hh-form,
.hh-cloud .hh-fields{
  display:grid;
  gap:14px;
  padding:0;
  margin:0;
  border:0;
  min-width:0;
}

.hh-cloud .hh-form>label,
.hh-cloud .hh-fields>label:not(.hh-check){
  display:grid;
  gap:7px;
  font-size:.875rem;
  font-weight:550;
}

.hh-cloud input:not([type=checkbox]),
.hh-cloud textarea{
  width:100%;
  min-width:0;
  min-height:44px;
  padding:11px 12px;
  border:1px solid var(--rooma-control);
  border-radius:8px;
  color:var(--rooma-ink);
  background:var(--rooma-canvas);
  font:inherit;
}

.hh-cloud textarea{
  resize:vertical;
}

.hh-cloud .hh-checks{
  display:grid;
  gap:10px;
  border:1px solid var(--rooma-line);
  border-radius:10px;
  padding:12px;
  min-width:0;
}

.hh-cloud .hh-checks legend{
  padding-inline:5px;
  font-size:.875rem;
  font-weight:600;
}

.hh-cloud .hh-check,
.hh-cloud .hh-checks>label:not(.hh-moneyrow){
  display:flex;
  align-items:flex-start;
  gap:10px;
  font-size:.875rem;
  line-height:1.5;
}

.hh-cloud input[type=checkbox]{
  width:19px;
  height:19px;
  flex:none;
  accent-color:var(--rooma-focus);
}

.hh-cloud .hh-moneyrow{
  display:grid;
  grid-template-columns:minmax(0,1fr) minmax(0,1fr);
  align-items:center;
  gap:10px;
  font-size:.85rem;
}

.hh-cloud .hh-actions{
  display:flex;
  align-items:center;
  flex-wrap:wrap;
  gap:8px;
}

.hh-cloud .hh-btn,
.hh-cloud .hh-primary{
  display:inline-flex;
  align-items:center;
  justify-content:center;
  gap:8px;
  min-height:44px;
  padding:10px 14px;
  border-radius:9px;
  text-decoration:none;
  font:inherit;
  font-size:.85rem;
  font-weight:600;
  cursor:pointer;
}

.hh-cloud .hh-btn{
  background:var(--rooma-surface);
  color:var(--rooma-ink);
  border:1px solid var(--rooma-control);
}

.hh-cloud .hh-primary{
  background:var(--rooma-lime,#c8e66b);
  color:var(--rooma-on-accent,#242424);
  border:1px solid transparent;
}

.hh-cloud .hh-btn[aria-pressed=true]{
  background:var(--rooma-soft);
  border-color:var(--rooma-focus);
}

.hh-cloud button:disabled,
.hh-cloud fieldset:disabled{
  opacity:.55;
  cursor:not-allowed;
}

.hh-cloud .hh-line{
  display:flex;
  align-items:center;
  justify-content:space-between;
  flex-wrap:wrap;
  gap:10px;
  padding-block:10px;
  border-bottom:1px solid var(--rooma-line);
  font-size:.875rem;
}

.hh-cloud .hh-total{
  display:grid;
  gap:5px;
  background:var(--rooma-soft);
  border-radius:10px;
  padding:15px;
}

.hh-cloud .hh-total strong{
  font-size:1.6rem;
  font-weight:650;
}

.hh-cloud .hh-splitPreview{
  display:grid;
  gap:8px;
  background:var(--rooma-raised);
  border-radius:10px;
  padding:12px;
}

.hh-cloud .hh-splitPreview>div{
  display:flex;
  justify-content:space-between;
  align-items:center;
  gap:10px;
  font-size:.85rem;
}

.hh-cloud .hh-transfer,
.hh-cloud .hh-task,
.hh-cloud .hh-expense{
  display:grid;
  gap:10px;
  min-width:0;
  padding:12px;
  border:1px solid var(--rooma-line);
  border-radius:10px;
}

.hh-cloud .hh-task small{
  display:block;
  margin-top:4px;
}

.hh-cloud .hh-done{
  text-decoration:line-through;
  opacity:.7;
}

.hh-cloud .hh-payment-status{
  width:fit-content;
  padding:5px 8px;
  border-radius:6px;
  font-size:.75rem;
  background:var(--rooma-raised);
}

.hh-cloud .hh-payment-status[data-status=confirmed]{
  background:var(--rooma-soft);
}

.hh-cloud .hh-notice,
.hh-cloud .hh-error{
  display:grid;
  gap:9px;
  min-width:0;
  padding:14px;
  border-radius:10px;
  border:1px solid var(--rooma-line);
  background:var(--rooma-raised);
  font-size:.875rem;
}

.hh-cloud .hh-error{
  background:#fef2f2;
  border-color:#fecaca;
  color:#991b1b;
}

.hh-cloud .hh-details{
  min-width:0;
  padding:12px;
  border:1px solid var(--rooma-line);
  border-radius:9px;
  font-size:.85rem;
}

.hh-cloud .hh-details>summary{
  cursor:pointer;
  font-weight:550;
}

.hh-cloud .hh-details[open]>summary{
  margin-bottom:12px;
}

.hh-cloud .hh-json{
  max-width:100%;
  max-height:280px;
  overflow:auto;
  white-space:pre-wrap;
  overflow-wrap:anywhere;
  background:var(--rooma-canvas);
  border-radius:8px;
  padding:12px;
  font-size:.75rem;
}

.hh-cloud .hh-rules-text{
  white-space:pre-wrap;
  line-height:1.7;
  padding:14px;
  border-radius:10px;
  background:var(--rooma-raised);
}

.hh-cloud progress{
  width:100%;
  height:10px;
  accent-color:#78983f;
}

.hh-cloud .hh-status{
  min-height:22px;
  color:var(--rooma-muted);
}

.hh-cloud :is(
  button,
  a,
  input,
  textarea,
  summary
):focus-visible{
  outline:2px solid var(--rooma-focus);
  outline-offset:3px;
}

.hh-cloud .rh-select{
  position:relative;
  display:grid;
  gap:7px;
  min-width:0;
}

.hh-cloud .rh-selectLabel{
  font-size:.875rem;
  font-weight:550;
}

.hh-cloud .rh-selectTrigger{
  display:flex;
  align-items:center;
  gap:10px;
  width:100%;
  min-height:44px;
  padding:11px 12px;
  border:1px solid var(--rooma-control);
  border-radius:8px;
  color:var(--rooma-ink);
  background:var(--rooma-canvas);
  text-align:start;
  font:inherit;
}

.hh-cloud .rh-selectValue{
  flex:1;
  min-width:0;
}

.hh-cloud .rh-selectMenu{
  position:absolute;
  inset-inline:0;
  top:100%;
  z-index:40;
  max-height:280px;
  overflow-y:auto;
  padding:5px;
  border:1px solid var(--rooma-line);
  border-radius:9px;
  background:var(--rooma-surface);
  box-shadow:0 8px 20px #0002;
}

.hh-cloud .rh-selectMenu[hidden]{
  display:none;
}

.hh-cloud .rh-selectOption{
  display:flex;
  align-items:center;
  gap:10px;
  justify-content:space-between;
  min-height:44px;
  padding:10px;
  border-radius:7px;
  cursor:pointer;
}

.hh-cloud .rh-selectOption[aria-selected=true],
.hh-cloud .rh-selectOption[data-active=true]{
  background:var(--rooma-soft);
}

@media(min-width:850px){
  .hh-cloud .hh-grid{
    grid-template-columns:
      minmax(0,1fr)
      minmax(0,1fr);
  }

  .hh-cloud .hh-summary{
    grid-template-columns:repeat(4,minmax(0,1fr));
  }
}

@media(max-width:560px){
  .hh-cloud .hh-tabs>button{
    flex:1 1 120px;
  }

  .hh-cloud .hh-actions>button{
    flex:1;
  }

  .hh-cloud .hh-summary strong{
    font-size:1rem;
  }

  .hh-cloud .hh-moneyrow{
    grid-template-columns:minmax(0,1fr);
  }
}
`;

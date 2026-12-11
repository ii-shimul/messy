"use client";

import Link from "next/link";
import {
  useActionState,
  useOptimistic,
  useState,
  useTransition,
} from "react";
import {
  toggleDailySwitchAction,
  upsertMealCountAction,
  type MealActionState,
} from "@/app/actions/meals";
import { useLocale } from "@/components/language-provider";
import type { UserRole } from "@/db/schema";
import {
  formatDateShortLocale,
  formatDhakaTimeLocale,
  formatMoney,
  formatMonthStatus,
  toLocaleDigits,
} from "@/lib/i18n/format";
import { enqueueOfflineOp } from "@/lib/offline-db";

export type DashboardAlert = {
  id: string;
  message: string;
  createdAtIso: string;
};

type MealCountSnapshot = {
  myLunchCount: number;
  myDinnerCount: number;
  cookLunchTotal: number;
  cookDinnerTotal: number;
};

const MEAL_PRESET_VALS = ["0", "1", "2", "3"] as const;

function GuestMealEditor({
  messId,
  userId,
  role,
  today,
  isClosed,
}: {
  messId: string;
  userId: string;
  role: UserRole;
  today: string;
  isClosed: boolean;
}) {
  const { t } = useLocale();
  const [editorOpen, setEditorOpen] = useState(false);
  const [mealType, setMealType] = useState<"lunch" | "dinner">("lunch");
  const [countValue, setCountValue] = useState<string>("2");
  const [offlineSaved, setOfflineSaved] = useState(false);
  const [state, editAction, saving] = useActionState<MealActionState, FormData>(
    async (prev, fd) => {
      setOfflineSaved(false);
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const date = String(fd.get("date") ?? today);
        const targetMeal =
          fd.get("mealType") === "dinner" ? "dinner" : "lunch";
        const count = Math.max(0, Math.min(20, Number(fd.get("count")) || 0));
        const reason = String(fd.get("reason") ?? "").trim();
        if (reason.length < 2) {
          return { error: t.dashboard.reasonError };
        }
        await enqueueOfflineOp(userId, {
          type: "meal_upsert",
          messId,
          targetUserId: userId,
          date,
          mealType: targetMeal,
          count,
          reason,
        });
        setOfflineSaved(true);
        return { ok: true };
      }
      return upsertMealCountAction(prev, fd);
    },
    null
  );

  return (
    <section className="border border-[#D6CFC0] bg-[#FAF7F0] p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-serif text-base font-bold text-[#1A1A1A]">
          {t.dashboard.guestMeals}
        </h2>
        <button
          type="button"
          disabled={isClosed}
          onClick={() => setEditorOpen((prev) => !prev)}
          className="cursor-pointer border border-[#1A1A1A] bg-[#FAF7F0] px-3 py-2 text-[11px] font-bold tracking-[0.06em] uppercase text-[#1A1A1A] hover:bg-[#F3EEE3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C23A2A] disabled:opacity-50"
        >
          {editorOpen ? t.common.close : t.dashboard.addGuest}
        </button>
      </div>

      {editorOpen ? (
        <form
          action={editAction}
          className="mt-4 space-y-3 border-t border-[#D6CFC0] pt-4"
        >
          <input type="hidden" name="messId" value={messId} />
          <input type="hidden" name="targetUserId" value={userId} />

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="guest-date"
                className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
              >
                {t.dashboard.date}
              </label>
              <input
                id="guest-date"
                name="date"
                type="date"
                defaultValue={today}
                min={role === "manager" ? undefined : today}
                required
                className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 font-mono text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C23A2A]"
              />
            </div>

            <div>
              <label
                htmlFor="guest-meal-type"
                className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
              >
                {t.dashboard.meal}
              </label>
              <select
                id="guest-meal-type"
                name="mealType"
                value={mealType}
                onChange={(e) =>
                  setMealType(e.target.value as "lunch" | "dinner")
                }
                className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C23A2A]"
              >
                <option value="lunch">{t.dashboard.lunch}</option>
                <option value="dinner">{t.dashboard.dinner}</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="guest-count"
                className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
              >
                {t.dashboard.totalCount}
              </label>
              <input
                id="guest-count"
                name="count"
                type="number"
                min={0}
                max={20}
                value={countValue}
                onChange={(e) => setCountValue(e.target.value)}
                required
                className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 font-mono text-base font-bold text-[#1A1A1A] tabular-nums outline-none focus:border-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C23A2A]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {MEAL_PRESET_VALS.map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setCountValue(val)}
                className="cursor-pointer border border-[#D6CFC0] bg-[#F3EEE3] px-2.5 py-1 font-mono text-xs font-bold text-[#1A1A1A] hover:border-[#1A1A1A]"
              >
                {t.dashboard.presets[val]}
              </button>
            ))}
          </div>

          <div>
            <label
              htmlFor="guest-reason"
              className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
            >
              {t.dashboard.reasonLabel}
            </label>
            <input
              id="guest-reason"
              name="reason"
              type="text"
              required
              minLength={2}
              placeholder={t.dashboard.reasonPlaceholder}
              className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C23A2A]"
            />
          </div>

          {state?.error ? (
            <p
              role="alert"
              className="border border-[#C23A2A] bg-[#F9ECEA] px-3 py-2 text-sm text-[#C23A2A]"
            >
              {state.error}
            </p>
          ) : null}

          {state?.ok ? (
            <p className="border border-[#2B6A45] bg-[#EAF3ED] px-3 py-2 text-sm font-medium text-[#2B6A45]">
              {offlineSaved ? t.dashboard.savedOffline : t.dashboard.savedOnline}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={saving}
            className="w-full cursor-pointer border border-[#C23A2A] bg-[#C23A2A] px-4 py-2.5 text-[11px] font-bold tracking-[0.08em] uppercase text-[#FAF7F0] transition-colors hover:border-[#1A1A1A] hover:bg-[#1A1A1A] disabled:opacity-60 sm:w-auto"
          >
            {saving ? t.common.saving : t.dashboard.saveMealCount}
          </button>
        </form>
      ) : null}
    </section>
  );
}

export function DashboardClient({
  messId,
  userId,
  role,
  allowMemberMealToggle,
  today,
  monthStatus,
  cookLunchTotal,
  cookDinnerTotal,
  todayShopperName,
  lunchSwitch,
  dinnerSwitch,
  myLunchCount,
  myDinnerCount,
  unreadCount,
  recentAlerts,
  cashInHandPaisa,
  mealRatePaisa,
  myMealBalancePaisa,
  myNetPayablePaisa,
}: {
  messId: string;
  userId: string;
  role: UserRole;
  allowMemberMealToggle: boolean;
  today: string;
  todayShort?: string;
  monthStatus: "open" | "closed";
  cookLunchTotal: number;
  cookDinnerTotal: number;
  todayShopperName: string | null;
  lunchSwitch: boolean;
  dinnerSwitch: boolean;
  myLunchCount: number;
  myDinnerCount: number;
  unreadCount: number;
  recentAlerts: DashboardAlert[];
  cashInHandPaisa: number;
  mealRatePaisa: number;
  myMealBalancePaisa: number;
  myNetPayablePaisa: number;
}) {
  const { locale, t } = useLocale();
  const [toggleError, setToggleError] = useState<string | null>(null);
  const [offlineDelta, setOfflineDelta] = useState<{
    lunch?: number;
    dinner?: number;
  }>({});
  const [isToggling, startTransition] = useTransition();

  const effectiveMyLunch = offlineDelta.lunch ?? myLunchCount;
  const effectiveMyDinner = offlineDelta.dinner ?? myDinnerCount;
  const effectiveCookLunch = Math.max(
    0,
    cookLunchTotal + (effectiveMyLunch - myLunchCount)
  );
  const effectiveCookDinner = Math.max(
    0,
    cookDinnerTotal + (effectiveMyDinner - myDinnerCount)
  );

  const [optimisticMeals, applyOptimisticToggle] = useOptimistic<
    MealCountSnapshot,
    { mealType: "lunch" | "dinner"; nextBool: boolean }
  >(
    {
      myLunchCount: effectiveMyLunch,
      myDinnerCount: effectiveMyDinner,
      cookLunchTotal: effectiveCookLunch,
      cookDinnerTotal: effectiveCookDinner,
    },
    (prev, update) => {
      if (update.mealType === "lunch") {
        const nextCount = update.nextBool
          ? Math.max(prev.myLunchCount, 1)
          : 0;
        return {
          ...prev,
          myLunchCount: nextCount,
          cookLunchTotal: Math.max(
            0,
            prev.cookLunchTotal + (nextCount - prev.myLunchCount)
          ),
        };
      }

      const nextCount = update.nextBool
        ? Math.max(prev.myDinnerCount, 1)
        : 0;
      return {
        ...prev,
        myDinnerCount: nextCount,
        cookDinnerTotal: Math.max(
          0,
          prev.cookDinnerTotal + (nextCount - prev.myDinnerCount)
        ),
      };
    }
  );

  const isClosed = monthStatus === "closed";
  const cookTotal =
    optimisticMeals.cookLunchTotal + optimisticMeals.cookDinnerTotal;
  const todayLabel = formatDateShortLocale(today, locale);

  function handleToggle(mealType: "lunch" | "dinner") {
    if (isClosed || isToggling) return;
    const currentCount =
      mealType === "lunch"
        ? optimisticMeals.myLunchCount
        : optimisticMeals.myDinnerCount;
    const nextBool = currentCount === 0;

    setToggleError(null);
    const formData = new FormData();
    formData.set("messId", messId);
    formData.set("mealType", mealType);
    formData.set("nextValue", nextBool ? "true" : "false");

    startTransition(async () => {
      applyOptimisticToggle({ mealType, nextBool });
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        try {
          const nextCount = nextBool ? Math.max(currentCount, 1) : 0;
          await enqueueOfflineOp(userId, {
            type: "meal_toggle",
            messId,
            date: today,
            mealType,
            nextValue: nextBool,
          });
          setOfflineDelta((prev) => ({
            ...prev,
            [mealType]: nextCount,
          }));
        } catch {
          setToggleError(t.dashboard.offlineToggleError);
        }
        return;
      }

      try {
        await toggleDailySwitchAction(formData);
        setOfflineDelta({});
      } catch (err) {
        setToggleError(
          err instanceof Error ? err.message : t.dashboard.toggleError
        );
      }
    });
  }

  return (
    <div className="space-y-5">
      <section
        aria-label={t.dashboard.summaryAriaLabel}
        className="grid grid-cols-3 border border-[#1A1A1A] bg-[#1A1A1A] text-[#FAF7F0]"
      >
        <div className="border-r border-[#FAF7F0]/25 px-3.5 py-3">
          <div className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#D6CFC0]">
            {t.dashboard.cookToday}
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums">
            {toLocaleDigits(cookTotal, locale)} {t.dashboard.mealsUnit}
          </div>
          <div className="font-mono text-[11px] text-[#D6CFC0] tabular-nums">
            {t.dashboard.lunchShort}:
            {toLocaleDigits(optimisticMeals.cookLunchTotal, locale)} ·{" "}
            {t.dashboard.dinnerShort}:
            {toLocaleDigits(optimisticMeals.cookDinnerTotal, locale)}
          </div>
        </div>

        <div className="border-r border-[#FAF7F0]/25 px-3.5 py-3">
          <div className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#D6CFC0]">
            {t.dashboard.shopper}
          </div>
          <div className="mt-1 truncate font-mono text-base font-bold">
            {todayShopperName ?? t.dashboard.unassigned}
          </div>
        </div>

        <div className="px-3.5 py-3">
          <div className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#D6CFC0]">
            {t.dashboard.month}
          </div>
          <div className="mt-1 font-mono text-base font-bold uppercase">
            {formatMonthStatus(monthStatus, locale)}
          </div>
          <div className="font-mono text-[11px] text-[#D6CFC0] tabular-nums">
            {toLocaleDigits(today.slice(0, 7), locale)}
          </div>
        </div>
      </section>

      {recentAlerts.length > 0 ? (
        <section
          aria-label={t.dashboard.alertsAriaLabel}
          className="border border-[#C23A2A] bg-[#F9ECEA] p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-base font-bold text-[#1A1A1A]">
              {t.dashboard.memberMealAlerts} ({toLocaleDigits(unreadCount, locale)})
            </h2>
            <Link
              href="/history"
              className="text-[11px] font-bold tracking-[0.06em] uppercase text-[#C23A2A] underline underline-offset-4 hover:text-[#1A1A1A]"
            >
              {t.dashboard.viewAll}
            </Link>
          </div>
          <ul className="mt-2.5 space-y-1.5 text-sm text-[#1A1A1A]">
            {recentAlerts.map((alert) => (
              <li
                key={alert.id}
                className="flex items-baseline justify-between gap-3 border-t border-[#C23A2A]/25 pt-1.5"
              >
                <span>{alert.message}</span>
                <span className="shrink-0 font-mono text-[11px] text-[#6B6B6B] tabular-nums">
                  {formatDhakaTimeLocale(alert.createdAtIso, locale)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {role === "manager" || allowMemberMealToggle ? (
        <>
          <section className="border border-[#1A1A1A] bg-[#FAF7F0]">
          <div className="flex items-center justify-between gap-2 border-b border-[#D6CFC0] px-4 py-3">
            <h2 className="font-serif text-lg font-bold text-[#1A1A1A]">
              {t.dashboard.todaysMeals} ({todayLabel})
            </h2>
            <div className="flex items-center gap-2">
              {role === "manager" ? (
                <Link
                  href="/meals?tab=log"
                  className="text-[11px] font-bold tracking-[0.06em] uppercase text-[#C23A2A] underline underline-offset-4 hover:text-[#1A1A1A]"
                >
                  {t.dashboard.mealLogLink}
                </Link>
              ) : null}
              {isClosed ? (
                <span className="border border-[#C23A2A] bg-[#F9ECEA] px-2 py-0.5 text-[11px] font-bold tracking-[0.08em] uppercase text-[#C23A2A]">
                  {t.common.closed}
                </span>
              ) : null}
            </div>
          </div>

          {toggleError ? (
            <p
              role="alert"
              className="border-b border-[#C23A2A] bg-[#F9ECEA] px-4 py-2 text-sm text-[#C23A2A]"
            >
              {toggleError}
            </p>
          ) : null}

          <div className="divide-y divide-[#D6CFC0]">
            <div className="flex items-center justify-between gap-3 px-4 py-3.5">
              <div>
                <div className="text-[15px] font-bold text-[#1A1A1A]">
                  {t.dashboard.lunch}
                </div>
                <div className="mt-0.5 font-mono text-xs text-[#6B6B6B]">
                  {t.dashboard.autoSwitch}:{" "}
                  {lunchSwitch ? t.dashboard.on : t.dashboard.off}
                </div>
              </div>
              <button
                type="button"
                disabled={isClosed || isToggling}
                onClick={() => handleToggle("lunch")}
                className={`cursor-pointer border px-3.5 py-2 font-mono text-xs font-bold tracking-[0.06em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C23A2A] disabled:opacity-50 ${
                  optimisticMeals.myLunchCount > 0
                    ? "border-[#C23A2A] bg-[#C23A2A] text-[#FAF7F0] hover:border-[#1A1A1A] hover:bg-[#1A1A1A]"
                    : "border-[#1A1A1A] bg-[#F3EEE3] text-[#1A1A1A] hover:bg-[#E7E0D0]"
                }`}
              >
                {optimisticMeals.myLunchCount > 1
                  ? `${t.dashboard.on} · ${toLocaleDigits(optimisticMeals.myLunchCount, locale)}`
                  : optimisticMeals.myLunchCount === 1
                    ? t.dashboard.on
                    : t.dashboard.off}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 px-4 py-3.5">
              <div>
                <div className="text-[15px] font-bold text-[#1A1A1A]">
                  {t.dashboard.dinner}
                </div>
                <div className="mt-0.5 font-mono text-xs text-[#6B6B6B]">
                  {t.dashboard.autoSwitch}:{" "}
                  {dinnerSwitch ? t.dashboard.on : t.dashboard.off}
                </div>
              </div>
              <button
                type="button"
                disabled={isClosed || isToggling}
                onClick={() => handleToggle("dinner")}
                className={`cursor-pointer border px-3.5 py-2 font-mono text-xs font-bold tracking-[0.06em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C23A2A] disabled:opacity-50 ${
                  optimisticMeals.myDinnerCount > 0
                    ? "border-[#C23A2A] bg-[#C23A2A] text-[#FAF7F0] hover:border-[#1A1A1A] hover:bg-[#1A1A1A]"
                    : "border-[#1A1A1A] bg-[#F3EEE3] text-[#1A1A1A] hover:bg-[#E7E0D0]"
                }`}
              >
                {optimisticMeals.myDinnerCount > 1
                  ? `${t.dashboard.on} · ${toLocaleDigits(optimisticMeals.myDinnerCount, locale)}`
                  : optimisticMeals.myDinnerCount === 1
                    ? t.dashboard.on
                    : t.dashboard.off}
              </button>
            </div>
          </div>
        </section>

        <GuestMealEditor
          messId={messId}
          userId={userId}
          role={role}
          today={today}
          isClosed={isClosed}
        />
        </>
      ) : null}

      <section
        aria-label={t.dashboard.ledgerAriaLabel}
        className="border border-[#1A1A1A] bg-[#FAF7F0] p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6CFC0] px-4 py-2.5">
          <h2 className="font-serif text-base font-bold text-[#1A1A1A]">
            {t.dashboard.monthlyLedgerSnapshot}
          </h2>
          <Link
            href="/money"
            className="text-[11px] font-bold tracking-[0.06em] uppercase text-[#C23A2A] underline underline-offset-4 hover:text-[#1A1A1A]"
          >
            {t.dashboard.details}
          </Link>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="border border-[#D6CFC0] bg-[#F3EEE3] p-2.5">
            <div className="text-[11px] font-bold tracking-[0.06em] uppercase text-[#6B6B6B]">
              {t.dashboard.cashInHand}
            </div>
            <div
              className={`mt-1 font-mono text-sm font-bold tabular-nums ${
                cashInHandPaisa >= 0 ? "text-[#2B6A45]" : "text-[#C23A2A]"
              }`}
            >
              {formatMoney(cashInHandPaisa, locale)}
            </div>
          </div>

          <div className="border border-[#D6CFC0] bg-[#F3EEE3] p-2.5">
            <div className="text-[11px] font-bold tracking-[0.06em] uppercase text-[#6B6B6B]">
              {t.dashboard.mealRate}
            </div>
            <div className="mt-1 font-mono text-sm font-bold text-[#1A1A1A] tabular-nums">
              {formatMoney(mealRatePaisa, locale)}
            </div>
          </div>

          <div className="border border-[#D6CFC0] bg-[#F3EEE3] p-2.5">
            <div className="text-[11px] font-bold tracking-[0.06em] uppercase text-[#6B6B6B]">
              {t.dashboard.yourMealBal}
            </div>
            <div
              className={`mt-1 font-mono text-sm font-bold tabular-nums ${
                myMealBalancePaisa >= 0 ? "text-[#2B6A45]" : "text-[#C23A2A]"
              }`}
            >
              {formatMoney(myMealBalancePaisa, locale, { signed: true })}
            </div>
          </div>

          <div className="border border-[#D6CFC0] bg-[#F3EEE3] p-2.5">
            <div className="text-[11px] font-bold tracking-[0.06em] uppercase text-[#6B6B6B]">
              {t.dashboard.netPayable}
            </div>
            <div
              className={`mt-1 font-mono text-sm font-bold tabular-nums ${
                myNetPayablePaisa > 0 ? "text-[#C23A2A]" : "text-[#2B6A45]"
              }`}
            >
              {formatMoney(myNetPayablePaisa, locale, { signed: true })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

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
import type { UserRole } from "@/db/schema";
import { formatPaisa } from "@/lib/money";

export type DashboardAlert = {
  id: string;
  message: string;
  createdAtLabel: string;
};

type MealCountSnapshot = {
  myLunchCount: number;
  myDinnerCount: number;
  cookLunchTotal: number;
  cookDinnerTotal: number;
};

const MEAL_PRESETS = [
  { label: "0 (OFF)", val: "0" },
  { label: "1 (Self)", val: "1" },
  { label: "2 (+1 Guest)", val: "2" },
  { label: "3 (+2 Guests)", val: "3" },
] as const;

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
  const [editorOpen, setEditorOpen] = useState(false);
  const [mealType, setMealType] = useState<"lunch" | "dinner">("lunch");
  const [countValue, setCountValue] = useState<string>("2");
  const [state, editAction, saving] = useActionState<MealActionState, FormData>(
    upsertMealCountAction,
    null
  );

  return (
    <section className="border border-[#D6CFC0] bg-[#FAF7F0] p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-serif text-base font-bold text-[#1A1A1A]">
            Guest Meals &amp; Custom Count
          </h2>
          <p className="mt-0.5 text-xs text-[#6B6B6B]">
            Add extra guest meals for today or upcoming dates.
          </p>
        </div>
        <button
          type="button"
          disabled={isClosed}
          onClick={() => setEditorOpen((prev) => !prev)}
          className="cursor-pointer border border-[#1A1A1A] bg-[#FAF7F0] px-3 py-2 text-[11px] font-bold tracking-[0.06em] uppercase text-[#1A1A1A] hover:bg-[#F3EEE3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C23A2A] disabled:opacity-50"
        >
          {editorOpen ? "Close" : "+ Guest"}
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
                Date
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
                Meal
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
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="guest-count"
                className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
              >
                Total Count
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
            {MEAL_PRESETS.map((preset) => (
              <button
                key={preset.val}
                type="button"
                onClick={() => setCountValue(preset.val)}
                className="cursor-pointer border border-[#D6CFC0] bg-[#F3EEE3] px-2.5 py-1 font-mono text-xs font-bold text-[#1A1A1A] hover:border-[#1A1A1A]"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div>
            <label
              htmlFor="guest-reason"
              className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
            >
              Reason (logged to audit trail)
            </label>
            <input
              id="guest-reason"
              name="reason"
              type="text"
              required
              minLength={2}
              placeholder="Example: 1 guest visiting for lunch"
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
              Meal count saved and logged.
            </p>
          ) : null}

          <button
            type="submit"
            disabled={saving}
            className="w-full cursor-pointer border border-[#C23A2A] bg-[#C23A2A] px-4 py-2.5 text-[11px] font-bold tracking-[0.08em] uppercase text-[#FAF7F0] transition-colors hover:border-[#1A1A1A] hover:bg-[#1A1A1A] disabled:opacity-60 sm:w-auto"
          >
            {saving ? "Saving..." : "Save Meal Count"}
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
  today,
  todayShort,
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
  today: string;
  todayShort: string;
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
  const [toggleError, setToggleError] = useState<string | null>(null);
  const [isToggling, startTransition] = useTransition();

  const [optimisticMeals, applyOptimisticToggle] = useOptimistic<
    MealCountSnapshot,
    { mealType: "lunch" | "dinner"; nextBool: boolean }
  >(
    {
      myLunchCount,
      myDinnerCount,
      cookLunchTotal,
      cookDinnerTotal,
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
      try {
        await toggleDailySwitchAction(formData);
      } catch (err) {
        setToggleError(
          err instanceof Error
            ? err.message
            : "Could not update meal switch. Try again."
        );
      }
    });
  }

  return (
    <div className="space-y-5">
      <section
        aria-label="Today's mess summary"
        className="grid grid-cols-3 border border-[#1A1A1A] bg-[#1A1A1A] text-[#FAF7F0]"
      >
        <div className="border-r border-[#FAF7F0]/25 px-3.5 py-3">
          <div className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#D6CFC0]">
            COOK TODAY
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums">
            {cookTotal} MEALS
          </div>
          <div className="font-mono text-[11px] text-[#D6CFC0] tabular-nums">
            L:{optimisticMeals.cookLunchTotal} · D:
            {optimisticMeals.cookDinnerTotal}
          </div>
        </div>

        <div className="border-r border-[#FAF7F0]/25 px-3.5 py-3">
          <div className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#D6CFC0]">
            SHOPPER
          </div>
          <div className="mt-1 truncate font-mono text-base font-bold">
            {todayShopperName ?? "Unassigned"}
          </div>
          <div className="font-mono text-[11px] text-[#D6CFC0]">
            {todayShort}
          </div>
        </div>

        <div className="px-3.5 py-3">
          <div className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#D6CFC0]">
            MONTH
          </div>
          <div className="mt-1 font-mono text-base font-bold uppercase">
            {monthStatus}
          </div>
          <div className="font-mono text-[11px] text-[#D6CFC0] tabular-nums">
            {today.slice(0, 7)}
          </div>
        </div>
      </section>

      {recentAlerts.length > 0 ? (
        <section
          aria-label="Unread edit alerts"
          className="border border-[#C23A2A] bg-[#F9ECEA] p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-base font-bold text-[#1A1A1A]">
              Member Meal Alerts ({unreadCount})
            </h2>
            <Link
              href="/history"
              className="text-[11px] font-bold tracking-[0.06em] uppercase text-[#C23A2A] underline underline-offset-4 hover:text-[#1A1A1A]"
            >
              View All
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
                  {alert.createdAtLabel}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="border border-[#1A1A1A] bg-[#FAF7F0]">
        <div className="flex items-center justify-between border-b border-[#D6CFC0] px-4 py-3">
          <h2 className="font-serif text-lg font-bold text-[#1A1A1A]">
            Today&apos;s Meals ({todayShort})
          </h2>
          <span className="border border-[#2B6A45] bg-[#EAF3ED] px-2 py-0.5 text-[11px] font-bold tracking-[0.08em] uppercase text-[#2B6A45]">
            WHOLE-DAY OPEN
          </span>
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
          <div className="grid grid-cols-[1fr_24px_auto] items-center gap-2 px-4 py-3.5">
            <div>
              <div className="text-[15px] font-bold text-[#1A1A1A]">Lunch</div>
              <div className="mt-0.5 font-mono text-xs text-[#6B6B6B] tabular-nums">
                Auto-switch: {lunchSwitch ? "ON" : "OFF"} · Today:{" "}
                {optimisticMeals.myLunchCount}{" "}
                {optimisticMeals.myLunchCount === 1 ? "meal" : "meals"}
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
              {optimisticMeals.myLunchCount > 0
                ? `ON [${optimisticMeals.myLunchCount}]`
                : "OFF [0]"}
            </button>
          </div>

          <div className="grid grid-cols-[1fr_24px_auto] items-center gap-2 px-4 py-3.5">
            <div>
              <div className="text-[15px] font-bold text-[#1A1A1A]">Dinner</div>
              <div className="mt-0.5 font-mono text-xs text-[#6B6B6B] tabular-nums">
                Auto-switch: {dinnerSwitch ? "ON" : "OFF"} · Today:{" "}
                {optimisticMeals.myDinnerCount}{" "}
                {optimisticMeals.myDinnerCount === 1 ? "meal" : "meals"}
              </div>
            </div>
            <span className="text-center font-mono text-xs font-bold text-[#C23A2A]">
              D
            </span>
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
              {optimisticMeals.myDinnerCount > 0
                ? `ON [${optimisticMeals.myDinnerCount}]`
                : "OFF [0]"}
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

      <section
        aria-label="Monthly ledger snapshot"
        className="border border-[#1A1A1A] bg-[#FAF7F0] p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6CFC0] pb-2.5">
          <h2 className="font-serif text-base font-bold text-[#1A1A1A]">
            Monthly Ledger Snapshot
          </h2>
          <div className="flex items-center gap-3">
            <Link
              href="/bazar"
              className="text-[11px] font-bold tracking-[0.06em] uppercase text-[#1A1A1A] underline underline-offset-4 hover:text-[#C23A2A]"
            >
              Bazar
            </Link>
            <Link
              href="/money"
              className="text-[11px] font-bold tracking-[0.06em] uppercase text-[#C23A2A] underline underline-offset-4 hover:text-[#1A1A1A]"
            >
              Settlement
            </Link>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="border border-[#D6CFC0] bg-[#F3EEE3] p-2.5">
            <div className="text-[11px] font-bold tracking-[0.06em] uppercase text-[#6B6B6B]">
              CASH-IN-HAND
            </div>
            <div
              className={`mt-1 font-mono text-sm font-bold tabular-nums ${
                cashInHandPaisa >= 0 ? "text-[#2B6A45]" : "text-[#C23A2A]"
              }`}
            >
              {formatPaisa(cashInHandPaisa)}
            </div>
          </div>

          <div className="border border-[#D6CFC0] bg-[#F3EEE3] p-2.5">
            <div className="text-[11px] font-bold tracking-[0.06em] uppercase text-[#6B6B6B]">
              MEAL RATE
            </div>
            <div className="mt-1 font-mono text-sm font-bold text-[#1A1A1A] tabular-nums">
              {formatPaisa(mealRatePaisa)}
            </div>
          </div>

          <div className="border border-[#D6CFC0] bg-[#F3EEE3] p-2.5">
            <div className="text-[11px] font-bold tracking-[0.06em] uppercase text-[#6B6B6B]">
              YOUR MEAL BAL
            </div>
            <div
              className={`mt-1 font-mono text-sm font-bold tabular-nums ${
                myMealBalancePaisa >= 0 ? "text-[#2B6A45]" : "text-[#C23A2A]"
              }`}
            >
              {formatPaisa(myMealBalancePaisa, { signed: true })}
            </div>
          </div>

          <div className="border border-[#D6CFC0] bg-[#F3EEE3] p-2.5">
            <div className="text-[11px] font-bold tracking-[0.06em] uppercase text-[#6B6B6B]">
              NET PAYABLE
            </div>
            <div
              className={`mt-1 font-mono text-sm font-bold tabular-nums ${
                myNetPayablePaisa > 0 ? "text-[#C23A2A]" : "text-[#2B6A45]"
              }`}
            >
              {formatPaisa(myNetPayablePaisa, { signed: true })}
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <Link
          href="/meals"
          className="border border-[#D6CFC0] bg-[#FAF7F0] p-4 transition-colors hover:border-[#1A1A1A]"
        >
          <div className="font-serif text-base font-bold text-[#1A1A1A]">
            Monthly Meals Sheet
          </div>
          <p className="mt-1 text-xs text-[#6B6B6B]">
            Inspect all members&apos; daily counts and edit eligible cells.
          </p>
        </Link>

        {role === "manager" ? (
          <Link
            href="/members"
            className="border border-[#D6CFC0] bg-[#FAF7F0] p-4 transition-colors hover:border-[#1A1A1A]"
          >
            <div className="font-serif text-base font-bold text-[#1A1A1A]">
              Members &amp; WhatsApp Invites
            </div>
            <p className="mt-1 text-xs text-[#6B6B6B]">
              Add roommates, send 48h invite links, or deactivate members.
            </p>
          </Link>
        ) : (
          <Link
            href="/history"
            className="border border-[#D6CFC0] bg-[#FAF7F0] p-4 transition-colors hover:border-[#1A1A1A]"
          >
            <div className="font-serif text-base font-bold text-[#1A1A1A]">
              Audit History
            </div>
            <p className="mt-1 text-xs text-[#6B6B6B]">
              Review every meal edit and invite change with reasons.
            </p>
          </Link>
        )}
      </section>
    </div>
  );
}

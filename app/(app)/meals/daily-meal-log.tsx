"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { managerToggleMemberMealAction } from "@/app/actions/meals";
import { useLocale } from "@/components/language-provider";
import { MemberMealSettingToggle } from "@/components/member-meal-setting-toggle";
import { useOnlineStatus } from "@/components/pwa-runtime";
import { formatDateShortLocale, toLocaleDigits } from "@/lib/i18n/format";
import type { SheetCell, SheetMember } from "./meals-sheet-client";

export function DailyMealLogPanel({
  messId,
  today,
  dates,
  prevMonth,
  nextMonth,
  isClosed,
  allowMemberMealToggle,
  members,
  cellsByKey,
}: {
  messId: string;
  today: string;
  dates: string[];
  prevMonth: string;
  nextMonth: string;
  isClosed: boolean;
  allowMemberMealToggle: boolean;
  members: SheetMember[];
  cellsByKey: Record<string, SheetCell>;
}) {
  const { locale, t } = useLocale();
  const isOnline = useOnlineStatus();
  const defaultDate = dates.includes(today) ? today : (dates[0] ?? today);
  const [selectedDate, setSelectedDate] = useState<string>(defaultDate);
  const [error, setError] = useState<string | null>(null);
  const [pendingKeys, setPendingKeys] = useState<Record<string, boolean>>({});
  const [, startTransition] = useTransition();

  const activeDate = dates.includes(selectedDate) ? selectedDate : defaultDate;
  const dayIdx = dates.indexOf(activeDate);
  const isTodaySelected = activeDate === today;
  const activeMembers = members.filter((m) => m.status !== "inactive");

  const [optimisticSlots, applyOptimisticSlot] = useOptimistic<
    Record<string, number>,
    { slotKey: string; nextCount: number }
  >({}, (prev, update) => ({
    ...prev,
    [update.slotKey]: update.nextCount,
  }));

  function getSlotCount(userId: string, mealType: "lunch" | "dinner"): number {
    const slotKey = `${userId}:${activeDate}:${mealType}`;
    if (slotKey in optimisticSlots) {
      return optimisticSlots[slotKey];
    }
    const cell = cellsByKey[`${userId}:${activeDate}`];
    return mealType === "lunch"
      ? (cell?.lunchCount ?? 0)
      : (cell?.dinnerCount ?? 0);
  }

  let totalLunch = 0;
  let totalDinner = 0;
  for (const m of activeMembers) {
    totalLunch += getSlotCount(m.userId, "lunch");
    totalDinner += getSlotCount(m.userId, "dinner");
  }
  const totalAll = totalLunch + totalDinner;

  function handleToggle(
    targetUserId: string,
    mealType: "lunch" | "dinner",
    currentCount: number
  ) {
    const slotKey = `${targetUserId}:${activeDate}:${mealType}`;
    if (isClosed || !isOnline || pendingKeys[slotKey]) return;

    const nextBool = currentCount === 0;
    const nextCount = nextBool ? Math.max(currentCount, 1) : 0;

    setError(null);
    setPendingKeys((prev) => ({ ...prev, [slotKey]: true }));

    const fd = new FormData();
    fd.set("messId", messId);
    fd.set("targetUserId", targetUserId);
    fd.set("date", activeDate);
    fd.set("mealType", mealType);
    fd.set("nextValue", nextBool ? "true" : "false");

    startTransition(async () => {
      applyOptimisticSlot({ slotKey, nextCount });
      try {
        await managerToggleMemberMealAction(fd);
      } catch (err) {
        setError(err instanceof Error ? err.message : t.meals.toggleFailed);
      } finally {
        setPendingKeys((prev) => {
          const next = { ...prev };
          delete next[slotKey];
          return next;
        });
      }
    });
  }

  return (
    <div className="space-y-4">
      <section className="flex flex-wrap items-center justify-between gap-2 border border-[#1A1A1A] bg-[#FAF7F0] px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm font-bold text-[#1A1A1A] tabular-nums">
            {formatDateShortLocale(activeDate, locale)}
          </span>
          {isTodaySelected ? (
            <span className="border border-[#1A1A1A] bg-[#1A1A1A] px-2 py-0.5 text-[11px] font-bold tracking-[0.06em] uppercase text-[#FAF7F0]">
              {t.meals.todayBadge}
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isTodaySelected ? (
            dates.includes(today) ? (
              <button
                type="button"
                onClick={() => setSelectedDate(today)}
                className="cursor-pointer border border-[#C23A2A] bg-[#FAF7F0] px-2.5 py-1 text-[11px] font-bold tracking-[0.06em] uppercase text-[#C23A2A] hover:bg-[#C23A2A] hover:text-[#FAF7F0]"
              >
                {t.meals.goToday}
              </button>
            ) : (
              <Link
                href={`/meals?month=${today.slice(0, 7)}&tab=log`}
                className="border border-[#C23A2A] bg-[#FAF7F0] px-2.5 py-1 text-[11px] font-bold tracking-[0.06em] uppercase text-[#C23A2A] hover:bg-[#C23A2A] hover:text-[#FAF7F0]"
              >
                {t.meals.goToday}
              </Link>
            )
          ) : null}

          {dayIdx > 0 ? (
            <button
              type="button"
              onClick={() => setSelectedDate(dates[dayIdx - 1])}
              className="cursor-pointer border border-[#1A1A1A] bg-[#FAF7F0] px-2.5 py-1 text-xs font-bold text-[#1A1A1A] hover:bg-[#F3EEE3]"
            >
              {t.meals.prevDay}
            </button>
          ) : (
            <Link
              href={`/meals?month=${prevMonth}&tab=log`}
              className="border border-[#1A1A1A] bg-[#FAF7F0] px-2.5 py-1 text-xs font-bold text-[#1A1A1A] hover:bg-[#F3EEE3]"
            >
              {t.meals.prevDay}
            </Link>
          )}

          {dayIdx >= 0 && dayIdx < dates.length - 1 ? (
            <button
              type="button"
              onClick={() => setSelectedDate(dates[dayIdx + 1])}
              className="cursor-pointer border border-[#1A1A1A] bg-[#FAF7F0] px-2.5 py-1 text-xs font-bold text-[#1A1A1A] hover:bg-[#F3EEE3]"
            >
              {t.meals.nextDay}
            </button>
          ) : (
            <Link
              href={`/meals?month=${nextMonth}&tab=log`}
              className="border border-[#1A1A1A] bg-[#FAF7F0] px-2.5 py-1 text-xs font-bold text-[#1A1A1A] hover:bg-[#F3EEE3]"
            >
              {t.meals.nextDay}
            </Link>
          )}
        </div>
      </section>

      <section
        aria-label={t.dashboard.summaryAriaLabel}
        className="grid grid-cols-3 border border-[#1A1A1A] bg-[#1A1A1A] text-[#FAF7F0]"
      >
        <div className="border-r border-[#FAF7F0]/25 px-3.5 py-3">
          <div className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#D6CFC0]">
            {t.meals.totalMeals}
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums">
            {toLocaleDigits(totalAll, locale)}
          </div>
        </div>

        <div className="border-r border-[#FAF7F0]/25 px-3.5 py-3">
          <div className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#D6CFC0]">
            {t.meals.lunchCol}
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums">
            {toLocaleDigits(totalLunch, locale)}
          </div>
        </div>

        <div className="px-3.5 py-3">
          <div className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#D6CFC0]">
            {t.meals.dinnerCol}
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums">
            {toLocaleDigits(totalDinner, locale)}
          </div>
        </div>
      </section>

      <section className="border border-[#1A1A1A] bg-[#FAF7F0]">
        <div className="grid grid-cols-[1fr_76px_76px] items-center gap-2 border-b border-[#1A1A1A] bg-[#F3EEE3] px-4 py-2.5 text-[11px] font-bold tracking-[0.08em] uppercase text-[#1A1A1A]">
          <span>{t.meals.memberCol}</span>
          <span className="text-center">{t.meals.lunchCol}</span>
          <span className="text-center">{t.meals.dinnerCol}</span>
        </div>

        {error ? (
          <p
            role="alert"
            className="border-b border-[#C23A2A] bg-[#F9ECEA] px-4 py-2 text-sm text-[#C23A2A]"
          >
            {error}
          </p>
        ) : null}

        {activeMembers.length === 0 ? (
          <p className="px-4 py-5 text-sm text-[#6B6B6B]">
            {t.meals.noActiveMembers}
          </p>
        ) : (
          <ul className="divide-y divide-[#D6CFC0]">
            {activeMembers.map((member) => {
              const lunchCount = getSlotCount(member.userId, "lunch");
              const dinnerCount = getSlotCount(member.userId, "dinner");
              const lunchPending = Boolean(
                pendingKeys[`${member.userId}:${activeDate}:lunch`]
              );
              const dinnerPending = Boolean(
                pendingKeys[`${member.userId}:${activeDate}:dinner`]
              );

              return (
                <li
                  key={member.userId}
                  className="grid grid-cols-[1fr_76px_76px] items-center gap-2 px-4 py-3"
                >
                  <span className="truncate text-sm font-bold text-[#1A1A1A]">
                    {member.name}
                  </span>

                  <button
                    type="button"
                    disabled={isClosed || !isOnline || lunchPending}
                    onClick={() =>
                      handleToggle(member.userId, "lunch", lunchCount)
                    }
                    aria-label={`${member.name} ${t.meals.lunch}`}
                    aria-pressed={lunchCount > 0}
                    className={`cursor-pointer border px-2 py-2 font-mono text-xs font-bold tracking-[0.04em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C23A2A] disabled:opacity-50 ${
                      lunchCount > 0
                        ? "border-[#C23A2A] bg-[#C23A2A] text-[#FAF7F0] hover:border-[#1A1A1A] hover:bg-[#1A1A1A]"
                        : "border-[#1A1A1A] bg-[#F3EEE3] text-[#1A1A1A] hover:bg-[#E7E0D0]"
                    }`}
                  >
                    {lunchCount > 1
                      ? `${t.dashboard.on} · ${toLocaleDigits(lunchCount, locale)}`
                      : lunchCount === 1
                        ? t.dashboard.on
                        : t.dashboard.off}
                  </button>

                  <button
                    type="button"
                    disabled={isClosed || !isOnline || dinnerPending}
                    onClick={() =>
                      handleToggle(member.userId, "dinner", dinnerCount)
                    }
                    aria-label={`${member.name} ${t.meals.dinner}`}
                    aria-pressed={dinnerCount > 0}
                    className={`cursor-pointer border px-2 py-2 font-mono text-xs font-bold tracking-[0.04em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C23A2A] disabled:opacity-50 ${
                      dinnerCount > 0
                        ? "border-[#C23A2A] bg-[#C23A2A] text-[#FAF7F0] hover:border-[#1A1A1A] hover:bg-[#1A1A1A]"
                        : "border-[#1A1A1A] bg-[#F3EEE3] text-[#1A1A1A] hover:bg-[#E7E0D0]"
                    }`}
                  >
                    {dinnerCount > 1
                      ? `${t.dashboard.on} · ${toLocaleDigits(dinnerCount, locale)}`
                      : dinnerCount === 1
                        ? t.dashboard.on
                        : t.dashboard.off}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <MemberMealSettingToggle
        messId={messId}
        allowMemberMealToggle={allowMemberMealToggle}
      />
    </div>
  );
}

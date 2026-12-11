"use client";

import Link from "next/link";
import { memo, useActionState, useCallback, useState } from "react";
import {
  upsertMealCountAction,
  type MealActionState,
} from "@/app/actions/meals";
import { useLocale } from "@/components/language-provider";
import type { MemberStatus, UserRole } from "@/db/schema";
import {
  formatDateShortLocale,
  formatMemberStatus,
  formatMonthLabelLocale,
  toLocaleDigits,
} from "@/lib/i18n/format";
import { DailyMealLogPanel } from "./daily-meal-log";

export type MealsTab = "log" | "sheet";

const MEALS_TABS: MealsTab[] = ["log", "sheet"];

export type SheetMember = {
  userId: string;
  name: string;
  role: UserRole;
  status: MemberStatus;
};

export type SheetCell = {
  lunchCount: number;
  dinnerCount: number;
};

export type DayTotal = {
  lunch: number;
  dinner: number;
};

type SelectedCell = {
  userId: string;
  memberName: string;
  date: string;
  initialLunchCount: number;
  initialDinnerCount: number;
};

function MealCellEditor({
  messId,
  selected,
  onClose,
}: {
  messId: string;
  selected: SelectedCell;
  onClose: () => void;
}) {
  const { locale, t } = useLocale();
  const [mealType, setMealType] = useState<"lunch" | "dinner">("lunch");
  const [count, setCount] = useState<number>(selected.initialLunchCount);
  const [state, editAction, saving] = useActionState<MealActionState, FormData>(
    upsertMealCountAction,
    null
  );

  return (
    <section
      aria-label={t.meals.editPanelAriaLabel}
      className="border border-[#C23A2A] bg-[#FAF7F0] p-4"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#D6CFC0] pb-2">
        <h3 className="font-serif text-base font-bold text-[#1A1A1A]">
          {t.meals.editPrefix} {selected.memberName} ·{" "}
          {formatDateShortLocale(selected.date, locale)}
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer border border-[#B7B7B7] px-2 py-0.5 text-[11px] font-bold uppercase text-[#6B6B6B] hover:border-[#1A1A1A] hover:text-[#1A1A1A]"
        >
          {t.common.close}
        </button>
      </div>

      <form action={editAction} className="mt-3 space-y-3">
        <input type="hidden" name="messId" value={messId} />
        <input type="hidden" name="targetUserId" value={selected.userId} />
        <input type="hidden" name="date" value={selected.date} />

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="sheet-meal-type"
              className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
            >
              {t.meals.mealLabel}
            </label>
            <select
              id="sheet-meal-type"
              name="mealType"
              value={mealType}
              onChange={(e) => {
                const nextMeal = e.target.value as "lunch" | "dinner";
                setMealType(nextMeal);
                setCount(
                  nextMeal === "lunch"
                    ? selected.initialLunchCount
                    : selected.initialDinnerCount
                );
              }}
              className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
            >
              <option value="lunch">{t.meals.lunch}</option>
              <option value="dinner">{t.meals.dinner}</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="sheet-count"
              className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
            >
              {t.meals.countLabel}
            </label>
            <input
              id="sheet-count"
              name="count"
              type="number"
              min={0}
              max={20}
              value={count}
              onChange={(e) => setCount(Math.max(0, Number(e.target.value) || 0))}
              required
              className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 font-mono text-base font-bold text-[#1A1A1A] tabular-nums outline-none focus:border-[#1A1A1A]"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="sheet-reason"
            className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
          >
            {t.meals.reasonLabel}
          </label>
          <input
            id="sheet-reason"
            name="reason"
            type="text"
            required
            minLength={2}
            placeholder={t.meals.reasonPlaceholder}
            className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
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
            {t.meals.updatedAndLogged}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={saving}
          className="cursor-pointer border border-[#C23A2A] bg-[#C23A2A] px-4 py-2 text-[11px] font-bold tracking-[0.08em] uppercase text-[#FAF7F0] hover:border-[#1A1A1A] hover:bg-[#1A1A1A] disabled:opacity-60"
        >
          {saving ? t.common.saving : t.meals.saveChange}
        </button>
      </form>
    </section>
  );
}

const MealsGrid = memo(function MealsGrid({
  currentUserId,
  isManager,
  allowMemberMealToggle,
  isClosed,
  today,
  dates,
  members,
  cellsByKey,
  dayTotals,
  memberTotals,
  grandTotal,
  selectedKey,
  onSelectCell,
}: {
  currentUserId: string;
  isManager: boolean;
  allowMemberMealToggle: boolean;
  isClosed: boolean;
  today: string;
  dates: string[];
  members: SheetMember[];
  cellsByKey: Record<string, SheetCell>;
  dayTotals: Record<string, DayTotal>;
  memberTotals: Record<string, number>;
  grandTotal: number;
  selectedKey: string | null;
  onSelectCell: (cell: SelectedCell) => void;
}) {
  const { locale, t } = useLocale();

  return (
    <section className="overflow-x-auto border border-[#1A1A1A] bg-[#FAF7F0]">
      <table className="w-full border-collapse text-left font-mono text-xs tabular-nums">
        <thead>
          <tr className="border-b border-[#1A1A1A]">
            <th className="sticky left-0 z-10 min-w-[128px] border-r border-[#1A1A1A] bg-[#FAF7F0] px-3 py-2.5 font-sans text-[11px] font-bold tracking-[0.08em] uppercase text-[#1A1A1A]">
              {t.meals.memberCol}
            </th>
            {dates.map((d) => {
              const isToday = d === today;
              return (
                <th
                  key={d}
                  className={`min-w-[54px] border-r border-[#D6CFC0] px-2 py-2.5 text-center text-[11px] font-bold ${
                    isToday
                      ? "bg-[#1A1A1A] text-[#FAF7F0]"
                      : "bg-[#FAF7F0] text-[#1A1A1A]"
                  }`}
                >
                  {toLocaleDigits(d.slice(8), locale)}
                </th>
              );
            })}
            <th className="min-w-[64px] bg-[#1A1A1A] px-2.5 py-2.5 text-right text-[11px] font-bold tracking-[0.06em] uppercase text-[#FAF7F0]">
              {t.meals.totalCol}
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-[#D6CFC0]">
          {members.map((member) => (
            <tr key={member.userId}>
              <th className="sticky left-0 z-10 border-r border-[#1A1A1A] bg-[#FAF7F0] px-3 py-2 font-sans text-xs font-bold text-[#1A1A1A]">
                <div className="truncate">{member.name}</div>
                {member.status === "inactive" ? (
                  <span className="text-[11px] font-medium uppercase text-[#6B6B6B]">
                    {formatMemberStatus(member.status, locale)}
                  </span>
                ) : null}
              </th>
              {dates.map((d) => {
                const key = `${member.userId}:${d}`;
                const cell = cellsByKey[key];
                const l = cell?.lunchCount ?? 0;
                const dn = cell?.dinnerCount ?? 0;
                const editable =
                  !isClosed &&
                  (isManager ||
                    (allowMemberMealToggle &&
                      member.userId === currentUserId &&
                      d >= today));
                const isSelected = selectedKey === key;
                const cellText = cell
                  ? `${toLocaleDigits(l, locale)}/${toLocaleDigits(dn, locale)}`
                  : "·";

                return (
                  <td
                    key={d}
                    className={`border-r border-[#D6CFC0] p-0 text-center ${
                      isSelected
                        ? "bg-[#F9ECEA]"
                        : !editable && d < today
                          ? "bg-[#F3EEE3]"
                          : "bg-[#FAF7F0]"
                    }`}
                  >
                    {editable ? (
                      <button
                        type="button"
                        onClick={() =>
                          onSelectCell({
                            userId: member.userId,
                            memberName: member.name,
                            date: d,
                            initialLunchCount: l,
                            initialDinnerCount: dn,
                          })
                        }
                        aria-label={`${t.meals.editCellAriaPrefix} ${member.name} (${formatDateShortLocale(d, locale)})`}
                        className="block w-full cursor-pointer px-1.5 py-2 font-mono text-xs font-bold text-[#1A1A1A] hover:bg-[#F9ECEA] hover:text-[#C23A2A] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C23A2A]"
                      >
                        {cellText}
                      </button>
                    ) : (
                      <span className="block px-1.5 py-2 text-[#6B6B6B]">
                        {cellText}
                      </span>
                    )}
                  </td>
                );
              })}
              <td className="bg-[#F3EEE3] px-2.5 py-2 text-right font-bold text-[#1A1A1A]">
                {toLocaleDigits(memberTotals[member.userId] ?? 0, locale)}
              </td>
            </tr>
          ))}
        </tbody>

        <tfoot>
          <tr className="border-t-2 border-[#1A1A1A] bg-[#1A1A1A] text-[#FAF7F0]">
            <th className="sticky left-0 z-10 border-r border-[#FAF7F0]/25 bg-[#1A1A1A] px-3 py-2.5 font-sans text-[11px] font-bold tracking-[0.06em] uppercase">
              {t.meals.cookTotalRow}
            </th>
            {dates.map((d) => {
              const dt = dayTotals[d];
              return (
                <td
                  key={d}
                  className="border-r border-[#FAF7F0]/20 px-1.5 py-2.5 text-center font-bold"
                >
                  {toLocaleDigits((dt?.lunch ?? 0) + (dt?.dinner ?? 0), locale)}
                </td>
              );
            })}
            <td className="px-2.5 py-2.5 text-right font-bold">
              {toLocaleDigits(grandTotal, locale)}
            </td>
          </tr>
        </tfoot>
      </table>
    </section>
  );
});

export function MealsSheetClient({
  messId,
  currentUserId,
  role,
  allowMemberMealToggle,
  initialTab,
  today,
  month,
  prevMonth,
  nextMonth,
  monthStatus,
  dates,
  members,
  cellsByKey,
  dayTotals,
  memberTotals,
  grandTotal,
}: {
  messId: string;
  currentUserId: string;
  role: UserRole;
  allowMemberMealToggle: boolean;
  initialTab: MealsTab;
  today: string;
  month: string;
  monthLabel?: string;
  prevMonth: string;
  nextMonth: string;
  monthStatus: "open" | "closed";
  dates: string[];
  members: SheetMember[];
  cellsByKey: Record<string, SheetCell>;
  dayTotals: Record<string, DayTotal>;
  memberTotals: Record<string, number>;
  grandTotal: number;
}) {
  const { locale, t } = useLocale();
  const [selected, setSelected] = useState<SelectedCell | null>(null);
  const [activeTab, setActiveTab] = useState<MealsTab>(initialTab);

  const isClosed = monthStatus === "closed";
  const isManager = role === "manager";
  const shownTab: MealsTab = isManager ? activeTab : "sheet";
  const handleSelectCell = useCallback((cell: SelectedCell) => {
    setSelected(cell);
  }, []);
  const handleCloseEditor = useCallback(() => {
    setSelected(null);
  }, []);

  const selectedKey = selected ? `${selected.userId}:${selected.date}` : null;
  const tabQuery = isManager ? `&tab=${shownTab}` : "";

  return (
    <div className="space-y-4">
      <section className="flex flex-wrap items-center justify-between gap-3 border border-[#1A1A1A] bg-[#FAF7F0] px-4 py-3">
        <div>
          <h2 className="font-serif text-lg font-bold text-[#1A1A1A]">
            {formatMonthLabelLocale(month, locale)}
          </h2>
          <p className="mt-0.5 font-mono text-xs text-[#6B6B6B]">
            {t.meals.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isClosed ? (
            <span className="border border-[#C23A2A] bg-[#F9ECEA] px-2 py-1 text-[11px] font-bold tracking-[0.08em] uppercase text-[#C23A2A]">
              {t.common.closed}
            </span>
          ) : null}
          <Link
            href={`/meals?month=${prevMonth}${tabQuery}`}
            className="border border-[#1A1A1A] bg-[#FAF7F0] px-2.5 py-1 text-xs font-bold text-[#1A1A1A] hover:bg-[#F3EEE3]"
          >
            {t.common.prev}
          </Link>
          <Link
            href={`/meals?month=${nextMonth}${tabQuery}`}
            className="border border-[#1A1A1A] bg-[#FAF7F0] px-2.5 py-1 text-xs font-bold text-[#1A1A1A] hover:bg-[#F3EEE3]"
          >
            {t.common.next}
          </Link>
        </div>
      </section>

      {isManager ? (
        <div
          role="tablist"
          aria-label={t.meals.sectionsAriaLabel}
          className="grid grid-cols-2 border border-[#1A1A1A] bg-[#FAF7F0]"
        >
          {MEALS_TABS.map((tabKey, idx) => {
            const isSelected = shownTab === tabKey;
            return (
              <button
                key={tabKey}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveTab(tabKey)}
                className={`cursor-pointer px-2 py-2.5 text-[11px] font-bold tracking-[0.06em] uppercase transition-colors ${
                  idx === 0 ? "border-r border-[#1A1A1A]" : ""
                } ${
                  isSelected
                    ? "bg-[#C23A2A] text-[#FAF7F0]"
                    : "bg-[#F3EEE3] text-[#1A1A1A] hover:bg-[#FAF7F0]"
                }`}
              >
                {t.meals.tabs[tabKey]}
              </button>
            );
          })}
        </div>
      ) : null}

      {shownTab === "log" ? (
        <DailyMealLogPanel
          key={month}
          messId={messId}
          today={today}
          dates={dates}
          prevMonth={prevMonth}
          nextMonth={nextMonth}
          isClosed={isClosed}
          allowMemberMealToggle={allowMemberMealToggle}
          members={members}
          cellsByKey={cellsByKey}
        />
      ) : (
        <>
          {selected ? (
            <MealCellEditor
              key={selectedKey}
              messId={messId}
              selected={selected}
              onClose={handleCloseEditor}
            />
          ) : null}

          <MealsGrid
            currentUserId={currentUserId}
            isManager={isManager}
            allowMemberMealToggle={allowMemberMealToggle}
            isClosed={isClosed}
            today={today}
            dates={dates}
            members={members}
            cellsByKey={cellsByKey}
            dayTotals={dayTotals}
            memberTotals={memberTotals}
            grandTotal={grandTotal}
            selectedKey={selectedKey}
            onSelectCell={handleSelectCell}
          />
        </>
      )}
    </div>
  );
}

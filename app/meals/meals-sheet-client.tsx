"use client";

import Link from "next/link";
import { memo, useActionState, useCallback, useState } from "react";
import {
  upsertMealCountAction,
  type MealActionState,
} from "@/app/actions/meals";
import type { MemberStatus, UserRole } from "@/db/schema";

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
  const [mealType, setMealType] = useState<"lunch" | "dinner">("lunch");
  const [count, setCount] = useState<number>(selected.initialLunchCount);
  const [state, editAction, saving] = useActionState<MealActionState, FormData>(
    upsertMealCountAction,
    null
  );

  return (
    <section
      aria-label="Edit meal cell"
      className="border border-[#C23A2A] bg-[#FAF7F0] p-4"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#D6CFC0] pb-2">
        <h3 className="font-serif text-base font-bold text-[#1A1A1A]">
          Edit {selected.memberName} · {selected.date}
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer border border-[#B7B7B7] px-2 py-0.5 text-[11px] font-bold uppercase text-[#6B6B6B] hover:border-[#1A1A1A] hover:text-[#1A1A1A]"
        >
          Close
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
              Meal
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
              <option value="lunch">Lunch</option>
              <option value="dinner">Dinner</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="sheet-count"
              className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
            >
              Meal Count (0–20)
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
            Reason (required)
          </label>
          <input
            id="sheet-reason"
            name="reason"
            type="text"
            required
            minLength={2}
            placeholder="Example: Added 1 guest or skipped dinner"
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
            Meal updated and logged.
          </p>
        ) : null}

        <button
          type="submit"
          disabled={saving}
          className="cursor-pointer border border-[#C23A2A] bg-[#C23A2A] px-4 py-2 text-[11px] font-bold tracking-[0.08em] uppercase text-[#FAF7F0] hover:border-[#1A1A1A] hover:bg-[#1A1A1A] disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save Change"}
        </button>
      </form>
    </section>
  );
}

const MealsGrid = memo(function MealsGrid({
  currentUserId,
  isManager,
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
  return (
    <section className="overflow-x-auto border border-[#1A1A1A] bg-[#FAF7F0]">
      <table className="w-full border-collapse text-left font-mono text-xs tabular-nums">
        <thead>
          <tr className="border-b border-[#1A1A1A]">
            <th className="sticky left-0 z-10 min-w-[128px] border-r border-[#1A1A1A] bg-[#FAF7F0] px-3 py-2.5 font-sans text-[11px] font-bold tracking-[0.08em] uppercase text-[#1A1A1A]">
              Member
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
                  {d.slice(8)}
                </th>
              );
            })}
            <th className="min-w-[64px] bg-[#1A1A1A] px-2.5 py-2.5 text-right text-[11px] font-bold tracking-[0.06em] uppercase text-[#FAF7F0]">
              Total
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-[#D6CFC0]">
          {members.map((member) => (
            <tr key={member.userId}>
              <th className="sticky left-0 z-10 border-r border-[#1A1A1A] bg-[#FAF7F0] px-3 py-2 font-sans text-xs font-bold text-[#1A1A1A]">
                <div className="truncate">{member.name}</div>
                {member.status !== "active" ? (
                  <span className="text-[11px] font-medium uppercase text-[#6B6B6B]">
                    {member.status}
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
                  (isManager || (member.userId === currentUserId && d >= today));
                const isSelected = selectedKey === key;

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
                        aria-label={`Edit ${member.name} meals on ${d}`}
                        className="block w-full cursor-pointer px-1.5 py-2 font-mono text-xs font-bold text-[#1A1A1A] hover:bg-[#F9ECEA] hover:text-[#C23A2A] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C23A2A]"
                      >
                        {cell ? `${l}/${dn}` : "·"}
                      </button>
                    ) : (
                      <span className="block px-1.5 py-2 text-[#6B6B6B]">
                        {cell ? `${l}/${dn}` : "·"}
                      </span>
                    )}
                  </td>
                );
              })}
              <td className="bg-[#F3EEE3] px-2.5 py-2 text-right font-bold text-[#1A1A1A]">
                {memberTotals[member.userId] ?? 0}
              </td>
            </tr>
          ))}
        </tbody>

        <tfoot>
          <tr className="border-t-2 border-[#1A1A1A] bg-[#1A1A1A] text-[#FAF7F0]">
            <th className="sticky left-0 z-10 border-r border-[#FAF7F0]/25 bg-[#1A1A1A] px-3 py-2.5 font-sans text-[11px] font-bold tracking-[0.06em] uppercase">
              Cook Total
            </th>
            {dates.map((d) => {
              const t = dayTotals[d];
              return (
                <td
                  key={d}
                  className="border-r border-[#FAF7F0]/20 px-1.5 py-2.5 text-center font-bold"
                >
                  {(t?.lunch ?? 0) + (t?.dinner ?? 0)}
                </td>
              );
            })}
            <td className="px-2.5 py-2.5 text-right font-bold">
              {grandTotal}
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
  today,
  monthLabel,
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
  today: string;
  monthLabel: string;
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
  const [selected, setSelected] = useState<SelectedCell | null>(null);

  const isClosed = monthStatus === "closed";
  const isManager = role === "manager";
  const handleSelectCell = useCallback((cell: SelectedCell) => {
    setSelected(cell);
  }, []);
  const handleCloseEditor = useCallback(() => {
    setSelected(null);
  }, []);

  const selectedKey = selected ? `${selected.userId}:${selected.date}` : null;

  return (
    <div className="space-y-4">
      <section className="flex flex-wrap items-center justify-between gap-3 border border-[#1A1A1A] bg-[#FAF7F0] px-4 py-3">
        <div>
          <h2 className="font-serif text-lg font-bold text-[#1A1A1A]">
            {monthLabel}
          </h2>
          <p className="mt-0.5 text-xs text-[#6B6B6B]">
            Format: <span className="font-mono font-bold">Lunch/Dinner</span>.
            {isManager
              ? " Manager can edit any cell in open months."
              : " You can edit your own today and future cells."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`border px-2 py-1 text-[11px] font-bold tracking-[0.08em] uppercase ${
              isClosed
                ? "border-[#C23A2A] bg-[#F9ECEA] text-[#C23A2A]"
                : "border-[#2B6A45] bg-[#EAF3ED] text-[#2B6A45]"
            }`}
          >
            {monthStatus}
          </span>
          <Link
            href={`/meals?month=${prevMonth}`}
            className="border border-[#1A1A1A] bg-[#FAF7F0] px-2.5 py-1 text-xs font-bold text-[#1A1A1A] hover:bg-[#F3EEE3]"
          >
            Prev
          </Link>
          <Link
            href={`/meals?month=${nextMonth}`}
            className="border border-[#1A1A1A] bg-[#FAF7F0] px-2.5 py-1 text-xs font-bold text-[#1A1A1A] hover:bg-[#F3EEE3]"
          >
            Next
          </Link>
        </div>
      </section>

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
    </div>
  );
}

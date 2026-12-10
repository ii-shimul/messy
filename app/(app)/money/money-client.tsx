"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  addBillAction,
  addDepositAction,
  deleteBillAction,
  deleteDepositAction,
  type MoneyActionState,
} from "@/app/actions/money";
import type { UserRole } from "@/db/schema";
import { formatPaisa, parseBdtToPaisa } from "@/lib/money";
import { enqueueOfflineOp } from "@/lib/offline-db";
import type { MonthlySettlementSummary } from "@/lib/settlement";

export type MoneyTab = "settlement" | "deposits" | "bills";

type MemberOption = {
  userId: string;
  name: string;
};

type DepositRow = {
  id: string;
  userId: string;
  memberName: string;
  amount: number;
  date: string;
  dateShort: string;
  note: string | null;
  createdBy: string;
};

type BillRow = {
  id: string;
  title: string;
  totalAmount: number;
  addedBy: string;
  addedByName: string;
  shares: Array<{
    userId: string;
    memberName: string;
    shareAmount: number;
  }>;
};

const TAB_OPTIONS: Array<{ id: MoneyTab; label: string }> = [
  { id: "settlement", label: "SETTLEMENT" },
  { id: "deposits", label: "DEPOSITS" },
  { id: "bills", label: "OPTIONAL BILLS" },
];

const DEPOSIT_PRESETS = [
  { label: "1,000", val: "1000" },
  { label: "2,000", val: "2000" },
  { label: "3,000", val: "3000" },
  { label: "5,000", val: "5000" },
] as const;

const BILL_TITLE_PRESETS = [
  "Rent",
  "Wi-Fi",
  "Gas",
  "Electricity",
  "Water",
  "Maid",
] as const;

function SettlementPanel({
  currentUserId,
  settlement,
}: {
  currentUserId: string;
  settlement: MonthlySettlementSummary;
}) {
  return (
    <section className="space-y-4">
      <div className="border border-[#1A1A1A] bg-[#FAF7F0]">
        <div className="flex items-center justify-between border-b border-[#D6CFC0] px-4 py-2.5">
          <span className="font-serif text-base font-bold text-[#1A1A1A]">
            Member Balances
          </span>
          <span className="font-mono text-[11px] font-bold text-[#6B6B6B]">
            + Pay · − Refund
          </span>
        </div>

        {settlement.rows.length === 0 ? (
          <p className="px-4 py-5 text-sm text-[#6B6B6B]">
            No active members or financial activity in this month.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left font-mono text-xs tabular-nums">
              <thead>
                <tr className="border-b border-[#1A1A1A] bg-[#F3EEE3]">
                  <th className="sticky left-0 z-10 min-w-[120px] border-r border-[#1A1A1A] bg-[#F3EEE3] px-3 py-2.5 font-sans text-[11px] font-bold tracking-[0.06em] uppercase text-[#1A1A1A]">
                    Member
                  </th>
                  <th className="border-r border-[#D6CFC0] px-2.5 py-2.5 text-right text-[11px] font-bold uppercase text-[#1A1A1A]">
                    Meals
                  </th>
                  <th className="border-r border-[#D6CFC0] px-2.5 py-2.5 text-right text-[11px] font-bold uppercase text-[#1A1A1A]">
                    Meal Cost
                  </th>
                  <th className="border-r border-[#D6CFC0] px-2.5 py-2.5 text-right text-[11px] font-bold uppercase text-[#1A1A1A]">
                    Deposit
                  </th>
                  <th className="border-r border-[#D6CFC0] px-2.5 py-2.5 text-right text-[11px] font-bold uppercase text-[#1A1A1A]">
                    Meal Bal
                  </th>
                  <th className="border-r border-[#D6CFC0] px-2.5 py-2.5 text-right text-[11px] font-bold uppercase text-[#1A1A1A]">
                    Bills
                  </th>
                  <th className="bg-[#1A1A1A] px-3 py-2.5 text-right text-[11px] font-bold uppercase text-[#FAF7F0]">
                    Net Payable
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#D6CFC0]">
                {settlement.rows.map((row) => {
                  const isMe = row.userId === currentUserId;
                  const balColor =
                    row.mealBalancePaisa > 0
                      ? "text-[#2B6A45]"
                      : row.mealBalancePaisa < 0
                        ? "text-[#C23A2A]"
                        : "text-[#1A1A1A]";
                  const netColor =
                    row.netPayablePaisa > 0
                      ? "text-[#C23A2A]"
                      : "text-[#2B6A45]";

                  return (
                    <tr
                      key={row.userId}
                      className={isMe ? "bg-[#F9ECEA]" : "bg-[#FAF7F0]"}
                    >
                      <th
                        className={`sticky left-0 z-10 border-r border-[#1A1A1A] px-3 py-2.5 font-sans text-xs font-bold text-[#1A1A1A] ${
                          isMe ? "bg-[#F9ECEA]" : "bg-[#FAF7F0]"
                        }`}
                      >
                        <div className="truncate">{row.name}</div>
                        {row.personalBazarPaisa > 0 ? (
                          <div className="font-mono text-[11px] font-normal text-[#2B6A45]">
                            +{formatPaisa(row.personalBazarPaisa, { includeCurrency: false })} bazar
                          </div>
                        ) : null}
                      </th>
                      <td className="border-r border-[#D6CFC0] px-2.5 py-2.5 text-right font-bold text-[#1A1A1A]">
                        {row.totalMeals}
                      </td>
                      <td className="border-r border-[#D6CFC0] px-2.5 py-2.5 text-right text-[#1A1A1A]">
                        {formatPaisa(row.mealCostPaisa, { includeCurrency: false })}
                      </td>
                      <td className="border-r border-[#D6CFC0] px-2.5 py-2.5 text-right text-[#1A1A1A]">
                        {formatPaisa(row.totalDepositPaisa, { includeCurrency: false })}
                      </td>
                      <td
                        className={`border-r border-[#D6CFC0] px-2.5 py-2.5 text-right font-bold ${balColor}`}
                      >
                        {formatPaisa(row.mealBalancePaisa, {
                          signed: true,
                          includeCurrency: false,
                        })}
                      </td>
                      <td className="border-r border-[#D6CFC0] px-2.5 py-2.5 text-right text-[#1A1A1A]">
                        {formatPaisa(row.billsSharePaisa, { includeCurrency: false })}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right font-bold ${netColor}`}
                      >
                        {formatPaisa(row.netPayablePaisa, {
                          signed: true,
                          includeCurrency: false,
                        })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>

              <tfoot>
                <tr className="border-t-2 border-[#1A1A1A] bg-[#1A1A1A] text-[#FAF7F0]">
                  <th className="sticky left-0 z-10 border-r border-[#FAF7F0]/25 bg-[#1A1A1A] px-3 py-2.5 font-sans text-[11px] font-bold tracking-[0.06em] uppercase">
                    Mess Total
                  </th>
                  <td className="border-r border-[#FAF7F0]/20 px-2.5 py-2.5 text-right font-bold">
                    {settlement.totalMessMeals}
                  </td>
                  <td className="border-r border-[#FAF7F0]/20 px-2.5 py-2.5 text-right font-bold">
                    {formatPaisa(settlement.totalMealCostPaisa, {
                      includeCurrency: false,
                    })}
                  </td>
                  <td className="border-r border-[#FAF7F0]/20 px-2.5 py-2.5 text-right font-bold">
                    {formatPaisa(settlement.totalDepositsAllPaisa, {
                      includeCurrency: false,
                    })}
                  </td>
                  <td className="border-r border-[#FAF7F0]/20 px-2.5 py-2.5 text-right font-bold">
                    {formatPaisa(
                      settlement.totalDepositsAllPaisa -
                        settlement.totalMealCostPaisa,
                      { signed: true, includeCurrency: false }
                    )}
                  </td>
                  <td className="border-r border-[#FAF7F0]/20 px-2.5 py-2.5 text-right font-bold">
                    {formatPaisa(settlement.totalBillsPaisa, {
                      includeCurrency: false,
                    })}
                  </td>
                  <td className="px-3 py-2.5 text-right font-bold">
                    {formatPaisa(settlement.totalNetPayablePaisa, {
                      signed: true,
                      includeCurrency: false,
                    })}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="border border-[#D6CFC0] bg-[#FAF7F0] p-4">
          <div className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]">
            BAZAR BREAKDOWN
          </div>
          <div className="mt-2 space-y-1 font-mono text-xs tabular-nums">
            <div className="flex justify-between">
              <span className="text-[#6B6B6B]">Total Bazar Cost</span>
              <span className="font-bold text-[#1A1A1A]">
                {formatPaisa(settlement.totalBazarPaisa)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6B6B6B]">Paid from Mess Fund</span>
              <span className="font-bold text-[#1A1A1A]">
                {formatPaisa(settlement.messFundBazarPaisa)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6B6B6B]">Paid from Own Pocket</span>
              <span className="font-bold text-[#2B6A45]">
                {formatPaisa(settlement.personalBazarPaisa)}
              </span>
            </div>
          </div>
        </div>

        <div className="border border-[#D6CFC0] bg-[#FAF7F0] p-4">
          <div className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]">
            MESS FUND CASH
          </div>
          <div className="mt-2 space-y-1 font-mono text-xs tabular-nums">
            <div className="flex justify-between">
              <span className="text-[#6B6B6B]">Total Cash Deposits</span>
              <span className="font-bold text-[#1A1A1A]">
                {formatPaisa(settlement.totalCashDepositsPaisa)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6B6B6B]">Mess Fund Spent</span>
              <span className="font-bold text-[#1A1A1A]">
                -{formatPaisa(settlement.messFundBazarPaisa)}
              </span>
            </div>
            <div className="flex justify-between border-t border-[#D6CFC0] pt-1">
              <span className="font-bold text-[#1A1A1A]">Cash-in-Hand</span>
              <span
                className={`font-bold ${
                  settlement.cashInHandPaisa >= 0
                    ? "text-[#2B6A45]"
                    : "text-[#C23A2A]"
                }`}
              >
                {formatPaisa(settlement.cashInHandPaisa)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function AddDepositForm({
  messId,
  currentUserId,
  defaultDate,
  isClosed,
  activeMembers,
}: {
  messId: string;
  currentUserId: string;
  defaultDate: string;
  isClosed: boolean;
  activeMembers: MemberOption[];
}) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [offlineSaved, setOfflineSaved] = useState(false);
  const [state, formAction, pending] = useActionState<MoneyActionState, FormData>(
    async (prev, fd) => {
      setOfflineSaved(false);
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const rawAmount = String(fd.get("amount") ?? "");
        const parsedPaisa = parseBdtToPaisa(rawAmount);
        if (parsedPaisa === null || parsedPaisa < 1) {
          return {
            error: "Enter a valid BDT amount greater than 0 (max 2 decimals).",
          };
        }
        await enqueueOfflineOp(currentUserId, {
          type: "deposit_add",
          messId,
          depositId: crypto.randomUUID(),
          userId: String(fd.get("userId") ?? currentUserId),
          amount: rawAmount,
          date: String(fd.get("date") ?? defaultDate),
          note: String(fd.get("note") ?? "").trim() || undefined,
        });
        setAmount("");
        setNote("");
        setOfflineSaved(true);
        return { ok: true };
      }

      const res = await addDepositAction(prev, fd);
      if (res?.ok) {
        setAmount("");
        setNote("");
      }
      return res;
    },
    null
  );

  return (
    <form action={formAction} className="space-y-3 border-b border-[#D6CFC0] p-4">
      <input type="hidden" name="messId" value={messId} />
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label
            htmlFor="dep-member"
            className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
          >
            Member
          </label>
          <select
            id="dep-member"
            name="userId"
            defaultValue={currentUserId}
            disabled={isClosed}
            required
            className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] disabled:opacity-50"
          >
            {activeMembers.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="dep-amount"
            className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
          >
            Cash Amount (BDT)
          </label>
          <input
            id="dep-amount"
            name="amount"
            type="text"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            disabled={isClosed}
            required
            placeholder="0.00"
            className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 font-mono text-base font-bold text-[#1A1A1A] tabular-nums outline-none focus:border-[#1A1A1A] disabled:opacity-50"
          />
        </div>

        <div>
          <label
            htmlFor="dep-date"
            className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
          >
            Date
          </label>
          <input
            id="dep-date"
            name="date"
            type="date"
            defaultValue={defaultDate}
            disabled={isClosed}
            required
            className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 font-mono text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] disabled:opacity-50"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {DEPOSIT_PRESETS.map((preset) => (
          <button
            key={preset.val}
            type="button"
            disabled={isClosed}
            onClick={() => setAmount(preset.val)}
            className="cursor-pointer border border-[#D6CFC0] bg-[#F3EEE3] px-2.5 py-1 font-mono text-xs font-bold text-[#1A1A1A] hover:border-[#1A1A1A] disabled:opacity-50"
          >
            {preset.label} BDT
          </button>
        ))}
      </div>

      <div>
        <label
          htmlFor="dep-note"
          className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
        >
          Note (optional)
        </label>
        <input
          id="dep-note"
          name="note"
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          disabled={isClosed}
          placeholder="Example: First installment cash"
          className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] disabled:opacity-50"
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
          {offlineSaved
            ? "Saved offline. Will sync when back online."
            : "Cash deposit recorded."}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isClosed || pending}
        className="w-full cursor-pointer border border-[#C23A2A] bg-[#C23A2A] px-4 py-2.5 text-[11px] font-bold tracking-[0.08em] uppercase text-[#FAF7F0] hover:border-[#1A1A1A] hover:bg-[#1A1A1A] disabled:opacity-50 sm:w-auto"
      >
        {pending ? "Saving..." : "Record Deposit"}
      </button>
    </form>
  );
}

function DepositsPanel({
  messId,
  currentUserId,
  role,
  defaultDate,
  isClosed,
  activeMembers,
  depositList,
}: {
  messId: string;
  currentUserId: string;
  role: UserRole;
  defaultDate: string;
  isClosed: boolean;
  activeMembers: MemberOption[];
  depositList: DepositRow[];
}) {
  return (
    <section className="border border-[#1A1A1A] bg-[#FAF7F0]">
      <AddDepositForm
        messId={messId}
        currentUserId={currentUserId}
        defaultDate={defaultDate}
        isClosed={isClosed}
        activeMembers={activeMembers}
      />

      {depositList.length === 0 ? (
        <p className="px-4 py-5 text-sm text-[#6B6B6B]">
          No cash deposits logged for this month yet.
        </p>
      ) : (
        <ul className="divide-y divide-[#D6CFC0]">
          {depositList.map((dep) => {
            const canDelete =
              !isClosed &&
              (role === "manager" || dep.createdBy === currentUserId);

            return (
              <li
                key={dep.id}
                className="cv-auto flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#1A1A1A] tabular-nums">
                      {dep.dateShort}
                    </span>
                    <span className="text-sm font-bold text-[#1A1A1A]">
                      {dep.memberName}
                    </span>
                  </div>
                  {dep.note ? (
                    <p className="mt-1 text-xs text-[#6B6B6B]">{dep.note}</p>
                  ) : null}
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-bold text-[#2B6A45] tabular-nums">
                    +{formatPaisa(dep.amount)}
                  </span>
                  {canDelete ? (
                    <form action={deleteDepositAction}>
                      <input type="hidden" name="messId" value={messId} />
                      <input type="hidden" name="depositId" value={dep.id} />
                      <button
                        type="submit"
                        className="cursor-pointer border border-[#B7B7B7] bg-[#FAF7F0] px-2 py-1 text-[11px] font-bold uppercase text-[#6B6B6B] hover:border-[#C23A2A] hover:text-[#C23A2A]"
                      >
                        Del
                      </button>
                    </form>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function AddBillForm({
  messId,
  month,
  isClosed,
  activeMembers,
}: {
  messId: string;
  month: string;
  isClosed: boolean;
  activeMembers: MemberOption[];
}) {
  const [title, setTitle] = useState("");
  const [totalAmount, setTotalAmount] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    activeMembers.map((m) => m.userId)
  );

  const [state, formAction, pending] = useActionState<MoneyActionState, FormData>(
    async (prev, fd) => {
      const res = await addBillAction(prev, fd);
      if (res?.ok) {
        setTitle("");
        setTotalAmount("");
        setSelectedIds(activeMembers.map((m) => m.userId));
      }
      return res;
    },
    null
  );

  function toggleMember(userId: string) {
    setSelectedIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId]
    );
  }

  const parsedPaisa = parseBdtToPaisa(totalAmount);
  const perMemberPreview =
    parsedPaisa !== null && parsedPaisa > 0 && selectedIds.length > 0
      ? Math.round(parsedPaisa / selectedIds.length)
      : null;

  return (
    <form action={formAction} className="space-y-3 border-b border-[#D6CFC0] p-4">
      <input type="hidden" name="messId" value={messId} />
      <input type="hidden" name="month" value={month} />

      <div className="flex flex-wrap gap-1.5">
        {BILL_TITLE_PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            disabled={isClosed}
            onClick={() => setTitle(preset)}
            className="cursor-pointer border border-[#D6CFC0] bg-[#F3EEE3] px-2.5 py-1 text-[11px] font-bold uppercase text-[#1A1A1A] hover:border-[#1A1A1A] disabled:opacity-50"
          >
            {preset}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor="bill-title"
            className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
          >
            Bill Title
          </label>
          <input
            id="bill-title"
            name="title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={isClosed}
            required
            minLength={2}
            placeholder="Example: Rent or Wi-Fi"
            className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] disabled:opacity-50"
          />
        </div>

        <div>
          <label
            htmlFor="bill-amount"
            className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
          >
            Total Bill (BDT)
          </label>
          <input
            id="bill-amount"
            name="totalAmount"
            type="text"
            inputMode="decimal"
            value={totalAmount}
            onChange={(e) => setTotalAmount(e.target.value)}
            disabled={isClosed}
            required
            placeholder="0.00"
            className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 font-mono text-base font-bold text-[#1A1A1A] tabular-nums outline-none focus:border-[#1A1A1A] disabled:opacity-50"
          />
        </div>
      </div>

      <div>
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]">
            Split Equally Across ({selectedIds.length} selected)
          </span>
          {perMemberPreview !== null ? (
            <span className="font-mono text-xs font-bold text-[#2B6A45] tabular-nums">
              ≈ {formatPaisa(perMemberPreview)} / member
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {activeMembers.map((m) => {
            const checked = selectedIds.includes(m.userId);
            return (
              <label
                key={m.userId}
                className={`flex cursor-pointer items-center gap-2 border px-2.5 py-2 text-xs font-bold ${
                  checked
                    ? "border-[#1A1A1A] bg-[#F3EEE3] text-[#1A1A1A]"
                    : "border-[#D6CFC0] bg-[#FAF7F0] text-[#6B6B6B]"
                }`}
              >
                <input
                  type="checkbox"
                  name="memberUserIds"
                  value={m.userId}
                  checked={checked}
                  disabled={isClosed}
                  onChange={() => toggleMember(m.userId)}
                  className="h-4 w-4 accent-[#C23A2A]"
                />
                <span className="truncate">{m.name}</span>
              </label>
            );
          })}
        </div>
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
          Optional bill added and split.
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isClosed || pending || selectedIds.length === 0}
        className="w-full cursor-pointer border border-[#C23A2A] bg-[#C23A2A] px-4 py-2.5 text-[11px] font-bold tracking-[0.08em] uppercase text-[#FAF7F0] hover:border-[#1A1A1A] hover:bg-[#1A1A1A] disabled:opacity-50 sm:w-auto"
      >
        {pending ? "Saving..." : "Add Optional Bill"}
      </button>
    </form>
  );
}

function OptionalBillsPanel({
  messId,
  month,
  currentUserId,
  role,
  isClosed,
  activeMembers,
  billList,
}: {
  messId: string;
  month: string;
  currentUserId: string;
  role: UserRole;
  isClosed: boolean;
  activeMembers: MemberOption[];
  billList: BillRow[];
}) {
  return (
    <section className="border border-[#1A1A1A] bg-[#FAF7F0]">
      <AddBillForm
        messId={messId}
        month={month}
        isClosed={isClosed}
        activeMembers={activeMembers}
      />

      {billList.length === 0 ? (
        <p className="px-4 py-5 text-sm text-[#6B6B6B]">
          No optional bills added for this month.
        </p>
      ) : (
        <ul className="divide-y divide-[#D6CFC0]">
          {billList.map((bill) => {
            const canDelete =
              !isClosed &&
              (role === "manager" || bill.addedBy === currentUserId);

            return (
              <li key={bill.id} className="cv-auto p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-serif text-base font-bold text-[#1A1A1A]">
                      {bill.title}
                    </div>
                    <div className="mt-0.5 text-xs text-[#6B6B6B]">
                      Added by {bill.addedByName} · {bill.shares.length}-way
                      split
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-bold text-[#1A1A1A] tabular-nums">
                      {formatPaisa(bill.totalAmount)}
                    </span>
                    {canDelete ? (
                      <form action={deleteBillAction}>
                        <input type="hidden" name="messId" value={messId} />
                        <input type="hidden" name="billId" value={bill.id} />
                        <button
                          type="submit"
                          className="cursor-pointer border border-[#B7B7B7] bg-[#FAF7F0] px-2 py-1 text-[11px] font-bold uppercase text-[#6B6B6B] hover:border-[#C23A2A] hover:text-[#C23A2A]"
                        >
                          Del
                        </button>
                      </form>
                    ) : null}
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {bill.shares.map((s) => (
                    <span
                      key={s.userId}
                      className="border border-[#D6CFC0] bg-[#F3EEE3] px-2 py-0.5 font-mono text-[11px] text-[#1A1A1A] tabular-nums"
                    >
                      {s.memberName}: {formatPaisa(s.shareAmount)}
                    </span>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function MoneyClient({
  messId,
  currentUserId,
  role,
  defaultDate,
  initialTab,
  month,
  monthLabel,
  prevMonth,
  nextMonth,
  monthStatus,
  activeMembers,
  settlement,
  depositList,
  billList,
}: {
  messId: string;
  currentUserId: string;
  role: UserRole;
  defaultDate: string;
  initialTab: MoneyTab;
  month: string;
  monthLabel: string;
  prevMonth: string;
  nextMonth: string;
  monthStatus: "open" | "closed";
  activeMembers: MemberOption[];
  settlement: MonthlySettlementSummary;
  depositList: DepositRow[];
  billList: BillRow[];
}) {
  const [activeTab, setActiveTab] = useState<MoneyTab>(initialTab);
  const isClosed = monthStatus === "closed";

  return (
    <div className="space-y-4">
      <section className="flex flex-wrap items-center justify-between gap-3 border border-[#1A1A1A] bg-[#FAF7F0] px-4 py-3">
        <h2 className="font-serif text-lg font-bold text-[#1A1A1A]">
          Money · {monthLabel}
        </h2>

        <div className="flex items-center gap-2">
          {isClosed ? (
            <span className="border border-[#C23A2A] bg-[#F9ECEA] px-2 py-1 text-[11px] font-bold tracking-[0.08em] uppercase text-[#C23A2A]">
              CLOSED
            </span>
          ) : null}
          <Link
            href={`/money?month=${prevMonth}&tab=${activeTab}`}
            className="border border-[#1A1A1A] bg-[#FAF7F0] px-2.5 py-1 text-xs font-bold text-[#1A1A1A] hover:bg-[#F3EEE3]"
          >
            Prev
          </Link>
          <Link
            href={`/money?month=${nextMonth}&tab=${activeTab}`}
            className="border border-[#1A1A1A] bg-[#FAF7F0] px-2.5 py-1 text-xs font-bold text-[#1A1A1A] hover:bg-[#F3EEE3]"
          >
            Next
          </Link>
        </div>
      </section>

      <section
        aria-label="Monthly settlement summary"
        className="grid grid-cols-3 border border-[#1A1A1A] bg-[#1A1A1A] text-[#FAF7F0]"
      >
        <div className="border-r border-[#FAF7F0]/25 px-3.5 py-3">
          <div className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#D6CFC0]">
            MEAL RATE
          </div>
          <div className="mt-1 font-mono text-base font-bold tabular-nums sm:text-lg">
            {formatPaisa(settlement.mealRatePaisa)}
          </div>
        </div>

        <div className="border-r border-[#FAF7F0]/25 px-3.5 py-3">
          <div className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#D6CFC0]">
            CASH-IN-HAND
          </div>
          <div className="mt-1 font-mono text-base font-bold tabular-nums sm:text-lg">
            {formatPaisa(settlement.cashInHandPaisa)}
          </div>
        </div>

        <div className="px-3.5 py-3">
          <div className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#D6CFC0]">
            TOTAL MEALS
          </div>
          <div className="mt-1 font-mono text-base font-bold tabular-nums sm:text-lg">
            {settlement.totalMessMeals}
          </div>
        </div>
      </section>

      <div
        role="tablist"
        aria-label="Money sections"
        className="grid grid-cols-3 border border-[#1A1A1A] bg-[#FAF7F0]"
      >
        {TAB_OPTIONS.map((tab, idx) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              className={`cursor-pointer px-2 py-2.5 text-[11px] font-bold tracking-[0.06em] uppercase transition-colors ${
                idx < TAB_OPTIONS.length - 1 ? "border-r border-[#1A1A1A]" : ""
              } ${
                isSelected
                  ? "bg-[#C23A2A] text-[#FAF7F0]"
                  : "bg-[#F3EEE3] text-[#1A1A1A] hover:bg-[#FAF7F0]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === "settlement" ? (
        <SettlementPanel
          currentUserId={currentUserId}
          settlement={settlement}
        />
      ) : activeTab === "deposits" ? (
        <DepositsPanel
          messId={messId}
          currentUserId={currentUserId}
          role={role}
          defaultDate={defaultDate}
          isClosed={isClosed}
          activeMembers={activeMembers}
          depositList={depositList}
        />
      ) : (
        <OptionalBillsPanel
          messId={messId}
          month={month}
          currentUserId={currentUserId}
          role={role}
          isClosed={isClosed}
          activeMembers={activeMembers}
          billList={billList}
        />
      )}
    </div>
  );
}

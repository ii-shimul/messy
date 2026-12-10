"use client";

import Link from "next/link";
import {
  useActionState,
  useOptimistic,
  useState,
  useTransition,
} from "react";
import {
  addBazarExpenseAction,
  addShoppingItemAction,
  assignBazarDutyAction,
  deleteBazarExpenseAction,
  deleteShoppingItemAction,
  swapBazarDutyAction,
  toggleBazarDutyStatusAction,
  toggleShoppingItemAction,
  type BazarActionState,
} from "@/app/actions/bazar";
import type { UserRole } from "@/db/schema";
import { formatPaisa, parseBdtToPaisa } from "@/lib/money";
import { enqueueOfflineOp } from "@/lib/offline-db";

export type BazarTab = "shopping" | "schedule" | "expenses";

type MemberOption = {
  userId: string;
  name: string;
};

type ShoppingItemRow = {
  id: string;
  itemName: string;
  quantity: string | null;
  isBought: boolean;
  addedByName: string;
};

type ScheduleRow = {
  id: string;
  date: string;
  dateShort: string;
  assignedUserId: string;
  assignedName: string;
  status: "pending" | "done" | "swapped";
};

type ExpenseRow = {
  id: string;
  date: string;
  dateShort: string;
  amount: number;
  paidFrom: "mess_fund" | "personal";
  paidByUserId: string;
  paidByName: string;
  notes: string | null;
};

const TAB_OPTIONS: Array<{ id: BazarTab; label: string }> = [
  { id: "shopping", label: "SHOPPING LIST" },
  { id: "schedule", label: "DUTY SCHEDULE" },
  { id: "expenses", label: "EXPENSE LOG" },
];

const EXPENSE_PRESETS = [
  { label: "500", val: "500" },
  { label: "1,000", val: "1000" },
  { label: "1,500", val: "1500" },
  { label: "2,000", val: "2000" },
] as const;

function AddShoppingItemForm({
  messId,
  currentUserId,
  isClosed,
  onOfflineAdded,
}: {
  messId: string;
  currentUserId: string;
  isClosed: boolean;
  onOfflineAdded: (item: { id: string; itemName: string; quantity: string | null }) => void;
}) {
  const [itemName, setItemName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [offlineMsg, setOfflineMsg] = useState<string | null>(null);
  const [state, formAction, pending] = useActionState<BazarActionState, FormData>(
    async (prev, fd) => {
      setOfflineMsg(null);
      const nameVal = String(fd.get("itemName") ?? "").trim();
      const qtyVal = String(fd.get("quantity") ?? "").trim() || null;

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        if (nameVal.length < 2) {
          return { error: "Item name must be at least 2 characters." };
        }
        const itemId = crypto.randomUUID();
        await enqueueOfflineOp(currentUserId, {
          type: "shopping_add",
          messId,
          itemId,
          itemName: nameVal,
          quantity: qtyVal ?? undefined,
        });
        onOfflineAdded({ id: itemId, itemName: nameVal, quantity: qtyVal });
        setItemName("");
        setQuantity("");
        setOfflineMsg("Added offline. Will sync when back online.");
        return { ok: true };
      }

      const res = await addShoppingItemAction(prev, fd);
      if (res?.ok) {
        setItemName("");
        setQuantity("");
      }
      return res;
    },
    null
  );

  return (
    <form action={formAction} className="space-y-3 border-b border-[#D6CFC0] p-4">
      <input type="hidden" name="messId" value={messId} />
      <div className="grid gap-3 sm:grid-cols-[1fr_140px_auto] sm:items-end">
        <div>
          <label
            htmlFor="shop-item-name"
            className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
          >
            Item Needed
          </label>
          <input
            id="shop-item-name"
            name="itemName"
            type="text"
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            required
            minLength={2}
            disabled={isClosed}
            placeholder="Example: Miniket Rice"
            className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] disabled:opacity-50"
          />
        </div>

        <div>
          <label
            htmlFor="shop-item-qty"
            className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
          >
            Qty (optional)
          </label>
          <input
            id="shop-item-qty"
            name="quantity"
            type="text"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            disabled={isClosed}
            placeholder="5 kg"
            className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] disabled:opacity-50"
          />
        </div>

        <button
          type="submit"
          disabled={isClosed || pending}
          className="cursor-pointer border border-[#C23A2A] bg-[#C23A2A] px-4 py-2.5 text-[11px] font-bold tracking-[0.08em] uppercase text-[#FAF7F0] hover:border-[#1A1A1A] hover:bg-[#1A1A1A] disabled:opacity-50"
        >
          {pending ? "Adding..." : "+ Add Item"}
        </button>
      </div>

      {state?.error ? (
        <p
          role="alert"
          className="border border-[#C23A2A] bg-[#F9ECEA] px-3 py-2 text-sm text-[#C23A2A]"
        >
          {state.error}
        </p>
      ) : null}
      {offlineMsg ? (
        <p className="border border-[#2B6A45] bg-[#EAF3ED] px-3 py-2 text-sm font-medium text-[#2B6A45]">
          {offlineMsg}
        </p>
      ) : null}
    </form>
  );
}

function ShoppingListPanel({
  messId,
  currentUserId,
  isClosed,
  items,
}: {
  messId: string;
  currentUserId: string;
  isClosed: boolean;
  items: ShoppingItemRow[];
}) {
  const [toggleError, setToggleError] = useState<string | null>(null);
  const [offlineAdded, setOfflineAdded] = useState<ShoppingItemRow[]>([]);
  const [offlineBoughtMap, setOfflineBoughtMap] = useState<
    Record<string, boolean>
  >({});
  const [isPending, startTransition] = useTransition();

  const mergedItems = [
    ...offlineAdded.filter((oa) => !items.some((i) => i.id === oa.id)),
    ...items,
  ].map((item) =>
    item.id in offlineBoughtMap
      ? { ...item, isBought: offlineBoughtMap[item.id] }
      : item
  );

  const [optimisticItems, applyOptimisticToggle] = useOptimistic(
    mergedItems,
    (prev, update: { id: string; nextBought: boolean }) =>
      prev.map((item) =>
        item.id === update.id ? { ...item, isBought: update.nextBought } : item
      )
  );

  function handleToggle(item: ShoppingItemRow) {
    if (isClosed || isPending) return;
    const nextBought = !item.isBought;
    setToggleError(null);
    const fd = new FormData();
    fd.set("messId", messId);
    fd.set("itemId", item.id);
    fd.set("nextBought", nextBought ? "true" : "false");

    startTransition(async () => {
      applyOptimisticToggle({ id: item.id, nextBought });
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        try {
          await enqueueOfflineOp(currentUserId, {
            type: "shopping_toggle",
            messId,
            itemId: item.id,
            nextBought,
          });
          setOfflineBoughtMap((prev) => ({ ...prev, [item.id]: nextBought }));
        } catch {
          setToggleError("Could not save offline change.");
        }
        return;
      }

      try {
        await toggleShoppingItemAction(fd);
      } catch (err) {
        setToggleError(
          err instanceof Error ? err.message : "Could not update item."
        );
      }
    });
  }

  return (
    <section className="border border-[#1A1A1A] bg-[#FAF7F0]">
      <AddShoppingItemForm
        messId={messId}
        currentUserId={currentUserId}
        isClosed={isClosed}
        onOfflineAdded={(item) =>
          setOfflineAdded((prev) => [
            {
              id: item.id,
              itemName: item.itemName,
              quantity: item.quantity,
              isBought: false,
              addedByName: "You (offline)",
            },
            ...prev,
          ])
        }
      />

      {toggleError ? (
        <p
          role="alert"
          className="border-b border-[#C23A2A] bg-[#F9ECEA] px-4 py-2 text-sm text-[#C23A2A]"
        >
          {toggleError}
        </p>
      ) : null}

      {optimisticItems.length === 0 ? (
        <p className="px-4 py-5 text-sm text-[#6B6B6B]">
          Shopping list is empty. Add items above.
        </p>
      ) : (
        <ul className="divide-y divide-[#D6CFC0]">
          {optimisticItems.map((item) => (
            <li
              key={item.id}
              className={`cv-auto flex items-center justify-between gap-3 px-4 py-3 ${
                item.isBought ? "bg-[#F3EEE3]" : "bg-[#FAF7F0]"
              }`}
            >
              <button
                type="button"
                disabled={isClosed || isPending}
                onClick={() => handleToggle(item)}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left disabled:opacity-60"
              >
                <span
                  aria-hidden="true"
                  className={`flex h-5 w-5 shrink-0 items-center justify-center border font-mono text-xs font-bold ${
                    item.isBought
                      ? "border-[#2B6A45] bg-[#2B6A45] text-[#FAF7F0]"
                      : "border-[#1A1A1A] bg-[#FAF7F0] text-transparent"
                  }`}
                >
                  ✓
                </span>
                <span className="min-w-0">
                  <span
                    className={`block text-sm font-bold ${
                      item.isBought
                        ? "text-[#6B6B6B] line-through"
                        : "text-[#1A1A1A]"
                    }`}
                  >
                    {item.itemName}
                    {item.quantity ? (
                      <span className="ml-2 font-mono text-xs font-bold text-[#6B6B6B]">
                        [{item.quantity}]
                      </span>
                    ) : null}
                  </span>
                  <span className="block text-[11px] text-[#6B6B6B]">
                    Added by {item.addedByName}
                  </span>
                </span>
              </button>

              {!isClosed ? (
                <form action={deleteShoppingItemAction}>
                  <input type="hidden" name="messId" value={messId} />
                  <input type="hidden" name="itemId" value={item.id} />
                  <button
                    type="submit"
                    aria-label={`Remove ${item.itemName}`}
                    className="cursor-pointer border border-[#B7B7B7] bg-[#FAF7F0] px-2 py-1 text-[11px] font-bold uppercase text-[#6B6B6B] hover:border-[#C23A2A] hover:text-[#C23A2A]"
                  >
                    Del
                  </button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AssignDutyForm({
  messId,
  defaultDate,
  isClosed,
  activeMembers,
}: {
  messId: string;
  defaultDate: string;
  isClosed: boolean;
  activeMembers: MemberOption[];
}) {
  const [state, formAction, pending] = useActionState<BazarActionState, FormData>(
    assignBazarDutyAction,
    null
  );

  return (
    <form action={formAction} className="space-y-3 border-b border-[#D6CFC0] p-4">
      <input type="hidden" name="messId" value={messId} />
      <div className="grid gap-3 sm:grid-cols-[160px_1fr_auto] sm:items-end">
        <div>
          <label
            htmlFor="duty-date"
            className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
          >
            Date
          </label>
          <input
            id="duty-date"
            name="date"
            type="date"
            defaultValue={defaultDate}
            disabled={isClosed}
            required
            className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 font-mono text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] disabled:opacity-50"
          />
        </div>

        <div>
          <label
            htmlFor="duty-member"
            className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
          >
            Shopper
          </label>
          <select
            id="duty-member"
            name="assignedUserId"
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

        <button
          type="submit"
          disabled={isClosed || pending || activeMembers.length === 0}
          className="cursor-pointer border border-[#C23A2A] bg-[#C23A2A] px-4 py-2.5 text-[11px] font-bold tracking-[0.08em] uppercase text-[#FAF7F0] hover:border-[#1A1A1A] hover:bg-[#1A1A1A] disabled:opacity-50"
        >
          {pending ? "Saving..." : "Assign Date"}
        </button>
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
          Bazar duty saved and logged.
        </p>
      ) : null}
    </form>
  );
}

function SwapDutyForm({
  messId,
  isClosed,
  scheduleRows,
}: {
  messId: string;
  isClosed: boolean;
  scheduleRows: ScheduleRow[];
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState<BazarActionState, FormData>(
    swapBazarDutyAction,
    null
  );

  if (scheduleRows.length < 2) {
    return null;
  }

  return (
    <div className="border-b border-[#D6CFC0] bg-[#F3EEE3] px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#1A1A1A]">
          Need to swap two bazar dates?
        </span>
        <button
          type="button"
          disabled={isClosed}
          onClick={() => setOpen((v) => !v)}
          className="cursor-pointer border border-[#1A1A1A] bg-[#FAF7F0] px-3 py-1 text-[11px] font-bold tracking-[0.06em] uppercase text-[#1A1A1A] hover:bg-[#1A1A1A] hover:text-[#FAF7F0] disabled:opacity-50"
        >
          {open ? "Close Swap" : "Swap Dates"}
        </button>
      </div>

      {open ? (
        <form action={formAction} className="mt-3 space-y-3 border-t border-[#D6CFC0] pt-3">
          <input type="hidden" name="messId" value={messId} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="swap-a"
                className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
              >
                First Duty Date
              </label>
              <select
                id="swap-a"
                name="scheduleIdA"
                defaultValue={scheduleRows[0]?.id}
                className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
              >
                {scheduleRows.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.dateShort} · {s.assignedName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="swap-b"
                className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
              >
                Second Duty Date
              </label>
              <select
                id="swap-b"
                name="scheduleIdB"
                defaultValue={scheduleRows[1]?.id}
                className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
              >
                {scheduleRows.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.dateShort} · {s.assignedName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="swap-reason"
              className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
            >
              Reason (logged)
            </label>
            <input
              id="swap-reason"
              name="reason"
              type="text"
              required
              minLength={2}
              placeholder="Example: Exam tomorrow, swapped with Tariq"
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
              Bazar dates swapped and logged.
            </p>
          ) : null}

          <button
            type="submit"
            disabled={pending}
            className="cursor-pointer border border-[#1A1A1A] bg-[#1A1A1A] px-4 py-2 text-[11px] font-bold tracking-[0.08em] uppercase text-[#FAF7F0] hover:bg-[#C23A2A] hover:border-[#C23A2A] disabled:opacity-50"
          >
            {pending ? "Swapping..." : "Confirm Swap"}
          </button>
        </form>
      ) : null}
    </div>
  );
}

function DutySchedulePanel({
  messId,
  today,
  defaultDate,
  isClosed,
  activeMembers,
  scheduleRows,
}: {
  messId: string;
  today: string;
  defaultDate: string;
  isClosed: boolean;
  activeMembers: MemberOption[];
  scheduleRows: ScheduleRow[];
}) {
  return (
    <section className="border border-[#1A1A1A] bg-[#FAF7F0]">
      <AssignDutyForm
        messId={messId}
        defaultDate={defaultDate}
        isClosed={isClosed}
        activeMembers={activeMembers}
      />

      <SwapDutyForm
        messId={messId}
        isClosed={isClosed}
        scheduleRows={scheduleRows}
      />

      {scheduleRows.length === 0 ? (
        <p className="px-4 py-5 text-sm text-[#6B6B6B]">
          No bazar duties assigned for this month yet.
        </p>
      ) : (
        <ul className="divide-y divide-[#D6CFC0]">
          {scheduleRows.map((row) => {
            const isToday = row.date === today;
            const statusTone =
              row.status === "done"
                ? "border-[#2B6A45] bg-[#EAF3ED] text-[#2B6A45]"
                : row.status === "swapped"
                  ? "border-[#B45309] bg-[#FEF3C7] text-[#B45309]"
                  : "border-[#1A1A1A] bg-[#F3EEE3] text-[#1A1A1A]";

            return (
              <li
                key={row.id}
                className={`cv-auto flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${
                  isToday ? "bg-[#F9ECEA]" : "bg-[#FAF7F0]"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`border px-2 py-1 font-mono text-xs font-bold tabular-nums ${
                      isToday
                        ? "border-[#1A1A1A] bg-[#1A1A1A] text-[#FAF7F0]"
                        : "border-[#D6CFC0] bg-[#F3EEE3] text-[#1A1A1A]"
                    }`}
                  >
                    {row.dateShort}
                  </span>
                  <div>
                    <div className="text-sm font-bold text-[#1A1A1A]">
                      {row.assignedName}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`border px-2 py-0.5 text-[11px] font-bold tracking-[0.06em] uppercase ${statusTone}`}
                  >
                    {row.status}
                  </span>

                  {!isClosed ? (
                    <form action={toggleBazarDutyStatusAction}>
                      <input type="hidden" name="messId" value={messId} />
                      <input type="hidden" name="scheduleId" value={row.id} />
                      <input
                        type="hidden"
                        name="nextStatus"
                        value={row.status === "done" ? "pending" : "done"}
                      />
                      <button
                        type="submit"
                        className="cursor-pointer border border-[#1A1A1A] bg-[#FAF7F0] px-2.5 py-1 text-[11px] font-bold uppercase text-[#1A1A1A] hover:bg-[#1A1A1A] hover:text-[#FAF7F0]"
                      >
                        {row.status === "done" ? "Reopen" : "Mark Done"}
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

function AddExpenseForm({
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
  const [paidFrom, setPaidFrom] = useState<"mess_fund" | "personal">(
    "mess_fund"
  );
  const [notes, setNotes] = useState("");
  const [offlineSaved, setOfflineSaved] = useState(false);
  const [state, formAction, pending] = useActionState<BazarActionState, FormData>(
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
          type: "bazar_expense_add",
          messId,
          expenseId: crypto.randomUUID(),
          date: String(fd.get("date") ?? defaultDate),
          amount: rawAmount,
          paidByUserId: String(fd.get("paidByUserId") ?? currentUserId),
          paidFrom:
            fd.get("paidFrom") === "personal" ? "personal" : "mess_fund",
          notes: String(fd.get("notes") ?? "").trim() || undefined,
        });
        setAmount("");
        setNotes("");
        setOfflineSaved(true);
        return { ok: true };
      }

      const res = await addBazarExpenseAction(prev, fd);
      if (res?.ok) {
        setAmount("");
        setNotes("");
      }
      return res;
    },
    null
  );

  return (
    <form action={formAction} className="space-y-3 border-b border-[#D6CFC0] p-4">
      <input type="hidden" name="messId" value={messId} />
      <input type="hidden" name="paidFrom" value={paidFrom} />

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label
            htmlFor="exp-date"
            className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
          >
            Date
          </label>
          <input
            id="exp-date"
            name="date"
            type="date"
            defaultValue={defaultDate}
            disabled={isClosed}
            required
            className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 font-mono text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A] disabled:opacity-50"
          />
        </div>

        <div>
          <label
            htmlFor="exp-amount"
            className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
          >
            Amount (BDT)
          </label>
          <input
            id="exp-amount"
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
            htmlFor="exp-payer"
            className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
          >
            Shopper
          </label>
          <select
            id="exp-payer"
            name="paidByUserId"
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
      </div>

      <div className="flex flex-wrap gap-2">
        {EXPENSE_PRESETS.map((preset) => (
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
        <div className="mb-1 text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]">
          Paid From
        </div>
        <div className="grid grid-cols-2 border border-[#1A1A1A]">
          <button
            type="button"
            disabled={isClosed}
            onClick={() => setPaidFrom("mess_fund")}
            className={`cursor-pointer border-r border-[#1A1A1A] px-3 py-2 text-[11px] font-bold tracking-[0.06em] uppercase transition-colors ${
              paidFrom === "mess_fund"
                ? "bg-[#C23A2A] text-[#FAF7F0]"
                : "bg-[#F3EEE3] text-[#1A1A1A] hover:bg-[#FAF7F0]"
            }`}
          >
            Mess Fund Cash
          </button>
          <button
            type="button"
            disabled={isClosed}
            onClick={() => setPaidFrom("personal")}
            className={`cursor-pointer px-3 py-2 text-[11px] font-bold tracking-[0.06em] uppercase transition-colors ${
              paidFrom === "personal"
                ? "bg-[#C23A2A] text-[#FAF7F0]"
                : "bg-[#F3EEE3] text-[#1A1A1A] hover:bg-[#FAF7F0]"
            }`}
          >
            Own Pocket (Auto-Deposit)
          </button>
        </div>
      </div>

      <div>
        <label
          htmlFor="exp-notes"
          className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
        >
          Item Notes (optional)
        </label>
        <input
          id="exp-notes"
          name="notes"
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          disabled={isClosed}
          placeholder="Example: Fish, potatoes, spices, green chili"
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
            : "Expense logged and settlement updated."}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isClosed || pending}
        className="w-full cursor-pointer border border-[#C23A2A] bg-[#C23A2A] px-4 py-2.5 text-[11px] font-bold tracking-[0.08em] uppercase text-[#FAF7F0] hover:border-[#1A1A1A] hover:bg-[#1A1A1A] disabled:opacity-50 sm:w-auto"
      >
        {pending ? "Saving..." : "Save Bazar Expense"}
      </button>
    </form>
  );
}

function ExpenseLogPanel({
  messId,
  currentUserId,
  role,
  defaultDate,
  isClosed,
  activeMembers,
  expenses,
}: {
  messId: string;
  currentUserId: string;
  role: UserRole;
  defaultDate: string;
  isClosed: boolean;
  activeMembers: MemberOption[];
  expenses: ExpenseRow[];
}) {
  return (
    <section className="border border-[#1A1A1A] bg-[#FAF7F0]">
      <AddExpenseForm
        messId={messId}
        currentUserId={currentUserId}
        defaultDate={defaultDate}
        isClosed={isClosed}
        activeMembers={activeMembers}
      />

      {expenses.length === 0 ? (
        <p className="px-4 py-5 text-sm text-[#6B6B6B]">
          No bazar expenses logged for this month yet.
        </p>
      ) : (
        <ul className="divide-y divide-[#D6CFC0]">
          {expenses.map((exp) => {
            const canDelete =
              !isClosed &&
              (role === "manager" || exp.paidByUserId === currentUserId);

            return (
              <li
                key={exp.id}
                className="cv-auto flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#1A1A1A] tabular-nums">
                      {exp.dateShort}
                    </span>
                    <span className="text-sm font-bold text-[#1A1A1A]">
                      {exp.paidByName}
                    </span>
                    <span
                      className={`border px-1.5 py-0.5 text-[11px] font-bold uppercase ${
                        exp.paidFrom === "personal"
                          ? "border-[#2B6A45] bg-[#EAF3ED] text-[#2B6A45]"
                          : "border-[#1A1A1A] bg-[#F3EEE3] text-[#1A1A1A]"
                      }`}
                    >
                      {exp.paidFrom === "personal" ? "OWN POCKET" : "MESS FUND"}
                    </span>
                  </div>
                  {exp.notes ? (
                    <p className="mt-1 text-xs text-[#6B6B6B]">{exp.notes}</p>
                  ) : null}
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-bold text-[#1A1A1A] tabular-nums">
                    {formatPaisa(exp.amount)}
                  </span>
                  {canDelete ? (
                    <form action={deleteBazarExpenseAction}>
                      <input type="hidden" name="messId" value={messId} />
                      <input type="hidden" name="expenseId" value={exp.id} />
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

export function BazarClient({
  messId,
  currentUserId,
  role,
  today,
  defaultDate,
  initialTab,
  monthLabel,
  prevMonth,
  nextMonth,
  monthStatus,
  activeMembers,
  shoppingItems,
  scheduleRows,
  expenses,
  totalBazarPaisa,
  messFundPaisa,
  personalPaisa,
}: {
  messId: string;
  currentUserId: string;
  role: UserRole;
  today: string;
  defaultDate: string;
  initialTab: BazarTab;
  month: string;
  monthLabel: string;
  prevMonth: string;
  nextMonth: string;
  monthStatus: "open" | "closed";
  activeMembers: MemberOption[];
  shoppingItems: ShoppingItemRow[];
  scheduleRows: ScheduleRow[];
  expenses: ExpenseRow[];
  totalBazarPaisa: number;
  messFundPaisa: number;
  personalPaisa: number;
}) {
  const [activeTab, setActiveTab] = useState<BazarTab>(initialTab);
  const isClosed = monthStatus === "closed";

  return (
    <div className="space-y-4">
      <section className="flex flex-wrap items-center justify-between gap-3 border border-[#1A1A1A] bg-[#FAF7F0] px-4 py-3">
        <h2 className="font-serif text-lg font-bold text-[#1A1A1A]">
          Bazar · {monthLabel}
        </h2>

        <div className="flex items-center gap-2">
          {isClosed ? (
            <span className="border border-[#C23A2A] bg-[#F9ECEA] px-2 py-1 text-[11px] font-bold tracking-[0.08em] uppercase text-[#C23A2A]">
              CLOSED
            </span>
          ) : null}
          <Link
            href={`/bazar?month=${prevMonth}&tab=${activeTab}`}
            className="border border-[#1A1A1A] bg-[#FAF7F0] px-2.5 py-1 text-xs font-bold text-[#1A1A1A] hover:bg-[#F3EEE3]"
          >
            Prev
          </Link>
          <Link
            href={`/bazar?month=${nextMonth}&tab=${activeTab}`}
            className="border border-[#1A1A1A] bg-[#FAF7F0] px-2.5 py-1 text-xs font-bold text-[#1A1A1A] hover:bg-[#F3EEE3]"
          >
            Next
          </Link>
        </div>
      </section>

      <section
        aria-label="Monthly bazar totals"
        className="grid grid-cols-3 border border-[#1A1A1A] bg-[#1A1A1A] text-[#FAF7F0]"
      >
        <div className="border-r border-[#FAF7F0]/25 px-3.5 py-3">
          <div className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#D6CFC0]">
            TOTAL BAZAR
          </div>
          <div className="mt-1 font-mono text-base font-bold tabular-nums sm:text-lg">
            {formatPaisa(totalBazarPaisa)}
          </div>
        </div>

        <div className="border-r border-[#FAF7F0]/25 px-3.5 py-3">
          <div className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#D6CFC0]">
            MESS FUND
          </div>
          <div className="mt-1 font-mono text-base font-bold tabular-nums sm:text-lg">
            {formatPaisa(messFundPaisa)}
          </div>
        </div>

        <div className="px-3.5 py-3">
          <div className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#D6CFC0]">
            OWN POCKET
          </div>
          <div className="mt-1 font-mono text-base font-bold tabular-nums sm:text-lg">
            {formatPaisa(personalPaisa)}
          </div>
        </div>
      </section>

      <div
        role="tablist"
        aria-label="Bazar sections"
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

      {activeTab === "shopping" ? (
        <ShoppingListPanel
          messId={messId}
          currentUserId={currentUserId}
          isClosed={isClosed}
          items={shoppingItems}
        />
      ) : activeTab === "schedule" ? (
        <DutySchedulePanel
          messId={messId}
          today={today}
          defaultDate={defaultDate}
          isClosed={isClosed}
          activeMembers={activeMembers}
          scheduleRows={scheduleRows}
        />
      ) : (
        <ExpenseLogPanel
          messId={messId}
          currentUserId={currentUserId}
          role={role}
          defaultDate={defaultDate}
          isClosed={isClosed}
          activeMembers={activeMembers}
          expenses={expenses}
        />
      )}
    </div>
  );
}

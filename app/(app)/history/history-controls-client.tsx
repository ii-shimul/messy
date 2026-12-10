"use client";

import { useActionState, useState } from "react";
import {
  transferManagerRoleAction,
  type TransferManagerState,
} from "@/app/actions/members";
import { closeMonthAction, type MonthActionState } from "@/app/actions/months";
import { useOnlineStatus } from "@/components/pwa-runtime";

export type ClosedMonthSummary = {
  month: string;
  closedByName: string | null;
};

export type TransferCandidate = {
  userId: string;
  name: string;
};

export type AuditLogEntry = {
  id: string;
  actorName: string;
  action: "CREATE" | "UPDATE" | "DELETE";
  targetTable: string;
  reason: string | null;
  summary: string;
  createdAtLabel: string;
};

type AuditFilter = "all" | "meals" | "bazar" | "money" | "members" | "months";

const FILTER_TABS: ReadonlyArray<{ id: AuditFilter; label: string }> = [
  { id: "all", label: "ALL" },
  { id: "meals", label: "MEALS" },
  { id: "bazar", label: "BAZAR" },
  { id: "money", label: "MONEY" },
  { id: "members", label: "MEMBERS" },
  { id: "months", label: "MONTHS" },
];

function matchesAuditFilter(targetTable: string, filter: AuditFilter): boolean {
  if (filter === "all") return true;
  if (filter === "meals") return targetTable === "meals";
  if (filter === "bazar") {
    return (
      targetTable === "bazar_expenses" ||
      targetTable === "bazar_schedule" ||
      targetTable === "shopping_list"
    );
  }
  if (filter === "money") {
    return targetTable === "deposits" || targetTable === "bills";
  }
  if (filter === "members") {
    return targetTable === "mess_members" || targetTable === "messes";
  }
  return targetTable === "months";
}

function CloseMonthForm({
  messId,
  currentMonth,
  isOnline,
}: {
  messId: string;
  currentMonth: string;
  isOnline: boolean;
}) {
  const [password, setPassword] = useState("");
  const [reason, setReason] = useState("");
  const [state, formAction, pending] = useActionState<MonthActionState, FormData>(
    async (prev, fd) => {
      const res = await closeMonthAction(prev, fd);
      if (res?.ok) {
        setPassword("");
        setReason("");
      }
      return res;
    },
    null
  );

  return (
    <form
      action={formAction}
      className="mt-3 space-y-3 border-t border-[#D6CFC0] pt-3"
    >
      <input type="hidden" name="messId" value={messId} />

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor="close-month-input"
            className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
          >
            Month
          </label>
          <input
            id="close-month-input"
            name="month"
            type="month"
            defaultValue={currentMonth}
            required
            className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 font-mono text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
          />
        </div>

        <div>
          <label
            htmlFor="close-month-password"
            className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
          >
            Your Password
          </label>
          <input
            id="close-month-password"
            name="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            placeholder="Confirm password"
            className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="close-month-reason"
          className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
        >
          Note (optional)
        </label>
        <input
          id="close-month-reason"
          name="reason"
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Example: All balances settled"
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

      {state?.ok && state.message ? (
        <p className="border border-[#2B6A45] bg-[#EAF3ED] px-3 py-2 text-sm font-medium text-[#2B6A45]">
          {state.message}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending || !isOnline}
        className="w-full cursor-pointer border border-[#C23A2A] bg-[#C23A2A] px-4 py-2.5 text-[11px] font-bold tracking-[0.08em] uppercase text-[#FAF7F0] hover:border-[#1A1A1A] hover:bg-[#1A1A1A] disabled:opacity-50 sm:w-auto"
      >
        {!isOnline
          ? "Connect to Close Month"
          : pending
            ? "Closing..."
            : "Confirm Close Month"}
      </button>
    </form>
  );
}

function TransferManagerForm({
  messId,
  candidates,
  isOnline,
}: {
  messId: string;
  candidates: TransferCandidate[];
  isOnline: boolean;
}) {
  const [password, setPassword] = useState("");
  const [reason, setReason] = useState("");
  const [state, formAction, pending] = useActionState<
    TransferManagerState,
    FormData
  >(async (prev, fd) => {
    const res = await transferManagerRoleAction(prev, fd);
    if (res?.ok) {
      setPassword("");
      setReason("");
    }
    return res;
  }, null);

  if (candidates.length === 0) {
    return (
      <p className="mt-3 border-t border-[#D6CFC0] pt-3 text-xs text-[#6B6B6B]">
        No other active members available to transfer Manager role.
      </p>
    );
  }

  return (
    <form
      action={formAction}
      className="mt-3 space-y-3 border-t border-[#D6CFC0] pt-3"
    >
      <input type="hidden" name="messId" value={messId} />

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor="transfer-target"
            className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
          >
            New Manager
          </label>
          <select
            id="transfer-target"
            name="targetUserId"
            required
            className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
          >
            {candidates.map((c) => (
              <option key={c.userId} value={c.userId}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="transfer-password"
            className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
          >
            Your Password
          </label>
          <input
            id="transfer-password"
            name="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            placeholder="Confirm password"
            className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="transfer-reason"
          className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
        >
          Reason (optional)
        </label>
        <input
          id="transfer-reason"
          name="reason"
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Example: Monthly rotation"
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

      {state?.ok && state.message ? (
        <p className="border border-[#2B6A45] bg-[#EAF3ED] px-3 py-2 text-sm font-medium text-[#2B6A45]">
          {state.message}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending || !isOnline}
        className="w-full cursor-pointer border border-[#C23A2A] bg-[#C23A2A] px-4 py-2.5 text-[11px] font-bold tracking-[0.08em] uppercase text-[#FAF7F0] hover:border-[#1A1A1A] hover:bg-[#1A1A1A] disabled:opacity-50 sm:w-auto"
      >
        {!isOnline
          ? "Connect to Transfer Role"
          : pending
            ? "Transferring..."
            : "Transfer Role"}
      </button>
    </form>
  );
}

export function ManagerGovernancePanel({
  messId,
  currentMonth,
  closedMonths,
  candidates,
}: {
  messId: string;
  currentMonth: string;
  closedMonths: ClosedMonthSummary[];
  candidates: TransferCandidate[];
}) {
  const isOnline = useOnlineStatus();
  const [openPanel, setOpenPanel] = useState<"close" | "transfer" | null>(null);

  return (
    <section className="border border-[#1A1A1A] bg-[#FAF7F0] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-lg font-bold text-[#1A1A1A]">
          Month &amp; Role
        </h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              setOpenPanel((prev) => (prev === "close" ? null : "close"))
            }
            className={`cursor-pointer border px-3 py-1.5 text-[11px] font-bold tracking-[0.06em] uppercase transition-colors ${
              openPanel === "close"
                ? "border-[#C23A2A] bg-[#C23A2A] text-[#FAF7F0]"
                : "border-[#1A1A1A] bg-[#FAF7F0] text-[#1A1A1A] hover:bg-[#F3EEE3]"
            }`}
          >
            {openPanel === "close" ? "Hide Close Month" : "Close Month"}
          </button>

          <button
            type="button"
            onClick={() =>
              setOpenPanel((prev) => (prev === "transfer" ? null : "transfer"))
            }
            className={`cursor-pointer border px-3 py-1.5 text-[11px] font-bold tracking-[0.06em] uppercase transition-colors ${
              openPanel === "transfer"
                ? "border-[#C23A2A] bg-[#C23A2A] text-[#FAF7F0]"
                : "border-[#1A1A1A] bg-[#FAF7F0] text-[#1A1A1A] hover:bg-[#F3EEE3]"
            }`}
          >
            {openPanel === "transfer" ? "Hide Transfer" : "Transfer Manager"}
          </button>
        </div>
      </div>

      {closedMonths.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {closedMonths.map((cm) => (
            <span
              key={cm.month}
              className="border border-[#C23A2A] bg-[#F9ECEA] px-2 py-0.5 font-mono text-[11px] font-bold text-[#C23A2A] tabular-nums"
            >
              {cm.month} CLOSED
              {cm.closedByName ? ` · ${cm.closedByName}` : ""}
            </span>
          ))}
        </div>
      ) : null}

      {openPanel === "close" ? (
        <CloseMonthForm
          messId={messId}
          currentMonth={currentMonth}
          isOnline={isOnline}
        />
      ) : null}

      {openPanel === "transfer" ? (
        <TransferManagerForm
          messId={messId}
          candidates={candidates}
          isOnline={isOnline}
        />
      ) : null}
    </section>
  );
}

export function AuditLogFeed({ logs }: { logs: AuditLogEntry[] }) {
  const [filter, setFilter] = useState<AuditFilter>("all");
  const visibleLogs =
    filter === "all"
      ? logs
      : logs.filter((log) => matchesAuditFilter(log.targetTable, filter));

  return (
    <section className="border border-[#1A1A1A] bg-[#FAF7F0]">
      <div className="border-b border-[#D6CFC0] px-4 py-3">
        <h2 className="font-serif text-lg font-bold text-[#1A1A1A]">
          Audit Log
        </h2>
      </div>

      <div
        role="tablist"
        aria-label="Filter audit entries"
        className="grid grid-cols-3 border-b border-[#1A1A1A] bg-[#F3EEE3] sm:grid-cols-6"
      >
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.id)}
              className={`cursor-pointer border-r border-b border-[#D6CFC0] px-2 py-2 text-[11px] font-bold tracking-[0.06em] uppercase transition-colors sm:border-b-0 ${
                active
                  ? "bg-[#C23A2A] text-[#FAF7F0]"
                  : "bg-[#F3EEE3] text-[#1A1A1A] hover:bg-[#FAF7F0]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {visibleLogs.length === 0 ? (
        <p className="px-4 py-4 text-sm text-[#6B6B6B]">
          No matching audit entries.
        </p>
      ) : (
        <ul className="divide-y divide-[#D6CFC0]">
          {visibleLogs.map((log) => (
            <li key={log.id} className="cv-auto px-4 py-3 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="border border-[#1A1A1A] bg-[#F3EEE3] px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase text-[#1A1A1A]">
                    {log.action}
                  </span>
                  <span className="font-bold text-[#1A1A1A]">
                    {log.actorName}
                  </span>
                  <span className="font-mono text-xs text-[#1A1A1A]">
                    {log.summary}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-[#6B6B6B] tabular-nums">
                  {log.createdAtLabel}
                </span>
              </div>
              {log.reason ? (
                <p className="mt-1 text-xs text-[#6B6B6B]">
                  Reason: {log.reason}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

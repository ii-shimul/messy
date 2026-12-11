"use client";

import { useActionState, useState } from "react";
import { markNotificationsReadAction } from "@/app/actions/meals";
import {
  transferManagerRoleAction,
  type TransferManagerState,
} from "@/app/actions/members";
import { closeMonthAction, type MonthActionState } from "@/app/actions/months";
import { useLocale } from "@/components/language-provider";
import { PushToggle } from "@/components/push-toggle";
import { useOnlineStatus } from "@/components/pwa-runtime";
import {
  formatAuditAction,
  formatDhakaDateTimeLocale,
  toLocaleDigits,
} from "@/lib/i18n/format";

export type ClosedMonthSummary = {
  month: string;
  closedByName: string | null;
};

export type TransferCandidate = {
  userId: string;
  name: string;
};

export type NotificationEntry = {
  id: string;
  message: string;
  isRead: boolean;
  createdAtIso: string;
};

export type AuditLogEntry = {
  id: string;
  actorName: string;
  action: "CREATE" | "UPDATE" | "DELETE";
  targetTable: string;
  reason: string | null;
  summary: {
    en: string;
    bn: string;
  };
  createdAtIso: string;
};

type AuditFilter = "all" | "meals" | "bazar" | "money" | "members" | "months";

const FILTER_KEYS: readonly AuditFilter[] = [
  "all",
  "meals",
  "bazar",
  "money",
  "members",
  "months",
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

export function PushAlertsCard() {
  const { t } = useLocale();

  return (
    <section className="border border-[#1A1A1A] bg-[#FAF7F0] p-4">
      <h2 className="font-serif text-lg font-bold text-[#1A1A1A]">
        {t.history.pushAlertsTitle}
      </h2>
      <p className="mt-1 text-xs text-[#6B6B6B]">{t.history.pushAlertsDesc}</p>
      <div className="mt-3">
        <PushToggle />
      </div>
    </section>
  );
}

export function NotificationsCard({
  messId,
  unreadCount,
  alerts,
}: {
  messId: string;
  unreadCount: number;
  alerts: NotificationEntry[];
}) {
  const { locale, t } = useLocale();

  return (
    <section className="border border-[#D6CFC0] bg-[#FAF7F0]">
      <div className="flex items-center justify-between border-b border-[#D6CFC0] px-4 py-3">
        <h2 className="font-serif text-base font-bold text-[#1A1A1A]">
          {t.history.notificationsTitle} ({toLocaleDigits(unreadCount, locale)}{" "}
          {t.history.unreadSuffix})
        </h2>
        {unreadCount > 0 ? (
          <form action={markNotificationsReadAction}>
            <input type="hidden" name="messId" value={messId} />
            <button
              type="submit"
              className="cursor-pointer border border-[#1A1A1A] bg-[#F3EEE3] px-2.5 py-1 text-[11px] font-bold tracking-[0.06em] uppercase text-[#1A1A1A] hover:bg-[#1A1A1A] hover:text-[#FAF7F0]"
            >
              {t.history.markAllRead}
            </button>
          </form>
        ) : null}
      </div>

      {alerts.length === 0 ? (
        <p className="px-4 py-4 text-sm text-[#6B6B6B]">
          {t.history.noNotifications}
        </p>
      ) : (
        <ul className="divide-y divide-[#D6CFC0]">
          {alerts.map((alert) => (
            <li
              key={alert.id}
              className={`cv-auto px-4 py-3 text-sm ${
                alert.isRead ? "bg-[#FAF7F0]" : "bg-[#F9ECEA]"
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium text-[#1A1A1A]">
                  {alert.message}
                </span>
                <span className="shrink-0 font-mono text-[11px] text-[#6B6B6B] tabular-nums">
                  {formatDhakaDateTimeLocale(alert.createdAtIso, locale)}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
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
  const { t } = useLocale();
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
            {t.history.monthLabel}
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
            {t.history.yourPassword}
          </label>
          <input
            id="close-month-password"
            name="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            placeholder={t.history.confirmPasswordPlaceholder}
            className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="close-month-reason"
          className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
        >
          {t.history.noteOptional}
        </label>
        <input
          id="close-month-reason"
          name="reason"
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder={t.history.closeReasonPlaceholder}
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
          ? t.history.connectToClose
          : pending
            ? t.history.closing
            : t.history.confirmCloseMonth}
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
  const { t } = useLocale();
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
        {t.history.noCandidates}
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
            {t.history.newManager}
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
            {t.history.yourPassword}
          </label>
          <input
            id="transfer-password"
            name="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            placeholder={t.history.confirmPasswordPlaceholder}
            className="w-full border border-[#B7B7B7] bg-[#FAF7F0] px-3 py-2 text-base text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="transfer-reason"
          className="mb-1 block text-[11px] font-bold tracking-[0.08em] uppercase text-[#6B6B6B]"
        >
          {t.history.reasonOptional}
        </label>
        <input
          id="transfer-reason"
          name="reason"
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder={t.history.transferReasonPlaceholder}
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
          ? t.history.connectToTransfer
          : pending
            ? t.history.transferring
            : t.history.transferRole}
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
  const { locale, t } = useLocale();
  const isOnline = useOnlineStatus();
  const [openPanel, setOpenPanel] = useState<"close" | "transfer" | null>(null);

  return (
    <section className="border border-[#1A1A1A] bg-[#FAF7F0] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-lg font-bold text-[#1A1A1A]">
          {t.history.monthAndRole}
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
            {openPanel === "close"
              ? t.history.hideCloseMonth
              : t.history.closeMonth}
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
            {openPanel === "transfer"
              ? t.history.hideTransfer
              : t.history.transferManager}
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
              {toLocaleDigits(cm.month, locale)} {t.common.closed}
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
  const { locale, t } = useLocale();
  const [filter, setFilter] = useState<AuditFilter>("all");
  const visibleLogs =
    filter === "all"
      ? logs
      : logs.filter((log) => matchesAuditFilter(log.targetTable, filter));

  return (
    <section className="border border-[#1A1A1A] bg-[#FAF7F0]">
      <div className="border-b border-[#D6CFC0] px-4 py-3">
        <h2 className="font-serif text-lg font-bold text-[#1A1A1A]">
          {t.history.auditLog}
        </h2>
      </div>

      <div
        role="tablist"
        aria-label={t.history.filterAriaLabel}
        className="grid grid-cols-3 border-b border-[#1A1A1A] bg-[#F3EEE3] sm:grid-cols-6"
      >
        {FILTER_KEYS.map((key) => {
          const active = filter === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(key)}
              className={`cursor-pointer border-r border-b border-[#D6CFC0] px-2 py-2 text-[11px] font-bold tracking-[0.06em] uppercase transition-colors sm:border-b-0 ${
                active
                  ? "bg-[#C23A2A] text-[#FAF7F0]"
                  : "bg-[#F3EEE3] text-[#1A1A1A] hover:bg-[#FAF7F0]"
              }`}
            >
              {t.history.filters[key]}
            </button>
          );
        })}
      </div>

      {visibleLogs.length === 0 ? (
        <p className="px-4 py-4 text-sm text-[#6B6B6B]">
          {t.history.noAuditMatches}
        </p>
      ) : (
        <ul className="divide-y divide-[#D6CFC0]">
          {visibleLogs.map((log) => (
            <li key={log.id} className="cv-auto px-4 py-3 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="border border-[#1A1A1A] bg-[#F3EEE3] px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase text-[#1A1A1A]">
                    {formatAuditAction(log.action, locale)}
                  </span>
                  <span className="font-bold text-[#1A1A1A]">
                    {log.actorName}
                  </span>
                  <span className="font-mono text-xs text-[#1A1A1A]">
                    {log.summary[locale]}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-[#6B6B6B] tabular-nums">
                  {formatDhakaDateTimeLocale(log.createdAtIso, locale)}
                </span>
              </div>
              {log.reason ? (
                <p className="mt-1 text-xs text-[#6B6B6B]">
                  {t.history.reasonPrefix} {log.reason}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

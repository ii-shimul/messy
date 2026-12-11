"use client";

import { useOptimistic, useState, useTransition } from "react";
import { updateMessSettingsAction } from "@/app/actions/messes";
import { useLocale } from "./language-provider";
import { useOnlineStatus } from "./pwa-runtime";

export function MemberMealSettingToggle({
  messId,
  allowMemberMealToggle,
}: {
  messId: string;
  allowMemberMealToggle: boolean;
}) {
  const { t } = useLocale();
  const isOnline = useOnlineStatus();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [optimisticAllowed, setOptimisticAllowed] = useOptimistic(
    allowMemberMealToggle,
    (_prev, next: boolean) => next
  );

  function handleToggle() {
    if (!isOnline || isPending) return;
    const nextValue = !optimisticAllowed;
    setError(null);

    const fd = new FormData();
    fd.set("messId", messId);
    fd.set("allowMemberMealToggle", nextValue ? "true" : "false");

    startTransition(async () => {
      setOptimisticAllowed(nextValue);
      try {
        await updateMessSettingsAction(fd);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : t.meals.toggleFailed
        );
      }
    });
  }

  return (
    <section className="border border-[#1A1A1A] bg-[#FAF7F0] p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-base font-bold text-[#1A1A1A]">
            {t.meals.memberMealSettingTitle}
          </h2>
          <p className="mt-1 text-xs text-[#6B6B6B]">
            {t.meals.memberMealSettingDesc}
          </p>
        </div>

        <button
          type="button"
          disabled={!isOnline || isPending}
          onClick={handleToggle}
          className={`shrink-0 cursor-pointer border px-3.5 py-2 font-mono text-xs font-bold tracking-[0.06em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C23A2A] disabled:opacity-50 ${
            optimisticAllowed
              ? "border-[#C23A2A] bg-[#C23A2A] text-[#FAF7F0] hover:border-[#1A1A1A] hover:bg-[#1A1A1A]"
              : "border-[#1A1A1A] bg-[#F3EEE3] text-[#1A1A1A] hover:bg-[#E7E0D0]"
          }`}
        >
          {optimisticAllowed ? t.meals.visible : t.meals.hidden}
        </button>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-2 border border-[#C23A2A] bg-[#F9ECEA] px-3 py-2 text-sm text-[#C23A2A]"
        >
          {error}
        </p>
      ) : null}
    </section>
  );
}

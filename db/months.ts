import { and, eq } from "drizzle-orm";
import type { DbClient } from "./index";
import { months } from "./schema";

export type TxClient = Parameters<Parameters<DbClient["transaction"]>[0]>[0];

export async function ensureOpenMonth(
  tx: TxClient,
  messId: string,
  monthStr: string
): Promise<boolean> {
  const [existing] = await tx
    .select({ status: months.status })
    .from(months)
    .where(and(eq(months.messId, messId), eq(months.month, monthStr)))
    .limit(1);

  if (existing) {
    return existing.status === "open";
  }

  await tx
    .insert(months)
    .values({ messId, month: monthStr, status: "open" })
    .onConflictDoNothing({ target: [months.messId, months.month] });

  return true;
}

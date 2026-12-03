import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";
import { months, users, auditLogs } from "./schema";
import { normalizeBdPhone } from "../lib/phone";
import { getDhakaMonth } from "../lib/time";

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set");
  }

  const name = (process.env.SEED_MANAGER_NAME ?? "Manager").trim();
  const rawPhone = process.env.SEED_MANAGER_PHONE ?? "01700000000";
  const password = process.env.SEED_MANAGER_PASSWORD ?? "";

  const phone = normalizeBdPhone(rawPhone);
  if (!phone) {
    throw new Error(`Invalid SEED_MANAGER_PHONE: ${rawPhone}`);
  }
  if (password.length < 8) {
    throw new Error("SEED_MANAGER_PASSWORD must be at least 8 characters");
  }

  const pool = new Pool({ connectionString });
  const db = drizzle(pool, { schema });

  try {
    const existingManager = await db
      .select({ id: users.id, phone: users.phone })
      .from(users)
      .where(eq(users.role, "manager"))
      .limit(1);

    const currentMonth = getDhakaMonth();

    if (existingManager.length > 0) {
      await db
        .insert(months)
        .values({ month: currentMonth, status: "open" })
        .onConflictDoNothing({ target: months.month });

      console.log(
        `Manager already exists (${existingManager[0].phone}). Ensured month ${currentMonth} is present.`
      );
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(users)
        .values({
          name,
          phone,
          passwordHash,
          role: "manager",
          status: "active",
          lunch: true,
          dinner: true,
        })
        .returning({ id: users.id, name: users.name, phone: users.phone });

      await tx.insert(auditLogs).values({
        actorUserId: created.id,
        action: "CREATE",
        targetTable: "users",
        targetId: created.id,
        newData: {
          name: created.name,
          phone: created.phone,
          role: "manager",
          status: "active",
        },
        reason: "Initial manager seed",
      });

      await tx
        .insert(months)
        .values({ month: currentMonth, status: "open" })
        .onConflictDoNothing({ target: months.month });
    });

    console.log(
      `Seeded manager ${name} (${phone}) and open month ${currentMonth}.`
    );
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

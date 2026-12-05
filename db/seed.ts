import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";
import { auditLogs, messMembers, messes, months, users } from "./schema";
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
    const [existingUser] = await db
      .select({ id: users.id, phone: users.phone })
      .from(users)
      .where(eq(users.phone, phone))
      .limit(1);

    if (existingUser) {
      console.log(`Dev seed user already exists (${existingUser.phone}).`);
      return;
    }

    const currentMonth = getDhakaMonth();
    const passwordHash = await bcrypt.hash(password, 12);

    await db.transaction(async (tx) => {
      const [createdUser] = await tx
        .insert(users)
        .values({
          name,
          phone,
          passwordHash,
          status: "active",
        })
        .returning({ id: users.id, name: users.name, phone: users.phone });

      const [createdMess] = await tx
        .insert(messes)
        .values({
          name: "Demo Mess",
          createdBy: createdUser.id,
        })
        .returning({ id: messes.id, name: messes.name });

      await tx.insert(messMembers).values({
        messId: createdMess.id,
        userId: createdUser.id,
        role: "manager",
        status: "active",
        lunch: true,
        dinner: true,
      });

      await tx.insert(months).values({
        messId: createdMess.id,
        month: currentMonth,
        status: "open",
      });

      await tx.insert(auditLogs).values({
        messId: createdMess.id,
        actorUserId: createdUser.id,
        action: "CREATE",
        targetTable: "messes",
        targetId: createdMess.id,
        newData: {
          messName: createdMess.name,
          managerName: createdUser.name,
          phone: createdUser.phone,
        },
        reason: "Optional dev seed",
      });
    });

    console.log(
      `Seeded dev manager ${name} (${phone}) with Demo Mess and open month ${currentMonth}.`
    );
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

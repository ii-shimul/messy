import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", ["manager", "member"]);
export const userStatusEnum = pgEnum("user_status", [
  "pending",
  "active",
  "inactive",
]);
export const monthStatusEnum = pgEnum("month_status", ["open", "closed"]);
export const bazarScheduleStatusEnum = pgEnum("bazar_schedule_status", [
  "pending",
  "done",
  "swapped",
]);
export const paidFromEnum = pgEnum("paid_from", ["mess_fund", "personal"]);
export const auditActionEnum = pgEnum("audit_action", [
  "CREATE",
  "UPDATE",
  "DELETE",
]);

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    phone: text("phone").notNull().unique(),
    passwordHash: text("password_hash"),
    role: userRoleEnum("role").notNull().default("member"),
    lunch: boolean("lunch").notNull().default(true),
    dinner: boolean("dinner").notNull().default(true),
    status: userStatusEnum("status").notNull().default("pending"),
    tokenVersion: integer("token_version").notNull().default(0),
    inviteToken: text("invite_token").unique(),
    inviteExpiresAt: timestamp("invite_expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("users_status_idx").on(table.status)]
);

export const months = pgTable("months", {
  id: uuid("id").defaultRandom().primaryKey(),
  month: text("month").notNull().unique(),
  status: monthStatusEnum("status").notNull().default("open"),
  closedBy: uuid("closed_by").references(() => users.id),
  closedAt: timestamp("closed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const meals = pgTable(
  "meals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    date: date("date", { mode: "string" }).notNull(),
    lunchCount: integer("lunch_count").notNull().default(0),
    dinnerCount: integer("dinner_count").notNull().default(0),
    lunchUpdatedAt: timestamp("lunch_updated_at", { withTimezone: true }),
    dinnerUpdatedAt: timestamp("dinner_updated_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("meals_user_date_uidx").on(table.userId, table.date),
    index("meals_date_idx").on(table.date),
  ]
);

export const deposits = pgTable(
  "deposits",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    amount: integer("amount").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    note: text("note"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("deposits_date_idx").on(table.date)]
);

export const shoppingList = pgTable("shopping_list", {
  id: uuid("id").defaultRandom().primaryKey(),
  itemName: text("item_name").notNull(),
  quantity: text("quantity"),
  addedBy: uuid("added_by")
    .notNull()
    .references(() => users.id),
  isBought: boolean("is_bought").notNull().default(false),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const bazarSchedule = pgTable(
  "bazar_schedule",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    date: date("date", { mode: "string" }).notNull(),
    assignedUserId: uuid("assigned_user_id")
      .notNull()
      .references(() => users.id),
    status: bazarScheduleStatusEnum("status").notNull().default("pending"),
  },
  (table) => [index("bazar_schedule_date_idx").on(table.date)]
);

export const bazarExpenses = pgTable(
  "bazar_expenses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    paidByUserId: uuid("paid_by_user_id")
      .notNull()
      .references(() => users.id),
    paidFrom: paidFromEnum("paid_from").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    amount: integer("amount").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("bazar_expenses_date_idx").on(table.date)]
);

export const bills = pgTable(
  "bills",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    month: text("month").notNull(),
    title: text("title").notNull(),
    totalAmount: integer("total_amount").notNull(),
    addedBy: uuid("added_by")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("bills_month_idx").on(table.month)]
);

export const billShares = pgTable(
  "bill_shares",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    billId: uuid("bill_id")
      .notNull()
      .references(() => bills.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    shareAmount: integer("share_amount").notNull(),
  },
  (table) => [
    uniqueIndex("bill_shares_bill_user_uidx").on(table.billId, table.userId),
  ]
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorUserId: uuid("actor_user_id")
      .notNull()
      .references(() => users.id),
    action: auditActionEnum("action").notNull(),
    targetTable: text("target_table").notNull(),
    targetId: uuid("target_id").notNull(),
    oldData: jsonb("old_data"),
    newData: jsonb("new_data"),
    reason: text("reason"),
    offlineCreatedAt: timestamp("offline_created_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("audit_logs_created_at_idx").on(table.createdAt)]
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    recipientUserId: uuid("recipient_user_id")
      .notNull()
      .references(() => users.id),
    actorUserId: uuid("actor_user_id")
      .notNull()
      .references(() => users.id),
    type: text("type").notNull(),
    message: text("message").notNull(),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("notifications_recipient_idx").on(
      table.recipientUserId,
      table.isRead
    ),
  ]
);

export const pushSubscriptions = pgTable("push_subscriptions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type UserRow = typeof users.$inferSelect;
export type UserRole = (typeof userRoleEnum.enumValues)[number];
export type UserStatus = (typeof userStatusEnum.enumValues)[number];

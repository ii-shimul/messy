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
export const globalUserStatusEnum = pgEnum("global_user_status", [
  "pending",
  "active",
]);
export const memberStatusEnum = pgEnum("member_status", [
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
    status: globalUserStatusEnum("status").notNull().default("pending"),
    tokenVersion: integer("token_version").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("users_status_idx").on(table.status)]
);

export const messes = pgTable(
  "messes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    allowMemberMealToggle: boolean("allow_member_meal_toggle")
      .notNull()
      .default(true),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("messes_created_by_idx").on(table.createdBy)]
);

export const messMembers = pgTable(
  "mess_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    messId: uuid("mess_id")
      .notNull()
      .references(() => messes.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    role: userRoleEnum("role").notNull().default("member"),
    status: memberStatusEnum("status").notNull().default("pending"),
    lunch: boolean("lunch").notNull().default(true),
    dinner: boolean("dinner").notNull().default(true),
    inviteToken: text("invite_token").unique(),
    inviteExpiresAt: timestamp("invite_expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("mess_members_mess_user_uidx").on(table.messId, table.userId),
    index("mess_members_user_status_idx").on(table.userId, table.status),
  ]
);

export const months = pgTable(
  "months",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    messId: uuid("mess_id")
      .notNull()
      .references(() => messes.id),
    month: text("month").notNull(),
    status: monthStatusEnum("status").notNull().default("open"),
    closedBy: uuid("closed_by").references(() => users.id),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("months_mess_month_uidx").on(table.messId, table.month)]
);

export const meals = pgTable(
  "meals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    messId: uuid("mess_id")
      .notNull()
      .references(() => messes.id),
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
    uniqueIndex("meals_mess_user_date_uidx").on(
      table.messId,
      table.userId,
      table.date
    ),
    index("meals_mess_date_idx").on(table.messId, table.date),
  ]
);

export const deposits = pgTable(
  "deposits",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    messId: uuid("mess_id")
      .notNull()
      .references(() => messes.id),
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
  (table) => [index("deposits_mess_date_idx").on(table.messId, table.date)]
);

export const shoppingList = pgTable(
  "shopping_list",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    messId: uuid("mess_id")
      .notNull()
      .references(() => messes.id),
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
  },
  (table) => [
    index("shopping_list_mess_archived_idx").on(table.messId, table.archivedAt),
  ]
);

export const bazarSchedule = pgTable(
  "bazar_schedule",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    messId: uuid("mess_id")
      .notNull()
      .references(() => messes.id),
    date: date("date", { mode: "string" }).notNull(),
    assignedUserId: uuid("assigned_user_id")
      .notNull()
      .references(() => users.id),
    status: bazarScheduleStatusEnum("status").notNull().default("pending"),
  },
  (table) => [index("bazar_schedule_mess_date_idx").on(table.messId, table.date)]
);

export const bazarExpenses = pgTable(
  "bazar_expenses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    messId: uuid("mess_id")
      .notNull()
      .references(() => messes.id),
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
  (table) => [index("bazar_expenses_mess_date_idx").on(table.messId, table.date)]
);

export const bills = pgTable(
  "bills",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    messId: uuid("mess_id")
      .notNull()
      .references(() => messes.id),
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
  (table) => [index("bills_mess_month_idx").on(table.messId, table.month)]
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
    messId: uuid("mess_id")
      .notNull()
      .references(() => messes.id),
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
  (table) => [
    index("audit_logs_mess_created_at_idx").on(table.messId, table.createdAt),
  ]
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    messId: uuid("mess_id")
      .notNull()
      .references(() => messes.id),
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
    index("notifications_mess_recipient_idx").on(
      table.messId,
      table.recipientUserId,
      table.isRead
    ),
    index("notifications_mess_recipient_created_idx").on(
      table.messId,
      table.recipientUserId,
      table.createdAt
    ),
  ]
);

export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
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
  },
  (table) => [index("push_subscriptions_user_idx").on(table.userId)]
);

export type UserRow = typeof users.$inferSelect;
export type UserRole = (typeof userRoleEnum.enumValues)[number];
export type GlobalUserStatus = (typeof globalUserStatusEnum.enumValues)[number];
export type MemberStatus = (typeof memberStatusEnum.enumValues)[number];

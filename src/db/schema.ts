import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
  date,
} from "drizzle-orm/pg-core";
import type {
  AgentRun,
  EntrySource,
  Language,
  LedgerItem,
  PaymentMethod,
  Tone,
} from "@/lib/types";

export const shops = pgTable("shops", {
  id: uuid("id").primaryKey().defaultRandom(),
  shopName: text("shop_name").notNull(),
  ownerName: text("owner_name").notNull(),
  // Several shop notebooks can belong to one owner and share the phone/PIN login.
  phone: text("phone").notNull(),
  pinHash: text("pin_hash").notNull(),
  language: text("language").$type<Language>().notNull().default("en"),
  bankName: text("bank_name"),
  accountNumber: text("account_number"),
  accountName: text("account_name"),
  failedPinAttempts: integer("failed_pin_attempts").notNull().default(0),
  pinLockedUntil: timestamp("pin_locked_until", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const associations = pgTable("associations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  inviteCode: varchar("invite_code", { length: 16 }).notNull().unique(),
  createdByShopId: uuid("created_by_shop_id").notNull().references(() => shops.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const associationMemberships = pgTable("association_memberships", {
  id: uuid("id").primaryKey().defaultRandom(),
  associationId: uuid("association_id").notNull().references(() => associations.id, { onDelete: "cascade" }),
  shopId: uuid("shop_id").notNull().unique().references(() => shops.id, { onDelete: "cascade" }),
  role: text("role").$type<"chair" | "member">().notNull().default("member"),
  joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("association_memberships_group_idx").on(table.associationId)]);

export const customers = pgTable(
  "customers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    displayName: text("display_name").notNull(),
    phone: text("phone").notNull().default(""),
    language: text("language").$type<Language>().notNull().default("en"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("customers_shop_id_idx").on(table.shopId)],
);

export const entries = pgTable(
  "entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    items: jsonb("items").$type<LedgerItem[]>().notNull(),
    amountKobo: integer("amount_kobo").notNull(),
    dueDate: date("due_date", { mode: "string" }).notNull(),
    source: text("source").$type<EntrySource>().notNull(),
    transcript: text("transcript").notNull().default(""),
    voiceUrl: text("voice_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("entries_shop_customer_idx").on(table.shopId, table.customerId),
    index("entries_due_date_idx").on(table.dueDate),
  ],
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    amountKobo: integer("amount_kobo").notNull(),
    method: text("method").$type<PaymentMethod>().notNull(),
    paystackRef: text("paystack_ref").unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("payments_shop_customer_idx").on(table.shopId, table.customerId)],
);

export const receiptLinks = pgTable(
  "receipt_links",
  {
    token: varchar("token", { length: 22 }).primaryKey(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("receipt_links_shop_customer_idx").on(table.shopId, table.customerId),
    index("receipt_links_expires_at_idx").on(table.expiresAt),
  ],
);

export const reminders = pgTable(
  "reminders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    tone: text("tone").$type<Tone>().notNull(),
    language: text("language").$type<Language>().notNull(),
    message: text("message").notNull(),
    receiptToken: varchar("receipt_token", { length: 22 }).unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    openedAt: timestamp("opened_at", { withTimezone: true }),
  },
  (table) => [index("reminders_shop_customer_idx").on(table.shopId, table.customerId)],
);

export const agentRuns = pgTable(
  "agent_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    decision: text("decision").$type<AgentRun["decision"]>().notNull(),
    tone: text("tone").$type<Tone>().notNull(),
    reason: text("reason").notNull(),
    status: text("status").$type<AgentRun["status"]>().notNull().default("draft"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("agent_runs_shop_customer_idx").on(table.shopId, table.customerId)],
);

export const disputes = pgTable(
  "disputes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    entryId: uuid("entry_id").references(() => entries.id, { onDelete: "set null" }),
    reason: text("reason").notNull(),
    status: text("status").$type<"open" | "resolved">().notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("disputes_shop_customer_idx").on(table.shopId, table.customerId)],
);

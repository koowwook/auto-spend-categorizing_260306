import { sql } from "drizzle-orm";
import { pgTable, text, integer, serial, timestamp, boolean, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const globalPatterns = pgTable("global_patterns", {
  id: serial("id").primaryKey(),
  tag: text("tag").notNull(),
  pattern: text("pattern").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  index("idx_global_patterns_tag").on(table.tag),
  index("idx_global_patterns_pattern").on(table.pattern),
]);

export const mainCategories = pgTable("main_categories", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const subCategories = pgTable("sub_categories", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  mainCategoryId: integer("main_category_id").notNull().references(() => mainCategories.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  standardTag: text("standard_tag"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const userKeywordMappings = pgTable("user_keyword_mappings", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  keyword: text("keyword").notNull(),
  subCategoryId: integer("sub_category_id").notNull().references(() => subCategories.id, { onDelete: "cascade" }),
  matchType: text("match_type").notNull().default("contains"),
  priority: integer("priority").notNull().default(100),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const paymentMethods = pgTable("payment_methods", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const transactions = pgTable("transactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  date: text("date").notNull(),
  mainCategoryId: integer("main_category_id").references(() => mainCategories.id),
  subCategoryId: integer("sub_category_id").references(() => subCategories.id),
  description: text("description").notNull(),
  amount: integer("amount").notNull(),
  paymentMethodId: integer("payment_method_id").references(() => paymentMethods.id),
  classificationSource: text("classification_source"),
  aiConfidence: text("ai_confidence"),
  needsReview: boolean("needs_review").default(false).notNull(),
  isConfirmed: boolean("is_confirmed").default(false).notNull(),
  confirmedAt: timestamp("confirmed_at"),
  detectedTag: text("detected_tag"),
  matchedPattern: text("matched_pattern"),
  sessionId: text("session_id"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});

export const insertGlobalPatternSchema = createInsertSchema(globalPatterns).omit({
  id: true,
  createdAt: true,
});

export const insertMainCategorySchema = createInsertSchema(mainCategories).omit({
  id: true,
  createdAt: true,
});

export const insertSubCategorySchema = createInsertSchema(subCategories).omit({
  id: true,
  createdAt: true,
});

export const insertUserKeywordMappingSchema = createInsertSchema(userKeywordMappings).omit({
  id: true,
  createdAt: true,
});

export const insertPaymentMethodSchema = createInsertSchema(paymentMethods).omit({
  id: true,
  createdAt: true,
});

export const insertTransactionSchema = createInsertSchema(transactions).omit({
  id: true,
  createdAt: true,
});

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type GlobalPattern = typeof globalPatterns.$inferSelect;
export type InsertGlobalPattern = z.infer<typeof insertGlobalPatternSchema>;

export type MainCategory = typeof mainCategories.$inferSelect;
export type InsertMainCategory = z.infer<typeof insertMainCategorySchema>;

export type SubCategory = typeof subCategories.$inferSelect;
export type InsertSubCategory = z.infer<typeof insertSubCategorySchema>;

export type UserKeywordMapping = typeof userKeywordMappings.$inferSelect;
export type InsertUserKeywordMapping = z.infer<typeof insertUserKeywordMappingSchema>;

export type PaymentMethod = typeof paymentMethods.$inferSelect;
export type InsertPaymentMethod = z.infer<typeof insertPaymentMethodSchema>;

export type Transaction = typeof transactions.$inferSelect;
export type InsertTransaction = z.infer<typeof insertTransactionSchema>;

export type TransactionWithDetails = Transaction & {
  mainCategoryName: string;
  subCategoryName: string;
  paymentMethodName: string;
};

export const signupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

import { db } from "./db";
import {
  users,
  globalPatterns,
  mainCategories,
  subCategories,
  userKeywordMappings,
  paymentMethods,
  transactions,
  type User,
  type GlobalPattern,
  type MainCategory,
  type SubCategory,
  type UserKeywordMapping,
  type PaymentMethod,
  type Transaction,
  type InsertUser,
  type InsertGlobalPattern,
  type InsertMainCategory,
  type InsertSubCategory,
  type InsertUserKeywordMapping,
  type InsertPaymentMethod,
  type InsertTransaction,
} from "@shared/schema";
import { eq, and, desc, ilike, sql } from "drizzle-orm";

export interface IStorage {
  // Users
  createUser(data: InsertUser): Promise<User>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserById(id: number): Promise<User | undefined>;

  // Global Patterns
  getAllGlobalPatterns(): Promise<GlobalPattern[]>;
  getGlobalPatternCount(): Promise<number>;
  seedGlobalPatterns(data: InsertGlobalPattern[]): Promise<void>;
  getDistinctTags(): Promise<string[]>;

  // Main Categories (user-scoped)
  getMainCategories(userId: number): Promise<MainCategory[]>;
  createMainCategory(data: InsertMainCategory): Promise<MainCategory>;
  deleteMainCategory(id: number, userId: number): Promise<void>;

  // Sub Categories (user-scoped)
  getSubCategories(userId: number): Promise<SubCategory[]>;
  getSubCategoriesByMain(userId: number, mainCategoryId: number): Promise<SubCategory[]>;
  getSubCategoriesByTag(userId: number, tag: string): Promise<SubCategory[]>;
  createSubCategory(data: InsertSubCategory): Promise<SubCategory>;
  updateSubCategoryTag(id: number, userId: number, standardTag: string | null): Promise<SubCategory | undefined>;
  deleteSubCategory(id: number, userId: number): Promise<void>;

  // User Keywords (user-scoped)
  getUserKeywords(userId: number): Promise<(UserKeywordMapping & { mainCategoryName: string; subCategoryName: string })[]>;
  createUserKeyword(data: InsertUserKeywordMapping): Promise<UserKeywordMapping>;
  deleteUserKeyword(id: number, userId: number): Promise<void>;

  // Payment Methods (user-scoped)
  getPaymentMethods(userId: number): Promise<PaymentMethod[]>;
  createPaymentMethod(data: InsertPaymentMethod): Promise<PaymentMethod>;
  deletePaymentMethod(id: number, userId: number): Promise<void>;

  // Transactions (user-scoped)
  getTransactions(userId: number): Promise<(Transaction & { mainCategoryName: string; subCategoryName: string; paymentMethodName: string })[]>;
  createManyTransactions(data: InsertTransaction[]): Promise<Transaction[]>;
  updateTransaction(id: number, userId: number, data: Partial<InsertTransaction>): Promise<Transaction | undefined>;
  confirmTransaction(id: number, userId: number, keyword: string, subCategoryId: number): Promise<Transaction | undefined>;

  // Payment Methods (find or create)
  findOrCreatePaymentMethod(userId: number, name: string): Promise<PaymentMethod>;

  // Category Reset (for image import)
  resetCategoriesWithPreservation(userId: number, newStructure: { main_categories: { name: string; sub_categories: string[] }[] }): Promise<{ createdMain: number; createdSub: number; restoredKeywords: number }>;

  // Seed default user data
  seedUserDefaults(userId: number): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // Users
  async createUser(data: InsertUser): Promise<User> {
    const [result] = await db.insert(users).values(data).returning();
    return result;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [result] = await db.select().from(users).where(eq(users.email, email));
    return result;
  }

  async getUserById(id: number): Promise<User | undefined> {
    const [result] = await db.select().from(users).where(eq(users.id, id));
    return result;
  }

  // Global Patterns
  async getAllGlobalPatterns(): Promise<GlobalPattern[]> {
    return db.select().from(globalPatterns);
  }

  async getGlobalPatternCount(): Promise<number> {
    const result = await db.select().from(globalPatterns);
    return result.length;
  }

  async seedGlobalPatterns(data: InsertGlobalPattern[]): Promise<void> {
    if (data.length === 0) return;
    const batchSize = 500;
    for (let i = 0; i < data.length; i += batchSize) {
      await db.insert(globalPatterns).values(data.slice(i, i + batchSize));
    }
  }

  async getDistinctTags(): Promise<string[]> {
    const result = await db.selectDistinct({ tag: globalPatterns.tag }).from(globalPatterns).orderBy(globalPatterns.tag);
    return result.map(r => r.tag);
  }

  // Main Categories
  async getMainCategories(userId: number): Promise<MainCategory[]> {
    return db.select().from(mainCategories).where(eq(mainCategories.userId, userId)).orderBy(mainCategories.name);
  }

  async createMainCategory(data: InsertMainCategory): Promise<MainCategory> {
    const [result] = await db.insert(mainCategories).values(data).returning();
    return result;
  }

  async deleteMainCategory(id: number, userId: number): Promise<void> {
    await db.delete(mainCategories).where(and(eq(mainCategories.id, id), eq(mainCategories.userId, userId)));
  }

  // Sub Categories
  async getSubCategories(userId: number): Promise<SubCategory[]> {
    return db.select().from(subCategories).where(eq(subCategories.userId, userId)).orderBy(subCategories.name);
  }

  async getSubCategoriesByMain(userId: number, mainCategoryId: number): Promise<SubCategory[]> {
    return db.select().from(subCategories)
      .where(and(eq(subCategories.userId, userId), eq(subCategories.mainCategoryId, mainCategoryId)))
      .orderBy(subCategories.name);
  }

  async getSubCategoriesByTag(userId: number, tag: string): Promise<SubCategory[]> {
    return db.select().from(subCategories)
      .where(and(eq(subCategories.userId, userId), eq(subCategories.standardTag, tag)));
  }

  async createSubCategory(data: InsertSubCategory): Promise<SubCategory> {
    const [result] = await db.insert(subCategories).values(data).returning();
    return result;
  }

  async updateSubCategoryTag(id: number, userId: number, standardTag: string | null): Promise<SubCategory | undefined> {
    const [result] = await db.update(subCategories)
      .set({ standardTag })
      .where(and(eq(subCategories.id, id), eq(subCategories.userId, userId)))
      .returning();
    return result;
  }

  async deleteSubCategory(id: number, userId: number): Promise<void> {
    await db.delete(subCategories).where(and(eq(subCategories.id, id), eq(subCategories.userId, userId)));
  }

  // User Keywords
  async getUserKeywords(userId: number): Promise<(UserKeywordMapping & { mainCategoryName: string; subCategoryName: string })[]> {
    const result = await db
      .select({
        id: userKeywordMappings.id,
        userId: userKeywordMappings.userId,
        keyword: userKeywordMappings.keyword,
        subCategoryId: userKeywordMappings.subCategoryId,
        matchType: userKeywordMappings.matchType,
        priority: userKeywordMappings.priority,
        createdAt: userKeywordMappings.createdAt,
        mainCategoryName: mainCategories.name,
        subCategoryName: subCategories.name,
      })
      .from(userKeywordMappings)
      .innerJoin(subCategories, eq(userKeywordMappings.subCategoryId, subCategories.id))
      .innerJoin(mainCategories, eq(subCategories.mainCategoryId, mainCategories.id))
      .where(eq(userKeywordMappings.userId, userId))
      .orderBy(desc(userKeywordMappings.priority), userKeywordMappings.keyword);
    return result;
  }

  async createUserKeyword(data: InsertUserKeywordMapping): Promise<UserKeywordMapping> {
    const [result] = await db.insert(userKeywordMappings).values(data).returning();
    return result;
  }

  async deleteUserKeyword(id: number, userId: number): Promise<void> {
    await db.delete(userKeywordMappings).where(and(eq(userKeywordMappings.id, id), eq(userKeywordMappings.userId, userId)));
  }

  // Payment Methods
  async getPaymentMethods(userId: number): Promise<PaymentMethod[]> {
    return db.select().from(paymentMethods).where(eq(paymentMethods.userId, userId)).orderBy(paymentMethods.name);
  }

  async createPaymentMethod(data: InsertPaymentMethod): Promise<PaymentMethod> {
    const [result] = await db.insert(paymentMethods).values(data).returning();
    return result;
  }

  async deletePaymentMethod(id: number, userId: number): Promise<void> {
    await db.delete(paymentMethods).where(and(eq(paymentMethods.id, id), eq(paymentMethods.userId, userId)));
  }

  // Transactions
  async getTransactions(userId: number): Promise<(Transaction & { mainCategoryName: string; subCategoryName: string; paymentMethodName: string })[]> {
    const result = await db
      .select({
        id: transactions.id,
        userId: transactions.userId,
        date: transactions.date,
        mainCategoryId: transactions.mainCategoryId,
        subCategoryId: transactions.subCategoryId,
        description: transactions.description,
        amount: transactions.amount,
        paymentMethodId: transactions.paymentMethodId,
        classificationSource: transactions.classificationSource,
        aiConfidence: transactions.aiConfidence,
        needsReview: transactions.needsReview,
        isConfirmed: transactions.isConfirmed,
        confirmedAt: transactions.confirmedAt,
        detectedTag: transactions.detectedTag,
        matchedPattern: transactions.matchedPattern,
        sessionId: transactions.sessionId,
        createdAt: transactions.createdAt,
        mainCategoryName: mainCategories.name,
        subCategoryName: subCategories.name,
        paymentMethodName: paymentMethods.name,
      })
      .from(transactions)
      .leftJoin(mainCategories, eq(transactions.mainCategoryId, mainCategories.id))
      .leftJoin(subCategories, eq(transactions.subCategoryId, subCategories.id))
      .leftJoin(paymentMethods, eq(transactions.paymentMethodId, paymentMethods.id))
      .where(eq(transactions.userId, userId))
      .orderBy(desc(transactions.date));

    return result.map(r => ({
      ...r,
      mainCategoryName: r.mainCategoryName || "",
      subCategoryName: r.subCategoryName || "",
      paymentMethodName: r.paymentMethodName || "",
    }));
  }

  async createManyTransactions(data: InsertTransaction[]): Promise<Transaction[]> {
    if (data.length === 0) return [];
    return db.insert(transactions).values(data).returning();
  }

  async updateTransaction(id: number, userId: number, data: Partial<InsertTransaction>): Promise<Transaction | undefined> {
    const [result] = await db.update(transactions)
      .set(data)
      .where(and(eq(transactions.id, id), eq(transactions.userId, userId)))
      .returning();
    return result;
  }

  async confirmTransaction(id: number, userId: number, keyword: string, subCategoryId: number): Promise<Transaction | undefined> {
    const existingKeyword = await db
      .select()
      .from(userKeywordMappings)
      .where(and(
        eq(userKeywordMappings.userId, userId),
        eq(userKeywordMappings.keyword, keyword),
        eq(userKeywordMappings.subCategoryId, subCategoryId)
      ));

    if (existingKeyword.length === 0) {
      await db.insert(userKeywordMappings).values({
        userId,
        keyword,
        subCategoryId,
        matchType: "contains",
        priority: 200,
      });
    }

    const [result] = await db.update(transactions)
      .set({
        classificationSource: "user_keyword",
        isConfirmed: true,
        confirmedAt: new Date(),
        needsReview: false,
      })
      .where(and(eq(transactions.id, id), eq(transactions.userId, userId)))
      .returning();
    return result;
  }

  async findOrCreatePaymentMethod(userId: number, name: string): Promise<PaymentMethod> {
    const existing = await db.select().from(paymentMethods)
      .where(and(eq(paymentMethods.userId, userId), eq(paymentMethods.name, name)));
    if (existing.length > 0) return existing[0];

    const [result] = await db.insert(paymentMethods).values({ userId, name }).returning();
    return result;
  }

  async resetCategoriesWithPreservation(
    userId: number,
    newStructure: { main_categories: { name: string; sub_categories: string[] }[] }
  ): Promise<{ createdMain: number; createdSub: number; restoredKeywords: number }> {
    const existingKeywords = await db
      .select({
        id: userKeywordMappings.id,
        keyword: userKeywordMappings.keyword,
        matchType: userKeywordMappings.matchType,
        priority: userKeywordMappings.priority,
        subCategoryName: subCategories.name,
        mainCategoryName: mainCategories.name,
      })
      .from(userKeywordMappings)
      .innerJoin(subCategories, eq(userKeywordMappings.subCategoryId, subCategories.id))
      .innerJoin(mainCategories, eq(subCategories.mainCategoryId, mainCategories.id))
      .where(eq(userKeywordMappings.userId, userId));

    const keywordMap: Record<string, { keyword: string; matchType: string; priority: number }[]> = {};
    for (const kw of existingKeywords) {
      const key = `${kw.mainCategoryName}_${kw.subCategoryName}`;
      if (!keywordMap[key]) keywordMap[key] = [];
      keywordMap[key].push({ keyword: kw.keyword, matchType: kw.matchType, priority: kw.priority });
    }

    await db.delete(userKeywordMappings).where(eq(userKeywordMappings.userId, userId));
    await db.delete(subCategories).where(eq(subCategories.userId, userId));
    await db.delete(mainCategories).where(eq(mainCategories.userId, userId));

    let createdSub = 0;
    let restoredKeywords = 0;
    const newCategoryMap: Record<string, number> = {};

    for (const mainCatData of newStructure.main_categories) {
      const [main] = await db.insert(mainCategories).values({ userId, name: mainCatData.name }).returning();

      for (const subName of mainCatData.sub_categories) {
        const [sub] = await db.insert(subCategories).values({
          userId,
          mainCategoryId: main.id,
          name: subName,
          standardTag: null,
        }).returning();
        createdSub++;
        newCategoryMap[`${mainCatData.name}_${subName}`] = sub.id;
      }
    }

    for (const [fullName, oldMappings] of Object.entries(keywordMap)) {
      if (newCategoryMap[fullName]) {
        for (const mapping of oldMappings) {
          await db.insert(userKeywordMappings).values({
            userId,
            keyword: mapping.keyword,
            subCategoryId: newCategoryMap[fullName],
            matchType: mapping.matchType,
            priority: mapping.priority,
          });
          restoredKeywords++;
        }
      }
    }

    return {
      createdMain: newStructure.main_categories.length,
      createdSub,
      restoredKeywords,
    };
  }

  // Seed default categories and payment methods for a new user
  async seedUserDefaults(userId: number): Promise<void> {
    const categoriesData = [
      { name: "식비", subs: [
        { name: "음식점", tag: "food_general" },
        { name: "카페", tag: "cafe" },
        { name: "편의점", tag: "convenience_store" },
        { name: "배달", tag: "delivery" },
        { name: "식료품", tag: "mart" },
        { name: "패스트푸드", tag: "fastfood" },
      ]},
      { name: "교통", subs: [
        { name: "대중교통", tag: "transit" },
        { name: "택시", tag: "taxi" },
        { name: "주유", tag: "gas" },
        { name: "주차", tag: "parking" },
        { name: "톨비", tag: "toll" },
      ]},
      { name: "쇼핑", subs: [
        { name: "의류", tag: "clothing" },
        { name: "생활용품", tag: "household" },
        { name: "전자기기", tag: "electronics" },
        { name: "온라인쇼핑", tag: "shopping_online" },
      ]},
      { name: "생활", subs: [
        { name: "공과금", tag: "utility" },
        { name: "통신비", tag: "telecom" },
        { name: "보험", tag: "insurance" },
        { name: "관리비", tag: "maintenance" },
      ]},
      { name: "문화", subs: [
        { name: "영화", tag: "entertainment" },
        { name: "공연", tag: "performance" },
        { name: "도서", tag: "books" },
        { name: "구독서비스", tag: "subscription" },
      ]},
      { name: "건강", subs: [
        { name: "병원", tag: "hospital" },
        { name: "약국", tag: "pharmacy" },
        { name: "운동", tag: "fitness" },
        { name: "미용", tag: "hair_beauty" },
      ]},
      { name: "교육", subs: [
        { name: "학원", tag: "education" },
        { name: "교재", tag: "textbooks" },
        { name: "강의", tag: "lectures" },
      ]},
      { name: "기타", subs: [
        { name: "경조사", tag: "events" },
        { name: "기부", tag: "donation" },
        { name: "수수료", tag: "fees" },
        { name: "기타지출", tag: null },
      ]},
    ];

    for (const cat of categoriesData) {
      const [main] = await db.insert(mainCategories).values({ userId, name: cat.name }).returning();
      for (const sub of cat.subs) {
        await db.insert(subCategories).values({
          userId,
          mainCategoryId: main.id,
          name: sub.name,
          standardTag: sub.tag,
        });
      }
    }

    const paymentMethodsData = ["신용카드", "체크카드", "현금", "계좌이체", "간편결제", "기타"];
    for (const name of paymentMethodsData) {
      await db.insert(paymentMethods).values({ userId, name });
    }
  }
}

export const storage = new DatabaseStorage();

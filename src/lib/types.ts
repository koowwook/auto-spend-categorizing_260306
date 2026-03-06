export interface TransactionRow {
  id: number;
  userId: number;
  date: string;
  mainCategoryId: number | null;
  mainCategoryName: string;
  subCategoryId: number | null;
  subCategoryName: string;
  description: string;
  amount: number;
  paymentMethodId: number | null;
  paymentMethodName: string;
  classificationSource: "user_keyword" | "global_pattern" | "ai" | "conflict" | "manual" | null;
  aiConfidence: string | null;
  needsReview: boolean;
  isConfirmed: boolean;
  confirmedAt: string | null;
  detectedTag: string | null;
  matchedPattern: string | null;
  sessionId: string | null;
}

export interface MainCategory {
  id: number;
  userId: number;
  name: string;
  createdAt: string;
}

export interface SubCategory {
  id: number;
  userId: number;
  mainCategoryId: number;
  name: string;
  standardTag: string | null;
  createdAt: string;
}

export interface UserKeyword {
  id: number;
  userId: number;
  keyword: string;
  subCategoryId: number;
  matchType: "exact" | "contains";
  priority: number;
  createdAt: string;
  mainCategoryName: string;
  subCategoryName: string;
}

export interface PaymentMethod {
  id: number;
  userId: number;
  name: string;
  createdAt: string;
}

export interface CategoryWithSubs extends MainCategory {
  subCategories: SubCategory[];
}

export type FilterType = "all" | "confirmed" | "ai" | "review";

export interface DashboardMetrics {
  total: number;
  confirmed: number;
  aiSuggested: number;
  needsReview: number;
  dateRange: {
    start: string;
    end: string;
  };
}

import OpenAI from "openai";
import { storage } from "./storage";
import type { UserKeywordMapping, SubCategory, MainCategory, GlobalPattern } from "@shared/schema";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

export interface ClassificationResult {
  mainCategoryId: number | null;
  subCategoryId: number | null;
  source: "user_keyword" | "global_pattern" | "ai" | "conflict" | null;
  confidence: string | null;
  needsReview: boolean;
  detectedTag: string | null;
  matchedPattern: string | null;
}

interface TransactionForClassification {
  index: number;
  description: string;
  amount: number;
  detectedTag: string | null;
}

// Priority 1: User-specific keyword matching (highest priority)
function matchUserKeyword(
  description: string,
  userKeywords: (UserKeywordMapping & { mainCategoryName: string; subCategoryName: string })[],
  subCategories: SubCategory[]
): ClassificationResult | null {
  const descUpper = description.toUpperCase();

  // Sort by priority desc
  const sorted = [...userKeywords].sort((a, b) => b.priority - a.priority);

  for (const kw of sorted) {
    const kwUpper = kw.keyword.toUpperCase();
    const matched = kw.matchType === "exact"
      ? descUpper === kwUpper
      : descUpper.includes(kwUpper);

    if (matched) {
      const sub = subCategories.find(s => s.id === kw.subCategoryId);
      return {
        mainCategoryId: sub?.mainCategoryId || null,
        subCategoryId: kw.subCategoryId,
        source: "user_keyword",
        confidence: "1.0",
        needsReview: false,
        detectedTag: null,
        matchedPattern: null,
      };
    }
  }
  return null;
}

// Priority 2: Global pattern matching
function matchGlobalPattern(
  description: string,
  globalPatterns: GlobalPattern[]
): { tag: string; pattern: string } | null {
  const descUpper = description.toUpperCase();

  for (const gp of globalPatterns) {
    if (descUpper.includes(gp.pattern.toUpperCase())) {
      return { tag: gp.tag, pattern: gp.pattern };
    }
  }
  return null;
}

// AI batch classification for unmatched
async function classifyByAI(
  txns: TransactionForClassification[],
  mainCategories: MainCategory[],
  subCategories: SubCategory[]
): Promise<Map<number, ClassificationResult>> {
  const results = new Map<number, ClassificationResult>();
  if (txns.length === 0) return results;

  const categoryStructure: Record<string, string[]> = {};
  for (const main of mainCategories) {
    const subs = subCategories.filter(s => s.mainCategoryId === main.id);
    categoryStructure[main.name] = subs.map(s => s.name);
  }

  const batchSize = 50;
  for (let i = 0; i < txns.length; i += batchSize) {
    const batch = txns.slice(i, i + batchSize);

    const prompt = `당신은 한국어 거래내역 분류 전문가입니다. 아래 거래내역들을 적절한 카테고리로 분류해주세요.

사용 가능한 카테고리:
${Object.entries(categoryStructure)
  .map(([main, subs]) => `- ${main}: [${subs.join(", ")}]`)
  .join("\n")}

분류할 거래내역:
${batch.map(t => `${t.index}. "${t.description}" (${t.amount.toLocaleString()}원)${t.detectedTag ? ` [tag: ${t.detectedTag}]` : ""}`).join("\n")}

각 거래에 대해 다음 JSON 형식으로 응답해주세요:
{"results": [{"index": 0, "mainCategory": "식비", "subCategory": "카페", "confidence": 0.9}]}

확실하지 않으면 낮은 confidence를 부여하세요.`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-5-mini",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
        max_completion_tokens: 2048,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) continue;

      const parsed = JSON.parse(content);
      if (!parsed.results || !Array.isArray(parsed.results)) continue;

      for (const result of parsed.results) {
        const mainCat = mainCategories.find(m => m.name === result.mainCategory);
        const subCat = subCategories.find(s => s.name === result.subCategory && s.mainCategoryId === mainCat?.id);
        const confidence = parseFloat(result.confidence) || 0;

        if (confidence >= 0.6 && mainCat && subCat) {
          results.set(result.index, {
            mainCategoryId: mainCat.id,
            subCategoryId: subCat.id,
            source: "ai",
            confidence: confidence.toFixed(2),
            needsReview: false,
            detectedTag: batch.find(t => t.index === result.index)?.detectedTag || null,
            matchedPattern: null,
          });
        } else {
          results.set(result.index, {
            mainCategoryId: null,
            subCategoryId: null,
            source: null,
            confidence: null,
            needsReview: true,
            detectedTag: batch.find(t => t.index === result.index)?.detectedTag || null,
            matchedPattern: null,
          });
        }
      }
    } catch (error) {
      console.error("AI classification error:", error);
      for (const t of batch) {
        results.set(t.index, {
          mainCategoryId: null,
          subCategoryId: null,
          source: null,
          confidence: null,
          needsReview: true,
          detectedTag: t.detectedTag,
          matchedPattern: null,
        });
      }
    }
  }

  return results;
}

// Main classification pipeline with 3-case decision tree
export async function classifyTransactions(
  parsedTransactions: { description: string; amount: number }[],
  userId: number
): Promise<ClassificationResult[]> {
  const userKeywords = await storage.getUserKeywords(userId);
  const mainCats = await storage.getMainCategories(userId);
  const subCats = await storage.getSubCategories(userId);
  const allGlobalPatterns = await storage.getAllGlobalPatterns();

  const results: ClassificationResult[] = [];
  const aiQueue: TransactionForClassification[] = [];

  for (let i = 0; i < parsedTransactions.length; i++) {
    const tx = parsedTransactions[i];

    // PRIORITY 1: User-specific keyword matching
    const userKeywordMatch = matchUserKeyword(tx.description, userKeywords, subCats);
    if (userKeywordMatch) {
      results[i] = userKeywordMatch;
      continue;
    }

    // PRIORITY 2: Global pattern matching
    const patternMatch = matchGlobalPattern(tx.description, allGlobalPatterns);
    if (patternMatch) {
      const matchedSubs = subCats.filter(s => s.standardTag === patternMatch.tag);

      if (matchedSubs.length === 1) {
        results[i] = {
          mainCategoryId: matchedSubs[0].mainCategoryId,
          subCategoryId: matchedSubs[0].id,
          source: "global_pattern",
          confidence: "1.0",
          needsReview: false,
          detectedTag: patternMatch.tag,
          matchedPattern: patternMatch.pattern,
        };
        continue;
      } else if (matchedSubs.length > 1) {
        results[i] = {
          mainCategoryId: null,
          subCategoryId: null,
          source: "conflict",
          confidence: null,
          needsReview: true,
          detectedTag: patternMatch.tag,
          matchedPattern: patternMatch.pattern,
        };
        continue;
      }
    }

    // PRIORITY 3: AI batch queue
    results[i] = {
      mainCategoryId: null,
      subCategoryId: null,
      source: null,
      confidence: null,
      needsReview: true,
      detectedTag: patternMatch?.tag || null,
      matchedPattern: patternMatch?.pattern || null,
    };
    aiQueue.push({ index: i, description: tx.description, amount: tx.amount, detectedTag: patternMatch?.tag || null });
  }

  // Batch AI classification for remaining
  if (aiQueue.length > 0) {
    const aiResults = await classifyByAI(aiQueue, mainCats, subCats);
    aiResults.forEach((result, index) => {
      results[index] = result;
    });
  }

  return results;
}

import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import { storage } from "./storage";
import { parseExcel } from "./parser";
import { classifyTransactions } from "./classifier";
import { randomUUID } from "crypto";
import { authMiddleware, generateToken, hashPassword, comparePassword, type AuthRequest } from "./auth";
import { signupSchema, loginSchema } from "@shared/schema";
import globalKeywordsData from "./global_keywords.json";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Seed global patterns on startup
  const patternCount = await storage.getGlobalPatternCount();
  if (patternCount === 0) {
    console.log("Seeding global patterns...");
    const patterns: { tag: string; pattern: string }[] = [];
    for (const entry of globalKeywordsData) {
      for (const pattern of entry.patterns) {
        patterns.push({ tag: entry.tag, pattern });
      }
    }
    await storage.seedGlobalPatterns(patterns);
    console.log(`Seeded ${patterns.length} global patterns`);
  }

  // ============= AUTH ROUTES (PUBLIC) =============
  app.post("/api/auth/signup", async (req, res) => {
    try {
      const parsed = signupSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors[0]?.message || "Invalid input" });
      }

      const { email, password, name } = parsed.data;

      const existing = await storage.getUserByEmail(email);
      if (existing) {
        return res.status(409).json({ message: "Email already registered" });
      }

      const passwordHash = await hashPassword(password);
      const user = await storage.createUser({ email, passwordHash, name: name || null });

      // Seed default categories and payment methods for new user
      await storage.seedUserDefaults(user.id);

      const token = generateToken(user.id);
      res.status(201).json({ user_id: user.id, email: user.email, name: user.name, token });
    } catch (error) {
      console.error("Signup error:", error);
      res.status(500).json({ message: "Failed to create account" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors[0]?.message || "Invalid input" });
      }

      const { email, password } = parsed.data;
      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(401).json({ message: "Invalid email or password" });
      }

      const valid = await comparePassword(password, user.passwordHash);
      if (!valid) {
        return res.status(401).json({ message: "Invalid email or password" });
      }

      const token = generateToken(user.id);
      res.json({ user_id: user.id, email: user.email, name: user.name, token });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ message: "Failed to login" });
    }
  });

  app.get("/api/auth/me", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const user = await storage.getUserById(req.userId!);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      res.json({ user_id: user.id, email: user.email, name: user.name });
    } catch (error) {
      res.status(500).json({ message: "Failed to get user info" });
    }
  });

  // ============= PROTECTED ROUTES =============
  // All routes below require authentication
  app.use("/api/categories", authMiddleware);
  app.use("/api/keywords", authMiddleware);
  app.use("/api/payment-methods", authMiddleware);
  app.use("/api/transactions", authMiddleware);
  app.use("/api/upload", authMiddleware);
  app.use("/api/tags", authMiddleware);

  // ============= GLOBAL TAGS =============
  app.get("/api/tags", async (req: AuthRequest, res) => {
    try {
      const tags = await storage.getDistinctTags();
      res.json(tags);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch tags" });
    }
  });

  // ============= MAIN CATEGORIES =============
  app.get("/api/categories/main", async (req: AuthRequest, res) => {
    try {
      const categories = await storage.getMainCategories(req.userId!);
      res.json(categories);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch main categories" });
    }
  });

  app.post("/api/categories/main", async (req: AuthRequest, res) => {
    try {
      const { name } = req.body;
      if (!name) return res.status(400).json({ message: "Name is required" });
      const category = await storage.createMainCategory({ userId: req.userId!, name });
      res.status(201).json(category);
    } catch (error) {
      res.status(500).json({ message: "Failed to create main category" });
    }
  });

  app.delete("/api/categories/main/:id", async (req: AuthRequest, res) => {
    try {
      await storage.deleteMainCategory(parseInt(req.params.id), req.userId!);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete main category" });
    }
  });

  // ============= SUB CATEGORIES =============
  app.get("/api/categories/sub/all", async (req: AuthRequest, res) => {
    try {
      const categories = await storage.getSubCategories(req.userId!);
      res.json(categories);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch sub categories" });
    }
  });

  app.get("/api/categories/sub", async (req: AuthRequest, res) => {
    try {
      const mainCategoryId = parseInt(req.query.mainCategoryId as string);
      if (isNaN(mainCategoryId)) return res.status(400).json({ message: "mainCategoryId is required" });
      const categories = await storage.getSubCategoriesByMain(req.userId!, mainCategoryId);
      res.json(categories);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch sub categories" });
    }
  });

  app.post("/api/categories/sub", async (req: AuthRequest, res) => {
    try {
      const { mainCategoryId, name, standardTag } = req.body;
      if (!mainCategoryId || !name) return res.status(400).json({ message: "mainCategoryId and name are required" });
      const category = await storage.createSubCategory({
        userId: req.userId!,
        mainCategoryId,
        name,
        standardTag: standardTag || null,
      });
      res.status(201).json(category);
    } catch (error) {
      res.status(500).json({ message: "Failed to create sub category" });
    }
  });

  app.patch("/api/categories/sub/:id/tag", async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      const { standardTag } = req.body;
      const category = await storage.updateSubCategoryTag(id, req.userId!, standardTag ?? null);
      if (!category) return res.status(404).json({ message: "Sub category not found" });
      res.json(category);
    } catch (error) {
      res.status(500).json({ message: "Failed to update sub category tag" });
    }
  });

  app.delete("/api/categories/sub/:id", async (req: AuthRequest, res) => {
    try {
      await storage.deleteSubCategory(parseInt(req.params.id), req.userId!);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete sub category" });
    }
  });

  // ============= USER KEYWORDS =============
  app.get("/api/keywords/all", async (req: AuthRequest, res) => {
    try {
      const keywords = await storage.getUserKeywords(req.userId!);
      res.json(keywords);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch keywords" });
    }
  });

  app.post("/api/keywords", async (req: AuthRequest, res) => {
    try {
      const { keyword, subCategoryId, matchType, priority } = req.body;
      if (!keyword || !subCategoryId) return res.status(400).json({ message: "keyword and subCategoryId are required" });
      const newKeyword = await storage.createUserKeyword({
        userId: req.userId!,
        keyword,
        subCategoryId,
        matchType: matchType || "contains",
        priority: priority || 200,
      });
      res.status(201).json(newKeyword);
    } catch (error) {
      res.status(500).json({ message: "Failed to create keyword" });
    }
  });

  app.delete("/api/keywords/:id", async (req: AuthRequest, res) => {
    try {
      await storage.deleteUserKeyword(parseInt(req.params.id), req.userId!);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete keyword" });
    }
  });

  // ============= PAYMENT METHODS =============
  app.get("/api/payment-methods", async (req: AuthRequest, res) => {
    try {
      const methods = await storage.getPaymentMethods(req.userId!);
      res.json(methods);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch payment methods" });
    }
  });

  app.post("/api/payment-methods", async (req: AuthRequest, res) => {
    try {
      const { name } = req.body;
      if (!name) return res.status(400).json({ message: "Name is required" });
      const method = await storage.createPaymentMethod({ userId: req.userId!, name });
      res.status(201).json(method);
    } catch (error) {
      res.status(500).json({ message: "Failed to create payment method" });
    }
  });

  app.delete("/api/payment-methods/:id", async (req: AuthRequest, res) => {
    try {
      await storage.deletePaymentMethod(parseInt(req.params.id), req.userId!);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete payment method" });
    }
  });

  // ============= TRANSACTIONS =============
  app.get("/api/transactions", async (req: AuthRequest, res) => {
    try {
      const txns = await storage.getTransactions(req.userId!);
      res.json(txns);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch transactions" });
    }
  });

  app.patch("/api/transactions/:id", async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      const { mainCategoryId, subCategoryId, paymentMethodId, classificationSource, needsReview } = req.body;
      const transaction = await storage.updateTransaction(id, req.userId!, {
        mainCategoryId,
        subCategoryId,
        paymentMethodId,
        classificationSource,
        needsReview: needsReview ?? false,
      });
      if (!transaction) return res.status(404).json({ message: "Transaction not found" });
      res.json(transaction);
    } catch (error) {
      res.status(500).json({ message: "Failed to update transaction" });
    }
  });

  // ============= CONFIRM TRANSACTION =============
  app.post("/api/transactions/:id/confirm", async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id as string);
      const { keyword, subCategoryId } = req.body;
      if (!keyword || !subCategoryId) {
        return res.status(400).json({ message: "keyword and subCategoryId are required" });
      }
      const transaction = await storage.confirmTransaction(id, req.userId!, keyword, subCategoryId);
      if (!transaction) return res.status(404).json({ message: "Transaction not found" });
      res.json(transaction);
    } catch (error) {
      res.status(500).json({ message: "Failed to confirm transaction" });
    }
  });

  // ============= FILE UPLOAD (Multi-file) =============
  app.post("/api/upload", upload.array("files", 10), async (req: AuthRequest, res) => {
    try {
      const files = req.files as Express.Multer.File[] | undefined;
      if (!files || files.length === 0) return res.status(400).json({ message: "No files uploaded" });

      const sessionId = randomUUID();
      let allTransactionRecords: any[] = [];
      let allClassifications: any[] = [];

      for (const file of files) {
        const parsedTransactions = parseExcel(file.buffer);
        if (parsedTransactions.length === 0) continue;

        const paymentMethodName = extractPaymentMethod(file.originalname);
        const pm = await storage.findOrCreatePaymentMethod(req.userId!, paymentMethodName);

        const classifications = await classifyTransactions(parsedTransactions, req.userId!);

        const records = parsedTransactions.map((tx, i) => {
          const c = classifications[i];
          return {
            userId: req.userId!,
            date: tx.date,
            description: tx.description,
            amount: tx.amount,
            mainCategoryId: c.mainCategoryId,
            subCategoryId: c.subCategoryId,
            paymentMethodId: pm.id,
            classificationSource: c.source,
            aiConfidence: c.confidence,
            needsReview: c.needsReview,
            isConfirmed: c.source === "user_keyword",
            detectedTag: c.detectedTag,
            matchedPattern: c.matchedPattern,
            sessionId,
          };
        });

        allTransactionRecords.push(...records);
        allClassifications.push(...classifications);
      }

      if (allTransactionRecords.length === 0) {
        return res.status(400).json({ message: "No valid transactions found in the uploaded files." });
      }

      await storage.createManyTransactions(allTransactionRecords);

      const stats = {
        success: true,
        sessionId,
        totalTransactions: allTransactionRecords.length,
        filesProcessed: files.length,
        userKeywordMatched: allClassifications.filter((c: any) => c.source === "user_keyword").length,
        globalPatternMatched: allClassifications.filter((c: any) => c.source === "global_pattern").length,
        aiCategorized: allClassifications.filter((c: any) => c.source === "ai").length,
        conflicts: allClassifications.filter((c: any) => c.source === "conflict").length,
        uncategorized: allClassifications.filter((c: any) => !c.source).length,
      };

      res.json(stats);
    } catch (error) {
      console.error("Upload error:", error);
      res.status(500).json({ message: error instanceof Error ? error.message : "Failed to process files" });
    }
  });

  // ============= IMAGE IMPORT =============
  app.use("/api/import-categories", authMiddleware);
  app.post("/api/import-categories", upload.single("image"), async (req: AuthRequest, res) => {
    try {
      if (!req.file) return res.status(400).json({ message: "No image uploaded" });

      const base64Image = req.file.buffer.toString("base64");
      const mimeType = req.file.mimetype || "image/jpeg";

      const openai = new (await import("openai")).default({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{
          role: "system",
          content: `You are a category structure extractor. Analyze the budget/expense category grid in the image. Extract Main Categories and their Sub Categories. Return ONLY valid JSON, no markdown, no explanation.`
        }, {
          role: "user",
          content: [
            {
              type: "text",
              text: `Extract the category structure from this image. Include BOTH the main section labels (like 수입, 저축, 지출) AND the payment methods section (결제수단) if visible. Return JSON format:
{
  "main_categories": [
    { "name": "수입", "sub_categories": ["월급", "남편월급", ...] },
    { "name": "저축", "sub_categories": ["저축_투자", "청약통장", ...] },
    ...
  ],
  "payment_methods": ["생활비카드", "가족카드", ...]
}`
            },
            {
              type: "image_url",
              image_url: { url: `data:${mimeType};base64,${base64Image}` }
            }
          ]
        }],
        max_tokens: 4000,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) return res.status(500).json({ message: "Failed to parse image" });

      let parsed;
      try {
        const cleanContent = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
        parsed = JSON.parse(cleanContent);
      } catch {
        return res.status(500).json({ message: "Failed to parse AI response as JSON" });
      }

      if (!parsed.main_categories || !Array.isArray(parsed.main_categories)) {
        return res.status(500).json({ message: "Invalid category structure from image" });
      }

      const result = await storage.resetCategoriesWithPreservation(req.userId!, parsed);

      if (parsed.payment_methods && Array.isArray(parsed.payment_methods)) {
        for (const pmName of parsed.payment_methods) {
          if (pmName && typeof pmName === "string") {
            await storage.findOrCreatePaymentMethod(req.userId!, pmName.trim());
          }
        }
      }

      res.json({
        success: true,
        ...result,
        paymentMethods: parsed.payment_methods?.length || 0,
      });
    } catch (error) {
      console.error("Image import error:", error);
      res.status(500).json({ message: error instanceof Error ? error.message : "Failed to import categories from image" });
    }
  });

  return httpServer;
}

function extractPaymentMethod(filename: string): string {
  let name = filename;
  const lastDot = name.lastIndexOf(".");
  if (lastDot > 0) name = name.substring(0, lastDot);
  name = name.replace(/_\d{4}/g, "");
  name = name.replace(/\d{6}/g, "");
  name = name.replace(/[-_]/g, " ").trim();
  if (!name) name = filename;
  return name;
}

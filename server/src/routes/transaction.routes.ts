import { Router } from "express";
import { eq, desc } from "drizzle-orm";
import { db } from "../lib/db.js";
import { transaction, user, profile } from "../db/schema.js";
import { auth } from "../lib/auth.js";
import { toNodeHandler } from "better-auth/node";
import { logAudit, logSecurity } from "../lib/logger.js";

const router = Router();

// Middleware to ensure user is authenticated
const requireAuth = async (req: any, res: any, next: any) => {
  const session = await auth.api.getSession({
    headers: req.headers,
  });

  if (!session) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  req.user = session.user;
  next();
};

// GET /api/wallet/balance
router.get("/balance", requireAuth, async (req: any, res) => {
  try {
    const userProfile = await db.query.profile.findFirst({
      where: eq(profile.userId, req.user.id),
    });

    // If profile doesn't exist (should happen on registration ideally), return 0
    // But schema says profile is separate. Let's assume profile created on reg.
    // For now, fetch from profile.

    // Wait, profile is not imported. Let's import it.
    // Actually, user table doesn't have balance. Profile has balance.
    // Let's check schema again. `profile` has `balance`.

    // Correct logic:
    const userProfileData = await db.query.profile.findFirst({
      where: (profile, { eq }) => eq(profile.userId, req.user.id),
    });

    res.json({ balance: userProfileData?.balance || 0 });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch balance" });
  }
});

// POST /api/wallet/recharge
// This is a MOCK implementation. in real world, this would initiate a PG order.
router.post("/recharge", requireAuth, async (req: any, res) => {
  const { amount } = req.body;

  if (!amount || amount <= 0) {
    logSecurity("recharge_invalid_amount", {
      userId: req.user?.id,
      amount,
    });
    
    return res.status(400).json({ error: "Invalid amount" });
  }

  try {
    // 1. Create a transaction record
    const [newTransaction] = await db
      .insert(transaction)
      .values({
        userId: req.user.id,
        amount: amount,
        type: "credit_recharge",
        status: "success", // Mocking success immediately
        referenceId: `mock_${Date.now()}`,
      })
      .returning();

    // 2. Update user balance in profile
    // We need to upsert profile if it doesn't exist, or update if it does.
    // Drizzle doesn't have easier upsert in all drivers, but PG has.
    // For simplicity, let's assume profile exists or we create it.

    // Check if profile exists
    const existingProfile = await db.query.profile.findFirst({
      where: (profile, { eq }) => eq(profile.userId, req.user.id),
    });

    if (existingProfile) {
      await db
        .update(profile)
        .set({ balance: (existingProfile.balance || 0) + amount })
        .where(eq(profile.userId, req.user.id));
    } else {
      // Create profile? Usually created at signup or "become a companion".
      // For standard user, maybe they don't have a profile entry yet?
      // Schema: `profile` keys off `userId`. User table exists.
      // Let's create it with just balance.
      await db.insert(profile).values({
        userId: req.user.id,
        balance: amount,
      });
    }

    res.json({
      success: true,
      transaction: newTransaction,
      newBalance: (existingProfile?.balance || 0) + amount,
    });
    
    // Audit log for successful recharge
    logAudit("wallet_recharge", req.user.id, {
      transactionId: newTransaction.id,
      amount,
      newBalance: (existingProfile?.balance || 0) + amount,
      paymentMethod: "mock",
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Recharge failed" });
  }
});

// GET /api/wallet/transactions
router.get("/transactions", requireAuth, async (req: any, res) => {
  try {
    const transactions = await db.query.transaction.findMany({
      where: (transaction, { eq }) => eq(transaction.userId, req.user.id),
      orderBy: [desc(transaction.createdAt)],
      limit: 50,
    });
    res.json(transactions);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch transactions" });
  }
});

export default router;

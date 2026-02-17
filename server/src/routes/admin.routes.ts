import { Router } from "express";
import { eq, desc, and } from "drizzle-orm";
import { db } from "../lib/db.js";
import { user, profile } from "../db/schema.js";
import { auth } from "../lib/auth.js";
import { logger } from "../lib/logger.js";

const router = Router();

// Middleware to ensure user is admin
const requireAdmin = async (req: any, res: any, next: any) => {
  const session = await auth.api.getSession({
    headers: req.headers,
  });

  if (!session || session.user.role !== "admin") {
    return res.status(403).json({ error: "Forbidden: Admins only" });
  }

  req.user = session.user;
  next();
};

router.use(requireAdmin);

// GET /api/admin/verifications
// List users with verification_status = 'pending'
router.get("/verifications", async (req, res) => {
  try {
    const pendingProfiles = await db
      .select({
        userId: user.id,
        name: user.name,
        email: user.email,
        image: user.image,
        verificationStatus: profile.verificationStatus,
        dob: profile.dob,
        address: profile.address,
        createdAt: user.createdAt,
      })
      .from(profile)
      .innerJoin(user, eq(profile.userId, user.id))
      .where(eq(profile.verificationStatus, "pending"));

    res.json(pendingProfiles);
  } catch (error) {
    logger.error({ error }, "Failed to fetch verifications");
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// POST /api/admin/verify/:userId
// Approve or Reject
router.post("/verify/:userId", async (req, res) => {
  const { userId } = req.params;
  const { status, reason } = req.body; // status: 'approved' | 'rejected'

  if (!["approved", "rejected"].includes(status)) {
    return res.status(400).json({ error: "Invalid status" });
  }

  try {
    await db
      .update(profile)
      .set({
        verificationStatus: status,
        verified: status === "approved", // Set verified flag if approved
      })
      .where(eq(profile.userId, userId));

    // Optionally send email notification (mocked)
    logger.info({ userId, status }, "User verification status updated");

    res.json({ success: true });
  } catch (error) {
    logger.error({ error }, "Failed to update verification");
    res.status(500).json({ error: "Internal Server Error" });
  }
});

export default router;

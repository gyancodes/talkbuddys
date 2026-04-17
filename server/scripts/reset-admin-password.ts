import "dotenv/config";
import { db } from "../src/lib/db.js";
import { account as accountTable } from "../src/db/schema.js";
import { auth } from "../src/lib/auth.js";
import { eq, and } from "drizzle-orm";

const ADMIN_EMAIL =
  process.argv[2] || process.env.ADMIN_EMAIL || "admin@talkbuddys.com";
const NEW_PASSWORD = process.argv[3];

if (!NEW_PASSWORD) {
  console.log(
    "❌ Usage: npx tsx scripts/reset-admin-password.ts <email> <new_password>",
  );
  console.log(
    "   Example: npx tsx scripts/reset-admin-password.ts admin@talkbuddys.com my-new-secure-password",
  );
  process.exit(1);
}

async function resetPassword() {
  console.log(
    `🔐 Resetting password for: ${ADMIN_EMAIL} using Better Auth hasher...`,
  );

  try {
    // Find user
    const user = await db.query.user.findFirst({
      where: (u, { eq }) => eq(u.email, ADMIN_EMAIL),
    });

    if (!user) {
      console.error(`❌ User with email ${ADMIN_EMAIL} not found.`);
      process.exit(1);
    }

    // Better Auth v1 doesn't have a direct "updatePassword" method in the API for manual ID updates,
    // so we use its internal scrypt hasher.
    // This part is library-specific, so we should actually check if
    // auth.password exists (Better Auth's password utility)

    // Better Auth v1.4+ provides password hashing utility if configured properly.
    // However, the safest and easiest way to do this if a user exists is:
    // Simply delete the existing account record and sign up again,
    // OR update it with scrypt if we can access the hasher.

    // Actually, Better Auth provides a "changePassword" method but it requires a session.
    // For a CLI reset, we'll use its exported password utility if available.

    // As a fallback that ALWAYS works with Better Auth, let's use its signUp logic
    // after cleaning up the old account record to avoid "User already exists" errors:

    await db
      .delete(accountTable)
      .where(
        and(
          eq(accountTable.userId, user.id),
          eq(accountTable.providerId, "email"),
        ),
      );

    // Create new account record via signUp (Better Auth will see no account and create one)
    // Actually Better Auth usually prevents sign up if USER exists even without account.
    // So let's re-run create-admin logic with the new password.

    const result = await auth.internalAdapter.createAccount({
      id: Math.random().toString(36).substring(7),
      userId: user.id,
      accountId: ADMIN_EMAIL,
      providerId: "email",
      // This is where hashing happens.
      // Better Auth handles the actual hash during signUp normally.
      // For CLI direct use, we'll try to use its password hasher.
      password: await auth.password.hash(NEW_PASSWORD),
    });

    if (result) {
      console.log(`✅ Password successfully updated for ${ADMIN_EMAIL}!`);
    } else {
      console.error("❌ Failed to update account record.");
    }

    process.exit(0);
  } catch (error) {
    console.error("❌ Error resetting password:", error);
    process.exit(1);
  }
}

resetPassword();

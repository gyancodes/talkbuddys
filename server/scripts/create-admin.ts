import "dotenv/config";
import { auth } from "../src/lib/auth.js";
import { db } from "../src/lib/db.js";
import { user as userTable } from "../src/db/schema.js";
import { eq } from "drizzle-orm";

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@talkbuddys.com";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin12345";
const ADMIN_NAME = "System Admin";

async function createAdmin() {
  console.log(
    `🚀 Creating default admin user using Better Auth API: ${ADMIN_EMAIL}...`,
  );

  try {
    // Check if user already exists
    const existingUser = await db.query.user.findFirst({
      where: (user, { eq }) => eq(user.email, ADMIN_EMAIL),
    });

    if (existingUser) {
      console.log("⚠️  User already exists. Ensuring admin role...");
      await db
        .update(userTable)
        .set({ role: "admin" })
        .where(eq(userTable.id, existingUser.id));
      console.log(
        "✅ User updated to admin. (If password fails, use reset script)",
      );
      // We exit because Better Auth doesn't allow duplicate signups
      // Any password issues should be handled via reset-admin-password.ts
      process.exit(0);
    }

    // Create user via Better Auth API
    // This handles hashing, account creation, and profile creation (via hooks)
    const result = await auth.api.signUpEmail({
      body: {
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD,
        name: ADMIN_NAME,
        role: "admin", // Our custom field
      },
    });

    if (!result) {
      console.error("❌ Sign up failed. No result returned.");
      process.exit(1);
    }

    console.log(`✅ Admin user created successfully via Better Auth!`);
    console.log(`📧 Email: ${ADMIN_EMAIL}`);
    console.log(`🔑 Password: ${ADMIN_PASSWORD}`);
    console.log(`🛡️  Role: admin`);

    process.exit(0);
  } catch (error: any) {
    if (error?.message?.includes("User already exists")) {
      console.log(
        "⚠️  User exists on Better Auth level. Run reset script to change password.",
      );
      process.exit(0);
    }
    console.error("❌ Error creating admin user:", error);
    process.exit(1);
  }
}

createAdmin();

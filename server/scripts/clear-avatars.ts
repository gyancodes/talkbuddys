import "dotenv/config";
import { sql } from "drizzle-orm";
import { db } from "../src/lib/db.js";
import { profile } from "../src/db/schema.js";

/**
 * One-off migration: clear every `profile.avatar` value.
 *
 * Run with:
 *   cd server && npx tsx scripts/clear-avatars.ts
 *
 * After this, every user must re-upload their avatar. New uploads will go
 * to Cloudflare R2 (URL stored in DB) — never base64 in the DB again.
 */
async function clearAllAvatars() {
  console.log("Clearing all profile.avatar values…");

  const result = await db
    .update(profile)
    .set({ avatar: null, updatedAt: new Date() })
    .where(sql`${profile.avatar} IS NOT NULL`);

  // Drizzle's pg-core update returns a query result; rows-affected count
  // is exposed under different keys depending on driver. Log what we get.
  console.log("Done. Result:", result);
  console.log(
    "✅ All avatars cleared. Every user will be prompted to upload a new one on next login.",
  );
  process.exit(0);
}

clearAllAvatars().catch((error) => {
  console.error("❌ Failed to clear avatars:", error);
  process.exit(1);
});

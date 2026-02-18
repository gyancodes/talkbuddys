import { db } from "./src/lib/db";
import { user } from "./src/db/schema";
import { eq } from "drizzle-orm";
import readline from "readline";

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

rl.question(
  "Enter the email of the user to promote to ADMIN: ",
  async (email) => {
    if (!email) {
      console.error("Email is required");
      process.exit(1);
    }

    try {
      const result = await db
        .update(user)
        .set({ role: "admin" })
        .where(eq(user.email, email.trim()))
        .returning();

      if (result.length === 0) {
        console.error(`User with email ${email} not found.`);
      } else {
        console.log(`Successfully promoted ${email} to admin!`);
        console.log("Name:", result[0].name);
        console.log("Role:", result[0].role);
      }
    } catch (error) {
      console.error("Error updating user:", error);
    } finally {
      rl.close();
      process.exit(0);
    }
  },
);

import { Router, Request, Response } from "express";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const docsPath = join(__dirname, "..", "..", "..", "docs", "index.html");

const router = Router();

router.get("/", (_req: Request, res: Response) => {
  try {
    const content = readFileSync(docsPath, "utf-8");
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(content);
  } catch {
    res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Docs not found" } });
  }
});

export default router;

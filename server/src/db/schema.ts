/**
 * Backward-compatible re-export.
 *
 * The actual schema definitions now live under ./schema/ (modular files).
 * This file keeps every existing `import … from "../db/schema.js"` working.
 */
export * from "./schema/index.js";

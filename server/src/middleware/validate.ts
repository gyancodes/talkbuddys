import { Request, Response, NextFunction } from "express";
import { AnyZodObject, ZodError, ZodSchema } from "zod";
import { sendError } from "../lib/apiResponse.js";

type RequestSchemas = {
  body?: ZodSchema;
  query?: ZodSchema;
  params?: ZodSchema;
  headers?: ZodSchema;
};

function formatZodError(error: ZodError) {
  return error.errors.map((err) => ({
    field: err.path.join(".") || "request",
    message: err.message,
  }));
}

/**
 * Express middleware factory for Zod request body validation.
 * Returns 400 with structured error details if validation fails.
 */
export const validate = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const errors = formatZodError(result.error);
      sendError(res, 400, "Validation failed", "VALIDATION_ERROR", errors);
      return;
    }

    // Replace body with parsed (sanitized) data
    req.body = result.data;
    next();
  };
};

export const validateRequest = (schemas: RequestSchemas) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const targets = [
      ["body", schemas.body, req.body],
      ["query", schemas.query, req.query],
      ["params", schemas.params, req.params],
      ["headers", schemas.headers, req.headers],
    ] as const;

    for (const [target, schema, value] of targets) {
      if (!schema) continue;

      const result = schema.safeParse(value);
      if (!result.success) {
        const errors = formatZodError(result.error).map((error) => ({
          ...error,
          field: `${target}.${error.field}`,
        }));

        sendError(res, 400, "Validation failed", "VALIDATION_ERROR", errors);
        return;
      }

      if (target === "body") {
        req.body = result.data;
      } else if (target === "query") {
        req.query = result.data as Request["query"];
      } else if (target === "params") {
        req.params = result.data as Request["params"];
      }
    }

    next();
  };
};

export function strictObject<T extends AnyZodObject>(schema: T): T {
  return schema.strict() as T;
}

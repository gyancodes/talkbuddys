import { Request, Response, NextFunction } from "express";
import { ZodSchema, ZodError } from "zod";

/**
 * Express middleware factory for Zod request body validation.
 * Returns 400 with structured error details if validation fails.
 */
export const validate = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const errors = result.error.errors.map((err: ZodError["errors"][0]) => ({
        field: err.path.join("."),
        message: err.message,
      }));

      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: errors[0].message,
          details: errors,
        },
      });
      return;
    }

    // Replace body with parsed (sanitized) data
    req.body = result.data;
    next();
  };
};

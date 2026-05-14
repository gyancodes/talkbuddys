import { randomUUID } from "crypto";
import { Request, Response, NextFunction } from "express";

const SAFE_REQUEST_ID = /^[A-Za-z0-9._:-]{1,128}$/;

function getSafeRequestId(value: unknown): string {
  const requestId = Array.isArray(value) ? value[0] : value;
  if (typeof requestId === "string" && SAFE_REQUEST_ID.test(requestId)) {
    return requestId;
  }

  return randomUUID();
}

export const requestIdMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  const requestId = getSafeRequestId(req.headers["x-request-id"]);
  req.headers["x-request-id"] = requestId;
  res.setHeader("x-request-id", requestId);
  req.requestId = requestId;
  next();
};

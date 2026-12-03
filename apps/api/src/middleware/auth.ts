import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

export interface JwtUserPayload {
  id: string;
  email: string;
}

export interface AuthenticatedRequest extends Request {
  user?: JwtUserPayload;
}

export function getJwtSecret(): string {
  return process.env.JWT_SECRET || "dev-secret";
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";

  if (!token) {
    res.status(401).json({ error: "unauthorized" });
    return;
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as JwtUserPayload;
    req.user = { id: decoded.id, email: decoded.email };
    next();
  } catch {
    res.status(401).json({ error: "unauthorized" });
  }
}

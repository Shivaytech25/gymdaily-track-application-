import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";

import { verifyAccessToken } from "../services/authService";

export interface AuthenticatedRequest extends Request {
  userId?: string;
}

/**
 * Verifies the Bearer access token using authService.verifyAccessToken
 * (HS256 signature, issuer, audience, access token type, and valid ObjectId sub).
 */
export function authenticate(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";

  if (!token) {
    res.status(401).json({
      success: false,
      message: "Authentication token required",
    });
    return;
  }

  try {
    const payload = verifyAccessToken(token);

    if (!mongoose.isValidObjectId(payload.sub)) {
      res.status(401).json({
        success: false,
        message: "Invalid authentication token",
      });
      return;
    }

    req.userId = payload.sub;
    next();
  } catch (error) {
    if (error instanceof Error && error.message.includes("JWT_SECRET")) {
      res.status(500).json({
        success: false,
        message: "JWT_SECRET is not configured",
      });
      return;
    }

    res.status(401).json({
      success: false,
      message: "Invalid or expired authentication token",
    });
  }
}

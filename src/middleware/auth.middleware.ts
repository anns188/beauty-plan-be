import type { CookieOptions, RequestHandler, Response } from "express";
import { parse } from "cookie";
import jwt from "jsonwebtoken";
import { AuthError, getCustomer, requireVerified } from "../services/auth.service";

const production = process.env.NODE_ENV === "production";
export const frontendOrigin = process.env.FRONTEND_ORIGIN ?? "http://localhost:5173";
const secret = process.env.JWT_SECRET;
const lifetime = 60 * 60;
const cookieName = production ? "__Host-beautyplan" : "beautyplan";
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: production,
  sameSite: production ? "none" : "strict",
  path: "/",
};

export const protectAuth: RequestHandler = (request, response, next) => {
  response.set("Cache-Control", "no-store");
  if (!secret || Buffer.byteLength(secret) < 32 ||
      (production && !frontendOrigin.startsWith("https://"))) {
    throw new AuthError("Authentication is not configured", 503);
  }
  const origin = request.get("Origin");
  if ((origin && origin !== frontendOrigin) ||
      (request.method === "POST" && request.get("X-CSRF-Protection") !== "1")) {
    throw new AuthError("Request rejected by CSRF protection", 403);
  }
  next();
};

export function startSession(response: Response, id: string) {
  const token = jwt.sign({}, secret!, {
    subject: id, algorithm: "HS256", expiresIn: lifetime, issuer: "beautyplan",
  });
  response.cookie(cookieName, token, { ...cookieOptions, maxAge: lifetime * 1000 });
}

export function endSession(response: Response) {
  response.clearCookie(cookieName, cookieOptions);
}

export const requireCustomer: RequestHandler = async (request, response, next) => {
  const token = parse(request.headers.cookie ?? "")[cookieName];
  const unauthorized = new AuthError("Authentication required", 401);
  if (!token) throw unauthorized;
  let payload;
  try {
    payload = jwt.verify(token, secret!, { algorithms: ["HS256"], issuer: "beautyplan" });
  } catch {
    throw unauthorized;
  }
  if (typeof payload === "string" || !payload.sub || !payload.exp) throw unauthorized;
  const user = await getCustomer(payload.sub);
  if (!user || user.role !== "CUSTOMER") throw unauthorized;
  requireVerified(user);
  response.locals.user = user;
  next();
};

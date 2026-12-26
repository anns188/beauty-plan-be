import { Router, json, type ErrorRequestHandler } from "express";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import { loginController, logoutController, meController, registerController,
  resendVerificationController, verifyEmailController } from "../controllers/auth.controller";
import { frontendOrigin, protectAuth, requireCustomer } from "../middleware/auth.middleware";
import { AuthError } from "../services/auth.service";

export const authMiddleware = Router();
authMiddleware.use(cors({
  origin: frontendOrigin,
  credentials: true,
  methods: ["GET", "POST"],
  allowedHeaders: ["Content-Type", "X-CSRF-Protection"],
}));
authMiddleware.use(protectAuth);

function limit(requests: number) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: requests,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Too many requests. Please try again later." },
  });
}

authMiddleware.use(limit(300));
authMiddleware.use(["/register", "/login"], limit(10));
authMiddleware.use("/verify-email", limit(10));
authMiddleware.use("/resend-verification", limit(5));
authMiddleware.use(json({ limit: "8kb" }));

const router = Router();
router.post("/register", registerController);
router.post("/verify-email", verifyEmailController);
router.post("/resend-verification", resendVerificationController);
router.post("/login", loginController);
router.post("/logout", logoutController);
router.get("/me", requireCustomer, meController);

const handleError: ErrorRequestHandler = (error, request, response, _next) => {
  if (error instanceof AuthError) {
    response.status(error.statusCode).json({ error: error.message, code: error.code });
  } else if ([400, 413, 415].includes(error.status)) {
    response.status(error.status).json({ error: "Invalid request body" });
  } else {
    // Exception messages and Prisma metadata can contain credentials or query inputs.
    const type = ["PrismaClientKnownRequestError", "PrismaClientUnknownRequestError",
      "PrismaClientInitializationError", "PrismaClientValidationError", "DriverAdapterError",
      "JsonWebTokenError", "TypeError", "RangeError"].find(name => name === error.name);
    const code = error.code ?? error.errorCode ?? error.cause?.code;
    const knownCode = typeof code === "string" && (/^P\d{4}$/.test(code) ||
      ["ECONNREFUSED", "ECONNRESET", "ENOTFOUND", "EAI_AGAIN", "ETIMEDOUT",
        "CERT_HAS_EXPIRED", "SELF_SIGNED_CERT_IN_CHAIN", "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
        "28P01", "3D000", "42501", "42P01", "42703", "53300"].includes(code));
    console.error("[auth] Authentication failed", {
      route: request.route?.path ?? "middleware",
      type: type ?? "Unknown",
      code: knownCode ? code : undefined,
    });
    response.status(500).json({ error: "Authentication failed" });
  }
};
authMiddleware.use(handleError);
router.use(handleError);

export default router;

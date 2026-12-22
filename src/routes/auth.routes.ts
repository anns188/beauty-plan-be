import { Router, json, type ErrorRequestHandler } from "express";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import { loginController, logoutController, meController, registerController } from "../controllers/auth.controller";
import { frontendOrigin, protectAuth, requireCustomer } from "../middleware/auth.middleware";
import { AuthError } from "../services/auth.service";

const router = Router();
router.use(cors({
  origin: frontendOrigin,
  credentials: true,
  methods: ["GET", "POST"],
  allowedHeaders: ["Content-Type", "X-CSRF-Protection"],
}));
router.use(protectAuth);

function limit(requests: number) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: requests,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Too many requests. Please try again later." },
  });
}

router.use(limit(300));
router.use(["/register", "/login"], limit(10));
router.use(json({ limit: "8kb" }));
router.post("/register", registerController);
router.post("/login", loginController);
router.post("/logout", logoutController);
router.get("/me", requireCustomer, meController);

const handleError: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof AuthError) {
    response.status(error.statusCode).json({ error: error.message });
  } else if ([400, 413, 415].includes(error.status)) {
    response.status(error.status).json({ error: "Invalid request body" });
  } else {
    response.status(500).json({ error: "Authentication failed" });
  }
};
router.use(handleError);

export default router;

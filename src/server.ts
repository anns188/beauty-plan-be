import "dotenv/config";
import express from "express";
import authRouter, { authMiddleware } from "./routes/auth.routes";
import { frontendOrigin } from "./middleware/auth.middleware";
import appointmentsRouter from "./routes/appointments.routes";
import providersRouter from "./routes/providers.routes";
import cors from "cors";

const app = express();
const port = Number(process.env.PORT) || 3000;

if (process.env.RENDER === "true" && process.env.NODE_ENV !== "production") {
  throw new Error("NODE_ENV must be production on Render");
}
if (process.env.NODE_ENV === "production") {
  const database = URL.parse(process.env.DATABASE_URL ?? "");
  if (!database?.hostname || !["postgres:", "postgresql:"].includes(database.protocol)) {
    throw new Error("DATABASE_URL must be a PostgreSQL URL");
  }
  if (Buffer.byteLength(process.env.JWT_SECRET?.trim() ?? "") < 32) {
    throw new Error("JWT_SECRET must be at least 32 bytes");
  }
  const origin = URL.parse(frontendOrigin);
  if (origin?.protocol !== "https:" || origin.origin !== frontendOrigin) {
    throw new Error("FRONTEND_ORIGIN must be an HTTPS origin without a trailing slash");
  }
  if (!/^\d+$/.test(process.env.PORT ?? "") || Number(process.env.PORT) < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535");
  }
}

// Enable frontend communication
app.use("/api/auth", authMiddleware);
app.use(cors({
  origin: frontendOrigin,
  credentials: true,
}));

app.use(express.json());

app.get(["/health", "/api/health"], (_request, response) => {
  response.status(200).json({ status: "ok" });
});

app.use("/api/auth", authRouter);
app.use("/api/appointments", appointmentsRouter);
app.use("/api/providers", providersRouter);

app.listen(port, "0.0.0.0", () => {
  console.log(`BeautyPlan backend is listening on port ${port}`);
});

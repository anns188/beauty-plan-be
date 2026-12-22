import "dotenv/config";
import express from "express";
import authRouter from "./routes/auth.routes";
import appointmentsRouter from "./routes/appointments.routes";
import providersRouter from "./routes/providers.routes";
import cors from "cors";

const app = express();
const port = Number(process.env.PORT) || 3000;

app.use("/api/auth", authRouter);

// Enable frontend communication
app.use(cors({
  origin: "http://localhost:5173",
}));

app.use(express.json());

app.get(["/health", "/api/health"], (_request, response) => {
  response.status(200).json({ status: "ok" });
});

app.use("/api/appointments", appointmentsRouter);
app.use("/api/providers", providersRouter);

app.listen(port, () => {
  console.log(`BeautyPlan backend is listening on port ${port}`);
});

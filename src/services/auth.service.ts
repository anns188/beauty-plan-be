import bcrypt from "bcrypt";
import { createHash, randomBytes } from "node:crypto";
import { sendVerificationEmail } from "./email.service";
import { prisma } from "../lib/prisma";

export class AuthError extends Error {
  constructor(message: string, public readonly statusCode: number, public readonly code?: string) {
    super(message);
  }
}

const publicFields = {
  id: true,
  fullName: true,
  email: true,
  emailVerifiedAt: true,
  role: true,
  createdAt: true,
  updatedAt: true,
} as const;

const cost = 12;
const dummyHash = bcrypt.hash(randomBytes(32).toString("hex"), cost);

function validatedEmail(value: unknown) {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[a-z0-9_%+\-]+(?:\.[a-z0-9_%+\-]+)*@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email)) {
    throw new AuthError("Invalid email address", 400);
  }
  return email;
}

function credentials(body: unknown, registering: boolean) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AuthError("Expected a JSON object", 400);
  }
  const allowed = registering ? ["email", "password", "fullName"] : ["email", "password"];
  if (Object.keys(body).some((key) => !allowed.includes(key))) {
    throw new AuthError("Unexpected authentication fields", 400);
  }
  const input = body as Record<string, unknown>;
  const fullName = typeof input.fullName === "string" ? input.fullName.trim() : "";
  const password = input.password;
  if (registering && (!fullName || fullName.length > 100 || /[\x00-\x1f]/.test(fullName))) {
    throw new AuthError("Enter a full name of up to 100 characters", 400);
  }
  const email = validatedEmail(input.email);
  if (typeof password !== "string" || !password.trim() || password.length < 12 ||
      Buffer.byteLength(password) > 72 || password.includes("\0")) {
    throw new AuthError("Password must be at least 12 characters and at most 72 bytes", 400);
  }
  return { fullName, email, password };
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function newVerification() {
  const token = randomBytes(32).toString("hex");
  const createdAt = new Date();
  const expiresAt = new Date(createdAt.getTime() + 24 * 60 * 60 * 1000);
  return { token, data: { tokenHash: hashToken(token), createdAt, expiresAt } };
}

export async function register(body: unknown) {
  const { fullName, email, password } = credentials(body, true);
  const passwordHash = await bcrypt.hash(password, cost);
  try {
    const { token, data } = newVerification();
    await prisma.user.create({
      data: { fullName, email, passwordHash, verificationToken: { create: data } },
      select: { id: true },
    });
    const emailAccepted = await sendVerificationEmail(email, fullName, token);
    return { verificationRequired: true, emailAccepted };
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "P2002") {
      throw new AuthError("Email already registered", 409);
    }
    throw error;
  }
}

function singleField(body: unknown, key: string) {
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).length !== 1 || Object.keys(body)[0] !== key) {
    throw new AuthError("Invalid request body", 400);
  }
  return (body as Record<string, unknown>)[key];
}

export async function verifyEmail(body: unknown) {
  const token = singleField(body, "token");
  const invalid = new AuthError("Invalid or expired verification link", 400);
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) throw invalid;
  const tokenHash = hashToken(token);
  await prisma.$transaction(async (tx) => {
    const record = await tx.emailVerificationToken.findUnique({
      where: { tokenHash }, select: { userId: true },
    });
    if (!record) throw invalid;
    // Lock the user before touching the token, in the same order as resend.
    const updated = await tx.user.updateMany({
      where: { id: record.userId, emailVerifiedAt: null },
      data: { emailVerifiedAt: new Date() },
    });
    if (!updated.count) throw invalid;
    const consumed = await tx.emailVerificationToken.deleteMany({
      where: { tokenHash, userId: record.userId, expiresAt: { gt: new Date() } },
    });
    if (!consumed.count) throw invalid;
  });
}

export async function resendVerification(body: unknown) {
  const email = validatedEmail(singleField(body, "email"));
  const pending = await prisma.$transaction(async (tx) => {
    const [user] = await tx.$queryRaw<{ id: string; fullName: string }[]>
      `SELECT id, "fullName" FROM "User" WHERE email = ${email} AND "emailVerifiedAt" IS NULL FOR UPDATE`;
    if (!user) return;
    const where = { userId: user.id };
    const previous = await tx.emailVerificationToken.findUnique({ where, select: { createdAt: true } });
    if (previous && Date.now() - previous.createdAt.getTime() < 60_000) return;
    const { token, data } = newVerification();
    await tx.emailVerificationToken.upsert({ where, create: { ...where, ...data }, update: data });
    return { name: user.fullName, token };
  });
  // Keep provider latency out of the generic response.
  if (pending) void sendVerificationEmail(email, pending.name, pending.token);
}

export function requireVerified(user: { emailVerifiedAt: Date | null }) {
  if (!user.emailVerifiedAt) throw new AuthError("Verify your email before signing in", 403, "EMAIL_NOT_VERIFIED");
}

export async function login(body: unknown) {
  const { email, password } = credentials(body, false);
  const record = await prisma.user.findUnique({
    where: { email },
    select: { ...publicFields, passwordHash: true },
  });
  const matches = await bcrypt.compare(password, record?.passwordHash ?? await dummyHash);
  if (!record || !matches) throw new AuthError("Invalid email or password", 401);
  requireVerified(record);
  const { passwordHash, ...user } = record;
  return user;
}

export function getCustomer(id: string) {
  return prisma.user.findUnique({ where: { id }, select: publicFields });
}

import bcrypt from "bcrypt";
import { randomBytes } from "node:crypto";
import { prisma } from "../lib/prisma";

export class AuthError extends Error {
  constructor(message: string, public readonly statusCode: number) {
    super(message);
  }
}

const publicFields = {
  id: true,
  fullName: true,
  email: true,
  role: true,
  createdAt: true,
  updatedAt: true,
} as const;

const cost = 12;
const dummyHash = bcrypt.hash(randomBytes(32).toString("hex"), cost);

function credentials(body: unknown, registering: boolean) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AuthError("Expected a JSON object", 400);
  }
  const allowed = registering ? ["email", "password", "fullName"] : ["email", "password"];
  if (Object.keys(body).some((key) => !allowed.includes(key))) {
    throw new AuthError("Unexpected authentication fields", 400);
  }
  const input = body as Record<string, unknown>;
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const fullName = typeof input.fullName === "string" ? input.fullName.trim() : "";
  const password = input.password;
  if (registering && (!fullName || fullName.length > 100 || /[\x00-\x1f]/.test(fullName))) {
    throw new AuthError("Enter a full name of up to 100 characters", 400);
  }
  if (email.length > 254 || !/^[a-z0-9_%+\-]+(?:\.[a-z0-9_%+\-]+)*@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email)) {
    throw new AuthError("Invalid email address", 400);
  }
  if (typeof password !== "string" || !password.trim() || password.length < 12 ||
      Buffer.byteLength(password) > 72 || password.includes("\0")) {
    throw new AuthError("Password must be at least 12 characters and at most 72 bytes", 400);
  }
  return { fullName, email, password };
}

export async function register(body: unknown) {
  const { fullName, email, password } = credentials(body, true);
  const passwordHash = await bcrypt.hash(password, cost);
  try {
    return await prisma.user.create({
      data: { fullName, email, passwordHash },
      select: publicFields,
    });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "P2002") {
      throw new AuthError("Email already registered", 409);
    }
    throw error;
  }
}

export async function login(body: unknown) {
  const { email, password } = credentials(body, false);
  const record = await prisma.user.findUnique({
    where: { email },
    select: { ...publicFields, passwordHash: true },
  });
  const matches = await bcrypt.compare(password, record?.passwordHash ?? await dummyHash);
  if (!record || !matches) throw new AuthError("Invalid email or password", 401);
  const { passwordHash, ...user } = record;
  return user;
}

export function getCustomer(id: string) {
  return prisma.user.findUnique({ where: { id }, select: publicFields });
}

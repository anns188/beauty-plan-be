// node --import tsx --test tests/auth.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { once } = require("node:events");
const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
require("dotenv/config");
const { PrismaPg } = require("@prisma/adapter-pg");
const { PrismaClient } = require("../src/generated/prisma/client");

test("customer authentication", async (t) => {
  const schema = "auth_test_" + randomBytes(10).toString("hex");
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL }, { schema });
  const db = new PrismaClient({ adapter });
  const rollback = new Error("Rollback test schema");
  const origin = "https://frontend.example";
  const secret = randomBytes(32).toString("hex");
  process.env.JWT_SECRET = secret;
  process.env.FRONTEND_ORIGIN = origin;
  process.env.NODE_ENV = "production";
  try {
    await db.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('CREATE SCHEMA "' + schema + '"');
      await tx.$executeRawUnsafe('SET LOCAL search_path TO "' + schema + '"');
      const migration = readFileSync(
        __dirname + "/../prisma/migrations/20261222234000_customer_auth/migration.sql", "utf8",
      );
      for (const sql of migration.split(";").map((part) => part.trim())) {
        if (sql && sql !== "BEGIN" && sql !== "COMMIT") await tx.$executeRawUnsafe(sql);
      }
      const path = require.resolve("../src/lib/prisma");
      const previous = require.cache[path];
      require.cache[path] = { exports: { prisma: tx } };
      const app = express();
      app.use("/api/auth", require("../src/routes/auth.routes").default);
      const server = app.listen(0, "127.0.0.1");
      try {
        await once(server, "listening");
        const url = "http://127.0.0.1:" + server.address().port + "/api/auth/";
        const credentials = { email: "Ana@Example.com", password: "a long test passphrase" };
        const details = { ...credentials, fullName: " Ana Test " };
        async function call(endpoint, status, body, headers = {}) {
          const res = await fetch(url + endpoint, {
            method: endpoint === "me" ? "GET" : "POST",
            headers: { Origin: origin, "X-CSRF-Protection": "1", "Content-Type": "application/json", ...headers },
            body: JSON.stringify(body),
          });
          const text = await res.text();
          assert.equal(res.status, status, endpoint + " " + text);
          assert.doesNotMatch(text, /passwordHash|\$2[aby]\$|eyJ/);
          return { data: text && JSON.parse(text), cookie: res.headers.get("set-cookie"), headers: res.headers };
        }
        await t.test("blocks foreign origins and missing CSRF headers", async () => {
          await call("register", 403, details, { Origin: "https://other.example" });
          await call("login", 403, credentials, { "X-CSRF-Protection": "" });
          await call("logout", 403, undefined, { "X-CSRF-Protection": "" });
        });
        await t.test("validates inputs and rejects role overrides", async () => {
          await call("register", 400, { ...details, role: "OWNER" });
          await call("register", 400, { ...details, fullName: " " });
          await call("register", 400, { ...details, password: "é".repeat(37) });
          await call("login", 400, { ...credentials, email: "invalid" });
        });
        const result = await call("register", 201, details);
        const user = result.data.user;
        await t.test("registers a customer with bcrypt and credentialed CORS", async () => {
          assert.equal(user.role, "CUSTOMER");
          assert.equal(user.fullName, "Ana Test");
          assert.equal(user.email, "ana@example.com");
          const stored = await tx.user.findUniqueOrThrow({ where: { id: user.id } });
          assert.ok(await bcrypt.compare(credentials.password, stored.passwordHash));
          assert.equal(result.headers.get("access-control-allow-origin"), origin);
          assert.equal(result.headers.get("access-control-allow-credentials"), "true");
          for (const flag of ["HttpOnly", "Secure", "SameSite=Strict", "Max-Age=3600"]) {
            assert.ok(result.cookie.includes(flag));
          }
          assert.deepEqual((await call("me", 200, undefined, { Cookie: result.cookie.split(";")[0] })).data.user, user);
        });
        await t.test("rejects missing, invalid and expired cookies", async () => {
          await call("me", 401);
          await call("me", 401, undefined, { Cookie: "__Host-beautyplan=bad" });
          const expired = jwt.sign({}, secret, { subject: user.id, issuer: "beautyplan", expiresIn: -1 });
          await call("me", 401, undefined, { Cookie: "__Host-beautyplan=" + expired });
        });
        await t.test("login and logout", async () => {
          await call("login", 401, { ...credentials, password: "wrong password" });
          const login = await call("login", 200, credentials);
          assert.deepEqual(login.data.user, user);
          const headers = { Cookie: login.cookie.split(";")[0] };
          assert.deepEqual((await call("me", 200, undefined, headers)).data.user, user);
          const logout = await call("logout", 204, undefined, headers);
          assert.match(logout.cookie, /^__Host-beautyplan=;.*1970/);
          await call("me", 401);
        });
        await t.test("unique email constraint and IP throttling", async () => {
          await tx.$executeRawUnsafe("SAVEPOINT duplicate_email");
          await call("register", 409, { ...details, email: user.email });
          await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT duplicate_email");
          assert.equal(await tx.user.count(), 1);
          await call("login", 400, {});
          await call("login", 400, {});
          await call("login", 429, credentials);
        });
      } finally {
        server.close();
        if (previous) require.cache[path] = previous;
        else delete require.cache[path];
      }
      throw rollback;
    }, { timeout: 30000 });
  } catch (error) {
    if (error !== rollback) throw error;
  } finally {
    await db.$disconnect();
  }
});

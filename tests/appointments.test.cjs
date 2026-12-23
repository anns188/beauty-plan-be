// Run with node --import tsx --test tests/appointments.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const express = require("express");
const { prisma } = require("../src/lib/prisma");

test("appointment API", async (t) => {
  const rollback = new Error("Roll back test fixtures");
  const providerId = "test-" + randomUUID();
  const date = "2099-01-05"; // Monday
  const details = {
    providerId, service: "Haircut", appointmentDate: date,
    startTime: "10:00", customerName: "Test",
  };

  try {
    await prisma.$transaction(async (tx) => {
      await tx.provider.create({
        data: {
          id: providerId, name: "Test studio",
          services: { create: { name: "Haircut", durationMinutes: 60, price: 10 } },
          availableTimeSlots: {
            create: ["10:00", "10:30", "11:00", "23:30"].map((startTime) => ({
              dayOfWeek: "Monday", startTime,
            })),
          },
        },
      });

      // Route all requests through the same rollback-only PostgreSQL transaction.
      const module = require.cache[require.resolve("../src/lib/prisma")];
      const original = module.exports;
      let simulateConflict = false;
      module.exports = { prisma: {
        provider: tx.provider,
        appointment: tx.appointment,
        $transaction: async (work, options) => {
          assert.equal(options.isolationLevel, "Serializable");
          if (simulateConflict) throw { code: "P2034" };
          return work(tx);
        },
      } };

      const app = express();
      app.use(express.json());
      app.use("/appointments", require("../src/routes/appointments.routes").default);
      app.use("/providers", require("../src/routes/providers.routes").default);
      const server = app.listen(0, "127.0.0.1");
      try {
        await require("node:events").once(server, "listening");
        async function request(method, path, status, body) {
          const response = await fetch("http://127.0.0.1:" + server.address().port + path, {
            method, headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });
          const result = await response.json();
          assert.equal(response.status, status, JSON.stringify(result));
          if (status >= 400) assert.equal(typeof result.error, "string");
          return result;
        }
        const create = (time, status) =>
          request("POST", "/appointments", status, { ...details, startTime: time });
        const first = await create("10:00", 201);
        const path = "/appointments/" + first.id;
        assert.deepEqual(first, { ...details, id: first.id, endTime: "11:00", status: "confirmed" });

        await t.test("editing keeps the ID and excludes the same row", async () => {
          const edited = await request("PATCH", path, 200, { startTime: "10:30" });
          assert.deepEqual(edited, { ...first, startTime: "10:30", endTime: "11:30" });
          assert.equal(await tx.appointment.count({ where: { providerId } }), 1);
          await request("PATCH", path, 200, { startTime: "10:00" });
        });
        await t.test("rejects duplicates and overlaps but allows adjacent bookings", async () => {
          await create("10:00", 409);
          await create("10:30", 409);
          await create("11:00", 201);
          await request("PATCH", path, 409, { startTime: "10:30" });
          assert.deepEqual(await request("GET", path, 200), first);
        });
        await t.test("rejects past dates, unavailable starts and crossing midnight", async () => {
          const appointmentDate = "2000-01-03";
          await request("POST", "/appointments", 400, { ...details, appointmentDate });
          await request("PATCH", path, 400, { appointmentDate });
          await create("12:00", 409);
          await create("23:30", 400);
          const past = await request("GET",
            "/providers/" + providerId + "/availability?date=" + appointmentDate + "&service=Haircut", 200);
          assert.deepEqual(past.availableSlots, []);
        });
        await t.test("returns JSON errors for malformed and missing IDs", async () => {
          for (const method of ["GET", "PATCH", "DELETE"]) {
            const body = method === "PATCH" ? { customerName: "Test" } : undefined;
            await request(method, "/appointments/bad", 400, body);
            await request(method, "/appointments/" + randomUUID(), 404, body);
          }
        });
        await t.test("maps simulated serialization failure to 409", async () => {
          simulateConflict = true;
          try {
            const result = await request("PATCH", path, 409, { customerName: "Test" });
            assert.match(result.error, /Concurrent booking/);
          } finally {
            simulateConflict = false;
          }
        });
        await t.test("cancellation releases the slot and prevents further edits", async () => {
          const cancelled = await request("DELETE", path, 200);
          assert.deepEqual(cancelled, { ...first, status: "cancelled" });
          await request("PATCH", path, 409, { customerName: "Test" });
          await create("10:00", 201);
        });
      } finally {
        server.close();
        module.exports = original;
      }
      throw rollback;
    }, { isolationLevel: "Serializable", timeout: 30000 });
  } catch (error) {
    if (error !== rollback) throw error;
  } finally {
    await prisma.$disconnect();
  }
});

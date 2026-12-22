/* import { randomUUID } from "node:crypto";
import { appointments, type Appointment } from "../data/appointments";
import { getAllProviders } from "./providers.service";

export class AppointmentError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "AppointmentError";
  }
}

export interface AppointmentFilters {
  date?: string;
  providerId?: string;
}

export interface NewAppointment {
  providerId: string;
  service: string;
  appointmentDate: string;
  startTime: string;
  customerName: string;
}

const dayNames = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

function validateDate(date: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new AppointmentError("appointmentDate must use YYYY-MM-DD format", 400);
  }

  const parsedDate = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
    throw new AppointmentError("appointmentDate is not a valid calendar date", 400);
  }

  return parsedDate;
}

function validateTime(time: string): number {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    throw new AppointmentError("startTime must be a valid 24-hour time in HH:mm format", 400);
  }

  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function formatTime(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60).toString().padStart(2, "0");
  const minutes = (totalMinutes % 60).toString().padStart(2, "0");
  return `${hours}:${minutes}`;
}

export function listAppointments(filters: AppointmentFilters = {}): Appointment[] {
  if (filters.date) validateDate(filters.date);

  return appointments.filter((appointment) => {
    const matchesDate = !filters.date || appointment.appointmentDate === filters.date;
    const matchesProvider = !filters.providerId || appointment.providerId === filters.providerId;
    return matchesDate && matchesProvider;
  });
}

export function findAppointmentById(id: string): Appointment {
  const appointment = appointments.find((item) => item.id === id);
  if (!appointment) throw new AppointmentError("Appointment not found", 404);
  return appointment;
}

export function createAppointment(input: NewAppointment): Appointment {
  if (
    typeof input.providerId !== "string" ||
    typeof input.service !== "string" ||
    typeof input.appointmentDate !== "string" ||
    typeof input.startTime !== "string" ||
    typeof input.customerName !== "string"
  ) {
    throw new AppointmentError(
      "providerId, service, appointmentDate, startTime, and customerName must be strings",
      400,
    );
  }

  const providerId = input.providerId.trim();
  const serviceName = input.service.trim();
  const customerName = input.customerName.trim();

  if (!providerId || !serviceName || !customerName || !input.appointmentDate || !input.startTime) {
    throw new AppointmentError(
      "providerId, service, appointmentDate, startTime, and customerName are required",
      400,
    );
  }

  const appointmentDate = validateDate(input.appointmentDate);
  const startMinutes = validateTime(input.startTime);

  const provider = getAllProviders().find((item) => item.id === providerId);
  if (!provider) throw new AppointmentError("Provider not found", 404);

  const providerService = provider.services.find(
    (item) => item.name.toLowerCase() === serviceName.toLowerCase(),
  );
  if (!providerService) {
    throw new AppointmentError("The provider does not offer this service", 400);
  }

  const dayOfWeek = dayNames[appointmentDate.getUTCDay()];
  const isAvailableStart = provider.availableTimeSlots.some(
    (slot) => slot.dayOfWeek === dayOfWeek && slot.startTime === input.startTime,
  );
  if (!isAvailableStart) {
    throw new AppointmentError("Requested time is outside provider availability", 409);
  }

  const endMinutes = startMinutes + providerService.durationMinutes;
  if (endMinutes > 24 * 60) {
    throw new AppointmentError("The appointment cannot extend past midnight", 400);
  }

  const endTime = formatTime(endMinutes);
  const hasConflict = appointments.some((existing) => {
    if (
      existing.status !== "confirmed" ||
      existing.providerId !== providerId ||
      existing.appointmentDate !== input.appointmentDate
    ) {
      return false;
    }

    return startMinutes < validateTime(existing.endTime) && validateTime(existing.startTime) < endMinutes;
  });

  if (hasConflict) {
    throw new AppointmentError("This time overlaps another confirmed appointment", 409);
  }

  const appointment: Appointment = {
    id: randomUUID(),
    providerId,
    service: providerService.name,
    appointmentDate: input.appointmentDate,
    startTime: input.startTime,
    endTime,
    customerName,
    status: "confirmed",
  };

  appointments.push(appointment);
  return appointment;
}

export function cancelAppointment(id: string): Appointment {
  const appointment = findAppointmentById(id);
  appointment.status = "cancelled";
  return appointment;
}
 */

import { prisma } from "../lib/prisma";
import type { Appointment } from "../data/appointments";

export class AppointmentError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "AppointmentError";
  }
}

export interface AppointmentFilters {
  date?: string;
  providerId?: string;
}

export interface NewAppointment {
  providerId: string;
  service: string;
  appointmentDate: string;
  startTime: string;
  customerName: string;
}

const dayNames = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

function validateDate(date: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new AppointmentError(
      "appointmentDate must use YYYY-MM-DD format",
      400,
    );
  }

  const parsedDate = new Date(`${date}T00:00:00.000Z`);

  if (
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== date
  ) {
    throw new AppointmentError(
      "appointmentDate is not a valid calendar date",
      400,
    );
  }

  return parsedDate;
}

function validateTime(time: string): number {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    throw new AppointmentError(
      "startTime must be a valid 24-hour time in HH:mm format",
      400,
    );
  }

  const [hours, minutes] = time.split(":").map(Number);

  return hours * 60 + minutes;
}

function formatTime(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60)
    .toString()
    .padStart(2, "0");

  const minutes = (totalMinutes % 60)
    .toString()
    .padStart(2, "0");

  return `${hours}:${minutes}`;
}

function mapAppointment(appointment: {
  id: string;
  providerId: string;
  service: { name: string };
  appointmentDate: Date;
  startTime: string;
  endTime: string;
  customerName: string;
  status: "confirmed" | "cancelled";
}): Appointment {
  return {
    id: appointment.id,
    providerId: appointment.providerId,
    service: appointment.service.name,
    appointmentDate: appointment.appointmentDate
      .toISOString()
      .slice(0, 10),
    startTime: appointment.startTime,
    endTime: appointment.endTime,
    customerName: appointment.customerName,
    status: appointment.status,
  };
}

// GET ALL APPOINTMENTS

export async function listAppointments(
  filters: AppointmentFilters = {},
): Promise<Appointment[]> {
  const appointments = await prisma.appointment.findMany({
    where: {
      ...(filters.date && {
        appointmentDate: validateDate(filters.date),
      }),
      ...(filters.providerId && {
        providerId: filters.providerId,
      }),
    },
    include: {
      service: true,
    },
    orderBy: [
      { appointmentDate: "asc" },
      { startTime: "asc" },
    ],
  });

  return appointments.map(mapAppointment);
}

// GET APPOINTMENT BY ID

export async function findAppointmentById(
  id: string,
): Promise<Appointment> {
  const appointment = await prisma.appointment.findUnique({
    where: { id },
    include: {
      service: true,
    },
  });

  if (!appointment) {
    throw new AppointmentError("Appointment not found", 404);
  }

  return mapAppointment(appointment);
}

function validateAppointment(input: NewAppointment) {
  if (
    !input ||
    typeof input.providerId !== "string" ||
    typeof input.service !== "string" ||
    typeof input.appointmentDate !== "string" ||
    typeof input.startTime !== "string" ||
    typeof input.customerName !== "string"
  ) {
    throw new AppointmentError(
      "All appointment fields must be strings",
      400,
    );
  }

  const providerId = input.providerId.trim();
  const serviceName = input.service.trim();
  const customerName = input.customerName.trim();

  if (
    !providerId ||
    !serviceName ||
    !customerName ||
    !input.appointmentDate ||
    !input.startTime
  ) {
    throw new AppointmentError(
      "All appointment fields are required",
      400,
    );
  }

  const appointmentDate = validateDate(input.appointmentDate);
  const startMinutes = validateTime(input.startTime);

  return { providerId, serviceName, customerName, appointmentDate, startMinutes };
}

export async function createAppointment(
  input: NewAppointment,
): Promise<Appointment> {
  return saveAppointment(input);
}

export async function updateAppointment(
  id: string,
  changes: Partial<NewAppointment>,
): Promise<Appointment> {
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) {
    throw new AppointmentError("Invalid appointment ID", 400);
  }

  const fields = ["providerId", "service", "appointmentDate", "startTime", "customerName"];
  if (
    !changes ||
    typeof changes !== "object" ||
    Array.isArray(changes) ||
    !Object.keys(changes).length ||
    Object.keys(changes).some((key) => !fields.includes(key))
  ) {
    throw new AppointmentError("Invalid appointment fields", 400);
  }

  return saveAppointment(changes, id);
}

async function saveAppointment(
  changes: Partial<NewAppointment>,
  id?: string,
): Promise<Appointment> {
  try {
    return await prisma.$transaction(
      async (tx) => {
        let input: NewAppointment;
        if (id) {
          const current = await tx.appointment.findUnique({
            where: { id },
            include: { service: true },
          });
          if (!current) {
            throw new AppointmentError("Appointment not found", 404);
          }
          if (current.status === "cancelled") {
            throw new AppointmentError("Cannot edit a cancelled appointment", 409);
          }
          input = { ...mapAppointment(current), ...changes };
        } else {
          input = changes as NewAppointment;
        }

        const { providerId, serviceName, customerName, appointmentDate, startMinutes } =
          validateAppointment(input);

        const provider = await tx.provider.findUnique({
          where: { id: providerId },
          include: {
            services: true,
            availableTimeSlots: true,
          },
        });

        if (!provider) {
          throw new AppointmentError("Provider not found", 404);
        }

        const providerService = provider.services.find(
          (item) =>
            item.name.toLowerCase() === serviceName.toLowerCase(),
        );

        if (!providerService) {
          throw new AppointmentError(
            "The provider does not offer this service",
            400,
          );
        }

        const dayOfWeek = dayNames[appointmentDate.getUTCDay()];

        const isAvailableStart = provider.availableTimeSlots.some(
          (slot) =>
            slot.dayOfWeek === dayOfWeek &&
            slot.startTime === input.startTime,
        );

        if (!isAvailableStart) {
          throw new AppointmentError(
            "Requested time is outside provider availability",
            409,
          );
        }

        const endMinutes =
          startMinutes + providerService.durationMinutes;

        if (endMinutes > 24 * 60) {
          throw new AppointmentError(
            "The appointment cannot extend past midnight",
            400,
          );
        }

        const endTime = formatTime(endMinutes);

        const conflict = await tx.appointment.findFirst({
          where: {
            providerId,
            appointmentDate,
            status: "confirmed",
            ...(id && { id: { not: id } }),
            startTime: {
              lt: endTime,
            },
            endTime: {
              gt: input.startTime,
            },
          },
        });

        if (conflict) {
          throw new AppointmentError(
            "This time overlaps another confirmed appointment",
            409,
          );
        }

        const data = {
          providerId,
          serviceId: providerService.id,
          appointmentDate,
          startTime: input.startTime,
          endTime,
          customerName,
        };
        const include = { service: true } as const;
        const appointment = id
          ? await tx.appointment.update({ where: { id }, data, include })
          : await tx.appointment.create({ data, include });

        return mapAppointment(appointment);
      },
      {
        isolationLevel: "Serializable",
      },
    );
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2034"
    ) {
      throw new AppointmentError(
        "Concurrent booking conflict. Please try again.",
        409,
      );
    }

    throw error;
  }
}

// CANCEL APPOINTMENT

export async function cancelAppointment(
  id: string,
): Promise<Appointment> {
  await findAppointmentById(id);

  const appointment = await prisma.appointment.update({
    where: { id },
    data: {
      status: "cancelled",
    },
    include: {
      service: true,
    },
  });

  return mapAppointment(appointment);
}
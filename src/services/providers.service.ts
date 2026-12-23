import { prisma } from "../lib/prisma";

export async function getAllProviders() {
  const providers = await prisma.provider.findMany({
    include: {
      services: true,
      availableTimeSlots: true,
    },
  });

  return providers.map((provider) => ({
    id: provider.id,
    name: provider.name,
    services: provider.services.map((service) => ({
      name: service.name,
      price: service.price.toNumber(),
      currency: service.currency,
      durationMinutes: service.durationMinutes,
    })),
    availableTimeSlots: provider.availableTimeSlots.map((slot) => ({
      dayOfWeek: slot.dayOfWeek,
      startTime: slot.startTime,
    })),
  }));
}

const localClock = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Skopje",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function isPastStart(date: string, time: string): boolean {
  return `${date} ${time}` <= localClock.format(new Date());
}

function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export async function getProviderAvailability(
  providerId: string,
  date: string,
  serviceName: string
) {
  const appointmentDate = new Date(`${date}T00:00:00Z`);

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(appointmentDate.getTime()) ||
    appointmentDate.toISOString().slice(0, 10) !== date
  ) {
    throw new Error("Invalid date");
  }

  const provider = await prisma.provider.findUnique({
    where: { id: providerId },
    include: {
      services: true,
      availableTimeSlots: true,
    },
  });

  if (!provider) {
    throw new Error("Provider not found");
  }

  const service = provider.services.find(
    (item) => item.name === serviceName
  );

  if (!service) {
    throw new Error("Service not found");
  }

  const dayOfWeek = [
    "SUNDAY",
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
  ][appointmentDate.getUTCDay()];

  const slots = provider.availableTimeSlots.filter(
    (slot) => slot.dayOfWeek.toUpperCase() === dayOfWeek
  );

  const bookedAppointments = await prisma.appointment.findMany({
    where: {
      providerId,
      appointmentDate,
      status: "confirmed",
    },
  });

  const availableSlots = slots
    .filter((slot) => {
      const start = toMinutes(slot.startTime);
      const end = start + service.durationMinutes;

      if (service.durationMinutes <= 0 || end > 1440 || isPastStart(date, slot.startTime)) return false;

      return !bookedAppointments.some((appointment) => {
        const bookedStart = toMinutes(appointment.startTime);
        const bookedEnd = toMinutes(appointment.endTime);

        return start < bookedEnd && end > bookedStart;
      });
    })
    .map((slot) => slot.startTime)
    .sort();

  return {
    providerId,
    service: service.name,
    date,
    durationMinutes: service.durationMinutes,
    availableSlots,
  };
}

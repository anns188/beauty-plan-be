
import { prisma } from "../src/lib/prisma";
import { providers } from "../src/data/providers";

async function main() {
  for (const provider of providers) {
    await prisma.provider.upsert({
      where: {
        id: provider.id,
      },
      update: {
        name: provider.name,
      },
      create: {
        id: provider.id,
        name: provider.name,
      },
    });

    for (const service of provider.services) {
      await prisma.service.upsert({
        where: {
          providerId_name: {
            providerId: provider.id,
            name: service.name,
          },
        },
        update: {
          price: service.price,
          currency: service.currency,
          durationMinutes: service.durationMinutes,
        },
        create: {
          providerId: provider.id,
          ...service,
        },
      });
    }

    for (const slot of provider.availableTimeSlots) {
      await prisma.availableTimeSlot.upsert({
        where: {
          providerId_dayOfWeek_startTime: {
            providerId: provider.id,
            dayOfWeek: slot.dayOfWeek,
            startTime: slot.startTime,
          },
        },
        update: {},
        create: {
          providerId: provider.id,
          ...slot,
        },
      });
    }

    console.log(`Seeded: ${provider.name}`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

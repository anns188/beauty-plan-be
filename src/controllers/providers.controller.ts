import type { RequestHandler } from "express";
import {
  getAllProviders,
  getProviderAvailability,
} from "../services/providers.service";
export const listProviders: RequestHandler = async (_request, response) => {
  try {
    const allProviders = await getAllProviders();
    response.status(200).json(allProviders);
  } catch (error) {
    console.error(error);

    response.status(500).json({
      error: "Failed to fetch providers",
    });
  }
};

export const listProviderAvailability: RequestHandler<{
  providerId: string;
}> = async (request, response) => {
  try {
    const { providerId } = request.params;
    const { date, service } = request.query;

    if (
      typeof date !== "string" ||
      typeof service !== "string" ||
      !date.trim() ||
      !service.trim()
    ) {
      response.status(400).json({
        error: "Date and service are required",
      });
      return;
    }

    const availability = await getProviderAvailability(
      providerId,
      date,
      service
    );

    response.status(200).json(availability);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Invalid date") {
        response.status(400).json({
          error: error.message,
        });
        return;
      }

      if (
        error.message === "Provider not found" ||
        error.message === "Service not found"
      ) {
        response.status(404).json({
          error: error.message,
        });
        return;
      }
    }

    console.error(error);

    response.status(500).json({
      error: "Failed to fetch provider availability",
    });
  }
};

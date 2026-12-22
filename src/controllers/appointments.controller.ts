import type { RequestHandler } from "express";
import {
  AppointmentError,
  cancelAppointment,
  createAppointment,
  findAppointmentById,
  listAppointments,
  updateAppointment,
} from "../services/appointments.service";

function sendError(
  error: unknown,
  response: Parameters<RequestHandler>[1],
): void {
  if (error instanceof AppointmentError) {
    response.status(error.statusCode).json({
      error: error.message,
    });
    return;
  }

  console.error(error);

  response.status(500).json({
    error: "An unexpected error occurred",
  });
}

// GET ALL APPOINTMENTS

export const listAppointmentsController: RequestHandler =
  async (request, response) => {
    try {
      const date = request.query.date;
      const providerId = request.query.providerId;

      if (
        (date !== undefined && typeof date !== "string") ||
        (providerId !== undefined && typeof providerId !== "string")
      ) {
        response.status(400).json({
          error: "date and providerId filters must be single values",
        });
        return;
      }

      const appointments = await listAppointments({
        date,
        providerId,
      });

      response.status(200).json(appointments);
    } catch (error) {
      sendError(error, response);
    }
  };

// GET APPOINTMENT BY ID

export const getAppointmentController: RequestHandler<{
  id: string;
}> = async (request, response) => {
  try {
    const appointment = await findAppointmentById(
      request.params.id,
    );

    response.status(200).json(appointment);
  } catch (error) {
    sendError(error, response);
  }
};

// CREATE APPOINTMENT

export const createAppointmentController: RequestHandler =
  async (request, response) => {
    try {
      const appointment = await createAppointment(
        request.body ?? {},
      );

      response.status(201).json(appointment);
    } catch (error) {
      sendError(error, response);
    }
  };

// UPDATE APPOINTMENT

export const updateAppointmentController: RequestHandler<{
  id: string;
}> = async (request, response) => {
  try {
    const appointment = await updateAppointment(
      request.params.id,
      request.body,
    );

    response.status(200).json(appointment);
  } catch (error) {
    sendError(error, response);
  }
};

// CANCEL APPOINTMENT

export const cancelAppointmentController: RequestHandler<{
  id: string;
}> = async (request, response) => {
  try {
    const appointment = await cancelAppointment(
      request.params.id,
    );

    response.status(200).json(appointment);
  } catch (error) {
    sendError(error, response);
  }
};
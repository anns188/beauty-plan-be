import type { RequestHandler } from "express";
import { startSession, endSession } from "../middleware/auth.middleware";
import { login, register } from "../services/auth.service";

export const registerController: RequestHandler = async (request, response) => {
  const user = await register(request.body);
  startSession(response, user.id);
  response.status(201).json({ user });
};

export const loginController: RequestHandler = async (request, response) => {
  const user = await login(request.body);
  startSession(response, user.id);
  response.json({ user });
};

export const logoutController: RequestHandler = (_request, response) => {
  endSession(response);
  response.status(204).end();
};

export const meController: RequestHandler = (_request, response) => {
  response.json({ user: response.locals.user });
};

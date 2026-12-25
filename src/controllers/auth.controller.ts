import type { RequestHandler } from "express";
import { startSession, endSession } from "../middleware/auth.middleware";
import { login, register, resendVerification, verifyEmail } from "../services/auth.service";

export const registerController: RequestHandler = async (request, response) => {
  response.status(201).json(await register(request.body));
};

export const verifyEmailController: RequestHandler = async (request, response) => {
  await verifyEmail(request.body);
  response.json({ verified: true });
};

export const resendVerificationController: RequestHandler = async (request, response) => {
  await resendVerification(request.body);
  response.status(202).json({ message: "If eligible, you will receive a verification email." });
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

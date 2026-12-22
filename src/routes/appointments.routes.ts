import { Router } from "express";
import {
  cancelAppointmentController,
  createAppointmentController,
  getAppointmentController,
  listAppointmentsController,
  updateAppointmentController,
} from "../controllers/appointments.controller";

const router = Router();

router.get("/", listAppointmentsController);
router.get("/:id", getAppointmentController);
router.post("/", createAppointmentController);
router.patch("/:id", updateAppointmentController);
router.delete("/:id", cancelAppointmentController);

export default router;

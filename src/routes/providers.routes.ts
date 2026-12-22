import { Router } from "express";
import { listProviderAvailability, listProviders } from "../controllers/providers.controller";

const router = Router();

router.get("/", listProviders);
router.get("/:providerId/availability", listProviderAvailability);

export default router;

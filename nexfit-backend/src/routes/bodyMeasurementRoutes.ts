import { Router } from "express";

import {
  createMeasurement,
  getMeasurements,
  getLatestMeasurement,
  updateMeasurement,
  deleteMeasurement,
} from "../controllers/bodyMeasurementController";
import { authenticate } from "../middleware/authenticate";

const router = Router();

router.post("/", authenticate, createMeasurement);
router.get("/", authenticate, getMeasurements);
router.get("/latest", authenticate, getLatestMeasurement);
router.patch("/:id", authenticate, updateMeasurement);
router.delete("/:id", authenticate, deleteMeasurement);

export default router;

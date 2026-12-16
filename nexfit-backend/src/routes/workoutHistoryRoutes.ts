import { Router } from "express";

import {
  getWorkoutCalendar,
  getWorkoutsByDate,
  getWorkoutHistory,
} from "../controllers/workoutHistoryController";
import { authenticate } from "../middleware/authenticate";

const router = Router();

router.get("/", authenticate, getWorkoutHistory);
router.get("/calendar", authenticate, getWorkoutCalendar);
router.get("/date/:date", authenticate, getWorkoutsByDate);

export default router;

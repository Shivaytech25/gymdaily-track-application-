import { Router } from "express";

import {
  getAchievementDashboard,
  getAchievements,
  getWorkoutStats,
} from "../controllers/achievementController";
import { authenticate } from "../middleware/authenticate";

const router = Router();

router.get("/", authenticate, getAchievements);
router.get("/dashboard", authenticate, getAchievementDashboard);
router.get("/stats", authenticate, getWorkoutStats);

export default router;

import { Router } from "express";

import {
  createWorkoutSession,
  getWorkoutSessions,
  getWorkoutSessionsByDate,
  updateWorkoutSession,
  deleteWorkoutSession,
  startWorkoutSession,
  completeExercise,
  completeSession,
} from "../controllers/workoutSessionController";
import {
  getCustomExercises,
  createCustomExercise,
  updateCustomExercise,
  deleteCustomExercise,
} from "../controllers/customExerciseController";
import { authenticate } from "../middleware/authenticate";

const router = Router();

router.post("/", authenticate, createWorkoutSession);
router.post("/start", authenticate, startWorkoutSession);
router.post("/complete-exercise", authenticate, completeExercise);
router.post("/complete-session", authenticate, completeSession);
router.get("/", authenticate, getWorkoutSessions);
router.get("/date/:date", authenticate, getWorkoutSessionsByDate);

router.get("/custom-exercises", authenticate, getCustomExercises);
router.post("/custom-exercises", authenticate, createCustomExercise);
router.put("/custom-exercises/:id", authenticate, updateCustomExercise);
router.patch("/custom-exercises/:id", authenticate, updateCustomExercise);
router.delete("/custom-exercises/:id", authenticate, deleteCustomExercise);

router.patch("/:id", authenticate, updateWorkoutSession);
router.delete("/:id", authenticate, deleteWorkoutSession);

export default router;

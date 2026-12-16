
import { Router, Response } from "express";
import WorkoutPlan from "../models/WorkoutPlan";
import {
  completeExercise,
  completeSession,
  startWorkoutSession,
} from "../controllers/workoutSessionController";
import { getWorkoutHistory } from "../controllers/workoutHistoryController";
import {
  getCustomExercises,
  createCustomExercise,
  updateCustomExercise,
  deleteCustomExercise,
} from "../controllers/customExerciseController";
import { authenticate, type AuthenticatedRequest } from "../middleware/authenticate";

const router = Router();

// GET /api/workouts/me
router.get("/me", authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workout = await WorkoutPlan.findOne({ userId: req.userId });

    return res.status(200).json({
      success: true,
      workout,
    });
  } catch (error) {
    console.error("Get workout error:", error);
    return res.status(500).json({ message: "Failed to retrieve workout" });
  }
});

// POST /api/workouts
router.post("/", authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { preferences, plan, completedExercises } = req.body;

    if (
      !preferences ||
      !Array.isArray(plan) ||
      typeof preferences.goal !== "string" ||
      typeof preferences.level !== "string" ||
      typeof preferences.location !== "string" ||
      typeof preferences.mode !== "string" ||
      !Number.isInteger(preferences.daysPerWeek) ||
      !Number.isFinite(preferences.duration) ||
      preferences.daysPerWeek < 1 ||
      preferences.daysPerWeek > 7 ||
      preferences.duration < 10 ||
      preferences.duration > 180
    ) {
      return res.status(400).json({
        message: "Valid preferences and workout plan are required",
      });
    }

    const existing = await WorkoutPlan.findOne({ userId: req.userId });
    const setFields: Record<string, unknown> = {
      preferences,
      plan,
    };

    if (Array.isArray(completedExercises) && completedExercises.length > 0) {
      setFields.completedExercises = completedExercises;
    } else if (existing?.completedExercises && existing.completedExercises.length > 0) {
      setFields.completedExercises = existing.completedExercises;
    } else if (Array.isArray(completedExercises)) {
      setFields.completedExercises = completedExercises;
    }

    const updateOps: Record<string, unknown> = {
      $set: setFields,
    };

    if (
      existing?.preferences &&
      JSON.stringify(existing.preferences) !== JSON.stringify(preferences)
    ) {
      updateOps.$push = {
        preferenceHistory: {
          preferences: existing.preferences,
          effectiveDate: new Date(),
          createdAt: new Date(),
        },
      };
    }

    const workout = await WorkoutPlan.findOneAndUpdate(
      { userId: req.userId },
      updateOps,
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );

    return res.status(200).json({
      success: true,
      message: "Workout plan saved successfully",
      workout,
    });
  } catch (error) {
    console.error("Save workout error:", error);
    return res.status(500).json({ message: "Failed to save workout plan" });
  }
});

// PATCH /api/workouts/completed
router.patch(
  "/completed",
  authenticate,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { completedExercises } = req.body;

      if (
        !Array.isArray(completedExercises) ||
        !completedExercises.every((item) => typeof item === "string")
      ) {
        return res.status(400).json({
          message: "completedExercises must be an array of strings",
        });
      }

      const workout = await WorkoutPlan.findOneAndUpdate(
        { userId: req.userId },
        { $set: { completedExercises } },
        { new: true, runValidators: true }
      );

      if (!workout) {
        return res.status(404).json({
          message: "Create a workout plan before updating progress",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Workout progress updated",
        workout,
      });
    } catch (error) {
      console.error("Update workout progress error:", error);
      return res.status(500).json({
        message: "Failed to update workout progress",
      });
    }
  }
);

router.post("/start", authenticate, startWorkoutSession);
router.post("/complete-exercise", authenticate, completeExercise);
router.post("/complete-session", authenticate, completeSession);
router.get("/history", authenticate, getWorkoutHistory);

router.get("/custom-exercises", authenticate, getCustomExercises);
router.post("/custom-exercises", authenticate, createCustomExercise);
router.put("/custom-exercises/:id", authenticate, updateCustomExercise);
router.patch("/custom-exercises/:id", authenticate, updateCustomExercise);
router.delete("/custom-exercises/:id", authenticate, deleteCustomExercise);

export default router;

import { Request, Response } from "express";
import mongoose from "mongoose";
import CustomExercise from "../models/CustomExercise";

interface AuthRequest extends Request {
  userId?: string;
}

const getUserId = (req: AuthRequest): string | null => {
  const id = req.userId;
  if (!id || typeof id !== "string" || !mongoose.isValidObjectId(id)) {
    return null;
  }
  return id;
};

// GET /api/workouts/custom-exercises
export const getCustomExercises = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const exercises = await CustomExercise.find({ userId })
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      data: exercises,
      exercises,
    });
  } catch (error) {
    console.error("Get custom exercises error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve custom exercises",
    });
  }
};

// POST /api/workouts/custom-exercises
export const createCustomExercise = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const { name, muscle, category, sets, reps, durationSeconds, equipment, notes } = req.body;

    if (!name || typeof name !== "string" || name.trim().length < 2) {
      res.status(400).json({
        success: false,
        message: "Exercise name must be at least 2 characters",
      });
      return;
    }

    const parsedSets = sets !== undefined && sets !== null && sets !== "" ? Number(sets) : 3;
    const parsedReps = reps !== undefined && reps !== null && reps !== "" ? Number(reps) : 10;

    if (!Number.isInteger(parsedSets) || parsedSets < 1 || parsedSets > 50) {
      res.status(400).json({
        success: false,
        message: "Sets must be an integer between 1 and 50",
      });
      return;
    }

    if (!Number.isInteger(parsedReps) || parsedReps < 1 || parsedReps > 200) {
      res.status(400).json({
        success: false,
        message: "Reps must be an integer between 1 and 200",
      });
      return;
    }

    let parsedDuration: number | undefined;
    if (durationSeconds !== undefined && durationSeconds !== null && durationSeconds !== "") {
      const dur = Number(durationSeconds);
      if (!Number.isFinite(dur) || dur < 0) {
        res.status(400).json({
          success: false,
          message: "durationSeconds must be a non-negative number",
        });
        return;
      }
      parsedDuration = dur;
    }

    const resolvedMuscle =
      typeof muscle === "string" && muscle.trim() ? muscle.trim() : "Full Body";
    const resolvedCategory =
      typeof category === "string" && category.trim() ? category.trim() : resolvedMuscle;

    const customExercise = await CustomExercise.create({
      userId,
      name: name.trim(),
      muscle: resolvedMuscle,
      category: resolvedCategory,
      sets: parsedSets,
      reps: parsedReps,
      ...(parsedDuration !== undefined ? { durationSeconds: parsedDuration } : {}),
      equipment:
        Array.isArray(equipment) && equipment.every((item) => typeof item === "string") && equipment.length > 0
          ? equipment
          : ["Custom"],
      isCustom: true,
      ...(typeof notes === "string" && notes.trim() ? { notes: notes.trim() } : {}),
    });

    res.status(201).json({
      success: true,
      message: "Custom exercise created successfully",
      exercise: customExercise,
      data: customExercise,
    });
  } catch (error) {
    console.error("Create custom exercise error:", error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Failed to create custom exercise",
    });
  }
};

// PUT or PATCH /api/workouts/custom-exercises/:id
export const updateCustomExercise = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const { id } = req.params;
    if (typeof id !== "string" || !mongoose.isValidObjectId(id)) {
      res.status(400).json({ success: false, message: "Valid exercise ID required" });
      return;
    }

    const exercise = await CustomExercise.findOne({ _id: id, userId });
    if (!exercise) {
      res.status(404).json({
        success: false,
        message: "Custom exercise not found or unauthorized",
      });
      return;
    }

    const { name, muscle, category, sets, reps, durationSeconds, equipment, notes } = req.body;

    if (name !== undefined) {
      if (typeof name !== "string" || name.trim().length < 2) {
        res.status(400).json({ success: false, message: "Exercise name must be at least 2 characters" });
        return;
      }
      exercise.name = name.trim();
    }

    if (muscle !== undefined && typeof muscle === "string" && muscle.trim()) {
      exercise.muscle = muscle.trim();
    }

    if (category !== undefined && typeof category === "string" && category.trim()) {
      exercise.category = category.trim();
    }

    if (sets !== undefined) {
      const parsedSets = Number(sets);
      if (!Number.isInteger(parsedSets) || parsedSets < 1 || parsedSets > 50) {
        res.status(400).json({ success: false, message: "Sets must be an integer between 1 and 50" });
        return;
      }
      exercise.sets = parsedSets;
    }

    if (reps !== undefined) {
      const parsedReps = Number(reps);
      if (!Number.isInteger(parsedReps) || parsedReps < 1 || parsedReps > 200) {
        res.status(400).json({ success: false, message: "Reps must be an integer between 1 and 200" });
        return;
      }
      exercise.reps = parsedReps;
    }

    if (durationSeconds !== undefined && durationSeconds !== null && durationSeconds !== "") {
      const dur = Number(durationSeconds);
      if (!Number.isFinite(dur) || dur < 0) {
        res.status(400).json({ success: false, message: "durationSeconds must be a non-negative number" });
        return;
      }
      exercise.durationSeconds = dur;
    }

    if (
      equipment !== undefined &&
      Array.isArray(equipment) &&
      equipment.every((item) => typeof item === "string")
    ) {
      exercise.equipment = equipment;
    }

    if (notes !== undefined && typeof notes === "string") {
      exercise.notes = notes.trim();
    }

    await exercise.save();

    res.status(200).json({
      success: true,
      message: "Custom exercise updated successfully",
      exercise,
      data: exercise,
    });
  } catch (error) {
    console.error("Update custom exercise error:", error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Failed to update custom exercise",
    });
  }
};

// DELETE /api/workouts/custom-exercises/:id
export const deleteCustomExercise = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const { id } = req.params;
    if (typeof id !== "string" || !mongoose.isValidObjectId(id)) {
      res.status(400).json({ success: false, message: "Valid exercise ID required" });
      return;
    }

    const exercise = await CustomExercise.findOneAndDelete({ _id: id, userId });

    if (!exercise) {
      res.status(404).json({
        success: false,
        message: "Custom exercise not found or unauthorized",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Custom exercise deleted successfully. Historical workout records are preserved.",
    });
  } catch (error) {
    console.error("Delete custom exercise error:", error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Failed to delete custom exercise",
    });
  }
};

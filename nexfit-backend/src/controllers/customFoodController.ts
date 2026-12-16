import { Request, Response } from "express";
import mongoose from "mongoose";
import CustomFood from "../models/CustomFood";
import User from "../models/User";
import NutritionLog from "../models/NutritionLog";

interface AuthRequest extends Request {
  userId?: string;
}

const getUserId = (req: AuthRequest): string | null => {
  const id = req.userId;
  return id && typeof id === "string" && mongoose.isValidObjectId(id) ? id : null;
};

// GET /api/nutrition/custom-foods
export const getCustomFoods = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const foods = await CustomFood.find({ userId })
      .sort({ name: 1 })
      .lean();

    res.status(200).json({
      success: true,
      data: foods,
      foods,
    });
  } catch (error) {
    console.error("Get custom foods error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve custom foods",
    });
  }
};

// POST /api/nutrition/custom-foods
export const createCustomFood = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const { name, calories, protein, carbs, fats, fiber, servingSize, servingUnit } = req.body;

    if (!name || typeof name !== "string" || name.trim().length < 2) {
      res.status(400).json({
        success: false,
        message: "Food name must be at least 2 characters",
      });
      return;
    }

    const parsedCalories = Number(calories);
    const parsedProtein = Number(protein ?? 0);
    const parsedCarbs = Number(carbs ?? 0);
    const parsedFats = Number(fats ?? 0);
    const parsedFiber = Number(fiber ?? 0);
    const parsedServingSize = servingSize !== undefined ? Number(servingSize) : 1;

    if (!Number.isFinite(parsedCalories) || parsedCalories < 0 || parsedCalories > 10000) {
      res.status(400).json({
        success: false,
        message: "Calories must be a valid non-negative number (0 - 10000)",
      });
      return;
    }

    if ([parsedProtein, parsedCarbs, parsedFats, parsedFiber].some((n) => !Number.isFinite(n) || n < 0)) {
      res.status(400).json({
        success: false,
        message: "Macros must be valid non-negative numbers",
      });
      return;
    }

    if (!Number.isFinite(parsedServingSize) || parsedServingSize <= 0) {
      res.status(400).json({
        success: false,
        message: "Serving size must be greater than 0",
      });
      return;
    }

    const food = await CustomFood.create({
      userId,
      name: name.trim(),
      calories: parsedCalories,
      protein: parsedProtein,
      carbs: parsedCarbs,
      fats: parsedFats,
      fiber: parsedFiber,
      servingSize: parsedServingSize,
      servingUnit: typeof servingUnit === "string" && servingUnit.trim() ? servingUnit.trim() : "serving",
      isCustom: true,
    });

    res.status(201).json({
      success: true,
      message: "Custom food created successfully",
      food,
      data: food,
    });
  } catch (error) {
    console.error("Create custom food error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create custom food",
    });
  }
};

// PUT or PATCH /api/nutrition/custom-foods/:id
export const updateCustomFood = async (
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
      res.status(400).json({ success: false, message: "Valid food ID required" });
      return;
    }

    const food = await CustomFood.findOne({ _id: id, userId });
    if (!food) {
      res.status(404).json({
        success: false,
        message: "Custom food not found or unauthorized",
      });
      return;
    }

    const { name, calories, protein, carbs, fats, fiber, servingSize, servingUnit } = req.body;

    if (name !== undefined) {
      if (typeof name !== "string" || name.trim().length < 2) {
        res.status(400).json({ success: false, message: "Food name must be at least 2 characters" });
        return;
      }
      food.name = name.trim();
    }

    if (calories !== undefined) {
      const c = Number(calories);
      if (!Number.isFinite(c) || c < 0 || c > 10000) {
        res.status(400).json({ success: false, message: "Calories must be non-negative (0 - 10000)" });
        return;
      }
      food.calories = c;
    }

    if (protein !== undefined) {
      const p = Number(protein);
      if (!Number.isFinite(p) || p < 0) {
        res.status(400).json({ success: false, message: "Protein must be non-negative" });
        return;
      }
      food.protein = p;
    }

    if (carbs !== undefined) {
      const c = Number(carbs);
      if (!Number.isFinite(c) || c < 0) {
        res.status(400).json({ success: false, message: "Carbs must be non-negative" });
        return;
      }
      food.carbs = c;
    }

    if (fats !== undefined) {
      const f = Number(fats);
      if (!Number.isFinite(f) || f < 0) {
        res.status(400).json({ success: false, message: "Fats must be non-negative" });
        return;
      }
      food.fats = f;
    }

    if (fiber !== undefined) {
      const fb = Number(fiber);
      if (!Number.isFinite(fb) || fb < 0) {
        res.status(400).json({ success: false, message: "Fiber must be non-negative" });
        return;
      }
      food.fiber = fb;
    }

    if (servingSize !== undefined) {
      const ss = Number(servingSize);
      if (!Number.isFinite(ss) || ss <= 0) {
        res.status(400).json({ success: false, message: "Serving size must be greater than 0" });
        return;
      }
      food.servingSize = ss;
    }

    if (servingUnit !== undefined) {
      if (typeof servingUnit !== "string" || !servingUnit.trim()) {
        res.status(400).json({ success: false, message: "Serving unit cannot be empty" });
        return;
      }
      food.servingUnit = servingUnit.trim();
    }

    await food.save();

    res.status(200).json({
      success: true,
      message: "Custom food updated successfully",
      food,
      data: food,
    });
  } catch (error) {
    console.error("Update custom food error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update custom food",
    });
  }
};

// DELETE /api/nutrition/custom-foods/:id
export const deleteCustomFood = async (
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
      res.status(400).json({ success: false, message: "Valid food ID required" });
      return;
    }

    const food = await CustomFood.findOneAndDelete({ _id: id, userId });
    if (!food) {
      res.status(404).json({
        success: false,
        message: "Custom food not found or unauthorized",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Custom food deleted successfully. Historical meals remain preserved.",
    });
  } catch (error) {
    console.error("Delete custom food error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete custom food",
    });
  }
};

// GET /api/nutrition/targets
export const getNutritionTargets = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const user = await User.findById(userId).select("nutritionTargets").lean();
    const defaultTargets = {
      calories: 2000,
      protein: 100,
      carbs: 250,
      fats: 65,
      fiber: 25,
    };

    const targets = user?.nutritionTargets ?? defaultTargets;

    res.status(200).json({
      success: true,
      targets,
      data: targets,
    });
  } catch (error) {
    console.error("Get nutrition targets error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get nutrition targets",
    });
  }
};

// PUT or PATCH /api/nutrition/targets
export const updateNutritionTargets = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const { calories, protein, carbs, fats, fiber, date } = req.body;

    const existingUser = await User.findById(userId).select("nutritionTargets").lean();
    const existingTargets = existingUser?.nutritionTargets;

    const parsedCalories =
      calories !== undefined
        ? Number(calories)
        : existingTargets?.calories ?? 2000;
    if (!Number.isFinite(parsedCalories) || parsedCalories < 0) {
      res.status(400).json({
        success: false,
        message: "Daily calories target must be a non-negative number",
      });
      return;
    }

    const parsedProtein =
      protein !== undefined ? Number(protein) : existingTargets?.protein ?? 100;
    const parsedCarbs =
      carbs !== undefined ? Number(carbs) : existingTargets?.carbs ?? 250;
    const parsedFats =
      fats !== undefined ? Number(fats) : existingTargets?.fats ?? 65;
    const parsedFiber =
      fiber !== undefined ? Number(fiber) : existingTargets?.fiber ?? 25;

    if (
      [parsedProtein, parsedCarbs, parsedFats, parsedFiber].some(
        (val) => !Number.isFinite(val) || val < 0
      )
    ) {
      res.status(400).json({
        success: false,
        message: "Macro targets must be valid non-negative numbers",
      });
      return;
    }

    if (
      date !== undefined &&
      (typeof date !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        Number.isNaN(Date.parse(`${date}T00:00:00.000Z`)) ||
        new Date(`${date}T00:00:00.000Z`).toISOString().slice(0, 10) !== date)
    ) {
      res.status(400).json({
        success: false,
        message: "date must use YYYY-MM-DD format",
      });
      return;
    }

    const targetsObj = {
      calories: parsedCalories,
      protein: parsedProtein,
      carbs: parsedCarbs,
      fats: parsedFats,
      fiber: parsedFiber,
    };

    await User.findByIdAndUpdate(userId, {
      $set: { nutritionTargets: targetsObj },
    });

    const targetDateStr =
      typeof date === "string" ? date : new Date().toISOString().slice(0, 10);

    const parts = targetDateStr.split("-").map(Number);
    const year = parts[0] ?? 0;
    const month = parts[1] ?? 1;
    const day = parts[2] ?? 1;
    const start = new Date(Date.UTC(year, month - 1, day));
    const end = new Date(Date.UTC(year, month - 1, day + 1));

    await NutritionLog.findOneAndUpdate(
      { userId, logDate: { $gte: start, $lt: end } },
      {
        $set: { dailyTargets: targetsObj },
        $setOnInsert: { userId, logDate: start, meals: [] },
      },
      { upsert: true, new: true }
    );

    res.status(200).json({
      success: true,
      message: "Nutrition targets updated successfully",
      targets: targetsObj,
      data: targetsObj,
    });
  } catch (error) {
    console.error("Update nutrition targets error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update nutrition targets",
    });
  }
};

import { Router } from "express";

import {
  getNutritionLog,
  saveNutritionLog,
  addNutritionMeal,
  updateNutritionMeal,
  deleteNutritionMeal,
  updateFoodItem,
  getNutritionHistory,
} from "../controllers/nutritionController";
import {
  getCustomFoods,
  createCustomFood,
  updateCustomFood,
  deleteCustomFood,
  getNutritionTargets,
  updateNutritionTargets,
} from "../controllers/customFoodController";
import { authenticate } from "../middleware/authenticate";

const router = Router();

router.get("/", authenticate, getNutritionLog);
router.get("/history", authenticate, getNutritionHistory);
router.put("/", authenticate, saveNutritionLog);

router.get("/targets", authenticate, getNutritionTargets);
router.put("/targets", authenticate, updateNutritionTargets);
router.patch("/targets", authenticate, updateNutritionTargets);

router.post("/meal", authenticate, addNutritionMeal);
router.put("/meal/:mealId", authenticate, updateNutritionMeal);
router.patch("/meal/:mealId", authenticate, updateNutritionMeal);
router.patch("/meal/:mealId/food/:foodId", authenticate, updateFoodItem);
router.delete("/meal/:mealId", authenticate, deleteNutritionMeal);

router.get("/custom-foods", authenticate, getCustomFoods);
router.post("/custom-foods", authenticate, createCustomFood);
router.put("/custom-foods/:id", authenticate, updateCustomFood);
router.patch("/custom-foods/:id", authenticate, updateCustomFood);
router.delete("/custom-foods/:id", authenticate, deleteCustomFood);

export default router;

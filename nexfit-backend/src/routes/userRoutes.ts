import { Router } from "express";
import { getProfile, updateProfile } from "../controllers/userController";
import { authenticate } from "../middleware/authenticate";

const router = Router();

// GET /api/users/profile
router.get("/profile", authenticate, getProfile);

// PATCH /api/users/profile
router.patch("/profile", authenticate, updateProfile);

// PUT /api/users/profile
router.put("/profile", authenticate, updateProfile);

export default router;

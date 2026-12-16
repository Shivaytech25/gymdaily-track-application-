import { Router } from "express";

import {
  getWaterLog,
  addWaterEntry,
  updateWaterTarget,
  deleteWaterEntry,
} from "../controllers/waterController";
import { authenticate } from "../middleware/authenticate";

const router = Router();

router.get("/", authenticate, getWaterLog);
router.post("/entries", authenticate, addWaterEntry);
router.patch("/target", authenticate, updateWaterTarget);
router.delete("/entries/:entryId", authenticate, deleteWaterEntry);

export default router;

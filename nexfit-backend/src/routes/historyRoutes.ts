import { Router } from "express";
import {
  getHistoryRange,
  getMonthlyHistory,
  getDayHistory,
} from "../controllers/historyController";
import { authenticate } from "../middleware/authenticate";

const router = Router();

router.get("/", authenticate, getHistoryRange);
router.get("/monthly", authenticate, getMonthlyHistory);
router.get("/date/:date", authenticate, getDayHistory);

export default router;

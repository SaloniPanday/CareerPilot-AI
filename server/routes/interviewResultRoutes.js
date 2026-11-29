
const express = require("express");
const router = express.Router();

const {
  saveInterviewResult,
  getInterviewHistory,
  getInterviewDetails,
  getInterviewAnalytics
} = require("../controllers/interviewResultController");

const authMiddleware = require("../middleware/authMiddleware");

router.post("/save", authMiddleware, saveInterviewResult);
router.get("/history", authMiddleware, getInterviewHistory);
router.get("/analytics", authMiddleware, getInterviewAnalytics);
router.get("/:id", authMiddleware, getInterviewDetails);


module.exports = router;

const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const { optionalAuthMiddleware } = require("../middleware/authMiddleware");

const {
  evaluateInterviewAnswer,
  generateInterviewQuestions,
  generateLearningRoadmap,
} = require("../controllers/aiController");

// Existing answer evaluation route
router.post("/evaluate", evaluateInterviewAnswer);

// New AI question generation route (optional auth so unauthenticated candidates can also practice)
router.post(
  "/generate-questions",
  optionalAuthMiddleware,
  generateInterviewQuestions
);

// Personalized Learning Roadmap route
router.get(
  "/learning-roadmap",
  authMiddleware,
  generateLearningRoadmap
);

module.exports = router;
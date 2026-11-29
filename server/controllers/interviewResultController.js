
const mongoose = require("mongoose");
const InterviewResult = require("../models/InterviewResult");

const saveInterviewResult = async (req, res) => {
  try {
    const { config, questions, answers, evaluations } = req.body;

    if (
      !config ||
      !Array.isArray(questions) ||
      !Array.isArray(answers) ||
      !Array.isArray(evaluations)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid interview result data.",
      });
    }

    const interviewQuestions = questions.map((question, index) => {
      const answer =
        typeof answers[index] === "string" ? answers[index] : "";

      const evaluation = evaluations[index] || {};

      return {
        question,
        answer,
        score: Number.isInteger(evaluation.score)
          ? Math.min(10, Math.max(0, evaluation.score))
          : undefined,
        feedback: evaluation.feedback || "",
        strengths: Array.isArray(evaluation.strengths)
          ? evaluation.strengths
          : [],
        improvements: Array.isArray(evaluation.improvements)
          ? evaluation.improvements
          : [],
        suggestedAnswer: evaluation.suggestedAnswer || "",
      };
    });

    const evaluatedQuestions = interviewQuestions.filter(
      (item) => Number.isInteger(item.score)
    );

    const averageScore =
      evaluatedQuestions.length > 0
        ? Number(
            (
              evaluatedQuestions.reduce(
                (sum, item) => sum + item.score,
                0
              ) / evaluatedQuestions.length
            ).toFixed(1)
          )
        : 0;

    const savedResult = await InterviewResult.create({
      user: req.user.id || req.user._id,
      role: config.role || "Software Engineer",
      difficulty: config.difficulty || "Beginner",
      interviewType: config.interviewType || "Technical",
      questions: interviewQuestions,
      averageScore,
      totalQuestions: questions.length,
      answeredQuestions: interviewQuestions.filter(
        (item) => item.answer.trim()
      ).length,
    });

    return res.status(201).json({
      success: true,
      message: "Interview result saved successfully.",
      result: savedResult,
    });
  } catch (error) {
    console.error("Save interview result error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to save interview result.",
    });
  }
};


const getInterviewHistory = async (req, res) => {
  try {
    const history = await InterviewResult.find({
      user: req.user.id || req.user._id,
    })
      .select(
        "role difficulty interviewType averageScore totalQuestions answeredQuestions createdAt"
      )
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: history.length,
      history,
    });
  } catch (error) {
    console.error("Get interview history error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch interview history.",
    });
  }
};


const getInterviewDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id || req.user?._id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized user.",
      });
    }

    if (!id || id === "undefined" || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid interview ID format.",
      });
    }

    const interview = await InterviewResult.findById(id);

    if (!interview) {
      return res.status(404).json({
        success: false,
        message: "Interview result not found.",
      });
    }

    if (interview.user && interview.user.toString() !== userId.toString()) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view this interview result.",
      });
    }

    return res.status(200).json({
      success: true,
      interview,
    });
  } catch (error) {
    console.error("Get interview details error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to fetch interview details.",
    });
  }
};


const getInterviewAnalytics = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;

    const interviews = await InterviewResult.find({
      user: userId,
    })
      .select("averageScore createdAt")
      .sort({ createdAt: 1 });

    const totalInterviews = interviews.length;

    const averageScore =
      totalInterviews > 0
        ? Number(
            (
              interviews.reduce(
                (sum, item) => sum + item.averageScore,
                0
              ) / totalInterviews
            ).toFixed(1)
          )
        : 0;

    const bestScore =
      totalInterviews > 0
        ? Math.max(...interviews.map((item) => item.averageScore))
        : 0;

    const performanceData = interviews.map((item, index) => ({
      interviewNumber: index + 1,
      score: item.averageScore,
      date: item.createdAt,
    }));

    return res.status(200).json({
      success: true,
      analytics: {
        totalInterviews,
        averageScore,
        bestScore,
        performanceData,
      },
    });
  } catch (error) {
    console.error("Interview analytics error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch interview analytics.",
    });
  }
};

module.exports = {
  saveInterviewResult,
  getInterviewHistory,
  getInterviewDetails,
  getInterviewAnalytics,
};
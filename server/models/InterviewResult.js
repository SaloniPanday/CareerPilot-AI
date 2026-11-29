
const mongoose = require("mongoose");

const interviewResultSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    role: {
      type: String,
      required: true,
    },

    difficulty: {
      type: String,
      default: "Beginner",
    },

    interviewType: {
      type: String,
      default: "Technical",
    },

    questions: [
      {
        question: {
          type: String,
          required: true,
        },
        answer: {
          type: String,
          default: "",
        },
        score: {
          type: Number,
          min: 0,
          max: 10,
        },
        feedback: {
          type: String,
          default: "",
        },
        strengths: [String],
        improvements: [String],
        suggestedAnswer: {
          type: String,
          default: "",
        },
      },
    ],

    averageScore: {
      type: Number,
      min: 0,
      max: 10,
      default: 0,
    },

    totalQuestions: {
      type: Number,
      default: 0,
    },

    answeredQuestions: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model(
  "InterviewResult",
  interviewResultSchema
);

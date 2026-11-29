
import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const InterviewDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [interview, setInterview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchInterviewDetails = async () => {
      if (!id || id === "undefined") {
        setError("Invalid interview ID provided.");
        setLoading(false);
        return;
      }

      const token = localStorage.getItem("token");
      if (!token) {
        setError("Please log in to view interview details.");
        setLoading(false);
        return;
      }

      try {
        const res = await axios.get(
          `${API_URL}/api/interview-results/${id}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        setInterview(res.data.interview);
      } catch (err) {
        console.error("Interview details error:", err);
        setError(
          err.response?.data?.message ||
            "Unable to load interview details."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchInterviewDetails();
  }, [id]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-indigo-600 font-semibold">
          Loading interview details...
        </p>
      </div>
    );
  }

  if (error || !interview) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4">
        <p className="text-red-500">
          {error || "Interview not found."}
        </p>

        <button
          onClick={() => navigate("/dashboard")}
          className="rounded-xl bg-indigo-600 px-5 py-3 text-white"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 px-5 py-8 sm:px-8">
      <div className="mx-auto max-w-5xl">

        {/* Header */}
        <button
          onClick={() => navigate("/dashboard")}
          className="mb-6 font-semibold text-indigo-600 hover:text-indigo-800"
        >
          ← Back to Dashboard
        </button>

        <div className="mb-8 rounded-2xl bg-gradient-to-r from-indigo-700 to-violet-600 p-6 text-white shadow-lg">
          <h1 className="text-2xl font-bold sm:text-3xl">
            Interview Details
          </h1>

          <p className="mt-2 text-indigo-100">
            {interview.role} • {interview.difficulty} •{" "}
            {interview.interviewType}
          </p>

          <div className="mt-6 flex flex-wrap gap-8">
            <div>
              <p className="text-sm text-indigo-200">
                Average Score
              </p>
              <p className="text-3xl font-bold">
                {interview.averageScore}/10
              </p>
            </div>

            <div>
              <p className="text-sm text-indigo-200">
                Questions
              </p>
              <p className="text-3xl font-bold">
                {interview.answeredQuestions}/
                {interview.totalQuestions}
              </p>
            </div>

            <div>
              <p className="text-sm text-indigo-200">
                Interview Date
              </p>
              <p className="mt-2 font-semibold">
                {new Date(interview.createdAt).toLocaleDateString()}
              </p>
            </div>
          </div>
        </div>

        {/* Questions and Evaluations */}
        <div className="space-y-6">
          {interview.questions?.map((item, index) => (
            <section
              key={item._id || index}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-slate-900">
                  Question {index + 1}
                </h2>

                <span className="rounded-full bg-indigo-50 px-4 py-2 font-bold text-indigo-700">
                  {item.score ?? "N/A"}/10
                </span>
              </div>

              <h3 className="mt-4 font-semibold text-slate-800">
                {item.question}
              </h3>

              <div className="mt-5 rounded-xl bg-slate-50 p-4">
                <p className="mb-2 text-sm font-bold text-slate-600">
                  Your Answer
                </p>
                <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">
                  {item.answer || "No answer submitted."}
                </p>
              </div>

              <div className="mt-5">
                <h4 className="font-bold text-slate-900">
                  AI Feedback
                </h4>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {item.feedback || "No feedback available."}
                </p>
              </div>

              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <div>
                  <h4 className="font-bold text-emerald-700">
                    ✓ Strengths
                  </h4>

                  <ul className="mt-2 list-inside list-disc space-y-2 text-sm text-slate-600">
                    {item.strengths?.length > 0 ? (
                      item.strengths.map((strength, i) => (
                        <li key={i}>{strength}</li>
                      ))
                    ) : (
                      <li>No strengths available.</li>
                    )}
                  </ul>
                </div>

                <div>
                  <h4 className="font-bold text-amber-700">
                    ↗ Areas to Improve
                  </h4>

                  <ul className="mt-2 list-inside list-disc space-y-2 text-sm text-slate-600">
                    {item.improvements?.length > 0 ? (
                      item.improvements.map((improvement, i) => (
                        <li key={i}>{improvement}</li>
                      ))
                    ) : (
                      <li>No improvements available.</li>
                    )}
                  </ul>
                </div>
              </div>

              <div className="mt-5 rounded-xl border border-indigo-100 bg-indigo-50 p-4">
                <h4 className="font-bold text-indigo-800">
                  Suggested Answer
                </h4>

                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                  {item.suggestedAnswer ||
                    "No suggested answer available."}
                </p>
              </div>
            </section>
          ))}
        </div>

      </div>
    </div>
  );
};

export default InterviewDetail;

import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const Dashboard = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [targetRole, setTargetRole] = useState("Frontend Developer");
  const [interviewHistory, setInterviewHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState("");
  const [analytics, setAnalytics] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [analyticsError, setAnalyticsError] = useState("");
  const navigate = useNavigate();

  const fetchAnalysis = useCallback(async (role = targetRole) => {
    try {
      const token = localStorage.getItem("token");

      if (!token) {
        navigate("/login");
        return;
      }

      const res = await axios.get(`${API_URL}/api/resume/analyze`, {
        params: {
          role: role,
        },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setData(res.data);
      setError("");
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem("token");
        navigate("/login");
        return;
      }

      if (err.response?.status === 404) {
        setError("No resume found. Please upload your resume first.");
      } else {
        setError(
          err.response?.data?.message ||
          "Failed to load analysis. Please check your server."
        );
      }
    } finally {
      setLoading(false);
    }
  }, [navigate, targetRole]);

  useEffect(() => {
    fetchAnalysis();
  }, [fetchAnalysis]);

  useEffect(() => {
    const fetchInterviewHistory = async () => {
      try {
        const token = localStorage.getItem("token");

        const res = await axios.get(
          `${API_URL}/api/interview-results/history`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        setInterviewHistory(res.data.history || []);
      } catch (err) {
        console.error("Interview history error:", err);
        setHistoryError("Unable to load interview history.");
      } finally {
        setHistoryLoading(false);
      }
    };

    fetchInterviewHistory();
  }, []);


  // Fetch Interview Analytics
  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const token = localStorage.getItem("token");

        const res = await axios.get(
          `${API_URL}/api/interview-results/analytics`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        setAnalytics(res.data.analytics);
        setAnalyticsError("");
      } catch (error) {
        console.error("Analytics Error:", error);
        setAnalyticsError("Unable to load analytics.");
      } finally {
        setAnalyticsLoading(false);
      }
    };

    fetchAnalytics();
  }, []);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    if (file.type !== "application/pdf") {
      setUploadMsg("Please select a PDF file.");
      e.target.value = "";
      return;
    }

    setUploading(true);
    setUploadMsg("");
    setError("");

    const formData = new FormData();
    formData.append("resume", file);

    try {
      const token = localStorage.getItem("token");

      await axios.post(`${API_URL}/api/resume/upload`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setUploadMsg("Resume uploaded successfully!");
      setLoading(true);
      await fetchAnalysis();
    } catch (err) {
      setUploadMsg(
        err.response?.data?.message || "Upload failed. Please try again."
      );
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/login");
  };

  const score = Math.min(
    100,
    Math.max(0, Number(data?.score) || 0)
  );

  // Performance Insights Calculations

  const performanceData = analytics?.performanceData || [];

  const latestInterview =
    performanceData.length > 0
      ? performanceData[performanceData.length - 1]
      : null;

  const previousInterview =
    performanceData.length > 1
      ? performanceData[performanceData.length - 2]
      : null;

  const scoreDifference =
    latestInterview && previousInterview
      ? latestInterview.score - previousInterview.score
      : 0;

  const improvementPercentage =
    previousInterview && previousInterview.score > 0
      ? Number(
        (
          (scoreDifference / previousInterview.score) *
          100
        ).toFixed(1)
      )
      : null;

  const performanceStatus =
    !previousInterview
      ? "Not enough data"
      : scoreDifference > 0
        ? "Improving"
        : scoreDifference < 0
          ? "Declining"
          : "Stable";

  // Smart Performance Recommendations

  const performanceRecommendation =
    !previousInterview
      ? "Complete more mock interviews to unlock personalized performance recommendations."
      : scoreDifference > 0
        ? "Great progress! Your score has improved. Continue practicing regularly and maintain your consistency."
        : scoreDifference < 0
          ? "Your score has decreased. Review your previous interview feedback and focus on improving weak areas."
          : "Your score is stable. Try practicing advanced technical and behavioral questions to improve further.";

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-indigo-100 border-t-indigo-600" />
        <p className="mt-4 text-sm font-medium text-slate-500">
          Analyzing your resume...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 md:flex">
      {/* Sidebar */}
      <aside className="w-full shrink-0 bg-slate-950 text-white md:min-h-screen md:w-64">
        <div className="flex items-center gap-3 border-b border-white/10 px-6 py-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500 text-xl font-bold">
            AI
          </div>
          <div>
            <h1 className="text-lg font-bold">CareerPilot</h1>
            <p className="text-xs text-slate-400">Your career assistant</p>
          </div>
        </div>

        <nav className="flex gap-2 overflow-x-auto p-4 md:flex-col">
          <button
            onClick={() => navigate("/dashboard")}
            className="flex shrink-0 items-center gap-3 rounded-xl bg-indigo-600 px-4 py-3 text-left text-sm font-semibold"
          >
            <span>▦</span> Dashboard
          </button>

          <button
            onClick={() => document.getElementById("upload-resume")?.scrollIntoView({ behavior: "smooth" })}
            className="flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-left text-sm text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <span>↑</span> Upload Resume
          </button>

          <button
            onClick={() => navigate("/mock-interview")}
            className="flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-left text-sm text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <span>✦</span> AI Mock Interview
          </button>

          <button
            onClick={() => navigate("/profile")}
            className="flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-left text-sm text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <span>👤</span> My Profile
          </button>
        </nav>

        <div className="hidden px-6 py-8 md:block">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-sm font-semibold">Keep improving!</p>
            <p className="mt-2 text-xs leading-5 text-slate-400">
              Review your resume analysis and keep your skills updated.
            </p>
          </div>
        </div>

        <div className="border-t border-white/10 p-4 md:mt-auto">
          <button
            onClick={handleLogout}
            className="w-full rounded-xl px-4 py-3 text-left text-sm text-slate-300 transition hover:bg-red-500/10 hover:text-red-300"
          >
            ↪ &nbsp; Logout
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="min-w-0 flex-1">
        <header className="flex flex-col justify-between gap-4 border-b border-slate-200 bg-white px-5 py-5 sm:flex-row sm:items-center sm:px-8">
          <div>
            <p className="text-sm text-slate-500">Workspace / Dashboard</p>
            <h2 className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">
              Resume Overview
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-700">
              AI
            </div>
            <div>
              <p className="text-sm font-semibold">Career Dashboard</p>
              <p className="text-xs text-slate-500">Resume Analyzer</p>
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-7xl space-y-7 p-5 sm:p-8">
          {/* Welcome */}
          <section className="overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-700 via-indigo-600 to-violet-600 p-6 text-white shadow-lg shadow-indigo-100 sm:p-8">
            <p className="text-sm font-medium text-indigo-100">
              YOUR CAREER, YOUR NEXT STEP
            </p>
            <h2 className="mt-3 text-2xl font-bold sm:text-3xl">
              Welcome to your career dashboard!
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-indigo-100 sm:text-base">
              Review your resume score, explore your skills, and discover
              opportunities to improve your profile.
            </p>
            <button
              onClick={() => document.getElementById("upload-resume")?.scrollIntoView({ behavior: "smooth" })}
              className="mt-6 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-indigo-700 shadow transition hover:bg-indigo-50"
            >
              Update Resume &nbsp; →
            </button>
          </section>

          {/* Error */}
          {error && (
            <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
              <p className="font-semibold text-amber-800">
                Resume analysis notice
              </p>
              <p className="mt-1 text-sm text-amber-700">{error}</p>
            </section>
          )}

          {/* Upload */}
          <section
            id="upload-resume"
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7"
          >
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Upload your resume
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Upload your latest PDF resume to refresh your analysis.
                </p>
                {uploadMsg && (
                  <p className="mt-3 text-sm font-medium text-indigo-600">
                    {uploadMsg}
                  </p>
                )}
              </div>

              <label
                className={`inline-flex cursor-pointer items-center justify-center rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-sm transition ${uploading
                  ? "cursor-not-allowed bg-indigo-300"
                  : "bg-indigo-600 hover:bg-indigo-700"
                  }`}
              >
                {uploading ? "Uploading..." : "↑ Choose PDF"}
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handleUpload}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
            </div>
          </section>

          {/* Target Job Role */}
          <section className="rounded-2xl border border-indigo-100 bg-white p-6 shadow-sm sm:p-7">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Choose Your Target Job Role
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Select the role you want to apply for. We will compare your resume
                skills with the skills required for this role.
              </p>
            </div>

            <div className="mt-5">
              <label
                htmlFor="targetRole"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Target Job Role
              </label>

              <select
                id="targetRole"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 sm:max-w-md"
              >
                <option value="Frontend Developer">Frontend Developer</option>
                <option value="Backend Developer">Backend Developer</option>
                <option value="Full Stack Developer">Full Stack Developer</option>
                <option value="Software Developer">Software Developer</option>
                <option value="React Developer">React Developer</option>
                <option value="Java Developer">Java Developer</option>
                <option value="Python Developer">Python Developer</option>
                <option value="Data Analyst">Data Analyst</option>
                <option value="IT Support Engineer">IT Support Engineer</option>
              </select>
            </div>
          </section>


{/* Role Based Skill Gap Analysis */}
{data && (
  <section className="bg-white rounded-2xl shadow-md p-6 mt-6">

    <h2 className="text-2xl font-bold text-gray-800 mb-2">
      Skill Gap Analysis
    </h2>

    <p className="text-gray-500 mb-5">
      Target Role: {data.targetRole}
    </p>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

      {/* Matched Skills */}
      <div className="bg-green-50 rounded-xl p-5">
        <h3 className="text-lg font-semibold text-green-700 mb-3">
          Matched Skills ({data.matchedSkills?.length || 0})
        </h3>

        <div className="flex flex-wrap gap-2">
          {data.matchedSkills?.length > 0 ? (
            data.matchedSkills.map((skill) => (
              <span
                key={skill}
                className="bg-green-200 text-green-800 px-3 py-1 rounded-full text-sm"
              >
                {skill}
              </span>
            ))
          ) : (
            <p className="text-gray-500">No matched skills found.</p>
          )}
        </div>
      </div>

      {/* Missing Skills */}
      <div className="bg-red-50 rounded-xl p-5">
        <h3 className="text-lg font-semibold text-red-700 mb-3">
          Missing Skills ({data.missingSkills?.length || 0})
        </h3>

        <div className="flex flex-wrap gap-2">
          {data.missingSkills?.length > 0 ? (
            data.missingSkills.map((skill) => (
              <span
                key={skill}
                className="bg-red-200 text-red-800 px-3 py-1 rounded-full text-sm"
              >
                {skill}
              </span>
            ))
          ) : (
            <p className="text-gray-500">No missing skills found.</p>
          )}
        </div>
      </div>

    </div>

  </section>
)}


{/* Resume Improvement Recommendations */}
{data?.recommendations && (
  <section className="bg-white rounded-2xl shadow-md p-6 mt-6">

    <h2 className="text-2xl font-bold text-gray-800 mb-5">
      Resume Improvement Recommendations
    </h2>

    {/* Skills to Improve */}
    <div className="mb-6">
      <h3 className="text-lg font-semibold text-gray-800 mb-3">
        Skills to Improve
      </h3>

      <div className="flex flex-wrap gap-2">
        {data.recommendations.skillsToImprove.map((skill) => (
          <span
            key={skill}
            className="bg-orange-100 text-orange-700 px-3 py-2 rounded-lg text-sm"
          >
            {skill}
          </span>
        ))}

        {data.recommendations.skillsToImprove.length === 0 && (
          <p className="text-green-600">
            Great! No missing role-specific skills.
          </p>
        )}
      </div>
    </div>

    {/* Resume Suggestions */}
    <div className="mb-6">
      <h3 className="text-lg font-semibold text-gray-800 mb-3">
        Resume Suggestions
      </h3>

      <ul className="list-disc pl-5 space-y-2 text-gray-600">
        {data.recommendations.resumeSuggestions.map((suggestion, index) => (
          <li key={index}>{suggestion}</li>
        ))}
      </ul>
    </div>

    {/* Project Recommendations */}
    <div>
      <h3 className="text-lg font-semibold text-gray-800 mb-3">
        Recommended Projects
      </h3>

      <ul className="list-disc pl-5 space-y-2 text-gray-600">
        {data.recommendations.projectRecommendations.map((project, index) => (
          <li key={index}>{project}</li>
        ))}
      </ul>
    </div>

  </section>
)}



          {/* Score and summary */}
          {data && (
            <>
              <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7 lg:col-span-1">
                  <p className="text-sm font-semibold text-slate-500">
                    RESUME ATS SCORE
                  </p>

                  <div className="mt-6 flex justify-center">
                    <div
                      className="flex h-40 w-40 items-center justify-center rounded-full"
                      style={{
                        background: `conic-gradient(
    ${score >= 80 ? "#16a34a" : score >= 50 ? "#f59e0b" : "#ef4444"}
    ${score}%,
    #e2e8f0 ${score}%
  )`,
                      }}
                    >
                      <div className="flex h-32 w-32 flex-col items-center justify-center rounded-full bg-white">
                        <span className="text-4xl font-extrabold text-slate-900">
                          {score}
                        </span>
                        <span className="text-sm text-slate-500">out of 100</span>
                      </div>
                    </div>
                  </div>

                  <p className="mt-5 text-center text-sm text-slate-500">
                    {score >= 80
                      ? "Great progress! Keep it up."
                      : score >= 50
                        ? "Good start. There is room to improve."
                        : "Let's improve your resume step by step."}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:col-span-2">
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-xl text-emerald-600">
                      ✓
                    </div>
                    <p className="mt-5 text-sm text-slate-500">
                      Strengths identified
                    </p>
                    <p className="mt-1 text-3xl font-bold text-slate-900">
                      {data.strengths?.length ?? 0}
                    </p>
                    <p className="mt-2 text-xs text-slate-500">
                      Resume sections detected
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-xl text-violet-600">
                      ✦
                    </div>
                    <p className="mt-5 text-sm text-slate-500">
                      Skills detected
                    </p>
                    <p className="mt-1 text-3xl font-bold text-slate-900">
                      {data.detectedSkills?.length ?? 0}
                    </p>
                    <p className="mt-2 text-xs text-slate-500">
                      Skills found in your resume
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:col-span-2">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm text-slate-500">
                          Improvement suggestions
                        </p>
                        <p className="mt-1 text-2xl font-bold text-slate-900">
                          {data.improvements?.length ?? 0}
                        </p>
                      </div>
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-xl text-amber-600">
                        ↗
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Skills */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-xl text-indigo-600">
                    ✦
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">
                      Detected Skills
                    </h3>
                    <p className="text-sm text-slate-500">
                      Technical skills identified in your resume
                    </p>
                  </div>
                </div>



                <div className="mt-6">
                  {data.detectedSkills?.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {data.detectedSkills.map((skill, index) => (
                        <span
                          key={`${skill}-${index}`}
                          className="rounded-full border border-indigo-100 bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-700 transition hover:bg-indigo-100"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">
                      No skills detected. Try uploading a resume with your technical skills.
                    </p>
                  )}
                </div>


                {!data.detectedSkills?.length && (
                  <p className="text-sm text-slate-500">
                    No skills detected yet.
                  </p>
                )}

              </section>

              {/* Strengths and improvements */}
              <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm sm:p-7">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-xl text-emerald-600">
                      ✓
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">
                        Your Strengths
                      </h3>
                      <p className="text-sm text-slate-500">
                        What your resume already includes
                      </p>
                    </div>
                  </div>

                  <ul className="mt-6 space-y-3">
                    {data.strengths?.map((item, index) => (
                      <li
                        key={index}
                        className="flex items-start gap-3 rounded-xl bg-emerald-50/70 p-3 text-sm leading-6 text-slate-700"
                      >
                        <span className="mt-0.5 font-bold text-emerald-600">
                          ✓
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}

                    {!data.strengths?.length && (
                      <li className="text-sm text-slate-500">
                        No strengths detected yet.
                      </li>
                    )}
                  </ul>
                </div>

                <div className="rounded-2xl border border-amber-100 bg-white p-6 shadow-sm sm:p-7">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-xl text-amber-600">
                      ↗
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">
                        Areas to Improve
                      </h3>
                      <p className="text-sm text-slate-500">
                        Suggestions to strengthen your profile
                      </p>
                    </div>
                  </div>

                  <ul className="mt-6 space-y-3">
                    {data.improvements?.map((item, index) => (
                      <li
                        key={index}
                        className="flex items-start gap-3 rounded-xl bg-amber-50/70 p-3 text-sm leading-6 text-slate-700"
                      >
                        <span className="mt-0.5 font-bold text-amber-600">
                          !
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}

                    {!data.improvements?.length && (
                      <li className="rounded-xl bg-emerald-50 p-4 text-sm leading-6 text-emerald-700">
                        No improvement suggestions returned by the current
                        analyzer. You can still review your resume manually.
                      </li>
                    )}
                  </ul>
                </div>
              </section>

              {/* Performance Analytics Section */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
                <div className="mb-6">
                  <h3 className="text-lg font-bold text-slate-900">
                    Performance Analytics
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Track your progress across mock interviews.
                  </p>
                </div>

                {analyticsLoading ? (
                  <p className="text-sm text-slate-500">
                    Loading analytics...
                  </p>
                ) : analyticsError ? (
                  <p className="text-sm text-red-500">{analyticsError}</p>
                ) : (
                  <>
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                      <div className="rounded-xl bg-indigo-50 p-5">
                        <p className="text-sm text-indigo-600">Total Interviews</p>
                        <p className="mt-2 text-3xl font-bold text-indigo-900">
                          {analytics?.totalInterviews ?? 0}
                        </p>
                      </div>

                      <div className="rounded-xl bg-emerald-50 p-5">
                        <p className="text-sm text-emerald-600">Average Score</p>
                        <p className="mt-2 text-3xl font-bold text-emerald-900">
                          {analytics?.averageScore ?? 0}/10
                        </p>
                      </div>

                      <div className="rounded-xl bg-violet-50 p-5">
                        <p className="text-sm text-violet-600">Best Score</p>
                        <p className="mt-2 text-3xl font-bold text-violet-900">
                          {analytics?.bestScore ?? 0}/10
                        </p>
                      </div>
                    </div>

                    <div className="mt-8">
                      <h4 className="mb-4 font-semibold text-slate-800">
                        Interview Performance
                      </h4>

                      {analytics?.performanceData?.length > 0 ? (
                        <div className="h-72 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={analytics.performanceData}>
                              <CartesianGrid strokeDasharray="3 3" />
                              <XAxis
                                dataKey="interviewNumber"
                                label={{
                                  value: "Interview",
                                  position: "insideBottom",
                                  offset: -5,
                                }}
                              />
                              <YAxis domain={[0, 10]} />
                              <Tooltip />
                              <Line
                                type="monotone"
                                dataKey="score"
                                stroke="#4f46e5"
                                strokeWidth={3}
                                activeDot={{ r: 7 }}
                              />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      ) : (
                        <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">
                          Complete a mock interview to see your performance chart.
                        </p>
                      )}
                    </div>
                  </>
                )}
              </section>

              {/* Interview Performance Insights */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">

                <div className="mb-6">
                  <h3 className="text-lg font-bold text-slate-900">
                    Interview Performance Insights
                  </h3>

                  <p className="mt-1 text-sm text-slate-500">
                    Understand how your interview performance is changing.
                  </p>
                </div>

                {!latestInterview ? (
                  <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">
                    Complete a mock interview to see your performance insights.
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

                      {/* Latest Score */}
                      <div className="rounded-xl bg-indigo-50 p-5">
                        <p className="text-sm font-medium text-indigo-600">
                          Latest Interview Score
                        </p>

                        <p className="mt-2 text-3xl font-bold text-indigo-900">
                          {latestInterview.score}/10
                        </p>
                      </div>

                      {/* Previous Score */}
                      <div className="rounded-xl bg-slate-50 p-5">
                        <p className="text-sm font-medium text-slate-600">
                          Previous Interview Score
                        </p>

                        <p className="mt-2 text-3xl font-bold text-slate-900">
                          {previousInterview
                            ? `${previousInterview.score}/10`
                            : "N/A"}
                        </p>
                      </div>

                    </div>

                    {/* Performance Status */}
                    <div className="mt-5 rounded-xl border border-slate-200 p-5">

                      <p className="text-sm font-semibold text-slate-500">
                        Your Performance Status
                      </p>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">

                        <span
                          className={`text-xl font-bold ${performanceStatus === "Improving"
                            ? "text-emerald-600"
                            : performanceStatus === "Declining"
                              ? "text-red-600"
                              : "text-slate-700"
                            }`}
                        >
                          {performanceStatus === "Improving" && "↑ "}
                          {performanceStatus === "Declining" && "↓ "}
                          {performanceStatus}
                        </span>

                        {improvementPercentage !== null && (
                          <span
                            className={`rounded-full px-4 py-2 text-sm font-semibold ${scoreDifference > 0
                              ? "bg-emerald-50 text-emerald-700"
                              : scoreDifference < 0
                                ? "bg-red-50 text-red-700"
                                : "bg-slate-100 text-slate-700"
                              }`}
                          >
                            {scoreDifference > 0 ? "+" : ""}
                            {improvementPercentage}%
                          </span>
                        )}

                      </div>

                      <p className="mt-3 text-sm leading-6 text-slate-500">
                        {!previousInterview
                          ? "Complete one more interview to compare your performance."
                          : scoreDifference > 0
                            ? "Great work! Your latest interview score is higher than your previous score."
                            : scoreDifference < 0
                              ? "Your latest score has decreased. Review your feedback and practice more."
                              : "Your performance is stable. Keep practicing to improve your score."}
                      </p>

                    </div>
                  </>
                )}

              </section>

              {/* Smart Performance Recommendation */}
              <section className="rounded-2xl border border-indigo-100 bg-indigo-50 p-6 shadow-sm">

                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-xl">
                    💡
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-indigo-900">
                      Smart Performance Recommendations
                    </h3>

                    <p className="text-sm text-indigo-600">
                      Personalized tips to improve your interview skills
                    </p>
                  </div>
                </div>

                <div className="mt-5 rounded-xl bg-white p-5">
                  <p className="text-sm leading-7 text-slate-700">
                    {performanceRecommendation}
                  </p>
                </div>

              </section>

              {/* Interview History Section */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
                <div className="mb-6">
                  <h3 className="text-lg font-bold text-slate-900">
                    Interview History
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Track your previous AI mock interview performances.
                  </p>
                </div>

                {historyLoading ? (
                  <p className="text-sm text-slate-500">
                    Loading interview history...
                  </p>
                ) : historyError ? (
                  <p className="text-sm text-red-500">{historyError}</p>
                ) : interviewHistory.length === 0 ? (
                  <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">
                    No interview history found. Start your first mock interview!
                  </p>
                ) : (
                  <div className="space-y-4">
                    {interviewHistory.map((interview) => (
                      <div
                        key={interview._id}
                        className="rounded-xl border border-slate-200 p-5 transition hover:border-indigo-300"
                      >
                        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                          <div>
                            <h4 className="font-bold text-slate-900">
                              {interview.role}
                            </h4>

                            <p className="mt-1 text-sm text-slate-500">
                              {interview.difficulty} • {interview.interviewType}
                            </p>
                          </div>

                          <div className="sm:text-right">
                            <p className="text-2xl font-bold text-indigo-600">
                              {interview.averageScore}/10
                            </p>
                            <p className="text-xs text-slate-500">
                              Average Score
                            </p>

                            <button
                              onClick={() => {
                                const targetId = interview._id || interview.id;
                                if (targetId) {
                                  navigate(`/interview-details/${targetId}`);
                                }
                              }}
                              className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
                            >
                              View Details →
                            </button>

                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap justify-between gap-3 border-t border-slate-100 pt-4">
                          <p className="text-sm text-slate-600">
                            Questions: {interview.answeredQuestions}/
                            {interview.totalQuestions}
                          </p>

                          <p className="text-sm text-slate-500">
                            {new Date(interview.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>


              {/* Interview section */}
              <section className="flex flex-col justify-between gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:p-7">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Ready to practice for your interview?
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    Prepare for your next opportunity with mock interview
                    practice.
                  </p>
                </div>

                <button
                  onClick={() => navigate("/mock-interview")}
                  className="shrink-0 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700"
                >
                  Start Mock Interview →
                </button>
              </section>
            </>
          )}

          <footer className="pb-4 text-center text-xs text-slate-400">
            CareerPilot · AI Resume Analyzer
          </footer>
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
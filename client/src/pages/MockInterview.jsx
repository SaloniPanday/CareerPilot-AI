import React, { useState } from "react";
import { useNavigate } from "react-router-dom";

const MockInterview = () => {
  const navigate = useNavigate();

  const [role, setRole] = useState("C++ Developer");
  const [difficulty, setDifficulty] = useState("Intermediate");
  const [interviewType, setInterviewType] = useState("Technical");
  const [mode, setMode] = useState("general");
  const [codingLanguage, setCodingLanguage] = useState("C++");

  const handleStartInterview = () => {
    navigate("/mock-interview/questions", {
      state: { role, difficulty, interviewType, mode, codingLanguage },
    });
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b bg-white px-6 py-5">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <h1 className="text-xl font-bold text-indigo-700">
            CareerPilot
          </h1>

          <button
            onClick={() => navigate("/dashboard")}
            className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-slate-100"
          >
            ← Dashboard
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-12">
        <div className="mb-10 text-center">
          <span className="rounded-full bg-indigo-100 px-4 py-2 text-sm font-semibold text-indigo-700">
            AI-Powered Practice
          </span>

          <h2 className="mt-5 text-3xl font-bold text-slate-900 sm:text-4xl">
            Prepare for your next interview
          </h2>

          <p className="mx-auto mt-4 max-w-xl text-slate-500">
            Choose your preferences and get ready to practice for your
            next opportunity.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-5">
          <section className="rounded-2xl border bg-white p-6 shadow-sm md:col-span-3">
            <h3 className="text-xl font-bold">Interview Setup</h3>
            <p className="mt-2 mb-6 text-sm text-slate-500">
              Customize your practice session.
            </p>

            <div className="space-y-5">
              {/* Interview Mode */}
              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Interview Mode
                </label>

                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value)}
                  className="w-full rounded-xl border p-3 outline-none focus:border-indigo-500"
                >
                  <option value="general">General Mock Interview</option>
                  <option value="resume">Resume-Based Mock Interview</option>
                </select>
              </div>
              <div>
                <label htmlFor="role" className="mb-2 block text-sm font-semibold">
                  Job Role
                </label>
                <select
                  id="role"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full rounded-xl border p-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                >
                  <option>C++ Developer</option>
                  <option>Frontend Developer</option>
                  <option>Backend Developer</option>
                  <option>Full Stack Developer</option>
                  <option>MERN Stack Developer</option>
                  <option>Software Engineer</option>
                  <option>Java Developer</option>
                  <option>Python Developer</option>
                  <option>Data Analyst</option>
                  <option>HR Interview</option>
                </select>
              </div>

              <div>
                <label htmlFor="difficulty" className="mb-2 block text-sm font-semibold">
                  Difficulty Level
                </label>
                <select
                  id="difficulty"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="w-full rounded-xl border p-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                >
                  <option>Beginner</option>
                  <option>Intermediate</option>
                  <option>Advanced</option>
                </select>
              </div>

              <div>
                <label htmlFor="interviewType" className="mb-2 block text-sm font-semibold">
                  Interview Type
                </label>
                <select
                  id="interviewType"
                  value={interviewType}
                  onChange={(e) => setInterviewType(e.target.value)}
                  className="w-full rounded-xl border p-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                >
                  <option>Technical</option>
                  <option>HR</option>
                  <option>Behavioral</option>
                  <option>Mixed</option>
                  <option>Coding</option>
                </select>
              </div>

              {interviewType === "Coding" && (
                <div>
                  <label htmlFor="codingLanguage" className="mb-2 block text-sm font-semibold text-indigo-700">
                    💻 Programming Language
                  </label>
                  <select
                    id="codingLanguage"
                    value={codingLanguage}
                    onChange={(e) => setCodingLanguage(e.target.value)}
                    className="w-full rounded-xl border-2 border-indigo-200 bg-indigo-50/50 p-3 font-semibold text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  >
                    <option value="C++">C++ (Default)</option>
                    <option value="Java">Java</option>
                    <option value="Python">Python</option>
                    <option value="JavaScript">JavaScript</option>
                  </select>
                </div>
              )}

              <button
                onClick={handleStartInterview}
                className="w-full rounded-xl bg-indigo-600 px-5 py-4 font-semibold text-white transition hover:bg-indigo-700"
              >
                Start Mock Interview →
              </button>
            </div>
          </section>

          <aside className="space-y-5 md:col-span-2">
            <div className="rounded-2xl bg-gradient-to-br from-indigo-700 to-violet-700 p-6 text-white">
              <div className="text-3xl">✦</div>
              <h3 className="mt-4 text-xl font-bold">
                Build interview confidence
              </h3>
              <p className="mt-3 text-sm leading-6 text-indigo-100">
                Practice organizing your thoughts and preparing for
                real interview situations.
              </p>
            </div>

            <div className="rounded-2xl border bg-white p-6">
              <h3 className="font-bold">Your session setup</h3>
              <ul className="mt-4 space-y-3 text-sm text-slate-600">
                <li>✓ Role-specific practice</li>
                <li>✓ Adjustable difficulty</li>
                <li>✓ Technical, HR and behavioral options</li>
                <li>✓ Feedback feature to be added next</li>
              </ul>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
};

export default MockInterview;
import { jsPDF } from "jspdf";
import { useEffect, useRef, useState, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function InterviewResults() {
  const location = useLocation();
  const navigate = useNavigate();

  const savedInterviewData = sessionStorage.getItem("interviewData");

  const interviewData =
    location.state ||
    (savedInterviewData ? JSON.parse(savedInterviewData) : {});

  const { config, questions, answers } = interviewData;

  const [evaluations, setEvaluations] = useState({});
  const [loading, setLoading] = useState(true);
  const [evaluatingMap, setEvaluatingMap] = useState({});
  const [questionErrors, setQuestionErrors] = useState({});
  const [globalError, setGlobalError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [savedId, setSavedId] = useState(null);
  const [copiedIndex, setCopiedIndex] = useState(null);

  // Stable ref that holds the current evaluateSingleQuestion function.
  // Using a ref avoids adding it to useEffect's dependency array, which
  // would cause the effect to re-run every render (useCallback deps change).
  const evaluateFnRef = useRef(null);

  // Evaluates a single question index
  const evaluateSingleQuestion = useCallback(
    async (index) => {
      const question = questions?.[index];
      const answer = (answers?.[index] || "").trim();

      if (!question || !answer) return;

      setEvaluatingMap((prev) => ({ ...prev, [index]: true }));
      setQuestionErrors((prev) => {
        const next = { ...prev };
        delete next[index];
        return next;
      });

      try {
        const response = await fetch(`${API_URL}/api/ai/evaluate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            question,
            answer,
            role: config?.role,
            difficulty: config?.difficulty,
            interviewType: config?.interviewType,
          }),
          // 80s client timeout — must exceed the server's 75s worst-case chain
          signal: AbortSignal.timeout(80000),
        });

        const data = await response.json();

        if (!response.ok || !data.success || !data.evaluation) {
          throw new Error(data.message || "Failed to evaluate answer.");
        }

        setEvaluations((prev) => ({ ...prev, [index]: data.evaluation }));
      } catch (err) {
        console.error(`Evaluation error for Q${index + 1}:`, err);
        setQuestionErrors((prev) => ({
          ...prev,
          [index]:
            err.name === "TimeoutError"
              ? "Evaluation took too long. Click to retry."
              : err.message || "Evaluation unavailable.",
        }));
      } finally {
        setEvaluatingMap((prev) => ({ ...prev, [index]: false }));
      }
    },
    [questions, answers, config]
  );

  // Keep the ref in sync so the effect always calls the latest version
  evaluateFnRef.current = evaluateSingleQuestion;

  useEffect(() => {
    // Each navigation to this page gets a unique location.key from React Router.
    // Using it as the sessionStorage guard key means:
    //   - Same mount/remount (Strict Mode) → same key → blocked ✓
    //   - New interview (new navigation) → new key → runs fresh ✓
    //   - Browser back + forward → new key → runs fresh ✓
    const guardKey = `evalStarted_${location.key}`;
    if (sessionStorage.getItem(guardKey)) return;
    sessionStorage.setItem(guardKey, "1");

    if (!config || !Array.isArray(questions) || !Array.isArray(answers)) {
      setGlobalError("Interview data not found. Please start a new interview.");
      setLoading(false);
      return;
    }

    async function dispatchAllEvaluations() {
      setLoading(true);

      const answeredIndices = questions
        .map((_, i) => i)
        .filter((i) => (answers[i] || "").trim().length > 0);

      // Sequential — one at a time so the free-tier router is never flooded.
      for (const idx of answeredIndices) {
        await evaluateFnRef.current(idx);
      }

      setLoading(false);
    }

    dispatchAllEvaluations();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Empty deps intentional: location.key is captured once at mount.
          // sessionStorage guard prevents duplicate runs on remount.

  if (!config || !Array.isArray(questions) || !Array.isArray(answers)) {
    return (
      <div className="min-h-screen bg-slate-950 p-8 text-white flex items-center justify-center">
        <div className="max-w-md text-center p-8 rounded-2xl bg-slate-900 border border-slate-800">
          <h1 className="text-2xl font-bold">Interview Results</h1>
          <p className="mt-4 text-red-400">
            {globalError || "Interview data not found."}
          </p>
          <button
            onClick={() => navigate("/mock-interview")}
            className="mt-6 rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white shadow-lg shadow-indigo-500/20 hover:bg-indigo-500 transition"
          >
            Start New Interview
          </button>
        </div>
      </div>
    );
  }

  const answeredCount = questions.filter((_, i) => (answers[i] || "").trim()).length;

  const evaluatedScores = Object.values(evaluations)
    .map((item) => item.score)
    .filter((score) => Number.isInteger(score));

  const averageScore =
    evaluatedScores.length > 0
      ? (
        evaluatedScores.reduce((sum, score) => sum + score, 0) /
        evaluatedScores.length
      ).toFixed(1)
      : "—";

  const completion = questions.length
    ? Math.round((answeredCount / questions.length) * 100)
    : 0;

  const handleCopy = (index, text) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const handleSaveResult = async () => {
    if (saving) return;

    setSaving(true);
    setSaveMessage("");

    try {
      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error("Please log in to save your result.");
      }

      const response = await fetch(
        `${API_URL}/api/interview-results/save`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            config,
            questions,
            answers,
            evaluations: questions.map((_, index) => evaluations[index] || {}),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to save interview result.");
      }

      setSaveMessage("Interview result saved successfully!");
      if (data.result?._id) {
        setSavedId(data.result._id);
      }
    } catch (err) {
      setSaveMessage(err.message || "Something went wrong while saving.");
    } finally {
      setSaving(false);
    }
  };

  const [pdfError, setPdfError] = useState("");

  const handleDownloadPDF = () => {
    setPdfError("");

    try {
      const doc = new jsPDF();

      // Sanitize text: replace chars unsupported by jsPDF's default Helvetica font
      const sanitize = (text) =>
        String(text || "Not available")
          .replace(/[\u2018\u2019]/g, "'")
          .replace(/[\u201C\u201D]/g, '"')
          .replace(/\u2014/g, "--")
          .replace(/\u2013/g, "-")
          .replace(/\u2026/g, "...")
          .replace(/\u2022/g, "*")
          .replace(/\u2713|\u2714/g, "[ok]")
          .replace(/\u2717|\u2718/g, "[x]")
          .replace(/[\u2726\u2728\u2605\u2606\u2727]/g, "*")
          // Strip any remaining non-Latin1 characters
          .replace(/[^\x00-\xFF]/g, "");

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();

      let y = 20;

      const addText = (text, fontSize = 10, bold = false) => {
        doc.setFont("helvetica", bold ? "bold" : "normal");
        doc.setFontSize(fontSize);

        const lines = doc.splitTextToSize(sanitize(text), pageWidth - 30);
        const lineHeight = fontSize * 0.6;
        const textHeight = lines.length * lineHeight;

        if (y + textHeight > pageHeight - 20) {
          doc.addPage();
          y = 20;
        }

        doc.text(lines, 15, y);
        y += textHeight + 5;
      };

      // Report heading
      addText("CareerPilot - Interview Report", 18, true);
      addText(`Role: ${config?.role || "Not specified"}`);
      addText(`Difficulty: ${config?.difficulty || "Not specified"}`);
      addText(`Interview Type: ${config?.interviewType || "Not specified"}`);
      addText(`Overall Score: ${averageScore}`, 12, true);

      y += 5;
      addText("Interview Questions and Feedback", 14, true);

      (questions || []).forEach((question, index) => {
        const evaluation = evaluations[index];

        y += 3;
        addText(`Question ${index + 1}: ${question}`, 11, true);
        addText(`Your Answer: ${answers?.[index] || "Not answered"}`);
        addText(`Score: ${evaluation?.score ?? "Not evaluated"}`);
        addText(`Feedback: ${evaluation?.feedback || "Not available"}`);
        if (config?.interviewType === "Coding") {
          addText(`Correctness: ${evaluation?.correctness || "Not available"}`);
          addText(`Logic & Approach: ${evaluation?.logicAndApproach || "Not available"}`);
          addText(`Time Complexity: ${evaluation?.timeComplexity || "Not available"}`);
          addText(`Space Complexity: ${evaluation?.spaceComplexity || "Not available"}`);
          addText(`Code Quality: ${evaluation?.codeQuality || "Not available"}`);
        }

        addText(
          `Strengths: ${evaluation?.strengths?.join(", ") || "Not available"}`
        );
        addText(
          `Improvements: ${evaluation?.improvements?.join(", ") || "Not available"}`
        );
        addText(
          `Suggested Answer: ${evaluation?.suggestedAnswer || "Not available"}`
        );
      });

      doc.save("CareerPilot-Interview-Report.pdf");
    } catch (error) {
      console.error("PDF generation error:", error);
      setPdfError("Failed to generate PDF. Please try again.");
    }
  };

  const retryAllIncomplete = () => {
    questions.forEach((_, i) => {
      const ans = (answers[i] || "").trim();
      if (ans && !evaluations[i]) {
        evaluateSingleQuestion(i);
      }
    });
  };

  const activeCount = Object.values(evaluatingMap).filter(Boolean).length;

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-10 text-white font-sans">
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-indigo-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-indigo-400 border border-indigo-500/20">
              CareerPilot · AI Mock Interview
            </span>
            <span className="text-xs text-slate-500">
              {config.role} · {config.difficulty}
            </span>
          </div>

          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl text-slate-100">
            Interview Results & Feedback
          </h1>

          <p className="mt-2 text-slate-400">
            Comprehensive analysis, strengths, actionable improvements, and suggested model answers evaluated by AI.
          </p>
        </div>

        {/* Metrics Grid */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 backdrop-blur">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">AI Average Score</p>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-4xl font-extrabold text-indigo-400">
                {averageScore}
              </span>
              {averageScore !== "—" && (
                <span className="text-sm font-semibold text-slate-500">/ 10</span>
              )}
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Based on {evaluatedScores.length} evaluated {evaluatedScores.length === 1 ? "answer" : "answers"}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 backdrop-blur">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Answers Submitted</p>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-4xl font-extrabold text-slate-100">
                {answeredCount}
              </span>
              <span className="text-sm font-semibold text-slate-500">/ {questions.length}</span>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {questions.length - answeredCount > 0
                ? `${questions.length - answeredCount} unanswered`
                : "All questions attempted"}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 backdrop-blur">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Completion</p>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-4xl font-extrabold text-emerald-400">
                {completion}%
              </span>
            </div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${completion}%` }}
              />
            </div>
          </div>
        </div>

        {/* Global Evaluation In Progress Banner */}
        {activeCount > 0 && (
          <div className="my-6 flex items-center gap-4 rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-5">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
            <div>
              <p className="font-semibold text-indigo-200">
                AI is evaluating your answers...
              </p>
              <p className="text-xs text-indigo-300/80">
                Analyzing answers simultaneously. Responses appear in real time.
              </p>
            </div>
          </div>
        )}

        {/* Partial error notification with retry button */}
        {!loading && Object.keys(questionErrors).length > 0 && (
          <div className="my-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-5">
            <div>
              <p className="font-semibold text-amber-300">
                Some answers need another attempt
              </p>
              <p className="mt-1 text-xs text-amber-200/80">
                {Object.keys(questionErrors).length} question(s) encountered a delay.
              </p>
            </div>
            <button
              onClick={retryAllIncomplete}
              className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500 transition"
            >
              Retry Incomplete Evaluations
            </button>
          </div>
        )}

        {/* Questions list */}
        <div className="mt-10 space-y-6">
          {questions.map((question, i) => {
            const answer = (answers[i] || "").trim();
            const result = evaluations[i];
            const isEvaluatingThis = Boolean(evaluatingMap[i]);
            const hasError = questionErrors[i];

            return (
              <div
                key={i}
                className={`rounded-2xl border bg-slate-900/90 p-6 transition-all ${isEvaluatingThis
                  ? "border-indigo-500 shadow-lg shadow-indigo-500/10 ring-1 ring-indigo-500/30"
                  : "border-slate-800"
                  }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center rounded-lg bg-slate-800 px-3 py-1 text-xs font-bold text-indigo-400">
                    Question {i + 1}
                  </span>

                  {result && (
                    <span
                      className={`inline-flex items-center rounded-full px-3.5 py-1 text-xs font-bold ${result.score >= 8
                        ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                        : result.score >= 6
                          ? "bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
                          : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                        }`}
                    >
                      {result.score}/10 · {result.score >= 8 ? "Excellent" : result.score >= 6 ? "Proficient" : "Needs Improvement"}
                    </span>
                  )}
                </div>

                <h2 className="mt-3 text-lg font-bold text-slate-100">
                  {question}
                </h2>

                <div className="mt-5 rounded-xl bg-slate-950/60 p-4 border border-slate-800/80">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Your Answer</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
                    {answer || <span className="italic text-slate-500">No answer provided.</span>}
                  </p>
                </div>

                {/* AI Evaluation Result */}
                {answer && result && (
                  <div className="mt-6 border-t border-slate-800/80 pt-6">
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-400 font-bold">✦</span>
                      <h3 className="font-bold text-slate-100">AI Evaluation & Coaching</h3>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-slate-300 bg-slate-800/30 p-4 rounded-xl border border-slate-800/60">
                      {result.feedback}
                    </p>
                    {config?.interviewType === "Coding" && (
                      <div className="mt-5 grid gap-4 sm:grid-cols-2">
                        {[
                          ["Correctness", result.correctness],
                          ["Logic & Approach", result.logicAndApproach],
                          ["Time Complexity", result.timeComplexity],
                          ["Space Complexity", result.spaceComplexity],
                          ["Code Quality", result.codeQuality],
                        ].map(([title, value]) => (
                          <div
                            key={title}
                            className="rounded-xl border border-indigo-500/20 bg-indigo-950/20 p-4"
                          >
                            <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                              {title}
                            </h4>
                            <p className="mt-2 text-sm leading-relaxed text-slate-300">
                              {value || "Not available"}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                      <div className="rounded-xl bg-emerald-950/20 border border-emerald-500/20 p-4">
                        <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
                          <span>✓</span> Strengths
                        </h4>
                        <ul className="mt-3 space-y-2 text-xs text-slate-300">
                          {result.strengths.map((item, index) => (
                            <li key={index} className="flex items-start gap-2">
                              <span className="text-emerald-400">•</span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="rounded-xl bg-amber-950/20 border border-amber-500/20 p-4">
                        <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                          <span>💡</span> Areas for Improvement
                        </h4>
                        <ul className="mt-3 space-y-2 text-xs text-slate-300">
                          {result.improvements.map((item, index) => (
                            <li key={index} className="flex items-start gap-2">
                              <span className="text-amber-400">•</span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="mt-5 rounded-xl bg-indigo-950/20 border border-indigo-500/20 p-4">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                          Suggested Model Answer
                        </h4>
                        <button
                          onClick={() => handleCopy(i, result.suggestedAnswer)}
                          className="text-xs text-indigo-400 hover:text-indigo-300 transition"
                        >
                          {copiedIndex === i ? "Copied!" : "Copy Answer"}
                        </button>
                      </div>
                      <p className="mt-2.5 whitespace-pre-wrap text-xs leading-relaxed text-slate-300">
                        {result.suggestedAnswer}
                      </p>
                    </div>
                  </div>
                )}

                {/* Loading state for individual question */}
                {answer && !result && isEvaluatingThis && (
                  <div className="mt-5 flex items-center gap-3 text-xs text-slate-400">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
                    <span>Analyzing answer with AI...</span>
                  </div>
                )}

                {/* Error & Retry state for individual question */}
                {answer && !result && !isEvaluatingThis && (
                  <div className="mt-5 flex items-center justify-between rounded-xl bg-slate-800/40 p-4 border border-slate-800">
                    <p className="text-xs text-amber-300">
                      {hasError || "Waiting for evaluation..."}
                    </p>
                    <button
                      onClick={() => evaluateSingleQuestion(i)}
                      className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition"
                    >
                      Retry Question {i + 1}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Action Buttons */}
        <div className="mt-10 flex flex-wrap items-center gap-4">
          <button
            onClick={handleSaveResult}
            disabled={saving || activeCount > 0}
            className="rounded-xl bg-emerald-600 px-6 py-3.5 font-bold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Saving Result..." : "Save Interview Result"}
          </button>

          <button
            type="button"
            onClick={handleDownloadPDF}
            disabled={saving}
            className="px-6 py-3 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            Download PDF Report
          </button>

          <button
            onClick={() => navigate("/mock-interview")}
            className="rounded-xl bg-slate-800 border border-slate-700 px-6 py-3.5 font-bold text-slate-200 transition hover:bg-slate-700 hover:text-white"
          >
            Start New Interview
          </button>

          {savedId && (
            <button
              onClick={() => navigate(`/interview-details/${savedId}`)}
              className="rounded-xl bg-indigo-600 px-6 py-3.5 font-bold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500"
            >
              View Detailed Report →
            </button>
          )}

          <button
            onClick={() => navigate("/dashboard")}
            className="rounded-xl border border-slate-800 px-6 py-3.5 font-bold text-slate-400 transition hover:text-slate-200 hover:border-slate-700"
          >
            ← Back to Dashboard
          </button>
        </div>

        {saveMessage && (
          <p
            className={`mt-4 text-sm font-medium ${saveMessage.includes("successfully")
              ? "text-emerald-400"
              : "text-red-400"
              }`}
          >
            {saveMessage}
          </p>
        )}

        {pdfError && (
          <p className="mt-4 text-sm font-medium text-red-400">
            {pdfError}
          </p>
        )}
      </div>
    </div>
  );
}

export default InterviewResults;

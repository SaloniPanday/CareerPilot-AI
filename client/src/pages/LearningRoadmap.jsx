import React, { useEffect, useState } from "react";
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function LearningRoadmap() {
  const [roadmap, setRoadmap] = useState(null);
const [loading, setLoading] = useState(true);
const [error, setError] = useState("");

const [completedTasks, setCompletedTasks] = useState(() => {
  try {
    return JSON.parse(
      localStorage.getItem("roadmapCompletedTasks") || "[]"
    );
  } catch {
    return [];
  }
});

const toggleTask = (taskId) => {
  setCompletedTasks((prev) => {
    const updatedTasks = prev.includes(taskId)
      ? prev.filter((id) => id !== taskId)
      : [...prev, taskId];

    localStorage.setItem(
      "roadmapCompletedTasks",
      JSON.stringify(updatedTasks)
    );

    return updatedTasks;
  });
};

const totalTasks =
  roadmap?.weeks?.reduce(
    (total, week) => total + (week.tasks?.length || 0),
    0
  ) || 0;

const completedCount = completedTasks.length;

const progressPercentage =
  totalTasks > 0
    ? Math.min(100, Math.round((completedCount / totalTasks) * 100))
    : 0;

useEffect(() => {
  const fetchRoadmap = async () => {
    try {
      const token = localStorage.getItem("token");

      const response = await axios.get(
        `${API_URL}/api/ai/learning-roadmap`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setRoadmap(response.data.roadmap);
    } catch (err) {
      console.error("Roadmap API Error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to load your learning roadmap."
      );
    } finally {
      setLoading(false);
    }
  };

    fetchRoadmap();
}, []);

// Loading condition
if (loading) {
  return (
    <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
      <p className="text-indigo-400 text-xl animate-pulse">
        Generating your personalized roadmap...
      </p>
    </div>
  );
}

// Error condition
if (error) {
  return (
    <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
      <div className="text-center">
        <p className="text-red-400 text-lg">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-4 px-5 py-2 bg-indigo-600 rounded-lg hover:bg-indigo-700"
        >
          Try Again
        </button>
      </div>
    </div>
  );
}

return (
    
    <div className="min-h-screen bg-slate-950 text-white p-6">
      <div className="max-w-5xl mx-auto">
        <h1 className="text-3xl font-bold text-indigo-400">
          Personalized Learning Roadmap
        </h1>

        <p className="mt-3 text-slate-400">
          Your AI-powered learning plan based on your interview performance.
        </p>
        {/* AI Roadmap Summary */}
<div className="mt-8 bg-slate-900 border border-slate-800 rounded-xl p-6">
  <h2 className="text-xl font-bold text-white">
    Your Performance Summary
  </h2>

  <p className="mt-3 text-slate-300">
    {roadmap?.summary}
  </p>

  <h3 className="mt-6 text-lg font-semibold text-red-400">
    Areas to Improve
  </h3>

  <div className="flex flex-wrap gap-3 mt-3">
    {roadmap?.weakAreas?.map((area, index) => (
      <span
        key={index}
        className="px-4 py-2 bg-red-500/10 text-red-300 border border-red-500/20 rounded-lg"
      >
        {area}
      </span>
    ))}
  </div>
</div>
{/* Weekly Learning Roadmap */}
<div className="mt-8">
  <h2 className="text-2xl font-bold text-indigo-400 mb-6">
    Your 4-Week Learning Plan
    {/* Overall Progress */}
<div className="bg-slate-900 border border-slate-800 rounded-xl p-6 mb-6">
  <div className="flex justify-between items-center mb-3">
    <h3 className="text-lg font-semibold text-white">
      Overall Progress
    </h3>

    <span className="text-indigo-400 font-bold">
      {progressPercentage}%
    </span>
  </div>

  <div className="w-full bg-slate-700 rounded-full h-3">
    <div
      className="bg-indigo-500 h-3 rounded-full transition-all duration-500"
      style={{ width: `${progressPercentage}%` }}
    />
  </div>

  <p className="text-slate-400 text-sm mt-3">
    {completedCount} of {totalTasks} tasks completed
  </p>
</div>
  </h2>

  <div className="grid gap-6">
    {roadmap?.weeks?.map((week) => (
      <div
        key={week.week}
        className="bg-slate-900 border border-slate-800 rounded-xl p-6"
      >
        <div className="flex items-center gap-3 mb-4">
          <span className="bg-indigo-600 px-4 py-2 rounded-lg font-bold">
            Week {week.week}
          </span>

          <h3 className="text-xl font-semibold">
            {week.title}
          </h3>
        </div>

        <h4 className="text-indigo-300 font-semibold mb-2">
          Topics to Learn
        </h4>

        <ul className="list-disc list-inside text-slate-300 space-y-2">
          {week.topics?.map((topic, index) => (
            <li key={index}>{topic}</li>
          ))}
        </ul>

        <h4 className="text-green-400 font-semibold mt-5 mb-2">
          Practical Tasks
        </h4>

        <ul className="list-disc list-inside text-slate-300 space-y-2">
          {week.tasks?.map((task, index) => {
  const taskId = `week-${week.week}-task-${index}`;
  const isCompleted = completedTasks.includes(taskId);

  return (
    <li key={taskId} className="flex items-start gap-3">
      <input
        type="checkbox"
        checked={isCompleted}
        onChange={() => toggleTask(taskId)}
        className="mt-1 h-4 w-4 accent-indigo-500 cursor-pointer"
      />

      <span
        className={
          isCompleted
            ? "text-slate-500 line-through"
            : "text-slate-300"
        }
      >
        {task}
      </span>
    </li>
  );
})}
        </ul>
      </div>
    ))}
  </div>
</div>
      </div>
    </div>
  );
}

export default LearningRoadmap;
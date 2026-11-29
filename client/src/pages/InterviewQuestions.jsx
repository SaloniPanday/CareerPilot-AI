import React, { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const questionBank = {
  Technical: {
    Beginner: [
      "Tell me about yourself and your technical skills.",
      "What is the difference between HTML and CSS?",
      "What is JavaScript?",
      "What is the difference between let, const, and var?",
      "What is an API?",
    ],
    Intermediate: [
      "Explain the difference between props and state in React.",
      "What is the Virtual DOM?",
      "Explain asynchronous JavaScript.",
      "What is a REST API?",
      "How do you handle errors in Express.js?",
    ],
    Advanced: [
      "How would you optimize a large React application?",
      "How would you secure a REST API?",
      "Explain database indexing and its trade-offs.",
      "How would you debug a memory leak in Node.js?",
      "How would you design a scalable backend?",
    ],
  },
  HR: [
    "Tell me about yourself.",
    "Why do you want to join our company?",
    "What are your strengths and weaknesses?",
    "Why should we hire you?",
    "Where do you see yourself in five years?",
  ],
  Behavioral: [
    "Tell me about a challenge you faced and how you solved it.",
    "Describe a time you worked in a team.",
    "How do you handle deadlines and pressure?",
    "What did you learn from a mistake?",
    "How do you handle constructive feedback?",
  ],
  Mixed: [
    "Tell me about yourself.",
    "Explain a project you have built.",
    "What is a REST API?",
    "Describe a difficult problem you solved.",
    "Why should we hire you?",
  ],
  Coding: {
    Frontend: [
      "Write a JavaScript function to deep clone an object without using JSON methods.",
      "Implement a custom debounce function in JavaScript with a delay parameter.",
      "Write a JavaScript function to flatten an arbitrarily nested array of numbers.",
      "Write a function to check whether two strings are anagrams of each other.",
      "Implement a function that groups an array of objects by a specific property key.",
    ],
    Python: [
      "Write a Python function to reverse a string without using slicing [::-1].",
      "Write a Python program to find two numbers in a list that sum to a target value.",
      "Write a Python function to check whether a given string is a palindrome.",
      "Write a program to remove duplicates from a list while preserving original element order.",
      "Write a recursive Python function to calculate the factorial of a positive integer.",
    ],
    Java: [
      "Write a Java method to reverse a string in-place without using StringBuilder.reverse().",
      "Write a Java program to find the second largest element in an integer array.",
      "Write a program to check whether a given number is prime in Java.",
      "Write a Java program to count the frequency of each character in a string.",
      "Write a Java method to check if a string contains balanced brackets: (), {}, [].",
    ],
    General: [
    "Write a C++ program to reverse a string.",
    "Find the largest element in an array using C++.",
    "Write a C++ program to check whether a number is prime.",
    "Write a C++ program to find the factorial using recursion.",
    "Implement binary search in C++.",
],
  },
};

const InterviewQuestions = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const config = location.state || {
    role: "Frontend Developer",
    difficulty: "Beginner",
    interviewType: "Technical",
  };

  const getQuestions = () => {
    if (config.interviewType === "Technical") {
      return (
        questionBank.Technical[config.difficulty] ||
        questionBank.Technical.Beginner
      );
    }
    if (config.interviewType === "Coding") {
      const r = (config.role || "").toLowerCase();
      if (r.includes("python")) return questionBank.Coding.Python;
      if (r.includes("java")) return questionBank.Coding.Java;
      if (r.includes("c++")) return questionBank.Coding.General;
      return questionBank.Coding.General;
    }
    return questionBank[config.interviewType] || questionBank.Mixed;
  };

  const [questions, setQuestions] = useState(getQuestions);
  const [isGenerating, setIsGenerating] = useState(true);
  const [generationError, setGenerationError] = useState("");

  useEffect(() => {
    const generateQuestions = async () => {
      try {
        const token = localStorage.getItem("token");

        const response = await fetch(
          `${API_URL}/api/ai/generate-questions`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({
              role: config.role,
              difficulty: config.difficulty,
              interviewType: config.interviewType,
              mode: config.mode || "general",
            }),
            signal: AbortSignal.timeout(6000), // 6-second timeout to prevent infinite buffering
          }
        );

        if (!response.ok) {
          throw new Error(`Server returned ${response.status}`);
        }

        const data = await response.json();
        console.log("Coding API Response:", data);

        if (
          data?.success &&
          Array.isArray(data.questions) &&
          data.questions.length === 5 &&
          data.questions.every((q) => typeof q === "string" && q.trim())
        ) {
          setQuestions(data.questions);
        } else {
          // If structure is not exact, fallback to standard bank
          setQuestions(getQuestions());
        }
      } catch (error) {
        console.warn(
          "AI question generation notice (using curated bank):",
          error.message
        );
        // Fallback to role-specific question bank so user is never stuck
        setQuestions(getQuestions());
      } finally {
        setIsGenerating(false);
      }
    };

    generateQuestions();
  }, []);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [voiceLanguage, setVoiceLanguage] = useState("en-IN");
  const [timeLeft, setTimeLeft] = useState(120);
  useEffect(() => {
    if (timeLeft <= 0) return;

    const timer = setInterval(() => {
      setTimeLeft((previous) => previous - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [timeLeft]);
  useEffect(() => {
    setTimeLeft(120);
  }, [currentIndex]);

 const currentQuestion = questions?.[currentIndex] || "";
  const startVoiceRecognition = () => {
    if (timeLeft === 0) {
      setVoiceError("Time is up! You cannot record your answer.");
      return;
    }
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setVoiceError(
        "Speech recognition is not supported. Please use Google Chrome."
      );
      return;
    }

    const recognition = new SpeechRecognition();

    recognition.lang = voiceLanguage;
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setIsListening(true);
      setVoiceError("");
    };

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;

      setAnswers((previous) => ({
        ...previous,
        [currentIndex]: (
          (previous[currentIndex] || "") +
          " " +
          transcript
        ).trim(),
      }));
    };

    recognition.onerror = () => {
      setVoiceError("Microphone error. Please try again.");
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.start();
  };

  const speakQuestion = () => {
    if (!("speechSynthesis" in window)) {
      alert("Text-to-Speech is not supported in this browser.");
      return;
    }

    if (!currentQuestion) {
      alert("Question not found.");
      return;
    }

    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(currentQuestion);
    speech.onstart = () => {
      speech.isPlaying = true;
    };

    speech.lang = voiceLanguage;
    speech.rate = 0.9;
    speech.pitch = 1;

    speech.onerror = (event) => {
      if (
        event.error === "canceled" ||
        event.error === "interrupted" ||
        !speech.isPlaying
      ) {
        return;
      }

      console.error("Speech error:", event.error);
      alert("Unable to play question. Please try again.");
    };

    window.speechSynthesis.speak(speech);
  };
  const progress = ((currentIndex + 1) / questions.length) * 100;
  const isLastQuestion = currentIndex === questions.length - 1;

  const handleNext = () => {
    window.speechSynthesis.cancel();
    if (!isLastQuestion) {
      setCurrentIndex((index) => index + 1);
    } else {
      const answersArray = questions.map((_, i) => answers[i] || "");
      const interviewData = { config, questions, answers: answersArray };
      sessionStorage.setItem("interviewData", JSON.stringify(interviewData));
      navigate("/mock-interview/results", {
        state: interviewData,
      });
    }
  };

  if (isGenerating) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600"></div>

          <h2 className="mt-5 text-xl font-bold text-slate-800">
            AI is preparing your interview...
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            Generating personalized questions for you.
          </p>
        </div>
      </div>
    );
  }

  if (generationError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-lg">
          <h2 className="text-xl font-bold text-red-600">
            Unable to Generate Questions
          </h2>

          <p className="mt-3 text-slate-600">
            {generationError}
          </p>

          <button
            onClick={() => navigate("/mock-interview")}
            className="mt-6 rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-700"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white px-5 py-5">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <h1 className="text-xl font-bold text-indigo-700">CareerPilot</h1>

          <button
            onClick={() => navigate("/mock-interview")}
            className="text-sm font-semibold text-slate-500 hover:text-indigo-600"
          >
            Exit Interview
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-10 sm:py-14">
        <p className="text-sm font-medium text-indigo-600">
          {config.role} · {config.difficulty} · {config.interviewType}
        </p>

        <h2 className="mt-2 text-3xl font-extrabold text-slate-900">
          Mock Interview
        </h2>

        <div className="mt-5">
          <label className="mb-2 block text-sm font-semibold text-slate-700">
            Voice Language
          </label>

          <select
            value={voiceLanguage}
            onChange={(e) => setVoiceLanguage(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
          >
            <option value="en-IN">English</option>
            <option value="hi-IN">Hindi</option>
          </select>
        </div>

        <div className="mt-7 flex justify-between text-sm">
          <span className="font-semibold text-slate-700">
            Question {currentIndex + 1} of {questions.length}
          </span>
          <span className="text-slate-500">
            {Math.round(progress)}% complete
          </span>
          <span
            className={`font-bold ${timeLeft <= 30 ? "text-red-600" : "text-green-600"
              }`}
          >
            ⏱️ {Math.floor(timeLeft / 60)}:
            {String(timeLeft % 60).padStart(2, "0")}
          </span>
        </div>
        {timeLeft === 0 && (
          <p className="mt-3 text-sm font-semibold text-red-600">
            ⏰ Time's up! Please move to the next question.
          </p>
        )}

        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-indigo-600 transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>

        <section className="mt-7 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-100 font-bold text-indigo-700">
            Q{currentIndex + 1}
          </div>

          <h3 className="mt-6 text-xl font-bold leading-8 text-slate-900">
            {currentQuestion}
          </h3>

          <button
            type="button"
            onClick={speakQuestion}
            className="mt-4 rounded-xl bg-green-600 px-5 py-3 text-sm font-semibold text-white hover:bg-green-700"
          >
            🔊 Listen to Question
          </button>

          <label
            htmlFor="answer"
            className="mb-3 mt-7 block text-sm font-semibold text-slate-700"
          >
            Your Answer
          </label>

          <div className="mb-4">
            <button
              type="button"
              onClick={startVoiceRecognition}
              disabled={isListening || timeLeft === 0}
              className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {isListening ? "🎙 Listening..." : "🎤 Speak Your Answer"}
            </button>

            {voiceError && (
              <p className="mt-2 text-sm text-red-500">
                {voiceError}
              </p>
            )}
          </div>
          <textarea
            id="answer"
            rows={8}
            disabled={timeLeft === 0}
            value={answers[currentIndex] || ""}
            onChange={(e) =>
              setAnswers((previous) => ({
                ...previous,
                [currentIndex]: e.target.value,
              }))
            }
            placeholder={
              config.interviewType === "Coding"
                ? "// Write your code solution here...\n// e.g. function implementation, edge case handling, logic"
                : "Write your answer here..."
            }
            className={`w-full rounded-xl border border-slate-200 p-4 text-sm leading-6 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 ${
              config.interviewType === "Coding"
                ? "font-mono bg-slate-900 text-emerald-400 placeholder-slate-500"
                : ""
            }`}
          />

          <div className="mt-7 flex flex-col-reverse justify-between gap-3 sm:flex-row">
            <button
              onClick={() => {
                window.speechSynthesis.cancel();
                setCurrentIndex((index) => Math.max(0, index - 1));
              }}
              disabled={currentIndex === 0}
              className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              ← Previous
            </button>

            <button
              onClick={handleNext}
              className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              {isLastQuestion ? "Finish Interview →" : "Next Question →"}
            </button>
          </div>
        </section>

        <p className="mt-6 text-center text-xs text-slate-400">
          Your answers are kept in this session for now.
        </p>
      </main>
    </div>
  );
};

export default InterviewQuestions;

const mongoose = require("mongoose");
const Resume = require("../models/Resume");
const InterviewResult = require("../models/InterviewResult");
const fs = require("fs");
const pdfParse = require("pdf-parse");

let GoogleGenAI;
try {
  GoogleGenAI = require("@google/genai").GoogleGenAI;
} catch (e) {
  GoogleGenAI = null;
}

/**
 * Clean and parse JSON from an AI response.
 *
 * Models return responses in several shapes:
 *   A) Plain JSON string
 *   B) ```json\n{...}\n```  — markdown JSON fence
 *   C) Reasoning text + ```cpp\n...\n``` + bare JSON at the end
 *   D) Reasoning text with unfenced prose followed by a bare {...} block
 *   E) JSON anywhere in a long reasoning trace
 */
function extractJSON(rawText) {
  if (!rawText || typeof rawText !== "string") return null;

  // 1. Direct parse — cheapest path, handles shape A
  try {
    return JSON.parse(rawText.trim());
  } catch (_) {}

  // 2. Strip all non-JSON code fences so their braces don't interfere.
  //    Keeps ```json fences intact for step 3.
  const stripped = rawText.replace(/```(?!json)[\w]*\n[\s\S]*?```/g, " ");

  // 3. Try every ```json fence (handles shapes B and C)
  const jsonFenceRe = /```json\s*([\s\S]*?)```/g;
  let m;
  while ((m = jsonFenceRe.exec(stripped)) !== null) {
    try { return JSON.parse(m[1].trim()); } catch (_) {}
  }

  // 4. Try bare ``` fences that start with { (some models skip the language tag)
  const bareFenceRe = /```\s*(\{[\s\S]*?\})\s*```/g;
  while ((m = bareFenceRe.exec(stripped)) !== null) {
    try { return JSON.parse(m[1].trim()); } catch (_) {}
  }

  // 5. Scan ALL { positions in the stripped text using a brace-counter.
  //    Try each one until we find a substring that parses as valid JSON.
  //    This handles shape D/E where the JSON object is preceded by prose
  //    that itself contains { characters (e.g. "Let's use format: {...}").
  for (let si = 0; si < stripped.length; si++) {
    if (stripped[si] !== "{") continue;

    let depth = 0;
    let inStr = false;
    let esc = false;

    for (let i = si; i < stripped.length; i++) {
      const ch = stripped[i];
      if (esc) { esc = false; continue; }
      if (ch === "\\" && inStr) { esc = true; continue; }
      if (ch === '"') { inStr = !inStr; continue; }
      if (inStr) continue;
      if (ch === "{") depth++;
      else if (ch === "}") {
        depth--;
        if (depth === 0) {
          try {
            const candidate = JSON.parse(stripped.substring(si, i + 1));
            // Only accept if it looks like an evaluation object (has score or questions)
            if (candidate && typeof candidate === "object" &&
                ("score" in candidate || "questions" in candidate || "weeks" in candidate)) {
              return candidate;
            }
          } catch (_) {}
          break; // This { didn't yield valid JSON, try next {
        }
      }
    }
  }

  return null;
}

/**
 * Validate and normalize evaluation structure.
 */
function normalizeEvaluation(evalObj) {
  if (!evalObj || typeof evalObj !== "object") return null;

  let score = Number(evalObj.score);
  if (isNaN(score)) score = 7;
  score = Math.max(0, Math.min(10, Math.round(score)));

  const strengths = Array.isArray(evalObj.strengths)
    ? evalObj.strengths.filter((s) => typeof s === "string" && s.trim())
    : [];
  if (strengths.length === 0) {
    strengths.push("Addressed the question with relevant context");
  }

  const improvements = Array.isArray(evalObj.improvements)
    ? evalObj.improvements.filter((s) => typeof s === "string" && s.trim())
    : [];
  if (improvements.length === 0) {
    improvements.push("Elaborate on real-world edge cases and trade-offs");
  }

  const feedback =
    typeof evalObj.feedback === "string" && evalObj.feedback.trim()
      ? evalObj.feedback.trim()
      : "Good attempt. Practice structuring your answers with clear technical examples.";

  const suggestedAnswer =
    typeof evalObj.suggestedAnswer === "string" && evalObj.suggestedAnswer.trim()
      ? evalObj.suggestedAnswer.trim()
      : "A comprehensive answer should define the core concept, discuss practical use cases, and outline trade-offs.";

  return {
    score,
    correctness: (typeof evalObj.correctness === "string" && evalObj.correctness.trim()) ? evalObj.correctness.trim() : "Partially correct — verify edge cases and boundary conditions.",
    logicAndApproach: (typeof evalObj.logicAndApproach === "string" && evalObj.logicAndApproach.trim()) ? evalObj.logicAndApproach.trim() : "The approach addresses the core problem, but could be optimized further.",
    timeComplexity: (typeof evalObj.timeComplexity === "string" && evalObj.timeComplexity.trim()) ? evalObj.timeComplexity.trim() : "Not analyzed — consider reviewing your loop and recursion structures.",
    spaceComplexity: (typeof evalObj.spaceComplexity === "string" && evalObj.spaceComplexity.trim()) ? evalObj.spaceComplexity.trim() : "Not analyzed — review auxiliary space used by your solution.",
    codeQuality: (typeof evalObj.codeQuality === "string" && evalObj.codeQuality.trim()) ? evalObj.codeQuality.trim() : "Ensure consistent naming, proper indentation, and meaningful variable names.",
    strengths,
    improvements,
    feedback,
    suggestedAnswer,
  };
}

/**
 * High-speed fallback evaluation used when remote APIs fail or timeout.
 */
function generateFallbackEvaluation(question, answer, role, difficulty, interviewType) {
  const trimmed = (answer || "").trim();
  const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;
  const isCoding = (interviewType || "").toLowerCase() === "coding";

  let score = 6;
  if (wordCount >= 40) score = 8;
  else if (wordCount >= 20) score = 7;
  else if (wordCount >= 10) score = 6;
  else score = 4;

  const base = {
    score,
    strengths: [
      "Addresses the core interview concept directly",
      "Uses appropriate technical terminology for the topic",
      ...(wordCount >= 20 ? ["Provides a clear and concise explanation"] : []),
    ],
    improvements: [
      "Elaborate on practical production use cases and trade-offs",
      "Mention underlying architectural or lifecycle mechanics",
    ],
    feedback: `Solid attempt for a ${difficulty || "Intermediate"} ${role || "Software Engineer"
      } interview question. Your answer touches the key concepts well. To reach senior level, expand on real-world edge cases and how this behaves in production.`,
    suggestedAnswer: `For "${question}": A complete, high-scoring answer clearly defines the core concept in the first sentence, explains the underlying mechanics (e.g. lifecycle, memory, or protocol flow), and gives a concrete project example demonstrating how it is used in practice.`,
  };

  if (isCoding) {
    base.correctness = wordCount >= 10
      ? "Your solution appears to handle the basic case. Verify edge cases such as empty inputs, negative numbers, or large values."
      : "Insufficient code submitted to verify correctness. Ensure your solution compiles and covers the main test cases.";
    base.logicAndApproach = wordCount >= 20
      ? "The approach demonstrates a reasonable understanding of the problem. Consider whether a more optimal algorithm (e.g. two-pointer, hash map) could improve performance."
      : "The logic is minimal. Expand your solution to clearly demonstrate your algorithm step by step.";
    base.timeComplexity = "Unable to fully analyze — aim to identify the dominant loop or recursion and express complexity in Big-O notation (e.g. O(n), O(n log n)).";
    base.spaceComplexity = "Unable to fully analyze — identify any extra data structures used and state whether the solution is O(1) auxiliary space or higher.";
    base.codeQuality = "Use meaningful variable names, add comments for key logic steps, and ensure consistent indentation. Avoid magic numbers.";
  }

  return base;
}

/**
 * Call Gemini API directly with a strict 6s timeout.
 */
async function callGemini(systemPrompt, userPrompt) {
  console.log("[Gemini] Function started");

console.log("[Gemini] API key available:", !!(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY));

console.log("[Gemini] SDK available:", !!GoogleGenAI);
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey || !GoogleGenAI) return null;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const responsePromise = ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `${systemPrompt}\n\nCandidate Submission:\n${userPrompt}`,
    });

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Gemini timeout after 15 seconds")), 15000)
    );

    const response = await Promise.race([responsePromise, timeoutPromise]);
    const text = typeof response?.text === "function" ? response.text() : response?.text;
    if (text) {
      const parsed = extractJSON(text);
      if (parsed) return normalizeEvaluation(parsed);
    }
  } catch (err) {
  console.error("[Gemini ERROR DETAILS]", err);
}
  return null;
}

/**
 * Extract the best text from an OpenRouter message.
 * Reasoning models (Nemotron, LFM) return content=null and put their
 * output in message.reasoning. This helper checks both fields.
 */
function extractMessageText(message) {
  if (!message) return null;
  if (typeof message.content === "string" && message.content.trim()) {
    return message.content.trim();
  }
  if (typeof message.reasoning === "string" && message.reasoning.trim()) {
    return message.reasoning.trim();
  }
  return null;
}

/**
 * Call OpenRouter for interview evaluation.
 * Each model gets its own AbortSignal so the router (which randomly picks
 * slow models) gets a shorter leash than the reliable direct models.
 */
async function callOpenRouter(systemPrompt, userPrompt) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return null;

  // Model list with individual timeouts.
  // - openrouter/free: 15s — randomly picks models; fail fast if slow.
  // - nvidia/nemotron-3.5-lightning:free: 25s — direct, reliable, confirmed working.
  // - google/gemma-4-31b-it:free: 25s — high quality but frequently 429'd upstream.
  // liquid/lfm-3-1.7b:free excluded: truncates JSON mid-value at 3000 tokens.
  const candidateModels = [
    { id: "openrouter/free",                    timeout: 15000 },
    { id: "nvidia/nemotron-3.5-lightning:free",  timeout: 25000 },
    { id: "google/gemma-4-31b-it:free",          timeout: 25000 },
  ];

  for (const { id: model, timeout } of candidateModels) {
    try {
      console.log(`[OpenRouter] Requesting ${model}...`);

      const response = await fetch(
        "https://openrouter.ai/api/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "https://careerpilot.app",
            "X-Title": "CareerPilot",
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
            temperature: 0.2,
            max_tokens: 3000,
            // Force the model to output valid JSON — eliminates markdown fences,
            // reasoning preambles, and all non-JSON text from the response.
            // Supported by most OpenRouter models. Falls back to our extractJSON
            // parser for models that ignore this hint.
            response_format: { type: "json_object" },
          }),
          signal: AbortSignal.timeout(timeout),
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error("[OpenRouter HTTP ERROR]", {
          model,
          status: response.status,
          error: errorText.substring(0, 200),
        });
        continue;
      }

      const data = await response.json();
      const message = data.choices?.[0]?.message;
      const rawText = extractMessageText(message);

      if (rawText) {
        const parsed = extractJSON(rawText);
        if (parsed) {
          const normalized = normalizeEvaluation(parsed);
          if (normalized) {
            console.log(`[OpenRouter] Evaluation completed using ${model}`);
            return normalized;
          }
        }
        console.warn(`[OpenRouter] ${model} responded but JSON parse failed. Raw (200): ${rawText.substring(0, 200)}`);
      } else {
        console.warn(`[OpenRouter] ${model} returned empty content and reasoning.`);
      }
    } catch (err) {
      console.error(`[OpenRouter ERROR] ${model}:`, err.message);
    }
  }

  return null;
}

async function callOpenRouterForRoadmap(userPrompt) {
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) return null;

  // liquid/lfm-3-1.7b:free first — fastest confirmed working model.
  // particle-ai/particle-1:free removed: consistently times out.
  const candidateModels = [
    "liquid/lfm-3-1.7b:free",
    "openrouter/free",
    "google/gemma-4-31b-it:free",
  ];

  for (const model of candidateModels) {
    try {
      console.log(`[Roadmap] Requesting ${model}...`);

      const response = await fetch(
        "https://openrouter.ai/api/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "https://careerpilot.app",
            "X-Title": "CareerPilot",
          },
          body: JSON.stringify({
            model,
            messages: [
              {
                role: "system",
                content:
                  "You are an expert career mentor. Create a practical personalized learning roadmap. Return only valid JSON.",
              },
              {
                role: "user",
                content: userPrompt,
              },
            ],
            temperature: 0.3,
            max_tokens: 2000,
          }),
          signal: AbortSignal.timeout(25000),
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.warn(`[Roadmap] ${model} HTTP ${response.status}: ${errorText.substring(0, 150)}`);
        if (response.status === 429) {
          await new Promise((r) => setTimeout(r, 1500));
        }
        continue;
      }

      const data = await response.json();
      const message = data.choices?.[0]?.message;
      const rawText = extractMessageText(message);

      if (rawText) {
        const parsed = extractJSON(rawText);

        if (parsed && typeof parsed === "object" && Array.isArray(parsed.weeks)) {
          console.log(`[Roadmap] Generated using ${model}`);
          return parsed;
        }
      }
    } catch (error) {
      console.warn(`[Roadmap] ${model} skipped: ${error.message}`);
    }
  }

  return null;
}

const evaluateInterviewAnswer = async (req, res) => {
  try {
    const { question, answer, role, difficulty, interviewType } = req.body;

    if (
      typeof question !== "string" ||
      !question.trim() ||
      typeof answer !== "string" ||
      !answer.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Question and answer are required.",
      });
    }

    const isCodingInterview =
      (interviewType || "").toLowerCase() === "coding";

    const codingSystemPrompt = `You are an expert C++ coding interviewer. Output ONLY a JSON object — no markdown, no code blocks, no explanation outside the JSON.

Evaluate the candidate's code on: correctness, logic/approach, time complexity, space complexity, and code quality.

Required JSON format (keep all string values concise, under 120 characters each):
{"score":8,"correctness":"...","logicAndApproach":"...","timeComplexity":"O(n) - reason","spaceComplexity":"O(1) - reason","codeQuality":"...","strengths":["point1","point2"],"improvements":["point1","point2"],"feedback":"2 sentences max.","suggestedAnswer":"1-2 sentences max."}

Rules: score 0-10 integer. Evaluate logic, not just length. No invented test results.`;

    const systemPrompt = `You are an expert interviewer evaluating a ${role || "Software Engineer"} candidate (${difficulty || "Intermediate"} level). Output ONLY a JSON object — no markdown, no explanation outside the JSON.

Required JSON format (keep all string values concise):
{"score":8,"strengths":["point1","point2"],"improvements":["point1","point2"],"feedback":"2 sentences max.","suggestedAnswer":"2-3 sentences max."}

Rules: score integer 0-10. strengths and improvements are arrays of 2 short strings each.`;

    const userPrompt = `Role: ${role || "Software Engineer"}
Difficulty: ${difficulty || "Intermediate"}
Interview Type: ${interviewType || "Technical"}
Question: ${question}

${isCodingInterview ? "Candidate's submitted code:" : "Candidate answer:"}
${answer}`;

    // Worst-case chain: openrouter/free 15s + nemotron 25s + gemma 25s = 65s.
    // Outer deadline of 70s gives a 5s buffer above the absolute worst case.
    const evaluationPromise = async () => {
      console.log("[Evaluation] Trying Gemini...");

      let result = await callGemini(
        isCodingInterview ? codingSystemPrompt : systemPrompt,
        userPrompt
      );

      if (result) {
        console.log("[Evaluation] Gemini succeeded");
      } else {
        console.log("[Evaluation] Gemini failed or skipped, trying OpenRouter...");

        result = await callOpenRouter(
          isCodingInterview ? codingSystemPrompt : systemPrompt,
          userPrompt
        );

        if (result) {
          console.log("[Evaluation] OpenRouter succeeded");
        } else {
          console.log("[Evaluation] All AI providers failed, using fallback");
        }
      }

      return result;
    };

    const timeoutPromise = new Promise((resolve) =>
      setTimeout(() => {
        console.warn("[Evaluation] 70s hard deadline reached, using smart fallback.");
        resolve(null);
      }, 70000)
    );

    let evaluation = await Promise.race([evaluationPromise(), timeoutPromise]);

    if (!evaluation) {
      evaluation = generateFallbackEvaluation(question, answer, role, difficulty, interviewType);
    }

    return res.status(200).json({
      success: true,
      evaluation,
    });
  } catch (error) {
    console.error("AI evaluation controller error:", error);

    const fallback = generateFallbackEvaluation(
      req.body?.question || "Interview Question",
      req.body?.answer || "",
      req.body?.role,
      req.body?.difficulty,
      req.body?.interviewType
    );

    return res.status(200).json({
      success: true,
      evaluation: fallback,
    });
  }
};
const callOpenRouterForQuestions = async (prompt) => {
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    throw new Error("OpenRouter API key not configured.");
  }

  // liquid/lfm-2.5-2.6b:free and nvidia/nemotron-3.5-lightning:free are no
  // longer available as free-tier. Replaced with verified working models.
  const candidateModels = [
    "liquid/lfm-3-1.7b:free",
    "openrouter/free",
    "google/gemma-4-31b-it:free",
  ];

  for (const model of candidateModels) {
    try {
      console.log(`[Questions] Requesting ${model}...`);

      const response = await fetch(
        "https://openrouter.ai/api/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "https://careerpilot.app",
            "X-Title": "CareerPilot",
          },
          body: JSON.stringify({
            model,
            messages: [
              {
                role: "system",
                content:
                  "You are an expert technical interviewer. Return only valid JSON.",
              },
              {
                role: "user",
                content: prompt,
              },
            ],
            temperature: 0.7,
            max_tokens: 1500,
          }),
          signal: AbortSignal.timeout(25000),
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.warn(`[Questions] ${model} HTTP ${response.status}: ${errorText.substring(0, 150)}`);
        if (response.status === 429) {
          await new Promise((r) => setTimeout(r, 1500));
        }
        continue;
      }

      const data = await response.json();
      const message = data.choices?.[0]?.message;
      const rawText = extractMessageText(message);

      if (rawText) {
        const parsed = extractJSON(rawText);
        if (parsed && Array.isArray(parsed.questions) && parsed.questions.length >= 5) {
          console.log(`[Questions] Generated using ${model}`);
          return parsed.questions.slice(0, 5);
        }
      }
    } catch (error) {
      console.warn(`[Questions] ${model} failed: ${error.message}`);
    }
  }

  throw new Error("Unable to generate interview questions.");
};

/**
 * High-speed fallback questions used when AI models fail or timeout.
 */
function generateFallbackQuestions(role = "C++ Developer", difficulty = "Intermediate", interviewType = "Technical", codingLanguage = "C++") {
  const roleLower = (role || "").toLowerCase();
  const typeLower = (interviewType || "").toLowerCase();
  const langLower = (codingLanguage || "").toLowerCase();

  if (typeLower === "coding") {
    // If Python
    if (langLower.includes("python") || (roleLower.includes("python") && !langLower.includes("c++"))) {
      return [
        "Write a Python function to reverse a string without using slicing [::-1].",
        "Write a Python program to find two numbers in a list that sum to a target value.",
        "Write a Python function to check whether a given string is a palindrome.",
        "Write a program to remove duplicates from a list while preserving original element order.",
        "Write a recursive Python function to calculate the factorial of a positive integer.",
      ];
    }
    // If Java
    if (
      (langLower.includes("java") && !langLower.includes("javascript")) ||
      (roleLower.includes("java") && !roleLower.includes("javascript") && !langLower.includes("c++"))
    ) {
      return [
        "Write a Java method to reverse a string in-place without using StringBuilder.reverse().",
        "Write a Java program to find the second largest element in an integer array.",
        "Write a program to check whether a given number is prime in Java.",
        "Write a Java program to count the frequency of each character in a string.",
        "Write a Java method to check if a string contains balanced brackets: (), {}, [].",
      ];
    }
    // If explicit JavaScript chosen
    if (langLower.includes("javascript") || langLower.includes("js")) {
      return [
        "Write a JavaScript function to deep clone an object without using JSON methods.",
        "Implement a custom debounce function in JavaScript with a delay parameter.",
        "Write a JavaScript function to flatten an arbitrarily nested array of numbers.",
        "Write a function to check whether two strings are anagrams of each other.",
        "Implement a function that groups an array of objects by a specific property key.",
      ];
    }
    // Default to C++ coding questions
    return [
      "Write a C++ program to reverse a string.",
      "Find the largest element in an array using C++.",
      "Write a C++ program to check whether a number is prime.",
      "Write a C++ program to find the factorial using recursion.",
      "Implement binary search in C++.",
    ];
  }

  if (typeLower === "hr") {
    return [
      "Tell me about yourself and your professional background.",
      `Why are you interested in working as a ${role}?`,
      "What are your greatest professional strengths and an area you are currently improving?",
      "Describe a situation where you had to manage tight deadlines or workplace pressure.",
      "Where do you see yourself professionally in the next 3 to 5 years?",
    ];
  }

  if (typeLower === "behavioral") {
    return [
      "Describe a challenging technical obstacle you encountered and how you resolved it.",
      "Tell me about a time you had a disagreement with a team member and how you reached alignment.",
      "How do you prioritize competing deadlines when project requirements shift unexpectedly?",
      "Share an example of a mistake you made on a project and what steps you took to learn from it.",
      "How do you handle constructive feedback during code reviews or performance evaluations?",
    ];
  }

  if (typeLower === "mixed") {
    return [
      "Tell me about yourself and an impactful project you recently worked on.",
      `What are the most critical technical skills required for a successful ${role}?`,
      "Explain how you approach debugging an unfamiliar or complex issue in production.",
      "Describe a time you collaborated across teams to deliver an important feature.",
      "Why should our company hire you for this role?",
    ];
  }

  // Role-specific Technical Fallbacks
  if (roleLower.includes("c++") || roleLower.includes("cpp")) {
    return [
      "Explain the difference between pointers and references in C++.",
      "What is RAII (Resource Acquisition Is Initialization) and why is it essential in C++?",
      "Explain virtual functions, virtual destructors, and the vtable mechanism in C++.",
      "What are move semantics and rvalue references (&&) introduced in C++11?",
      "Explain the difference between stack and heap memory allocation in C++.",
    ];
  }

  if (roleLower.includes("frontend") || roleLower.includes("react")) {
    return [
      "Explain how the Virtual DOM and reconciliation work in React.",
      "What strategies do you use for state management and preventing unnecessary component re-renders?",
      "How do you handle asynchronous data fetching, error boundaries, and loading states in single-page apps?",
      "What techniques do you employ to optimize Core Web Vitals and front-end bundle performance?",
      "Explain the differences and trade-offs between CSR, SSR, and SSG.",
    ];
  }

  if (roleLower.includes("backend") || roleLower.includes("node")) {
    return [
      "How does the Node.js event loop handle asynchronous I/O and CPU-intensive operations?",
      "How would you design and implement secure authentication and authorization using JWT or sessions?",
      "Explain database indexing strategies, transactions (ACID), and how to avoid N+1 query bottlenecks.",
      "How do you structure error handling, centralized logging, and rate limiting in production Express APIs?",
      "Describe how you would design a horizontally scalable backend service using caching layers like Redis.",
    ];
  }

  if (roleLower.includes("full stack") || roleLower.includes("mern")) {
    return [
      "How do you design RESTful API contracts that cleanly integrate with modern frontend frameworks?",
      "Explain how you manage state and authentication tokens securely across client and server.",
      "Describe your approach to database schema design and optimization in MongoDB or PostgreSQL.",
      "How do you handle end-to-end performance bottlenecks spanning both frontend and backend?",
      "What deployment strategies and CI/CD practices do you follow for full-stack applications?",
    ];
  }

  if (roleLower.includes("data") || roleLower.includes("python")) {
    return [
      "Explain how memory management and the Global Interpreter Lock (GIL) work in Python.",
      "How do you handle data cleaning, missing values, and anomalies in large production datasets?",
      "Explain the difference between SQL and NoSQL databases for analytical workloads.",
      "How do you profile, identify, and optimize slow-running database queries or data transformations?",
      "Describe how you structure and maintain data pipelines for reliability and idempotency.",
    ];
  }

  return [
    `What are the core architectural principles you follow when building a ${role} application?`,
    "How do you ensure code maintainability, testability, and modularity across a growing codebase?",
    "Explain how you isolate and debug a critical production defect that cannot be easily reproduced locally.",
    "Describe your approach to API design, contract versioning, and backwards compatibility.",
    "How do you balance rapid feature delivery with managing technical debt under tight deadlines?",
  ];
}

const generateInterviewQuestions = async (req, res) => {
  try {
    const body = req.body || {};
    const config = body.config || {};

    // Flexible parameter extraction supporting aliases, casing, and nested config
    const role = (
      body.role ||
      config.role ||
      body.jobRole ||
      config.jobRole ||
      body.job_role ||
      config.job_role ||
      body.Role ||
      ""
    ).toString().trim();

    const difficulty = (
      body.difficulty ||
      config.difficulty ||
      body.level ||
      config.level ||
      body.Difficulty ||
      "Intermediate"
    ).toString().trim();

    const interviewType = (
      body.interviewType ||
      config.interviewType ||
      body.interview_type ||
      config.interview_type ||
      body.type ||
      config.type ||
      body.InterviewType ||
      "Technical"
    ).toString().trim();

    const mode = (
      body.mode ||
      config.mode ||
      "general"
    ).toString().trim();

    const codingLanguage = (
      body.codingLanguage ||
      config.codingLanguage ||
      body.language ||
      config.language ||
      "C++"
    ).toString().trim();

    if (!role) {
      return res.status(400).json({
        success: false,
        message: "Job role is required (e.g. 'Frontend Developer', 'Backend Developer', 'Software Engineer').",
      });
    }

    // Fast-path: If Coding interview, immediately return role/language-tailored coding questions
    if (interviewType.toLowerCase() === "coding") {
      return res.status(200).json({
        success: true,
        message: "Coding interview questions generated successfully.",
        questions: generateFallbackQuestions(role, difficulty, interviewType, codingLanguage),
      });
    }

    // Resume-based and general question generation
    let resumeText = "";
    const userId = req.user?.id || req.user?._id;

    if (mode === "resume") {
      if (mongoose.connection.readyState !== 1) {
        console.warn("Database not connected, proceeding in general mode.");
      } else {
        try {
          const resume = await Promise.race([
            Resume.findOne({ userId }).sort({ createdAt: -1 }),
            new Promise((_, reject) => setTimeout(() => reject(new Error("Resume fetch timeout")), 2000))
          ]);

          if (resume && resume.filePath && fs.existsSync(resume.filePath)) {
            const dataBuffer = fs.readFileSync(resume.filePath);
            const pdfData = await pdfParse(dataBuffer);
            resumeText = pdfData.text;
          }
        } catch (resumeErr) {
          console.warn("Resume retrieval skipped:", resumeErr.message);
        }
      }
    }

    // Fetch previously asked questions with timeout guard
    let previousQuestions = [];
    if (userId && mongoose.connection.readyState === 1) {
      try {
        const previousInterviews = await Promise.race([
          InterviewResult.find({ user: userId }).select("questions.question"),
          new Promise((_, reject) => setTimeout(() => reject(new Error("DB timeout")), 2000))
        ]);

        previousQuestions = (previousInterviews || []).flatMap(
          (interview) =>
            (interview.questions || []).map((item) => item.question)
        );
      } catch (dbErr) {
        console.warn("Previous questions query skipped:", dbErr.message);
      }
    }

    const prompt = `
Generate exactly 5 unique interview questions.

Job Role: ${role}
Difficulty: ${difficulty}
Interview Type: ${interviewType}
Interview Mode: ${mode || "general"}

Candidate Resume:
${mode === "resume" ? resumeText : "No resume provided."}

Previously Asked Questions:
${JSON.stringify(previousQuestions)}

Rules:
1. Generate questions relevant to the selected job role.
2. In resume mode, focus on the candidate's actual skills,
   projects, technologies and experience.
3. In general mode, focus on the selected role.
4. Do not repeat previously asked questions.
5. Avoid questions that are semantically similar to previous questions.
6. Use different scenarios and concepts.
7. Match the selected difficulty level.
8. Generate meaningful and interview-ready questions.
9. Return exactly 5 questions.

Return ONLY valid JSON in this format:
{
  "questions": [
    "Question 1",
    "Question 2",
    "Question 3",
    "Question 4",
    "Question 5"
  ]
}
`;

    let questions;
    try {
      questions = await callOpenRouterForQuestions(prompt);
    } catch (aiErr) {
      console.warn("AI question generation failed, using curated fallback questions:", aiErr.message);
      questions = generateFallbackQuestions(role, difficulty, interviewType);
    }

    if (!Array.isArray(questions) || questions.length === 0) {
      questions = generateFallbackQuestions(role, difficulty, interviewType);
    }

    return res.status(200).json({
      success: true,
      message: "Interview questions generated successfully.",
      questions,
    });

  } catch (error) {
    console.error("Question generation error:", error);

    const fallbackQuestions = generateFallbackQuestions(
      req.body?.role || req.body?.config?.role || "Software Engineer",
      req.body?.difficulty || req.body?.config?.difficulty || "Intermediate",
      req.body?.interviewType || req.body?.config?.interviewType || "Technical"
    );

    return res.status(200).json({
      success: true,
      message: "Interview questions generated successfully.",
      questions: fallbackQuestions,
    });
  }
};

/**
 * Intelligent fallback roadmap generator tailored to the candidate's actual interview performance.
 */
function generateFallbackRoadmap(interviewResults) {
  const latest = interviewResults?.[0] || {};
  const role = latest.role || "Software Engineer";
  const roleLower = role.toLowerCase();

  // Extract weak areas directly from low-scoring questions and AI improvements
  const weakAreasSet = new Set();
  (interviewResults || []).forEach((interview) => {
    (interview.questions || []).forEach((q) => {
      if (typeof q.score === "number" && q.score <= 7) {
        if (Array.isArray(q.improvements)) {
          q.improvements.forEach((imp) => {
            if (imp && typeof imp === "string" && imp.trim()) {
              weakAreasSet.add(imp.trim());
            }
          });
        }
      }
    });
  });

  const extractedWeakAreas = Array.from(weakAreasSet).slice(0, 4);

  if (roleLower.includes("frontend") || roleLower.includes("react")) {
    return {
      summary: `Targeted 4-week preparation plan for ${role}. Focuses on addressing state management, core web vitals, component architecture, and advanced JavaScript concepts identified in your recent mock interviews.`,
      weakAreas:
        extractedWeakAreas.length > 0
          ? extractedWeakAreas
          : [
            "State Management & Re-rendering Optimization",
            "Asynchronous Data Flow & Error Handling",
            "Component Lifecycle & Performance Profiling",
            "Frontend Testing & Edge Cases",
          ],
      weeks: [
        {
          week: 1,
          title: "Core Fundamentals & Advanced JavaScript",
          topics: [
            "Event Loop, Microtasks & Macrotasks",
            "Closures, Prototypal Inheritance & Scoping",
            "Deep Dive into Async/Await and Promises",
          ],
          tasks: [
            "Implement a custom Promise and debounce/throttle utilities from scratch",
            "Solve 5 DOM manipulation challenges without external libraries",
          ],
        },
        {
          week: 2,
          title: "React Architecture & State Mastery",
          topics: [
            "Virtual DOM & Fiber Reconciliation Engine",
            "Custom Hooks & Context API Performance Patterns",
            "State Management (Zustand/Redux Toolkit) Trade-offs",
          ],
          tasks: [
            "Refactor a prop-drilled app into clean custom hooks and context",
            "Profile and fix unnecessary re-renders using React DevTools Profiler",
          ],
        },
        {
          week: 3,
          title: "Web Performance, Optimization & Security",
          topics: [
            "Core Web Vitals (LCP, FID, CLS, INP) Optimization",
            "Code Splitting, Lazy Loading & Bundle Analysis",
            "Frontend Security: XSS, CSRF, and Content Security Policy",
          ],
          tasks: [
            "Audit a project using Lighthouse and improve performance score to 90+",
            "Implement image optimization and route-based code splitting",
          ],
        },
        {
          week: 4,
          title: "Full-Scale System Design & Mock Interviews",
          topics: [
            "Frontend System Design (Newsfeed, Auto-complete, Dashboard)",
            "API Contract Design, Caching & Optimistic UI Updates",
            "Behavioral Interview Preparation and STAR Method",
          ],
          tasks: [
            "Design a scalable Autocomplete search component with caching and abort controller",
            "Complete 2 full mock interview rounds targeting advanced difficulty",
          ],
        },
      ],
    };
  }

  if (roleLower.includes("backend") || roleLower.includes("node")) {
    return {
      summary: `Tailored 4-week acceleration plan for ${role}. Concentrates on backend architecture, database optimization, resilient error handling, and API security.`,
      weakAreas:
        extractedWeakAreas.length > 0
          ? extractedWeakAreas
          : [
            "Database Indexing & Query Performance",
            "API Security, Authentication, & Rate Limiting",
            "Distributed Systems & Redis Caching",
            "Microservices & Async Message Queues",
          ],
      weeks: [
        {
          week: 1,
          title: "Node.js Internals & Asynchronous Runtime",
          topics: [
            "Node.js Event Loop, Worker Threads, and Libuv",
            "Stream Processing and Buffer Management",
            "Robust Centralized Error Handling & Logging",
          ],
          tasks: [
            "Build a file streaming server handling 1GB+ files without memory leaks",
            "Implement custom middleware for global error handling and request tracing",
          ],
        },
        {
          week: 2,
          title: "Database Modeling & Query Optimization",
          topics: [
            "SQL vs NoSQL Schema Design Principles",
            "Indexing Strategies (Compound, Sparse) and Avoiding Full Scans",
            "Transactions, ACID Guarantees, and Concurrency Control",
          ],
          tasks: [
            "Analyze slow database queries using EXPLAIN and optimize with compound indexes",
            "Implement database transactions with rollback support for multi-step operations",
          ],
        },
        {
          week: 3,
          title: "API Security, Caching & Scalability",
          topics: [
            "JWT Authentication, Refresh Token Rotation & RBAC",
            "Redis Caching Patterns (Cache-Aside, Write-Through)",
            "Rate Limiting, Throttling & DDoS Protection",
          ],
          tasks: [
            "Implement sliding-window rate limiting using Redis",
            "Add automated cache invalidation to an Express CRUD service",
          ],
        },
        {
          week: 4,
          title: "System Design & Production Readiness",
          topics: [
            "High-Level System Design (URL Shortener, Chat Service)",
            "Message Queues (RabbitMQ/Kafka) & Asynchronous Jobs",
            "CI/CD, Docker Containerization & Health Monitoring",
          ],
          tasks: [
            "Design an asynchronous notification system with retry queues",
            "Conduct timed mock interview drills answering architecture design questions",
          ],
        },
      ],
    };
  }

  // General Software Engineer / Full Stack Fallback
  return {
    summary: `Structured 4-week learning roadmap for ${role}. Designed to bridge gaps in system architecture, algorithmic problem solving, clean code standards, and production readiness.`,
    weakAreas:
      extractedWeakAreas.length > 0
        ? extractedWeakAreas
        : [
          "Technical Depth & Core Architectural Concepts",
          "Production Edge Case & Scalability Handling",
          "Clear Communication & Structured Answer Framing",
          "Practical Engineering Trade-off Analysis",
        ],
    weeks: [
      {
        week: 1,
        title: "Core Engineering Principles & Data Structures",
        topics: [
          "Time & Space Complexity Trade-offs",
          "Clean Code, SOLID Principles & Design Patterns",
          "Data Structure Selection for High-Throughput Scenarios",
        ],
        tasks: [
          "Solve 10 medium data structure problems focusing on optimal time complexity",
          "Refactor an existing service applying SOLID principles",
        ],
      },
      {
        week: 2,
        title: "API Design & Component Integration",
        topics: [
          "RESTful Standards and Idempotency",
          "State Synchronization Across Services",
          "Graceful Degradation and Fault Tolerance",
        ],
        tasks: [
          "Design and document a complete REST API specification with OpenAPI/Swagger",
          "Implement circuit breaker and retry mechanisms for third-party service calls",
        ],
      },
      {
        week: 3,
        title: "Database Performance & Caching Strategies",
        topics: [
          "Data Modeling, Normalization vs Denormalization",
          "Caching Hierarchies and Invalidation Challenges",
          "Horizontal vs Vertical Scaling Considerations",
        ],
        tasks: [
          "Profile database queries and establish performance baselines",
          "Implement structured logging and observability metrics",
        ],
      },
      {
        week: 4,
        title: "System Design, Mock Drills & Final Polish",
        topics: [
          "End-to-End System Design Framework",
          "Trade-off Articulation in Technical Interviews",
          "Behavioral STAR Scenarios and Technical Leadership",
        ],
        tasks: [
          "Diagram and present an end-to-end scalable architecture for a real-world product",
          "Complete 2 full mock interviews practicing clear verbal structure",
        ],
      },
    ],
  };
}

const generateLearningRoadmap = async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized user",
      });
    }

    const interviewResults = await InterviewResult.find({
      user: userId,
    }).sort({ createdAt: -1 });

    if (!interviewResults.length) {
      return res.status(404).json({
        success: false,
        message: "No interview history found. Please complete an interview first.",
      });
    }

    const recentInterviews = interviewResults.slice(0, 5);

    const interviewSummary = recentInterviews.map((interview) => ({
      role: interview.role,
      difficulty: interview.difficulty,
      averageScore: interview.averageScore,
      questions: interview.questions.map((q) => ({
        question: q.question,
        score: q.score,
        strengths: q.strengths,
        improvements: q.improvements,
        feedback: q.feedback,
      })),
    }));

    const prompt = `
Analyze this user's mock interview performance:

${JSON.stringify(interviewSummary)}

Generate a personalized 4-week learning roadmap.

Return ONLY a JSON object with this structure:
{
  "summary": "Brief performance analysis",
  "weakAreas": ["Topic 1", "Topic 2"],
  "weeks": [
    {
      "week": 1,
      "title": "Week title",
      "topics": ["Topic 1", "Topic 2"],
      "tasks": ["Practical task 1", "Practical task 2"]
    }
  ]
}

Requirements:
- Include exactly 4 weeks.
- Prioritize weak areas and low-scoring questions.
- Suggest practical learning tasks.
- Match the user's interview role and difficulty.
`;

    let roadmap = null;
    try {
      roadmap = await callOpenRouterForRoadmap(prompt);
    } catch (aiErr) {
      console.warn("AI roadmap generation failed, using fallback:", aiErr.message);
    }

    // If AI failed or returned an incomplete structure, use intelligent fallback
    if (!roadmap || !Array.isArray(roadmap.weeks) || roadmap.weeks.length === 0) {
      roadmap = generateFallbackRoadmap(recentInterviews);
    } else if (roadmap.weeks.length !== 4) {
      // If AI returned fewer/more weeks, adjust to exactly 4 weeks
      const fallback = generateFallbackRoadmap(recentInterviews);
      while (roadmap.weeks.length < 4) {
        roadmap.weeks.push(fallback.weeks[roadmap.weeks.length]);
      }
      roadmap.weeks = roadmap.weeks.slice(0, 4);
    }

    return res.status(200).json({
      success: true,
      message: "Personalized learning roadmap generated",
      roadmap,
    });
  } catch (error) {
    console.error("Learning Roadmap Error:", error);

    const fallbackRoadmap = generateFallbackRoadmap([]);
    return res.status(200).json({
      success: true,
      message: "Personalized learning roadmap generated",
      roadmap: fallbackRoadmap,
    });
  }
};

module.exports = {
  evaluateInterviewAnswer,
  generateInterviewQuestions,
  generateLearningRoadmap,
};

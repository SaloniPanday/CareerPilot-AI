
const fs = require("fs");
const pdfParse = require("pdf-parse");
const Resume = require("../models/Resume");

// Upload Resume
const uploadResume = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "No file uploaded",
      });
    }

    const resume = await Resume.create({
      userId: req.user.id,
      fileName: req.file.filename,
      filePath: req.file.path,
    });

    res.status(201).json({
      message: "Resume uploaded successfully",
      resume,
    });
  } catch (error) {
    console.log(error);

    res.status(500).json({
      message: "Server Error",
    });
  }
};

// Role-wise required skills
const roleSkills = {
  "Frontend Developer": [
    "HTML", "CSS", "JavaScript", "React",
    "Redux", "Tailwind", "Bootstrap", "Git"
  ],

  "Backend Developer": [
    "Node.js", "Express", "MongoDB", "SQL",
    "MySQL", "REST API", "JWT", "Git"
  ],

  "Full Stack Developer": [
    "HTML", "CSS", "JavaScript", "React",
    "Node.js", "Express", "MongoDB", "SQL", "Git"
  ],

  "Software Developer": [
    "C++", "Java", "Python", "DSA",
    "OOP", "SQL", "Git"
  ],

  "React Developer": [
    "HTML", "CSS", "JavaScript", "React",
    "Redux", "Tailwind", "Git"
  ],

  "Java Developer": [
    "Java", "OOP", "DSA", "SQL",
    "Spring Boot", "Git"
  ],

  "Python Developer": [
    "Python", "OOP", "DSA", "SQL",
    "Django", "Flask", "Git"
  ],

  "Data Analyst": [
    "Python", "SQL", "Excel",
    "Power BI", "Tableau"
  ],

  "IT Support Engineer": [
    "Networking", "Operating Systems",
    "Windows", "Linux", "Troubleshooting"
  ],
};

// Skill detection patterns
const skillPatterns = {
  "HTML": /\bhtml5?\b/i,
  "CSS": /\bcss3?\b/i,
  "JavaScript": /\b(javascript|js)\b/i,
  "React": /\breact(?:\.js)?\b/i,
  "Redux": /\bredux\b/i,
  "Tailwind": /\btailwind(?:\s*css)?\b/i,
  "Bootstrap": /\bbootstrap\b/i,
  "Node.js": /\b(node\.?js|node js)\b/i,
  "Express": /\bexpress(?:\.js)?\b/i,
  "MongoDB": /\bmongodb\b/i,
  "SQL": /\bsql\b/i,
  "MySQL": /\bmysql\b/i,
  "REST API": /\b(restful?\s*api|rest\s*api)\b/i,
  "JWT": /\b(jwt|json web token)\b/i,
  "Git": /\bgit\b/i,
  "C++": /\bc\+\+\b/i,
  "Java": /\bjava\b/i,
  "Python": /\bpython\b/i,
  "DSA": /\b(dsa|data structures and algorithms)\b/i,
  "OOP": /\b(oop|object oriented programming)\b/i,
  "Spring Boot": /\bspring boot\b/i,
  "Django": /\bdjango\b/i,
  "Flask": /\bflask\b/i,
  "Excel": /\b(excel|microsoft excel)\b/i,
  "Power BI": /\bpower\s*bi\b/i,
  "Tableau": /\btableau\b/i,
  "Networking": /\b(networking|computer networks)\b/i,
  "Operating Systems": /\b(operating systems?|os)\b/i,
  "Windows": /\bwindows\b/i,
  "Linux": /\blinux\b/i,
  "Troubleshooting": /\btroubleshooting\b/i,
  "PHP": /\bphp\b/i,
  "GitHub": /\bgithub\b/i,
  "Docker": /\bdocker\b/i,
  "AWS": /\baws\b/i,
  "Figma": /\bfigma\b/i,
  "MATLAB": /\bmatlab\b/i,
  "AutoCAD": /\bautocad\b/i,
};

const analyzeResume = async (req, res) => {
  try {
    const resume = await Resume.findOne({
      userId: req.user.id,
    }).sort({ createdAt: -1 });

    if (!resume) {
      return res.status(404).json({
        message: "Resume not found",
      });
    }

    const dataBuffer = fs.readFileSync(resume.filePath);
    const pdfData = await pdfParse(dataBuffer);
    const text = pdfData.text.toLowerCase();

    // Selected role from frontend
    const requestedRole = req.query.role || "Frontend Developer";

    const targetRole = roleSkills[requestedRole]
      ? requestedRole
      : "Frontend Developer";

    // Detect skills in resume
    const detectedSkills = Object.keys(skillPatterns).filter(
      (skill) => skillPatterns[skill].test(text)
    );

    // Role-based skill gap analysis
    const requiredSkills = roleSkills[targetRole];

    const matchedSkills = requiredSkills.filter((skill) =>
      detectedSkills.includes(skill)
    );

    const missingSkills = requiredSkills.filter(
      (skill) => !detectedSkills.includes(skill)
    );

    // Existing resume score
    let score = 0;
    const strengths = [];
    const improvements = [];

    if (
      text.includes("education") ||
      text.includes("college") ||
      text.includes("university")
    ) {
      score += 15;
      strengths.push("Education section found");
    } else {
      improvements.push("Add Education section");
    }

    if (text.includes("skills")) {
      score += 15;
      strengths.push("Skills section found");
    } else {
      improvements.push("Add Skills section");
    }

    if (text.includes("project")) {
      score += 15;
      strengths.push("Projects section found");
    } else {
      improvements.push("Add Projects section");
    }

    if (
      text.includes("experience") ||
      text.includes("internship") ||
      text.includes("training")
    ) {
      score += 15;
      strengths.push("Experience/Internship found");
    } else {
      improvements.push("Add Experience or Internship");
    }

    if (
      text.includes("certification") ||
      text.includes("certificate")
    ) {
      score += 10;
      strengths.push("Certifications found");
    } else {
      improvements.push("Add Certifications");
    }

    if (text.includes("github")) {
      score += 10;
      strengths.push("GitHub profile found");
    } else {
      improvements.push("Add GitHub profile");
    }

    if (text.includes("linkedin")) {
      score += 10;
      strengths.push("LinkedIn profile found");
    } else {
      improvements.push("Add LinkedIn profile");
    }

    if (
      text.includes("@") ||
      text.includes("mobile") ||
      text.includes("phone")
    ) {
      score += 10;
      strengths.push("Contact details found");
    } else {
      improvements.push("Add contact details");
    }

    // Add role-specific improvement suggestions
    if (missingSkills.length > 0) {
      improvements.push(
        `Learn or highlight these ${targetRole} skills: ${missingSkills.join(", ")}`
      );
    }

const projectRecommendations = {
  "Frontend Developer": [
    "Build a responsive portfolio website",
    "Build a React task management application"
  ],
  "Backend Developer": [
    "Build a REST API using Node.js and Express",
    "Build an authentication system with JWT and MongoDB"
  ],
  "Full Stack Developer": [
    "Build a MERN stack expense tracker",
    "Build a full-stack job portal"
  ],
  "Software Developer": [
    "Build a student management system",
    "Build a library management system"
  ],
  "React Developer": [
    "Build a React dashboard",
    "Build a React e-commerce application"
  ],
  "Java Developer": [
    "Build a Java banking application",
    "Build a Spring Boot REST API"
  ],
  "Python Developer": [
    "Build a Python automation project",
    "Build a Django web application"
  ],
  "Data Analyst": [
    "Create a sales analysis dashboard",
    "Perform an Excel and SQL data analysis project"
  ],
  "IT Support Engineer": [
    "Create a computer troubleshooting guide",
    "Build a basic network monitoring project"
  ]
};

const recommendations = {
  skillsToImprove: missingSkills,
  resumeSuggestions: improvements,
  projectRecommendations: projectRecommendations[targetRole]
};


    res.status(200).json({
      message: "Resume Analysis Complete",
      targetRole,
      score,
      detectedSkills,
      requiredSkills,
      matchedSkills,
      missingSkills,
      strengths,
      improvements,
      recommendations
    });

  } catch (error) {
    console.log(error);

    res.status(500).json({
      message: "Server Error",
    });
  }
};

module.exports = {
  uploadResume,
  analyzeResume,
};

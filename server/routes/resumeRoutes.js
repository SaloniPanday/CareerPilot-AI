
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");

const{
    uploadResume,
    analyzeResume,
} = require("../controllers/resumeController");

router.post(
    "/upload",
    authMiddleware,
    upload.single("resume"),
    uploadResume
);

router.get(
  "/analyze",
  authMiddleware,
  analyzeResume
);

module.exports = router;
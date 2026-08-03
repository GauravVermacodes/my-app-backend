const express = require("express");
const router = express.Router();
const {
  getVideos,
  getShorts,        // ✅ NEW
  getVideoById,
  toggleLike,
  uploadVideo,
  getMyVideos,
  deleteVideo,
  getVideoStatus,
  rescanVideo,
  importFromUploads,
} = require("../controllers/videoController");
const { protect } = require("../middleware/authMiddleware");
const upload = require("../middleware/upload");

// ✅ Specific routes MUST come before /:id
router.get("/", protect, getVideos);
router.get("/shorts", protect, getShorts);              // ✅ NEW
router.get("/my-videos", protect, getMyVideos);
router.post("/import-uploads", protect, importFromUploads);

router.get("/:id/status", protect, getVideoStatus);
router.post("/:id/rescan", protect, rescanVideo);
router.get("/:id", protect, getVideoById);
router.put("/:id/like", protect, toggleLike);
router.delete("/:id", protect, deleteVideo);

router.post(
  "/upload",
  protect,
  upload.fields([
    { name: "video", maxCount: 1 },
    { name: "thumbnail", maxCount: 1 },
  ]),
  uploadVideo
);

module.exports = router;
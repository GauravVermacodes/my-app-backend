const Video = require("../models/Video");
const { checkContent } = require("../utils/contentModeration");
const fs = require("fs");
const path = require("path");

// GET - All videos
const getVideos = async (req, res) => {
  try {
    const { category, search, page = 1, limit = 20 } = req.query;

    console.log("\n========== GET VIDEOS ==========");
    console.log("User:", req.user ? { id: req.user._id, plan: req.user.plan } : "No user");

    // ✅ PLAN HIERARCHY - higher plans can see lower plan content
    const userPlan = req.user?.plan || "free";
    const planHierarchy = {
      free: ["free"],
      bronze: ["free", "bronze"],
      silver: ["free", "bronze", "silver"],
      gold: ["free", "bronze", "silver", "gold"],
    };
    const accessiblePlans = planHierarchy[userPlan] || ["free"];

    console.log(`User plan: ${userPlan}, Can access:`, accessiblePlans);

    const query = {
      isPublished: { $ne: false },
      moderationStatus: { $ne: "rejected" },
      // ✅ Show videos where AT LEAST ONE allowed plan is in user's accessible plans
      allowedPlans: { $in: accessiblePlans },
    };

    if (category && category !== "All") query.category = category;
    if (search && search.trim()) query.title = { $regex: search, $options: "i" };

    console.log("Query:", JSON.stringify(query));

    const totalInDB = await Video.countDocuments({});
    console.log(`📊 Total in DB: ${totalInDB}`);

    const videos = await Video.find(query)
      .populate("uploader", "name avatar")
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await Video.countDocuments(query);
    console.log(`✅ Matched: ${videos.length}/${total}\n`);

    res.status(200).json({
      videos,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
    });
  } catch (error) {
    console.error("❌ getVideos error:", error);
    res.status(500).json({ message: error.message });
  }
};

const getShorts = async (req, res) => {
  try {
    const { page = 1, limit = 30 } = req.query;

    const userPlan = req.user?.plan || "free";
    const planHierarchy = {
      free: ["free"],
      bronze: ["free", "bronze"],
      silver: ["free", "bronze", "silver"],
      gold: ["free", "bronze", "silver", "gold"],
    };
    const accessiblePlans = planHierarchy[userPlan] || ["free"];

    const query = {
      isPublished: { $ne: false },
      moderationStatus: { $ne: "rejected" },
      duration: { $gt: 0, $lte: 60 },
      allowedPlans: { $in: accessiblePlans },
    };

    const shorts = await Video.find(query)
      .populate("uploader", "name avatar")
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await Video.countDocuments(query);

    res.status(200).json({
      shorts,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
    });
  } catch (error) {
    console.error("❌ getShorts error:", error);
    res.status(500).json({ message: error.message });
  }
};

const getVideoById = async (req, res) => {
  try {
    const video = await Video.findById(req.params.id).populate(
      "uploader",
      "name avatar"
    );

    if (!video) return res.status(404).json({ message: "Video not found" });

    if (video.moderationStatus === "rejected") {
      return res.status(403).json({ message: "This video has been removed" });
    }

    // ✅ Plan hierarchy check
    const userPlan = req.user?.plan || "free";
    const planHierarchy = {
      free: ["free"],
      bronze: ["free", "bronze"],
      silver: ["free", "bronze", "silver"],
      gold: ["free", "bronze", "silver", "gold"],
    };
    const accessiblePlans = planHierarchy[userPlan] || ["free"];

    // Check if user's accessible plans include any of the video's allowed plans
    const hasAccess = video.allowedPlans?.some((p) =>
      accessiblePlans.includes(p)
    );

    if (video.allowedPlans?.length > 0 && !hasAccess) {
      // Determine minimum plan required
      const planOrder = ["free", "bronze", "silver", "gold"];
      const requiredPlan = video.allowedPlans
        .map((p) => planOrder.indexOf(p))
        .filter((i) => i >= 0)
        .sort((a, b) => a - b)[0];
      const requiredPlanName = planOrder[requiredPlan] || "premium";

      return res.status(403).json({
        message: `Upgrade to ${requiredPlanName.toUpperCase()} plan to watch this video`,
        isPremium: video.isPremium,
        requiredPlan: requiredPlanName,
      });
    }

    video.views += 1;
    await video.save();

    res.status(200).json(video);
  } catch (error) {
    console.error("getVideoById error:", error);
    res.status(500).json({ message: error.message });
  }
};

// PUT - Like/Unlike
const toggleLike = async (req, res) => {
  try {
    const video = await Video.findById(req.params.id);
    if (!video) return res.status(404).json({ message: "Video not found" });

    const userId = req.user._id;
    const isLiked = video.likes.includes(userId);

    if (isLiked) {
      video.likes = video.likes.filter((id) => id.toString() !== userId.toString());
    } else {
      video.likes.push(userId);
    }

    await video.save();
    res.status(200).json({
      liked: !isLiked,
      likesCount: video.likes.length,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// POST - Upload video
const uploadVideo = async (req, res) => {
  try {
    console.log("\n========== UPLOAD VIDEO ==========");
    console.log("Body:", req.body);
    console.log("Files:", req.files ? Object.keys(req.files) : "No files");
    console.log("User:", req.user?._id);

    const { title, description, category, isPremium, allowedPlans, duration } = req.body;

    if (!title) {
      return res.status(400).json({ message: "Title is required" });
    }

    if (!req.files || !req.files.video) {
      return res.status(400).json({ message: "Video file is required" });
    }

    let moderation = { blocked: false, warning: null, reason: null, word: null };
    try {
      moderation = checkContent(`${title} ${description || ""}`);
    } catch (modErr) {
      console.error("Moderation error (skipping):", modErr.message);
    }

    if (moderation.blocked) {
      try {
        const cloudinary = require("../config/cloudinary");
        // ✅ Properly delete from Cloudinary or local if blocked
        if (process.env.USE_CLOUDINARY === "true") {
          if (req.files.video && req.files.video[0].filename) {
            await cloudinary.uploader.destroy(req.files.video[0].filename, { resource_type: "video" });
          }
          if (req.files.thumbnail && req.files.thumbnail[0].filename) {
            await cloudinary.uploader.destroy(req.files.thumbnail[0].filename, { resource_type: "image" });
          }
        } else {
          if (req.files.video) fs.unlinkSync(req.files.video[0].path);
          if (req.files.thumbnail) fs.unlinkSync(req.files.thumbnail[0].path);
        }
      } catch (e) {
        console.log("Cleanup error:", e.message);
      }
      return res.status(400).json({
        message: "Content blocked: " + moderation.reason,
      });
    }

    const videoFile = req.files.video[0];
    const thumbnailFile = req.files.thumbnail ? req.files.thumbnail[0] : null;

    // ✅ Support both Cloudinary and Local storage
    const videoUrl = videoFile.path || `/uploads/videos/${videoFile.filename}`;
    const thumbnailUrl = thumbnailFile
      ? (thumbnailFile.path || `/uploads/thumbnails/${thumbnailFile.filename}`)
      : "https://picsum.photos/320/180";

    let parsedPlans = ["free", "bronze", "silver", "gold"];
    if (allowedPlans) {
      try {
        parsedPlans = typeof allowedPlans === "string"
          ? JSON.parse(allowedPlans)
          : allowedPlans;
        if (!Array.isArray(parsedPlans) || parsedPlans.length === 0) {
          parsedPlans = ["free", "bronze", "silver", "gold"];
        }
      } catch (e) {
        console.log("Plans parse error:", e.message);
      }
    }

    const finalDuration = parseInt(duration) || 300;

    const video = await Video.create({
      title,
      description: description || "",
      videoUrl,
      thumbnailUrl,
      uploader: req.user._id,
      category: category || "General",
      isPremium: isPremium === "true" || isPremium === true,
      allowedPlans: parsedPlans,
      duration: finalDuration,
      fileSize: videoFile.size,
      fileName: videoFile.filename, // Note: For Cloudinary, this stores the public ID (e.g. myapp/videos/...)
      moderationStatus: moderation.warning ? "flagged" : "approved",
      moderationReason: moderation.warning || "",
      isPublished: true,
      moderationDetails: {
        blocked: false,
        warnings: moderation.warning ? [moderation.warning] : [],
        flaggedWords: moderation.word ? [moderation.word] : [],
        scannedAt: new Date(),
      },
    });

    console.log("✅ Video created:", video._id);
    console.log("=====================================\n");

    res.status(201).json({
      message: "Video uploaded successfully!",
      video,
      warning: moderation.warning,
      isShort: finalDuration <= 60,
    });
  } catch (error) {
    console.error("❌ Upload error:", error);
    res.status(500).json({ message: error.message || "Upload failed" });
  }
};

// GET - My videos
const getMyVideos = async (req, res) => {
  try {
    const videos = await Video.find({ uploader: req.user._id })
      .sort({ createdAt: -1 });

    res.status(200).json({ videos, count: videos.length });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Helper to extract Cloudinary public ID from URL safely
const getPublicIdFromUrl = (url) => {
  try {
    const parts = url.split("/upload/");
    if (parts.length < 2) return null;
    let publicIdWithVersion = parts[1];
    // remove version like v12345678/ if present
    publicIdWithVersion = publicIdWithVersion.replace(/^v\d+\//, "");
    // remove file extension
    const publicId = publicIdWithVersion.substring(0, publicIdWithVersion.lastIndexOf("."));
    return publicId;
  } catch (e) {
    return null;
  }
};
// DELETE - Delete video
const deleteVideo = async (req, res) => {
  try {
    const video = await Video.findById(req.params.id);
    if (!video) return res.status(404).json({ message: "Video not found" });

    if (video.uploader.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized" });
    }

    try {
      const cloudinary = require("../config/cloudinary");

      // ✅ Delete video from Cloudinary
      if (video.videoUrl && video.videoUrl.includes("cloudinary.com")) {
        const publicId = getPublicIdFromUrl(video.videoUrl);
        if (publicId) {
          await cloudinary.uploader.destroy(publicId, { resource_type: "video" });
          console.log("☁️ Deleted video from Cloudinary:", publicId);
        }
      } else if (video.videoUrl && video.videoUrl.startsWith("/uploads")) {
        const filePath = path.join(__dirname, "..", video.videoUrl);
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      }

      // ✅ Delete thumbnail from Cloudinary
      if (video.thumbnailUrl && video.thumbnailUrl.includes("cloudinary.com")) {
        const publicId = getPublicIdFromUrl(video.thumbnailUrl);
        if (publicId) {
          await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
          console.log("☁️ Deleted thumbnail from Cloudinary:", publicId);
        }
      } else if (video.thumbnailUrl && video.thumbnailUrl.startsWith("/uploads")) {
        const thumbPath = path.join(__dirname, "..", video.thumbnailUrl);
        if (fs.existsSync(thumbPath)) fs.unlinkSync(thumbPath);
      }
    } catch (err) {
      console.log("File deletion error:", err.message);
    }

    await video.deleteOne();
    res.status(200).json({ message: "Video deleted" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
// GET - Moderation status
const getVideoStatus = async (req, res) => {
  try {
    const video = await Video.findById(req.params.id).select(
      "title moderationStatus moderationReason moderationDetails isPublished"
    );
    if (!video) return res.status(404).json({ message: "Video not found" });

    res.status(200).json(video);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// POST - Rescan
const rescanVideo = async (req, res) => {
  try {
    const video = await Video.findById(req.params.id);
    if (!video) return res.status(404).json({ message: "Video not found" });

    if (video.uploader.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized" });
    }

    const moderation = checkContent(`${video.title} ${video.description}`);

    video.moderationStatus = moderation.blocked
      ? "rejected"
      : moderation.warning
      ? "flagged"
      : "approved";
    video.moderationReason = moderation.reason || moderation.warning || "";
    video.moderationDetails = {
      blocked: moderation.blocked,
      warnings: moderation.warning ? [moderation.warning] : [],
      flaggedWords: moderation.word ? [moderation.word] : [],
      scannedAt: new Date(),
    };
    video.isPublished = !moderation.blocked;

    await video.save();

    res.status(200).json({
      message: "Rescan complete",
      status: video.moderationStatus,
      details: video.moderationDetails,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// POST - Import from uploads
const importFromUploads = async (req, res) => {
  try {
    const videosDir = path.join(__dirname, "..", "uploads", "videos");

    if (!fs.existsSync(videosDir)) {
      return res.status(404).json({ message: "Uploads folder not found" });
    }

    const files = fs.readdirSync(videosDir);
    const videoFiles = files.filter((f) =>
      /\.(mp4|mov|avi|mkv|webm)$/i.test(f)
    );

    if (videoFiles.length === 0) {
      return res.status(200).json({ message: "No videos to import", imported: 0 });
    }

    const imported = [];
    for (const file of videoFiles) {
      const existing = await Video.findOne({ fileName: file });
      if (existing) continue;

      const filePath = path.join(videosDir, file);
      const stats = fs.statSync(filePath);

      const video = await Video.create({
        title: file.replace(/\.[^.]+$/, "").replace(/[-_]/g, " "),
        description: "Imported from uploads folder",
        videoUrl: `/uploads/videos/${file}`,
        thumbnailUrl: "https://picsum.photos/320/180?random=" + Math.random(),
        uploader: req.user._id,
        category: "General",
        duration: 300,
        fileSize: stats.size,
        fileName: file,
        moderationStatus: "approved",
        isPublished: true,
        allowedPlans: ["free", "bronze", "silver", "gold"],
      });

      imported.push(video);
    }

    res.status(200).json({
      message: `Imported ${imported.length} video(s)`,
      imported: imported.length,
      videos: imported,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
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
};
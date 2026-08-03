const mongoose = require("mongoose");

const videoSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String },
    videoUrl: { type: String, required: true },
    thumbnailUrl: { type: String },
    uploader: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    views: { type: Number, default: 0 },
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    isPremium: { type: Boolean, default: false },
    allowedPlans: {
      type: [String],
      enum: ["free", "bronze", "silver", "gold"],
      default: ["free", "bronze", "silver", "gold"],
    },
    duration: { type: Number, default: 0 },
    tags: [{ type: String }],
    category: { type: String, default: "General" },

    // 👇 NEW - Moderation fields
    moderationStatus: {
      type: String,
      enum: ["pending", "approved", "rejected", "flagged"],
      default: "approved",
    },
    moderationReason: { type: String, default: "" },
    moderationDetails: {
      blocked: { type: Boolean, default: false },
      warnings: [{ type: String }],
      flaggedWords: [{ type: String }],
      scannedAt: { type: Date },
    },
    isPublished: { type: Boolean, default: true },

    // File info
    fileSize: { type: Number, default: 0 },
    fileName: { type: String },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Video", videoSchema);
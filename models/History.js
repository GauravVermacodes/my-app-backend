const mongoose = require("mongoose");

const historySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    video: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Video",
      required: true,
    },
    watchedAt: { type: Date, default: Date.now },
    watchDuration: { type: Number, default: 0 }, // in seconds
  },
  { timestamps: true }
);

// One entry per user-video combo
historySchema.index({ user: 1, video: 1 }, { unique: true });

module.exports = mongoose.model("History", historySchema);
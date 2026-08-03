// backend/middleware/upload.js
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const cloudinary = require("../config/cloudinary");

// ═══════════════════════════════════════════════════════════
//  DECIDE STORAGE: Cloudinary (Production) or Local (Dev)
// ═══════════════════════════════════════════════════════════
const USE_CLOUDINARY = process.env.USE_CLOUDINARY === "true";

let storage;

if (USE_CLOUDINARY) {
  console.log("☁️  Using Cloudinary Storage");

  // Cloudinary Storage
  storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: async (req, file) => {
      let folder = "misc";
      let resource_type = "auto";

      if (file.fieldname === "video") {
        folder = "myapp/videos";
        resource_type = "video";
      } else if (file.fieldname === "thumbnail") {
        folder = "myapp/thumbnails";
        resource_type = "image";
      }

      return {
        folder: folder,
        resource_type: resource_type,
        public_id: `${file.fieldname}-${Date.now()}-${Math.round(
          Math.random() * 1e9
        )}`,
      };
    },
  });
} else {
  console.log("💾 Using Local Disk Storage");

  // Local Disk Storage (for development)
  const videoDir = path.join(__dirname, "..", "uploads", "videos");
  const thumbDir = path.join(__dirname, "..", "uploads", "thumbnails");

  if (!fs.existsSync(videoDir)) fs.mkdirSync(videoDir, { recursive: true });
  if (!fs.existsSync(thumbDir)) fs.mkdirSync(thumbDir, { recursive: true });

  storage = multer.diskStorage({
    destination: (req, file, cb) => {
      if (file.fieldname === "video") cb(null, videoDir);
      else if (file.fieldname === "thumbnail") cb(null, thumbDir);
      else cb(new Error("Invalid field: " + file.fieldname), null);
    },
    filename: (req, file, cb) => {
      const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
      const ext = path.extname(file.originalname);
      cb(null, file.fieldname + "-" + unique + ext);
    },
  });
}

// ═══════════════════════════════════════════════════════════
//  FILE FILTER
// ═══════════════════════════════════════════════════════════
const fileFilter = (req, file, cb) => {
  if (file.fieldname === "video") {
    if (file.mimetype.startsWith("video/")) cb(null, true);
    else cb(new Error("Only video files allowed"), false);
  } else if (file.fieldname === "thumbnail") {
    if (file.mimetype.startsWith("image/")) cb(null, true);
    else cb(new Error("Only image files allowed"), false);
  } else {
    cb(null, true);
  }
};

// ═══════════════════════════════════════════════════════════
//  MULTER INSTANCE
// ═══════════════════════════════════════════════════════════
const upload = multer({
  storage,
  fileFilter,
  limits: { 
    fileSize: 100 * 1024 * 1024, // 100MB (Cloudinary free limit)
  },
});

module.exports = upload;
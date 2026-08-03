/*

const express = require("express");
const router = express.Router();
const {
  registerUser,
  verifyOTP,
  resendOTP,
  loginUser,
  getProfile,
  checkSessionStatus,
  getTrustedDevices,
  removeTrustedDevice,
  logoutAllDevices,
  logoutOtherDevices,
  changePassword,
  toggle2FA,
  toggleSingleDeviceMode,
} = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");

// Public
router.post("/register", registerUser);
router.post("/verify-otp", verifyOTP);
router.post("/resend-otp", resendOTP);
router.post("/login", loginUser);

// Protected
router.get("/profile", protect, getProfile);
router.get("/session-status", protect, checkSessionStatus);
router.get("/devices", protect, getTrustedDevices);
router.delete("/devices/:deviceId", protect, removeTrustedDevice);
router.post("/logout-all", protect, logoutAllDevices);
router.post("/logout-others", protect, logoutOtherDevices);
router.post("/change-password", protect, changePassword);
router.post("/toggle-2fa", protect, toggle2FA);
router.post("/toggle-single-device", protect, toggleSingleDeviceMode);

module.exports = router;
*/
/*
// routes/authRoutes.js
const express = require("express");
const router = express.Router();
const passport = require("../config/passport");

// ── Controller imports ─────────────────────────────────────────
const {
  // Google OAuth
  googleAuthCallback,

  // Local Auth (Module 1)
  registerUser,
  verifyOTP,
  resendOTP,
  loginUser,

  // Profile
  getProfile,
  updateProfile,

  // Session & Security (Module 1)
  checkSessionStatus,
  getTrustedDevices,
  removeTrustedDevice,
  logoutAllDevices,
  logoutOtherDevices,
  changePassword,
  toggle2FA,
  toggleSingleDeviceMode,

  // Social (Module 2)
  searchUsers,
  getFriends,
  logout,
} = require("../controllers/authController");

// ── Middleware ─────────────────────────────────────────────────
const { protect } = require("../middleware/authMiddleware");

// ══════════════════════════════════════════════════════════════
//  GOOGLE OAUTH ROUTES
// ══════════════════════════════════════════════════════════════

// Step 1: Redirect user to Google login page
router.get(
  "/google",
  passport.authenticate("google", {
    scope: ["profile", "email"],
    session: false,
  })
);

// Step 2: Google redirects back here after user approves
router.get(
  "/google/callback",
  passport.authenticate("google", {
    failureRedirect: `${process.env.CLIENT_URL}/login?error=google_failed`,
    session: false,
  }),
  googleAuthCallback
);

// ══════════════════════════════════════════════════════════════
//  PUBLIC ROUTES (no token needed)
// ══════════════════════════════════════════════════════════════

router.post("/register",    registerUser);
router.post("/verify-otp",  verifyOTP);
router.post("/resend-otp",  resendOTP);
router.post("/login",       loginUser);

// ══════════════════════════════════════════════════════════════
//  PROTECTED ROUTES (token required)
// ══════════════════════════════════════════════════════════════

// ── Profile ────────────────────────────────────────────────────
router.get("/profile",  protect, getProfile);
router.put("/profile",  protect, updateProfile);   // Module 2 added

// ── Session ────────────────────────────────────────────────────
router.get("/session-status", protect, checkSessionStatus);

// ── Logout ─────────────────────────────────────────────────────
router.post("/logout",        protect, logout);          // Module 2: sets isOnline false
router.post("/logout-all",    protect, logoutAllDevices);   // Module 1: kills all sessions
router.post("/logout-others", protect, logoutOtherDevices); // Module 1: keeps current

// ── Devices ────────────────────────────────────────────────────
router.get("/devices",             protect, getTrustedDevices);
router.delete("/devices/:deviceId", protect, removeTrustedDevice);

// ── Security Settings ──────────────────────────────────────────
router.post("/change-password",      protect, changePassword);
router.post("/toggle-2fa",           protect, toggle2FA);
router.post("/toggle-single-device", protect, toggleSingleDeviceMode);

// ── Social (Module 2) ──────────────────────────────────────────
router.get("/search",  protect, searchUsers);
router.get("/friends", protect, getFriends);

module.exports = router;
*/

// routes/authRoutes.js
const express = require("express");
const router = express.Router();
const passport = require("../config/passport");

// ══════════════════════════════════════════════════════════════
//  CONTROLLER IMPORTS
// ══════════════════════════════════════════════════════════════
const {
  // Google OAuth
  googleAuthCallback,

  // Local Auth
  registerUser,
  verifyOTP,
  resendOTP,
  loginUser,

  // Profile
  getProfile,
  updateProfile,

  // Session & Security
  checkSessionStatus,
  getTrustedDevices,
  removeTrustedDevice,
  logoutAllDevices,
  logoutOtherDevices,
  changePassword,
  toggle2FA,
  toggleSingleDeviceMode,

  // Social
  searchUsers,
  getFriends,
  logout,
} = require("../controllers/authController");

// ══════════════════════════════════════════════════════════════
//  MIDDLEWARE
// ══════════════════════════════════════════════════════════════
const { protect } = require("../middleware/authMiddleware");

// ══════════════════════════════════════════════════════════════
//  GOOGLE OAUTH ROUTES
// ══════════════════════════════════════════════════════════════

/**
 * Step 1: Redirect user to Google login page
 *
 * Query params:
 *   ?prompt=select_account  → show account picker (for switch account)
 *   ?prompt=login           → force password re-entry
 *   ?prompt=consent         → show permission screen
 *   (no prompt)             → auto sign-in if already logged in
 */
router.get("/google", (req, res, next) => {
  const prompt = req.query.prompt;
  const authOptions = {
    scope: ["profile", "email"],
    session: false,
  };

  const validPrompts = ["select_account", "login", "consent", "none"];
  if (prompt && validPrompts.includes(prompt)) {
    authOptions.prompt = prompt;
  }

  passport.authenticate("google", authOptions)(req, res, next);
});

// Step 2: Google redirects back after user authenticates
router.get(
  "/google/callback",
  passport.authenticate("google", {
    failureRedirect: `${process.env.CLIENT_URL}/login?error=google_failed`,
    session: false,
  }),
  googleAuthCallback
);

// ══════════════════════════════════════════════════════════════
//  PUBLIC ROUTES (no token needed)
// ══════════════════════════════════════════════════════════════
router.post("/register",   registerUser);
router.post("/verify-otp", verifyOTP);
router.post("/resend-otp", resendOTP);
router.post("/login",      loginUser);

// ══════════════════════════════════════════════════════════════
//  PROTECTED ROUTES (token required)
// ══════════════════════════════════════════════════════════════

// ── Profile ────────────────────────────────────────────────────
router.get("/profile", protect, getProfile);
router.put("/profile", protect, updateProfile);

// ── Session Status ─────────────────────────────────────────────
router.get("/session-status", protect, checkSessionStatus);

// ── Logout Options ─────────────────────────────────────────────
router.post("/logout",        protect, logout);          // Sets isOnline=false
router.post("/logout-all",    protect, logoutAllDevices); // Kills all sessions
router.post("/logout-others", protect, logoutOtherDevices); // Keeps current only

// ── Device Management ──────────────────────────────────────────
router.get("/devices",              protect, getTrustedDevices);
router.delete("/devices/:deviceId", protect, removeTrustedDevice);

// ── Security Settings ──────────────────────────────────────────
router.post("/change-password",      protect, changePassword);
router.post("/toggle-2fa",           protect, toggle2FA);
router.post("/toggle-single-device", protect, toggleSingleDeviceMode);

// ── Social Features ────────────────────────────────────────────
router.get("/search",  protect, searchUsers);
router.get("/friends", protect, getFriends);

module.exports = router;
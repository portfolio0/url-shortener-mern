import express from "express";
import {
  signup,
  verifysignupotp,
  resendotp,
  login,
  requestloginotp,
  verifyloginotp,
  forgotpassword,
  verifyresetotp,
  resetpassword,
  changepassword,
  refresh,
  me,
  logout,
} from "../controller/auth.controller.js";
import { requireauth } from "../middleware/auth.middleware.js";
import {
  authLimiter,
  otpSendLimiter,
  otpVerifyLimiter,
} from "../middleware/ratelimit.middleware.js";

const router = express.Router();

router.post("/signup", authLimiter, otpSendLimiter, signup);
router.post("/verify-signup-otp", otpVerifyLimiter, verifysignupotp);
router.post("/resend-otp", otpSendLimiter, resendotp);

router.post("/login", authLimiter, login);
router.post("/login-otp/request", authLimiter, otpSendLimiter, requestloginotp);
router.post("/login-otp/verify", otpVerifyLimiter, verifyloginotp);

router.post("/forgot-password", authLimiter, otpSendLimiter, forgotpassword);
router.post("/verify-reset-otp", otpVerifyLimiter, verifyresetotp);
router.post("/reset-password", authLimiter, resetpassword);

router.post("/change-password", requireauth, authLimiter, changepassword);
router.post("/refresh", refresh);
router.get("/me", requireauth, me);
router.post("/logout", logout);

export default router;

import {
  finduserbyemail,
  finduserbyid,
  createuser,
  updaterefreshtoken,
  updateuserbyid,
} from "../dao/user.dao.js";
import {
  findotp,
  upsertotp,
  incrementotpattempts,
  deleteotp,
} from "../dao/otp.dao.js";
import {
  generateaccesstoken,
  generaterefreshtoken,
  verifyrefreshtoken,
  generateresettoken,
  verifyresettoken,
} from "../utils/jwt.js";
import {
  generateOtpCode,
  hashOtp,
  compareOtpHash,
  hashPassword,
  verifyPassword,
} from "../utils/helper.js";
import { sendOtpEmail } from "./email.service.js";
import {
  AppError,
  NotFoundError,
  conflictError,
  unauthorizedError,
} from "../utils/errorhandler.js";

const OTP_EXPIRY_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const normalizeEmail = (email) => {
  if (typeof email !== "string") {
    throw new AppError("Valid email is required", 400);
  }
  const normalized = email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(normalized)) {
    throw new AppError("Please provide a valid email address", 400);
  }
  return normalized;
};

const validatePassword = (password, fieldName = "Password") => {
  if (typeof password !== "string" || password.length < 6) {
    throw new AppError(`${fieldName} must be at least 6 characters long`, 400);
  }
};

const validateUsername = (username) => {
  if (typeof username !== "string" || username.trim().length < 2) {
    throw new AppError("Username must be at least 2 characters long", 400);
  }
  return username.trim();
};

const validateOtpInput = (otp) => {
  if (typeof otp !== "string" || !/^\d{6}$/.test(otp.trim())) {
    throw new AppError("Please enter a valid 6-digit OTP", 400);
  }
  return otp.trim();
};

const formatUser = (u) => ({
  id: u._id,
  username: u.username,
  email: u.email,
});

const issueSession = async (userDoc) => {
  const accesstoken = generateaccesstoken({ id: userDoc._id });
  const refreshtoken = generaterefreshtoken({ id: userDoc._id });
  await updaterefreshtoken(userDoc._id, refreshtoken);
  return {
    accesstoken,
    refreshtoken,
    user: formatUser(userDoc),
  };
};

const issueAndSendOtp = async (email, purpose, enforceCooldown = true) => {
  const existingOtp = await findotp(email, purpose);
  if (enforceCooldown && existingOtp?.lastSentAt) {
    const elapsed = Date.now() - new Date(existingOtp.lastSentAt).getTime();
    if (elapsed < OTP_RESEND_COOLDOWN_MS) {
      const waitSeconds = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000);
      throw new AppError(
        `Please wait ${waitSeconds}s before requesting another OTP`,
        429,
      );
    }
  }

  const otp = generateOtpCode();
  const otpHash = hashOtp(email, purpose, otp);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MS);

  await upsertotp(email, purpose, otpHash, expiresAt);
  await sendOtpEmail(email, otp, purpose);
};

const verifyStoredOtp = async (email, purpose, otpInput) => {
  const cleanOtp = validateOtpInput(otpInput);
  const record = await findotp(email, purpose);

  if (!record) {
    throw new AppError("OTP not found or expired. Please request a new code.", 400);
  }

  if (new Date(record.expiresAt).getTime() <= Date.now()) {
    await deleteotp(email, purpose);
    throw new AppError("OTP has expired. Please request a new code.", 400);
  }

  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    await deleteotp(email, purpose);
    throw new AppError(
      "Too many invalid attempts. Please request a new OTP.",
      429,
    );
  }

  const candidateHash = hashOtp(email, purpose, cleanOtp);
  const isMatch = compareOtpHash(record.otpHash, candidateHash);

  if (!isMatch) {
    const updated = await incrementotpattempts(record._id);
    const remaining = Math.max(0, OTP_MAX_ATTEMPTS - (updated?.attempts || 0));
    if (remaining === 0) {
      await deleteotp(email, purpose);
      throw new AppError(
        "Too many invalid attempts. Please request a new OTP.",
        429,
      );
    }
    throw new AppError(
      `Invalid OTP. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`,
      400,
    );
  }

  await deleteotp(email, purpose);
};

export const signupservice = async (username, email, password) => {
  const cleanUsername = validateUsername(username);
  const cleanEmail = normalizeEmail(email);
  validatePassword(password);

  const existing = await finduserbyemail(cleanEmail);
  if (existing && existing.isVerified !== false) {
    throw new conflictError("Email already registered. Please log in.");
  }

  const hashedpassword = await hashPassword(password);

  if (existing && existing.isVerified === false) {
    await updateuserbyid(existing._id, {
      username: cleanUsername,
      password: hashedpassword,
    });
  } else {
    await createuser(cleanUsername, cleanEmail, hashedpassword, false);
  }

  await issueAndSendOtp(cleanEmail, "signup", true);

  return {
    requiresVerification: true,
    email: cleanEmail,
    message: "Verification OTP sent to your email.",
  };
};

export const verifysignupotpservice = async (email, otp) => {
  const cleanEmail = normalizeEmail(email);
  const founduser = await finduserbyemail(cleanEmail);
  if (!founduser) {
    throw new NotFoundError("Account not found. Please sign up first.");
  }

  await verifyStoredOtp(cleanEmail, "signup", otp);

  const verifiedUser = await updateuserbyid(founduser._id, {
    isVerified: true,
  });

  return await issueSession(verifiedUser);
};

export const resendotpservice = async (email, purpose) => {
  const cleanEmail = normalizeEmail(email);
  if (!["signup", "login", "reset_password"].includes(purpose)) {
    throw new AppError("Invalid OTP purpose", 400);
  }

  const founduser = await finduserbyemail(cleanEmail);
  if (!founduser) {
    throw new NotFoundError("No account found with this email.");
  }

  if (purpose === "signup" && founduser.isVerified !== false) {
    throw new conflictError("Email is already verified. Please log in.");
  }

  await issueAndSendOtp(cleanEmail, purpose, true);
  return { message: "A new OTP has been sent to your email." };
};

export const loginservice = async (email, password) => {
  const cleanEmail = normalizeEmail(email);
  if (typeof password !== "string" || !password) {
    throw new AppError("Password is required", 400);
  }

  const founduser = await finduserbyemail(cleanEmail);
  if (!founduser) throw new unauthorizedError("Invalid email or password");

  const { valid: ismatch, needsUpgrade } = await verifyPassword(
    password,
    founduser.password,
  );
  if (!ismatch) throw new unauthorizedError("Invalid email or password");

  if (needsUpgrade) {
    const upgradedHash = await hashPassword(password);
    await updateuserbyid(founduser._id, { password: upgradedHash });
  }

  if (founduser.isVerified === false) {
    try {
      await issueAndSendOtp(cleanEmail, "signup", true);
    } catch (err) {
      if (!(err instanceof AppError && err.statusCode === 429)) {
        throw err;
      }
    }
    return {
      requiresVerification: true,
      email: cleanEmail,
      message:
        "Email not verified yet. Enter the OTP sent to your email to continue.",
    };
  }

  return await issueSession(founduser);
};

export const requestloginotpservice = async (email) => {
  const cleanEmail = normalizeEmail(email);
  const founduser = await finduserbyemail(cleanEmail);
  if (!founduser) {
    throw new NotFoundError("No account found with this email. Please sign up first.");
  }

  await issueAndSendOtp(cleanEmail, "login", true);
  return {
    email: cleanEmail,
    message: "Login OTP sent to your email.",
  };
};

export const verifyloginotpservice = async (email, otp) => {
  const cleanEmail = normalizeEmail(email);
  const founduser = await finduserbyemail(cleanEmail);
  if (!founduser) {
    throw new NotFoundError("No account found with this email.");
  }

  await verifyStoredOtp(cleanEmail, "login", otp);

  let activeUser = founduser;
  if (founduser.isVerified === false) {
    activeUser = await updateuserbyid(founduser._id, { isVerified: true });
  }

  return await issueSession(activeUser);
};

export const forgotpasswordservice = async (email) => {
  const cleanEmail = normalizeEmail(email);
  const founduser = await finduserbyemail(cleanEmail);
  if (!founduser) {
    throw new NotFoundError("No account found with this email.");
  }

  await issueAndSendOtp(cleanEmail, "reset_password", true);
  return {
    email: cleanEmail,
    message: "Password reset OTP sent to your email.",
  };
};

export const verifyresetotpservice = async (email, otp) => {
  const cleanEmail = normalizeEmail(email);
  const founduser = await finduserbyemail(cleanEmail);
  if (!founduser) {
    throw new NotFoundError("No account found with this email.");
  }

  await verifyStoredOtp(cleanEmail, "reset_password", otp);
  const resetToken = generateresettoken({
    id: founduser._id,
    email: cleanEmail,
  });

  return {
    resetToken,
    message: "Email confirmed. Please set your new password.",
  };
};

export const resetpasswordservice = async (resetToken, newPassword) => {
  if (typeof resetToken !== "string" || !resetToken) {
    throw new unauthorizedError("Reset token is required");
  }
  validatePassword(newPassword, "New password");

  let decoded;
  try {
    decoded = verifyresettoken(resetToken);
  } catch (err) {
    throw new unauthorizedError("Invalid or expired password reset session");
  }

  const founduser = await finduserbyid(decoded.id);
  if (!founduser) {
    throw new NotFoundError("User not found");
  }

  const hashedpassword = await hashPassword(newPassword);
  const updatedUser = await updateuserbyid(founduser._id, {
    password: hashedpassword,
    isVerified: true,
    refreshtoken: null,
  });

  return await issueSession(updatedUser);
};

export const changepasswordservice = async (
  userid,
  currentPassword,
  newPassword,
) => {
  if (typeof currentPassword !== "string" || !currentPassword) {
    throw new AppError("Current password is required", 400);
  }
  validatePassword(newPassword, "New password");

  const founduser = await finduserbyid(userid);
  if (!founduser) {
    throw new unauthorizedError("User not found");
  }

  const { valid: ismatch } = await verifyPassword(
    currentPassword,
    founduser.password,
  );
  if (!ismatch) {
    throw new unauthorizedError("Current password is incorrect");
  }

  const hashedpassword = await hashPassword(newPassword);
  await updateuserbyid(founduser._id, { password: hashedpassword });
  return { message: "Password updated successfully." };
};

export const refreshservice = async (refreshtoken) => {
  if (!refreshtoken) throw new unauthorizedError("no refresh token");

  let decoded;
  try {
    decoded = verifyrefreshtoken(refreshtoken);
  } catch (err) {
    throw new unauthorizedError("invalid or expired refresh token");
  }

  const founduser = await finduserbyid(decoded.id);
  if (!founduser || founduser.refreshtoken !== refreshtoken) {
    throw new unauthorizedError("refresh token mismatch");
  }

  const accesstoken = generateaccesstoken({ id: founduser._id });
  return { accesstoken };
};

export const logoutservice = async (userid) => {
  if (userid) await updaterefreshtoken(userid, null);
};

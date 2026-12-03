import {
  signupservice,
  verifysignupotpservice,
  resendotpservice,
  loginservice,
  requestloginotpservice,
  verifyloginotpservice,
  forgotpasswordservice,
  verifyresetotpservice,
  resetpasswordservice,
  changepasswordservice,
  refreshservice,
  logoutservice,
} from "../services/auth.services.js";
import { finduserbyid } from "../dao/user.dao.js";
import { verifyrefreshtoken } from "../utils/jwt.js";
import { wrapasync } from "../utils/trycatchwrapper.js";
import { unauthorizedError } from "../utils/errorhandler.js";

const isProduction = process.env.NODE_ENV === "production";

const basecookieoptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? "none" : "lax",
};

const refreshcookieoptions = {
  ...basecookieoptions,
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

export const signup = wrapasync(async (req, res) => {
  const { username, email, password } = req.body;
  const result = await signupservice(username, email, password);
  res.status(201).json({ success: true, ...result });
});

export const verifysignupotp = wrapasync(async (req, res) => {
  const { email, otp } = req.body;
  const { accesstoken, refreshtoken, user } = await verifysignupotpservice(
    email,
    otp,
  );
  res.cookie("refreshtoken", refreshtoken, refreshcookieoptions);
  res.json({ success: true, accesstoken, user });
});

export const resendotp = wrapasync(async (req, res) => {
  const { email, purpose } = req.body;
  const result = await resendotpservice(email, purpose);
  res.json({ success: true, ...result });
});

export const login = wrapasync(async (req, res) => {
  const { email, password } = req.body;
  const result = await loginservice(email, password);
  if (result.requiresVerification) {
    return res.status(403).json({
      success: false,
      requiresVerification: true,
      email: result.email,
      message: result.message,
    });
  }
  res.cookie("refreshtoken", result.refreshtoken, refreshcookieoptions);
  res.json({ accesstoken: result.accesstoken, user: result.user });
});

export const requestloginotp = wrapasync(async (req, res) => {
  const { email } = req.body;
  const result = await requestloginotpservice(email);
  res.json({ success: true, ...result });
});

export const verifyloginotp = wrapasync(async (req, res) => {
  const { email, otp } = req.body;
  const { accesstoken, refreshtoken, user } = await verifyloginotpservice(
    email,
    otp,
  );
  res.cookie("refreshtoken", refreshtoken, refreshcookieoptions);
  res.json({ success: true, accesstoken, user });
});

export const forgotpassword = wrapasync(async (req, res) => {
  const { email } = req.body;
  const result = await forgotpasswordservice(email);
  res.json({ success: true, ...result });
});

export const verifyresetotp = wrapasync(async (req, res) => {
  const { email, otp } = req.body;
  const result = await verifyresetotpservice(email, otp);
  res.json({ success: true, ...result });
});

export const resetpassword = wrapasync(async (req, res) => {
  const { resetToken, newPassword } = req.body;
  const { accesstoken, refreshtoken, user } = await resetpasswordservice(
    resetToken,
    newPassword,
  );
  res.cookie("refreshtoken", refreshtoken, refreshcookieoptions);
  res.json({
    success: true,
    accesstoken,
    user,
    message: "Password updated and logged in successfully.",
  });
});

export const changepassword = wrapasync(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const result = await changepasswordservice(
    req.user.id,
    currentPassword,
    newPassword,
  );
  res.json({ success: true, ...result });
});

export const refresh = wrapasync(async (req, res) => {
  const refreshtoken = req.cookies.refreshtoken;
  const { accesstoken } = await refreshservice(refreshtoken);
  res.json({ accesstoken });
});

export const me = wrapasync(async (req, res) => {
  const founduser = await finduserbyid(req.user.id);
  if (!founduser) {
    throw new unauthorizedError("user not found");
  }
  res.json({
    user: {
      id: founduser._id,
      username: founduser.username,
      email: founduser.email,
    },
  });
});

export const logout = wrapasync(async (req, res) => {
  const refreshtoken = req.cookies.refreshtoken;
  if (refreshtoken) {
    try {
      const decoded = verifyrefreshtoken(refreshtoken);
      if (decoded?.id) await logoutservice(decoded.id);
    } catch (err) {
      // ignore invalid/expired token on logout
    }
  }
  res.clearCookie("refreshtoken", basecookieoptions);
  res.json({ success: true });
});

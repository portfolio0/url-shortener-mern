import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  forgotPasswordApi,
  verifyResetOtpApi,
  resetPasswordApi,
  resendOtpApi,
} from "../../api/auth.api";
import { useAuth } from "../../context/AuthContext";

const ForgotPassword = () => {
  const [step, setStep] = useState("email"); // "email" | "otp" | "reset"
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setSubmitting(true);
    try {
      const data = await forgotPasswordApi(email);
      setEmail(data.email || email);
      setInfo(data.message || "Reset OTP sent to your email.");
      setCooldown(60);
      setStep("otp");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to send reset code");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setSubmitting(true);
    try {
      const data = await verifyResetOtpApi(email, otp);
      setResetToken(data.resetToken);
      setInfo(data.message || "Email confirmed! Enter your new password.");
      setStep("reset");
    } catch (err) {
      setError(err.response?.data?.message || "OTP verification failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setSubmitting(true);
    try {
      const data = await resetPasswordApi(resetToken, newPassword);
      login(data.accesstoken, data.user);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || "Failed to reset password");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || submitting) return;
    setError("");
    setInfo("");
    setSubmitting(true);
    try {
      const data = await resendOtpApi(email, "reset_password");
      setInfo(data.message || "A new OTP has been sent.");
      setCooldown(60);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to resend OTP");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md space-y-4">
        <h1 className="text-2xl font-bold text-center">
          {step === "email" && "Forgot Password"}
          {step === "otp" && "Confirm Your Email"}
          {step === "reset" && "Set New Password"}
        </h1>

        {error && (
          <p className="text-red-600 bg-red-50 border border-red-200 rounded p-2.5 text-sm">
            {error}
          </p>
        )}
        {info && (
          <p className="text-green-700 bg-green-50 border border-green-200 rounded p-2.5 text-sm">
            {info}
          </p>
        )}

        {step === "email" && (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <p className="text-sm text-gray-600">
              Enter your registered email address and we&apos;ll send you a
              6-digit verification code to reset your password and log in.
            </p>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-blue-600 text-white font-medium py-2 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50 transition cursor-pointer"
            >
              {submitting ? "Sending Code..." : "Send Reset OTP"}
            </button>
          </form>
        )}

        {step === "otp" && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <p className="text-sm text-gray-600 text-center">
              Enter the 6-digit code sent to{" "}
              <span className="font-semibold text-gray-800">{email}</span>
            </p>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                6-Digit OTP
              </label>
              <input
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="123456"
                className="w-full px-4 py-2 border border-gray-300 rounded-md text-center tracking-widest text-lg font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={submitting || otp.length !== 6}
              className="w-full bg-blue-600 text-white font-medium py-2 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50 transition cursor-pointer"
            >
              {submitting ? "Confirming..." : "Confirm Email"}
            </button>
            <div className="flex justify-between items-center text-sm pt-1">
              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  setOtp("");
                  setError("");
                  setInfo("");
                }}
                className="text-gray-600 hover:underline cursor-pointer"
              >
                Change email
              </button>
              <button
                type="button"
                disabled={cooldown > 0 || submitting}
                onClick={handleResend}
                className="text-blue-600 hover:underline disabled:text-gray-400 disabled:no-underline cursor-pointer"
              >
                {cooldown > 0 ? `Resend OTP in ${cooldown}s` : "Resend OTP"}
              </button>
            </div>
          </form>
        )}

        {step === "reset" && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                New Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-blue-600 text-white font-medium py-2 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50 transition cursor-pointer"
            >
              {submitting ? "Updating..." : "Change Password & Login"}
            </button>
          </form>
        )}

        <p className="text-center text-sm text-gray-600 pt-2">
          Remembered your password?{" "}
          <Link to="/login" className="text-blue-600 font-medium hover:underline">
            Back to Login
          </Link>
        </p>
      </div>
    </div>
  );
};

export default ForgotPassword;

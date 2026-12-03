import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  loginapi,
  requestLoginOtpApi,
  verifyLoginOtpApi,
  verifySignupOtpApi,
  resendOtpApi,
} from "../../api/auth.api";
import { useAuth } from "../../context/AuthContext";

const Login = () => {
  const [mode, setMode] = useState("password"); // "password" | "otp" | "verify_signup"
  const [otpSent, setOtpSent] = useState(false);
  const [email, setemail] = useState("");
  const [password, setpassword] = useState("");
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, seterror] = useState("");
  const [info, setInfo] = useState("");

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || "/dashboard";

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    seterror("");
    setInfo("");
    setSubmitting(true);
    try {
      const data = await loginapi(email, password);
      login(data.accesstoken, data.user);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      const resp = err.response?.data;
      if (err.response?.status === 403 && resp?.requiresVerification) {
        setemail(resp.email || email);
        setInfo(resp.message || "Please verify your email OTP.");
        setCooldown(60);
        setMode("verify_signup");
      } else {
        seterror(resp?.message || "Login failed");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestLoginOtp = async (e) => {
    e.preventDefault();
    seterror("");
    setInfo("");
    setSubmitting(true);
    try {
      const data = await requestLoginOtpApi(email);
      setemail(data.email || email);
      setInfo(data.message || "Login OTP sent to your email.");
      setOtpSent(true);
      setCooldown(60);
    } catch (err) {
      seterror(err.response?.data?.message || "Failed to send login OTP");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyLoginOtp = async (e) => {
    e.preventDefault();
    seterror("");
    setInfo("");
    setSubmitting(true);
    try {
      const data = await verifyLoginOtpApi(email, otp);
      login(data.accesstoken, data.user);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      seterror(err.response?.data?.message || "Invalid OTP");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyPendingSignupOtp = async (e) => {
    e.preventDefault();
    seterror("");
    setInfo("");
    setSubmitting(true);
    try {
      const data = await verifySignupOtpApi(email, otp);
      login(data.accesstoken, data.user);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      seterror(err.response?.data?.message || "OTP verification failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async (purpose) => {
    if (cooldown > 0 || submitting) return;
    seterror("");
    setInfo("");
    setSubmitting(true);
    try {
      const data = await resendOtpApi(email, purpose);
      setInfo(data.message || "A new OTP has been sent.");
      setCooldown(60);
    } catch (err) {
      seterror(err.response?.data?.message || "Failed to resend OTP");
    } finally {
      setSubmitting(false);
    }
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setOtpSent(false);
    setOtp("");
    seterror("");
    setInfo("");
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md space-y-4">
        <h1 className="text-2xl font-bold text-center">
          {mode === "verify_signup" ? "Verify Your Email" : "Login"}
        </h1>

        {mode !== "verify_signup" && (
          <div className="grid grid-cols-2 bg-gray-100 p-1 rounded-md text-sm font-medium">
            <button
              type="button"
              onClick={() => switchMode("password")}
              className={`py-1.5 rounded transition cursor-pointer ${
                mode === "password"
                  ? "bg-white text-blue-600 shadow-sm"
                  : "text-gray-600 hover:text-gray-800"
              }`}
            >
              Password
            </button>
            <button
              type="button"
              onClick={() => switchMode("otp")}
              className={`py-1.5 rounded transition cursor-pointer ${
                mode === "otp"
                  ? "bg-white text-blue-600 shadow-sm"
                  : "text-gray-600 hover:text-gray-800"
              }`}
            >
              Email OTP
            </button>
          </div>
        )}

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

        {mode === "password" && (
          <form onSubmit={handlePasswordLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setemail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="block text-sm font-medium text-gray-700">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs text-blue-600 hover:underline font-medium"
                >
                  Forgot password?
                </Link>
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setpassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-blue-600 text-white font-medium py-2 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50 transition cursor-pointer"
            >
              {submitting ? "Logging in..." : "Login"}
            </button>
          </form>
        )}

        {mode === "otp" && !otpSent && (
          <form onSubmit={handleRequestLoginOtp} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Registered Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setemail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-blue-600 text-white font-medium py-2 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50 transition cursor-pointer"
            >
              {submitting ? "Sending OTP..." : "Send Login OTP"}
            </button>
          </form>
        )}

        {mode === "otp" && otpSent && (
          <form onSubmit={handleVerifyLoginOtp} className="space-y-4">
            <p className="text-sm text-gray-600 text-center">
              Enter the 6-digit OTP sent to{" "}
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
              {submitting ? "Verifying..." : "Verify & Login"}
            </button>
            <div className="flex justify-between items-center text-sm pt-1">
              <button
                type="button"
                onClick={() => {
                  setOtpSent(false);
                  setOtp("");
                }}
                className="text-gray-600 hover:underline cursor-pointer"
              >
                Change email
              </button>
              <button
                type="button"
                disabled={cooldown > 0 || submitting}
                onClick={() => handleResend("login")}
                className="text-blue-600 hover:underline disabled:text-gray-400 disabled:no-underline cursor-pointer"
              >
                {cooldown > 0 ? `Resend OTP in ${cooldown}s` : "Resend OTP"}
              </button>
            </div>
          </form>
        )}

        {mode === "verify_signup" && (
          <form onSubmit={handleVerifyPendingSignupOtp} className="space-y-4">
            <p className="text-sm text-gray-600 text-center">
              Enter the 6-digit verification OTP sent to{" "}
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
              {submitting ? "Verifying..." : "Verify & Login"}
            </button>
            <div className="flex justify-between items-center text-sm pt-1">
              <button
                type="button"
                onClick={() => switchMode("password")}
                className="text-gray-600 hover:underline cursor-pointer"
              >
                Back to Login
              </button>
              <button
                type="button"
                disabled={cooldown > 0 || submitting}
                onClick={() => handleResend("signup")}
                className="text-blue-600 hover:underline disabled:text-gray-400 disabled:no-underline cursor-pointer"
              >
                {cooldown > 0 ? `Resend OTP in ${cooldown}s` : "Resend OTP"}
              </button>
            </div>
          </form>
        )}

        <p className="text-center text-sm text-gray-600 pt-2">
          Don&apos;t have an account?{" "}
          <Link to="/signup" className="text-blue-600 font-medium hover:underline">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Login;

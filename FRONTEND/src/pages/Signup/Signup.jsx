import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  signupapi,
  verifySignupOtpApi,
  resendOtpApi,
} from "../../api/auth.api";
import { useAuth } from "../../context/AuthContext";

const Signup = () => {
  const [step, setStep] = useState("form");
  const [username, setusername] = useState("");
  const [email, setemail] = useState("");
  const [password, setpassword] = useState("");
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, seterror] = useState("");
  const [info, setInfo] = useState("");
  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handlesubmit = async (e) => {
    e.preventDefault();
    seterror("");
    setInfo("");
    setSubmitting(true);
    try {
      const data = await signupapi(username, email, password);
      setemail(data.email || email);
      setInfo(data.message || "Verification OTP sent to your email.");
      setCooldown(60);
      setStep("otp");
    } catch (err) {
      seterror(err.response?.data?.message || "Signup failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    seterror("");
    setInfo("");
    setSubmitting(true);
    try {
      const data = await verifySignupOtpApi(email, otp);
      login(data.accesstoken, data.user);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      seterror(err.response?.data?.message || "OTP verification failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || submitting) return;
    seterror("");
    setInfo("");
    setSubmitting(true);
    try {
      const data = await resendOtpApi(email, "signup");
      setInfo(data.message || "A new OTP has been sent to your email.");
      setCooldown(60);
    } catch (err) {
      seterror(err.response?.data?.message || "Failed to resend OTP");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md space-y-4">
        <h1 className="text-2xl font-bold text-center">
          {step === "form" ? "Create Account" : "Verify Your Email"}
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

        {step === "form" ? (
          <form onSubmit={handlesubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Username
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={username}
                onChange={(e) => setusername(e.target.value)}
                placeholder="johndoe"
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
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
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setpassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-blue-600 text-white font-medium py-2 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50 transition cursor-pointer"
            >
              {submitting ? "Sending OTP..." : "Sign Up & Send OTP"}
            </button>
          </form>
        ) : (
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
              {submitting ? "Verifying..." : "Verify Email & Continue"}
            </button>
            <div className="flex justify-between items-center text-sm pt-1">
              <button
                type="button"
                onClick={() => {
                  setStep("form");
                  setOtp("");
                  seterror("");
                  setInfo("");
                }}
                className="text-gray-600 hover:underline cursor-pointer"
              >
                Edit email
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

        <p className="text-center text-sm text-gray-600 pt-2">
          Already have an account?{" "}
          <Link to="/login" className="text-blue-600 font-medium hover:underline">
            Login
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Signup;

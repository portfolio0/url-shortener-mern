import rateLimit from "express-rate-limit";

const makeLimiter = (windowMs, max, message) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json({
        success: false,
        message,
      });
    },
  });

export const authLimiter = makeLimiter(
  15 * 60 * 1000,
  20,
  "Too many authentication attempts. Please try again in 15 minutes.",
);

export const otpSendLimiter = makeLimiter(
  15 * 60 * 1000,
  6,
  "Too many OTP requests. Please wait before requesting another code.",
);

export const otpVerifyLimiter = makeLimiter(
  15 * 60 * 1000,
  12,
  "Too many OTP verification attempts. Please try again later.",
);

export const createUrlLimiter = makeLimiter(
  15 * 60 * 1000,
  60,
  "Too many URL creation requests. Please slow down.",
);

export const redirectLimiter = makeLimiter(
  60 * 1000,
  300,
  "Too many redirect requests. Please try again in a minute.",
);

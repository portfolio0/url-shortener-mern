import jwt from "jsonwebtoken";

export const generateaccesstoken = (payload) => {
  return jwt.sign(payload, process.env.JWT_ACCESS_SECRET, {
    expiresIn: "15m",
  });
};

export const generaterefreshtoken = (payload) => {
  return jwt.sign(payload, process.env.JWT_REFRESH_SECRET, {
    expiresIn: "7d",
  });
};

export const verifyaccesstoken = (token) => {
  return jwt.verify(token, process.env.JWT_ACCESS_SECRET);
};

export const verifyrefreshtoken = (token) => {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
};

export const generateresettoken = (payload) => {
  return jwt.sign(
    { ...payload, purpose: "password_reset" },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: "10m" },
  );
};

export const verifyresettoken = (token) => {
  const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
  if (decoded?.purpose !== "password_reset") {
    throw new Error("Invalid reset token purpose");
  }
  return decoded;
};

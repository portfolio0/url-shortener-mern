import axiosinstance from "../utils/axiosInstance";

export const signupapi = async (username, email, password) => {
  const { data } = await axiosinstance.post("/api/auth/signup", {
    username,
    email,
    password,
  });
  return data;
};

export const verifySignupOtpApi = async (email, otp) => {
  const { data } = await axiosinstance.post("/api/auth/verify-signup-otp", {
    email,
    otp,
  });
  return data;
};

export const resendOtpApi = async (email, purpose) => {
  const { data } = await axiosinstance.post("/api/auth/resend-otp", {
    email,
    purpose,
  });
  return data;
};

export const loginapi = async (email, password) => {
  const { data } = await axiosinstance.post("/api/auth/login", {
    email,
    password,
  });
  return data;
};

export const requestLoginOtpApi = async (email) => {
  const { data } = await axiosinstance.post("/api/auth/login-otp/request", {
    email,
  });
  return data;
};

export const verifyLoginOtpApi = async (email, otp) => {
  const { data } = await axiosinstance.post("/api/auth/login-otp/verify", {
    email,
    otp,
  });
  return data;
};

export const forgotPasswordApi = async (email) => {
  const { data } = await axiosinstance.post("/api/auth/forgot-password", {
    email,
  });
  return data;
};

export const verifyResetOtpApi = async (email, otp) => {
  const { data } = await axiosinstance.post("/api/auth/verify-reset-otp", {
    email,
    otp,
  });
  return data;
};

export const resetPasswordApi = async (resetToken, newPassword) => {
  const { data } = await axiosinstance.post("/api/auth/reset-password", {
    resetToken,
    newPassword,
  });
  return data;
};

export const changePasswordApi = async (currentPassword, newPassword) => {
  const { data } = await axiosinstance.post("/api/auth/change-password", {
    currentPassword,
    newPassword,
  });
  return data;
};

export const refreshapi = async () => {
  const { data } = await axiosinstance.post("/api/auth/refresh");
  return data;
};

export const meapi = async () => {
  const { data } = await axiosinstance.get("/api/auth/me");
  return data;
};

export const logoutapi = async () => {
  const { data } = await axiosinstance.post("/api/auth/logout");
  return data;
};

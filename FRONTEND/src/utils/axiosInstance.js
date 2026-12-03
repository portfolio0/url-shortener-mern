import axios from "axios";

let accesstoken = null;
let authFailureHandler = null;

export const setaccesstoken = (token) => {
  accesstoken = token;
};

export const getaccesstoken = () => accesstoken;

export const setAuthFailureHandler = (handler) => {
  authFailureHandler = handler;
};

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:3000"
).replace(/\/$/, "");

const axiosinstance = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

axiosinstance.interceptors.request.use((config) => {
  if (accesstoken) {
    config.headers.Authorization = `Bearer ${accesstoken}`;
  }
  return config;
});

const AUTH_SKIP_REFRESH_PATHS = [
  "/api/auth/refresh",
  "/api/auth/login",
  "/api/auth/signup",
  "/api/auth/verify-signup-otp",
  "/api/auth/resend-otp",
  "/api/auth/login-otp/request",
  "/api/auth/login-otp/verify",
  "/api/auth/forgot-password",
  "/api/auth/verify-reset-otp",
  "/api/auth/reset-password",
];

let isrefreshing = false;
let refreshsubscribers = [];

const subscribetokenrefresh = (resolve, reject) => {
  refreshsubscribers.push({ resolve, reject });
};

const onrefreshed = (token) => {
  refreshsubscribers.forEach(({ resolve }) => resolve(token));
  refreshsubscribers = [];
};

const onrefreshfailed = (err) => {
  refreshsubscribers.forEach(({ reject }) => reject(err));
  refreshsubscribers = [];
};

axiosinstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalrequest = error.config;
    const reqUrl = originalrequest?.url || "";
    const shouldSkip = AUTH_SKIP_REFRESH_PATHS.some((path) =>
      reqUrl.includes(path),
    );

    if (
      error.response?.status === 401 &&
      originalrequest &&
      !originalrequest._retry &&
      !shouldSkip
    ) {
      if (isrefreshing) {
        return new Promise((resolve, reject) => {
          subscribetokenrefresh(
            (token) => {
              originalrequest.headers.Authorization = `Bearer ${token}`;
              resolve(axiosinstance(originalrequest));
            },
            (err) => reject(err),
          );
        });
      }

      originalrequest._retry = true;
      isrefreshing = true;

      try {
        const { data } = await axios.post(
          `${API_BASE_URL}/api/auth/refresh`,
          {},
          { withCredentials: true },
        );
        setaccesstoken(data.accesstoken);
        onrefreshed(data.accesstoken);
        isrefreshing = false;
        originalrequest.headers.Authorization = `Bearer ${data.accesstoken}`;
        return axiosinstance(originalrequest);
      } catch (err) {
        isrefreshing = false;
        setaccesstoken(null);
        onrefreshfailed(err);
        if (authFailureHandler) {
          authFailureHandler();
        }
        return Promise.reject(err);
      }
    }
    return Promise.reject(error);
  },
);

export default axiosinstance;

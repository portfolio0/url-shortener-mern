import axiosinstance from "../utils/axiosInstance";

export const createshorturl = async (url, customalias, options = {}) => {
  const payload = { url, customalias };
  if (options.expiresAt) payload.expiresAt = options.expiresAt;
  if (options.maxClicks) payload.maxClicks = Number(options.maxClicks);

  const { data } = await axiosinstance.post("/api/create", payload);
  return data;
};

export const getmyurls = async ({ page = 1, limit = 20 } = {}) => {
  const { data } = await axiosinstance.get("/api/create/myurls", {
    params: { page, limit },
  });
  return data;
};

export const updateshorturl = async (id, payload) => {
  const { data } = await axiosinstance.patch(`/api/create/${id}`, payload);
  return data;
};

export const deleteshorturl = async (id) => {
  const { data } = await axiosinstance.delete(`/api/create/${id}`);
  return data;
};

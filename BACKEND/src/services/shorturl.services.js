import mongoose from "mongoose";
import { generatenanoid } from "../utils/helper.js";
import {
  saveshorturl,
  checkaliasexists,
  getuserurls,
  getfullurlbyshort,
  updateuserurl,
  deleteuserurl,
} from "../dao/short_url.js";
import {
  getCachedUrl,
  setCachedUrl,
  setCachedUrlMiss,
  deleteCachedUrl,
  MISS_SENTINEL,
} from "../utils/urlCache.js";
import {
  recordClick,
  getPendingClicks,
  clearPendingClicks,
} from "./clickBuffer.service.js";
import { AppError, NotFoundError, conflictError } from "../utils/errorhandler.js";

const ALIAS_REGEX = /^[a-zA-Z0-9_-]{3,32}$/;
const RESERVED_ALIASES = new Set([
  "api",
  "health",
  "login",
  "signup",
  "dashboard",
  "forgot-password",
  "favicon.ico",
  "robots.txt",
]);
const MAX_NANOID_RETRIES = 5;

const normalizeAndValidateUrl = (rawUrl) => {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    throw new AppError("URL is required", 400);
  }

  let candidate = rawUrl.trim();
  if (/^(javascript|data|vbscript|file):/i.test(candidate)) {
    throw new AppError("Invalid URL protocol", 400);
  }

  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new AppError("Please enter a valid URL", 400);
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new AppError("Only http and https URLs are allowed", 400);
  }

  if (!parsed.hostname) {
    throw new AppError("Please enter a valid URL", 400);
  }

  return parsed.toString();
};

const validateCustomAlias = (rawAlias) => {
  const alias = String(rawAlias).trim();
  if (!ALIAS_REGEX.test(alias)) {
    throw new AppError(
      "Custom alias must be 3-32 characters (letters, numbers, _ or -)",
      400,
    );
  }
  if (RESERVED_ALIASES.has(alias.toLowerCase())) {
    throw new AppError("This custom alias is reserved", 400);
  }
  return alias;
};

const parseOptionalExpiresAt = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new AppError("Invalid expiration date", 400);
  }
  if (date.getTime() <= Date.now()) {
    throw new AppError("Expiration date must be in the future", 400);
  }
  return date;
};

const parseOptionalMaxClicks = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1) {
    throw new AppError("Max clicks must be a positive whole number", 400);
  }
  return num;
};

const toCacheEntry = (doc) => ({
  fullUrl: doc.full_url,
  isActive: doc.isActive !== false,
  expiresAt: doc.expiresAt || null,
  maxClicks: doc.maxClicks ?? null,
  baseClicks: doc.clicks || 0,
});

export const createshorturlservice = async (
  url,
  customalias,
  userid,
  { expiresAt, maxClicks } = {},
) => {
  const normalizedUrl = normalizeAndValidateUrl(url);
  const parsedExpiresAt = parseOptionalExpiresAt(expiresAt);
  const parsedMaxClicks = parseOptionalMaxClicks(maxClicks);

  if (customalias && String(customalias).trim()) {
    const cleanAlias = validateCustomAlias(customalias);
    const exists = await checkaliasexists(cleanAlias);
    if (exists) throw new conflictError("custom alias already taken");

    await saveshorturl(cleanAlias, normalizedUrl, userid, {
      expiresAt: parsedExpiresAt,
      maxClicks: parsedMaxClicks,
    });
    setCachedUrl(cleanAlias, {
      fullUrl: normalizedUrl,
      isActive: true,
      expiresAt: parsedExpiresAt,
      maxClicks: parsedMaxClicks,
      baseClicks: 0,
    });
    return cleanAlias;
  }

  for (let attempt = 0; attempt < MAX_NANOID_RETRIES; attempt += 1) {
    const generated = generatenanoid(7);
    if (!generated || RESERVED_ALIASES.has(generated.toLowerCase())) {
      continue;
    }
    try {
      await saveshorturl(generated, normalizedUrl, userid, {
        expiresAt: parsedExpiresAt,
        maxClicks: parsedMaxClicks,
      });
      setCachedUrl(generated, {
        fullUrl: normalizedUrl,
        isActive: true,
        expiresAt: parsedExpiresAt,
        maxClicks: parsedMaxClicks,
        baseClicks: 0,
      });
      return generated;
    } catch (err) {
      if (err instanceof conflictError && attempt < MAX_NANOID_RETRIES - 1) {
        continue;
      }
      throw err;
    }
  }

  throw new AppError("Failed to generate unique short URL, please retry", 500);
};

export const resolveRedirectUrlservice = async (shorturl) => {
  const cached = getCachedUrl(shorturl);
  if (cached === MISS_SENTINEL) {
    return { status: "not_found" };
  }

  let entry = cached;
  if (!entry || typeof entry === "string") {
    const record = await getfullurlbyshort(shorturl);
    if (!record) {
      setCachedUrlMiss(shorturl);
      return { status: "not_found" };
    }
    entry = toCacheEntry(record);
    setCachedUrl(shorturl, entry);
  }

  if (entry.isActive === false) {
    return { status: "paused" };
  }

  if (entry.expiresAt && new Date(entry.expiresAt).getTime() <= Date.now()) {
    return { status: "expired" };
  }

  if (entry.maxClicks !== null && entry.maxClicks !== undefined) {
    const totalClicks = (entry.baseClicks || 0) + getPendingClicks(shorturl);
    if (totalClicks >= entry.maxClicks) {
      return { status: "limit_reached" };
    }
  }

  recordClick(shorturl);
  return { status: "ok", url: entry.fullUrl };
};

export const getmyurlsservice = async (userid, options = {}) => {
  const { urls, pagination } = await getuserurls(userid, options);
  return {
    urls: urls.map((u) => ({
      ...u,
      isActive: u.isActive !== false,
      clicks: (u.clicks || 0) + getPendingClicks(u.short_url),
    })),
    pagination,
  };
};

export const updateshorturlservice = async (urlId, userid, payload = {}) => {
  if (!mongoose.isValidObjectId(urlId)) {
    throw new AppError("Invalid URL ID", 400);
  }

  const updates = {};
  if (payload.full_url !== undefined) {
    updates.full_url = normalizeAndValidateUrl(payload.full_url);
  }
  if (payload.isActive !== undefined) {
    if (typeof payload.isActive !== "boolean") {
      throw new AppError("isActive must be a boolean", 400);
    }
    updates.isActive = payload.isActive;
  }
  if (payload.expiresAt !== undefined) {
    updates.expiresAt = parseOptionalExpiresAt(payload.expiresAt);
  }
  if (payload.maxClicks !== undefined) {
    updates.maxClicks = parseOptionalMaxClicks(payload.maxClicks);
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError("No valid fields provided to update", 400);
  }

  const updated = await updateuserurl(urlId, userid, updates);
  if (!updated) {
    throw new NotFoundError("Short URL not found");
  }

  deleteCachedUrl(updated.short_url);

  return {
    ...updated,
    isActive: updated.isActive !== false,
    clicks: (updated.clicks || 0) + getPendingClicks(updated.short_url),
  };
};

export const deleteshorturlservice = async (urlId, userid) => {
  if (!mongoose.isValidObjectId(urlId)) {
    throw new AppError("Invalid URL ID", 400);
  }

  const deleted = await deleteuserurl(urlId, userid);
  if (!deleted) {
    throw new NotFoundError("Short URL not found");
  }

  deleteCachedUrl(deleted.short_url);
  clearPendingClicks(deleted.short_url);
  return { deletedId: deleted._id };
};

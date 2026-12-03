import urlschema from "../models/shorturl.model.js";
import { conflictError } from "../utils/errorhandler.js";

export const saveshorturl = async (
  shorturl,
  fullurl,
  userid,
  { expiresAt = null, maxClicks = null } = {},
) => {
  try {
    const newurl = new urlschema({
      full_url: fullurl,
      short_url: shorturl,
      expiresAt,
      maxClicks,
    });
    if (userid) {
      newurl.user = userid;
    }
    await newurl.save();
    return newurl;
  } catch (err) {
    if (err.code === 11000) {
      throw new conflictError("Short URL alias already exists");
    }
    throw new Error(err?.message || "Failed to save short URL");
  }
};

export const getfullurlbyshort = async (shorturl) => {
  return await urlschema
    .findOne(
      { short_url: shorturl },
      { full_url: 1, isActive: 1, expiresAt: 1, maxClicks: 1, clicks: 1, _id: 0 },
    )
    .lean();
};

export const getshorturl = async (shorturl) => {
  return await urlschema.findOneAndUpdate(
    { short_url: shorturl },
    { $inc: { clicks: 1 } },
  );
};

export const checkaliasexists = async (alias) => {
  const found = await urlschema.exists({ short_url: alias });
  return Boolean(found);
};

export const getuserurls = async (userid, { page = 1, limit = 50 } = {}) => {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 50));
  const skip = (safePage - 1) * safeLimit;

  const docs = await urlschema
    .find(
      { user: userid },
      {
        full_url: 1,
        short_url: 1,
        clicks: 1,
        isActive: 1,
        expiresAt: 1,
        maxClicks: 1,
        createdAt: 1,
      },
    )
    .sort({ _id: -1 })
    .skip(skip)
    .limit(safeLimit + 1)
    .lean();

  const hasMore = docs.length > safeLimit;
  const items = hasMore ? docs.slice(0, safeLimit) : docs;

  return {
    urls: items,
    pagination: {
      page: safePage,
      limit: safeLimit,
      hasMore,
    },
  };
};

export const updateuserurl = async (urlId, userid, updates) => {
  return await urlschema
    .findOneAndUpdate(
      { _id: urlId, user: userid },
      { $set: updates },
      { new: true },
    )
    .lean();
};

export const deleteuserurl = async (urlId, userid) => {
  return await urlschema
    .findOneAndDelete({ _id: urlId, user: userid })
    .lean();
};

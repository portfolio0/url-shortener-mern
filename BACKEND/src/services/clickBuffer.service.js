import urlschema from "../models/shorturl.model.js";

const FLUSH_INTERVAL_MS = 15 * 1000; // 15 seconds

let clickCounts = new Map();
let flushTimer = null;
let isFlushing = false;

export const recordClick = (shortUrl) => {
  if (!shortUrl) return;
  clickCounts.set(shortUrl, (clickCounts.get(shortUrl) || 0) + 1);
};

export const getPendingClicks = (shortUrl) => {
  return clickCounts.get(shortUrl) || 0;
};

export const clearPendingClicks = (shortUrl) => {
  if (!shortUrl) return;
  clickCounts.delete(shortUrl);
};

export const flushClicks = async () => {
  if (isFlushing || clickCounts.size === 0) return;

  isFlushing = true;
  const batch = clickCounts;
  clickCounts = new Map();

  const operations = [];
  for (const [shortUrl, count] of batch.entries()) {
    if (count > 0) {
      operations.push({
        updateOne: {
          filter: { short_url: shortUrl },
          update: { $inc: { clicks: count } },
        },
      });
    }
  }

  if (operations.length === 0) {
    isFlushing = false;
    return;
  }

  try {
    await urlschema.bulkWrite(operations, { ordered: false });
  } catch (err) {
    console.error("Failed to flush click counts:", err);
    // Restore unflushed counts so they are retried on next flush
    for (const [shortUrl, count] of batch.entries()) {
      clickCounts.set(shortUrl, (clickCounts.get(shortUrl) || 0) + count);
    }
  } finally {
    isFlushing = false;
  }
};

export const startClickFlushWorker = () => {
  if (flushTimer) return;
  flushTimer = setInterval(() => {
    flushClicks().catch((err) => console.error("Click flush error:", err));
  }, FLUSH_INTERVAL_MS);
  if (typeof flushTimer.unref === "function") {
    flushTimer.unref();
  }
};

export const stopClickFlushWorker = async () => {
  if (flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
  await flushClicks();
};

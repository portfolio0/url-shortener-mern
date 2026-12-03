import {
  createshorturlservice,
  getmyurlsservice,
  resolveRedirectUrlservice,
  updateshorturlservice,
  deleteshorturlservice,
} from "../services/shorturl.services.js";
import { wrapasync } from "../utils/trycatchwrapper.js";
import { NotFoundError } from "../utils/errorhandler.js";

const STATUS_HTML_MESSAGES = {
  paused: {
    title: "Link Paused",
    heading: "This short link is currently paused",
    body: "The owner of this link has temporarily disabled redirects.",
  },
  expired: {
    title: "Link Expired",
    heading: "This short link has expired",
    body: "The expiration date for this link has passed.",
  },
  limit_reached: {
    title: "Click Limit Reached",
    heading: "This short link is no longer available",
    body: "This link has reached its maximum allowed number of clicks.",
  },
};

const renderUnavailableHtml = (status) => {
  const meta = STATUS_HTML_MESSAGES[status] || STATUS_HTML_MESSAGES.expired;
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${meta.title} - URL Shortener</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; background: #f3f4f6; color: #111827; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 16px; }
      .card { background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 32px; max-width: 420px; text-align: center; box-shadow: 0 1px 3px rgba(0,0,0,0.08); }
      h1 { font-size: 20px; margin: 0 0 8px; }
      p { font-size: 14px; color: #6b7280; margin: 0; line-height: 1.5; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>${meta.heading}</h1>
      <p>${meta.body}</p>
    </div>
  </body>
</html>`;
};

export const createshorturl = wrapasync(async (req, res) => {
  const { url, customalias, expiresAt, maxClicks } = req.body;
  const userid = req.user ? req.user.id : null;
  const shorturl = await createshorturlservice(url, customalias, userid, {
    expiresAt,
    maxClicks,
  });
  const baseUrl = (
    process.env.APP_URL || `http://localhost:${process.env.PORT || 3000}`
  ).replace(/\/$/, "");
  res.json({ shorturl: `${baseUrl}/${shorturl}` });
});

export const redirectfromshorturl = wrapasync(async (req, res) => {
  const { id } = req.params;
  const result = await resolveRedirectUrlservice(id);

  if (result.status === "not_found") {
    throw new NotFoundError("Short URL not found");
  }

  if (result.status !== "ok") {
    if (req.accepts("html")) {
      return res.status(410).send(renderUnavailableHtml(result.status));
    }
    return res.status(410).json({
      success: false,
      status: result.status,
      message: STATUS_HTML_MESSAGES[result.status]?.heading || "Link unavailable",
    });
  }

  let targetUrl = result.url;
  if (!/^https?:\/\//i.test(targetUrl)) {
    targetUrl = `https://${targetUrl}`;
  }
  res.redirect(targetUrl);
});

export const getmyurls = wrapasync(async (req, res) => {
  const { page, limit } = req.query;
  const result = await getmyurlsservice(req.user.id, { page, limit });
  res.json(result);
});

export const updateshorturl = wrapasync(async (req, res) => {
  const { id } = req.params;
  const updated = await updateshorturlservice(id, req.user.id, req.body);
  res.json({ success: true, url: updated });
});

export const deleteshorturl = wrapasync(async (req, res) => {
  const { id } = req.params;
  await deleteshorturlservice(id, req.user.id);
  res.json({ success: true, message: "Short URL deleted" });
});

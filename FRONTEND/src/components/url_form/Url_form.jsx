import React, { useState } from "react";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { createshorturl } from "../../api/shorturl.api";
import QrModal from "../qr_modal/QrModal";

const Url_form = () => {
  const [url, seturl] = useState("");
  const [customalias, setcustomalias] = useState("");
  const [showOptions, setShowOptions] = useState(false);
  const [expiresAt, setExpiresAt] = useState("");
  const [maxClicks, setMaxClicks] = useState("");

  const [shorturl, setshorturl] = useState("");
  const [copied, setCopied] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, seterror] = useState("");

  const handlesubmit = async (e) => {
    e.preventDefault();
    seterror("");
    setSubmitting(true);
    try {
      const options = {};
      if (expiresAt) {
        options.expiresAt = new Date(expiresAt).toISOString();
      }
      if (maxClicks) {
        options.maxClicks = Number(maxClicks);
      }

      const data = await createshorturl(url, customalias || undefined, options);
      setshorturl(data.shorturl);
      setCopied(false);
    } catch (err) {
      seterror(err.response?.data?.message || "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(shorturl);
    setCopied(true);
    toast.success("URL Copied To Clipboard");
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <>
      <form onSubmit={handlesubmit} className="space-y-4">
        <ToastContainer position="bottom-right" />
        {error && (
          <p className="text-red-600 bg-red-50 border border-red-200 rounded p-2.5 text-sm">
            {error}
          </p>
        )}
        <div>
          <label
            htmlFor="url"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Enter Your Long URL
          </label>
          <input
            type="text"
            id="url"
            placeholder="https://yourlink.com"
            required
            value={url}
            onChange={(e) => seturl(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label
            htmlFor="customalias"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Custom Alias (optional)
          </label>
          <input
            type="text"
            id="customalias"
            placeholder="my-custom-link"
            value={customalias}
            onChange={(e) => setcustomalias(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <button
            type="button"
            onClick={() => setShowOptions((prev) => !prev)}
            className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
          >
            {showOptions
              ? "− Hide expiration & click limits"
              : "+ Add expiration or click limit (optional)"}
          </button>

          {showOptions && (
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-gray-50 border border-gray-200 rounded-md">
              <div>
                <label
                  htmlFor="expiresAt"
                  className="block text-xs font-medium text-gray-700 mb-1"
                >
                  Expires At
                </label>
                <input
                  type="datetime-local"
                  id="expiresAt"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label
                  htmlFor="maxClicks"
                  className="block text-xs font-medium text-gray-700 mb-1"
                >
                  Max Clicks
                </label>
                <input
                  type="number"
                  id="maxClicks"
                  min={1}
                  placeholder="Unlimited"
                  value={maxClicks}
                  onChange={(e) => setMaxClicks(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-blue-600 text-white font-medium py-2 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50 transition cursor-pointer"
        >
          {submitting ? "Shortening..." : "Shorten URL"}
        </button>
      </form>

      {shorturl && (
        <div className="mt-6 p-4 bg-gray-50 border border-gray-200 rounded-lg space-y-2.5">
          <h2 className="text-sm font-semibold text-gray-700">
            Your Shortened URL:
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              readOnly
              value={shorturl}
              className="flex-1 min-w-0 py-2 px-3 border border-gray-300 rounded-md bg-white text-blue-600 font-medium text-sm outline-none"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="bg-blue-600 text-white px-3.5 py-2 rounded-md hover:bg-blue-700 text-sm font-medium transition cursor-pointer"
            >
              {copied ? "Copied!" : "Copy"}
            </button>
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="bg-white border border-gray-300 text-gray-800 px-3 py-2 rounded-md hover:bg-gray-100 text-sm font-medium transition cursor-pointer"
            >
              QR Code
            </button>
            <a
              href={shorturl}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-gray-200 text-gray-800 px-3 py-2 rounded-md hover:bg-gray-300 text-sm font-medium transition flex items-center"
            >
              Open ↗
            </a>
          </div>
        </div>
      )}

      {qrOpen && (
        <QrModal
          url={shorturl}
          label={shorturl.split("/").pop()}
          onClose={() => setQrOpen(false)}
        />
      )}
    </>
  );
};

export default Url_form;

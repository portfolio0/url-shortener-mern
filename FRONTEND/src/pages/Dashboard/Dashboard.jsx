import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  getmyurls,
  updateshorturl,
  deleteshorturl,
} from "../../api/shorturl.api";
import QrModal from "../../components/qr_modal/QrModal";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

const PAGE_LIMIT = 20;

const toLocalDatetimeInput = (isoOrDate) => {
  if (!isoOrDate) return "";
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const getLinkStatus = (u) => {
  if (u.isActive === false) {
    return { label: "Paused", cls: "bg-amber-50 text-amber-700 border-amber-200" };
  }
  if (u.expiresAt && new Date(u.expiresAt).getTime() <= Date.now()) {
    return { label: "Expired", cls: "bg-red-50 text-red-700 border-red-200" };
  }
  if (u.maxClicks !== null && u.maxClicks !== undefined && u.clicks >= u.maxClicks) {
    return {
      label: "Limit Reached",
      cls: "bg-red-50 text-red-700 border-red-200",
    };
  }
  return { label: "Active", cls: "bg-green-50 text-green-700 border-green-200" };
};

const Dashboard = () => {
  const [urls, seturls] = useState([]);
  const [loading, setloading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [copiedId, setCopiedId] = useState(null);

  const [qrTarget, setQrTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [editFullUrl, setEditFullUrl] = useState("");
  const [editExpiresAt, setEditExpiresAt] = useState("");
  const [editMaxClicks, setEditMaxClicks] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const apiBase = (
    import.meta.env.VITE_API_URL || "http://localhost:3000"
  ).replace(/\/$/, "");

  useEffect(() => {
    const fetchurls = async () => {
      setloading(true);
      try {
        const data = await getmyurls({ page, limit: PAGE_LIMIT });
        seturls(data.urls || []);
        setHasMore(Boolean(data.pagination?.hasMore));
      } catch {
        toast.error("Failed to load your URLs");
      } finally {
        setloading(false);
      }
    };
    fetchurls();
  }, [page]);

  const kpis = useMemo(() => {
    const totalLinks = urls.length;
    const totalClicks = urls.reduce((sum, u) => sum + (u.clicks || 0), 0);
    const topLink = urls.reduce(
      (best, u) => (!best || (u.clicks || 0) > (best.clicks || 0) ? u : best),
      null,
    );
    return { totalLinks, totalClicks, topLink };
  }, [urls]);

  const visibleUrls = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = q
      ? urls.filter(
          (u) =>
            u.short_url.toLowerCase().includes(q) ||
            u.full_url.toLowerCase().includes(q),
        )
      : [...urls];

    if (sortBy === "most_clicked") {
      list.sort((a, b) => (b.clicks || 0) - (a.clicks || 0));
    }
    return list;
  }, [urls, search, sortBy]);

  const handleCopy = (id, fullShortUrl) => {
    navigator.clipboard.writeText(fullShortUrl);
    setCopiedId(id);
    toast.success("Short URL copied!");
    setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 1500);
  };

  const handleToggleActive = async (u) => {
    const nextState = !(u.isActive !== false);
    try {
      const data = await updateshorturl(u._id, { isActive: nextState });
      seturls((prev) =>
        prev.map((item) => (item._id === u._id ? data.url : item)),
      );
      toast.success(nextState ? "Link resumed" : "Link paused");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update link");
    }
  };

  const openEditModal = (u) => {
    setEditTarget(u);
    setEditFullUrl(u.full_url);
    setEditExpiresAt(toLocalDatetimeInput(u.expiresAt));
    setEditMaxClicks(
      u.maxClicks !== null && u.maxClicks !== undefined ? String(u.maxClicks) : "",
    );
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    setSavingEdit(true);
    try {
      const payload = {
        full_url: editFullUrl,
        expiresAt: editExpiresAt ? new Date(editExpiresAt).toISOString() : null,
        maxClicks: editMaxClicks ? Number(editMaxClicks) : null,
      };
      const data = await updateshorturl(editTarget._id, payload);
      seturls((prev) =>
        prev.map((item) => (item._id === editTarget._id ? data.url : item)),
      );
      toast.success("Link updated!");
      setEditTarget(null);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update link");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteshorturl(deleteTarget._id);
      seturls((prev) => prev.filter((item) => item._id !== deleteTarget._id));
      toast.success("Link deleted");
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete link");
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <p className="text-gray-600 font-medium">Loading your URLs...</p>
      </div>
    );
  }

  const isEmpty = urls.length === 0 && page === 1;

  return (
    <div className="min-h-screen bg-gray-100 p-6 md:p-10">
      <ToastContainer position="bottom-right" />
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex justify-between items-center gap-3">
          <h1 className="text-2xl font-bold text-gray-800">My Shortened URLs</h1>
          {!isEmpty && (
            <Link
              to="/"
              className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium py-2 px-4 rounded-md transition"
            >
              + Create New Link
            </Link>
          )}
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
              {hasMore || page > 1 ? "Links (This Page)" : "Total Links"}
            </p>
            <p className="text-2xl font-bold text-gray-900 mt-1">
              {kpis.totalLinks}
            </p>
          </div>
          <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
              Total Clicks
            </p>
            <p className="text-2xl font-bold text-blue-600 mt-1">
              {kpis.totalClicks}
            </p>
          </div>
          <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
              Top Performing Link
            </p>
            <p className="text-lg font-bold text-gray-900 mt-1 truncate">
              {kpis.topLink && kpis.topLink.clicks > 0
                ? `/${kpis.topLink.short_url} (${kpis.topLink.clicks})`
                : "—"}
            </p>
          </div>
        </div>

        {isEmpty ? (
          <div className="bg-white p-10 rounded-lg shadow-sm border border-gray-200 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-6 h-6"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </svg>
            </div>
            <h2 className="text-base font-semibold text-gray-800">
              You haven&apos;t shortened any URLs yet
            </h2>
            <p className="text-sm text-gray-500 max-w-md mx-auto">
              Create custom short links, generate downloadable QR codes, and
              manage expiration or click limits.
            </p>
            <div className="pt-2">
              <Link
                to="/"
                className="inline-block bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium py-2.5 px-5 rounded-md transition"
              >
                Shorten Your First URL
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Search & Sort Controls */}
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by short alias or destination URL..."
                className="flex-1 bg-white px-4 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-white px-3 py-2 border border-gray-300 rounded-md text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="newest">Sort: Newest First</option>
                <option value="most_clicked">Sort: Most Clicked</option>
              </select>
            </div>

            {visibleUrls.length === 0 ? (
              <div className="bg-white p-8 rounded-lg shadow-sm border border-gray-200 text-center text-sm text-gray-500">
                No links match your search.
              </div>
            ) : (
              <div className="space-y-3">
                {visibleUrls.map((u) => {
                  const fullShortLink = `${apiBase}/${u.short_url}`;
                  const status = getLinkStatus(u);
                  return (
                    <div
                      key={u._id}
                      className="bg-white p-5 rounded-lg shadow-sm border border-gray-200 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 hover:shadow-md transition"
                    >
                      <div className="space-y-1.5 overflow-hidden max-w-full flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={fullShortLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-blue-600 hover:underline break-all"
                          >
                            {fullShortLink}
                          </a>
                          <span
                            className={`text-xs font-medium px-2 py-0.5 rounded-full border ${status.cls}`}
                          >
                            {status.label}
                          </span>
                          {u.expiresAt && (
                            <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                              Expires{" "}
                              {new Date(u.expiresAt).toLocaleDateString()}
                            </span>
                          )}
                          {u.maxClicks !== null && u.maxClicks !== undefined && (
                            <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                              Cap: {u.maxClicks}
                            </span>
                          )}
                        </div>
                        <p
                          className="text-xs text-gray-500 truncate max-w-xl"
                          title={u.full_url}
                        >
                          Original: {u.full_url}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-start lg:justify-end">
                        <span className="bg-blue-50 text-blue-700 text-xs font-semibold px-3 py-1.5 rounded-full border border-blue-200">
                          {u.clicks}
                          {u.maxClicks ? ` / ${u.maxClicks}` : ""}{" "}
                          {u.clicks === 1 && !u.maxClicks ? "click" : "clicks"}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(u._id, fullShortLink)}
                          className="bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-medium px-3 py-1.5 rounded transition cursor-pointer"
                        >
                          {copiedId === u._id ? "Copied!" : "Copy"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setQrTarget({
                              url: fullShortLink,
                              label: u.short_url,
                            })
                          }
                          className="bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-medium px-3 py-1.5 rounded transition cursor-pointer"
                        >
                          QR
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(u)}
                          className="bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-medium px-3 py-1.5 rounded transition cursor-pointer"
                        >
                          {u.isActive !== false ? "Pause" : "Resume"}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(u)}
                          className="bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-medium px-3 py-1.5 rounded transition cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(u)}
                          className="bg-red-50 hover:bg-red-100 text-red-600 text-xs font-medium px-3 py-1.5 rounded transition cursor-pointer"
                        >
                          Delete
                        </button>
                        <a
                          href={fullShortLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-medium px-3 py-1.5 rounded transition"
                        >
                          Visit ↗
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pagination */}
            {(page > 1 || hasMore) && (
              <div className="flex justify-between items-center pt-2">
                <button
                  type="button"
                  disabled={page === 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="bg-white border border-gray-300 px-4 py-2 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
                >
                  Previous
                </button>
                <span className="text-sm text-gray-600">Page {page}</span>
                <button
                  type="button"
                  disabled={!hasMore}
                  onClick={() => setPage((p) => p + 1)}
                  className="bg-white border border-gray-300 px-4 py-2 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* QR Code Modal */}
      {qrTarget && (
        <QrModal
          url={qrTarget.url}
          label={qrTarget.label}
          onClose={() => setQrTarget(null)}
        />
      )}

      {/* Edit Link Modal */}
      {editTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          onClick={() => setEditTarget(null)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-xl border border-gray-200 w-full max-w-md p-6 space-y-4"
          >
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-bold text-gray-900">
                Edit Link /{editTarget.short_url}
              </h2>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="text-gray-400 hover:text-gray-600 text-xl leading-none cursor-pointer"
              >
                &times;
              </button>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Destination URL
              </label>
              <input
                type="text"
                required
                value={editFullUrl}
                onChange={(e) => setEditFullUrl(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Expires At (clear to remove)
                </label>
                <input
                  type="datetime-local"
                  value={editExpiresAt}
                  onChange={(e) => setEditExpiresAt(e.target.value)}
                  className="w-full px-2.5 py-2 border border-gray-300 rounded-md text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Max Clicks (clear for unlimited)
                </label>
                <input
                  type="number"
                  min={1}
                  placeholder="Unlimited"
                  value={editMaxClicks}
                  onChange={(e) => setEditMaxClicks(e.target.value)}
                  className="w-full px-2.5 py-2 border border-gray-300 rounded-md text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md disabled:opacity-50 cursor-pointer"
              >
                {savingEdit ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-xl border border-gray-200 w-full max-w-sm p-6 space-y-4"
          >
            <h2 className="text-lg font-bold text-gray-900">Delete Link?</h2>
            <p className="text-sm text-gray-600">
              Are you sure you want to permanently delete{" "}
              <span className="font-semibold text-gray-800">
                /{deleteTarget.short_url}
              </span>
              ? Existing short links to it will stop working.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-md disabled:opacity-50 cursor-pointer"
              >
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;

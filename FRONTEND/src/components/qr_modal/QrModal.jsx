import React, { useEffect, useRef } from "react";
import { QRCodeSVG } from "qrcode.react";

const QrModal = ({ url, label, onClose }) => {
  const svgContainerRef = useRef(null);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  if (!url) return null;

  const safeFileBase = (label || "short-link").replace(/[^a-zA-Z0-9_-]/g, "_");

  const getSvgString = () => {
    const svgEl = svgContainerRef.current?.querySelector("svg");
    if (!svgEl) return null;
    const serializer = new XMLSerializer();
    return serializer.serializeToString(svgEl);
  };

  const handleDownloadSvg = () => {
    const svgString = getSvgString();
    if (!svgString) return;
    const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = `qr-${safeFileBase}.svg`;
    link.click();
    URL.revokeObjectURL(objectUrl);
  };

  const handleDownloadPng = () => {
    const svgString = getSvgString();
    if (!svgString) return;
    const img = new Image();
    const svgBlob = new Blob([svgString], {
      type: "image/svg+xml;charset=utf-8",
    });
    const objectUrl = URL.createObjectURL(svgBlob);

    img.onload = () => {
      const size = 440;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, 0, 0, size, size);
      URL.revokeObjectURL(objectUrl);

      const pngUrl = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = pngUrl;
      link.download = `qr-${safeFileBase}.png`;
      link.click();
    };
    img.src = objectUrl;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-xl border border-gray-200 w-full max-w-sm p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center">
          <h2 className="text-lg font-bold text-gray-900">QR Code</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl leading-none cursor-pointer"
            aria-label="Close QR modal"
          >
            &times;
          </button>
        </div>

        <div
          ref={svgContainerRef}
          className="flex justify-center p-4 bg-gray-50 border border-gray-200 rounded-lg"
        >
          <QRCodeSVG value={url} size={200} level="M" includeMargin />
        </div>

        <p className="text-xs text-center text-gray-500 break-all">{url}</p>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDownloadPng}
            className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium py-2 px-3 rounded-md transition cursor-pointer"
          >
            Download PNG
          </button>
          <button
            type="button"
            onClick={handleDownloadSvg}
            className="bg-gray-100 hover:bg-gray-200 text-gray-800 text-sm font-medium py-2 px-3 rounded-md transition cursor-pointer"
          >
            Download SVG
          </button>
        </div>
      </div>
    </div>
  );
};

export default QrModal;

import React, { useState, useEffect } from "react";
import { FiWifi, FiWifiOff } from "react-icons/fi";
import { FaSyncAlt } from "react-icons/fa";

const getFirstName = () => {
  try {
    const user = JSON.parse(localStorage.getItem("user") || "null");
    const name = user?.fullName?.trim().split(/\s+/)[0];
    if (!name) return "friend";
    return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
  } catch {
    return "friend";
  }
};

export default function UpdateBanner() {
  const [show, setShow] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isUpdating, setIsUpdating] = useState(false);
  const [name, setName] = useState(getFirstName);

  useEffect(() => {
    setName(getFirstName());
    setShow(true);
    const timer = setTimeout(() => setShow(false), 10000);

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleUpdate = () => {
      setIsUpdating(true);
      setShow(true);
      const done = () => {
        setIsUpdating(false);
        setShow(false);
      };
      if (navigator.serviceWorker) {
        navigator.serviceWorker.addEventListener("controllerchange", done, { once: true });
      }
      setTimeout(done, 8000);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("zuca-update-available", handleUpdate);
    window.addEventListener("storage", () => setName(getFirstName()));

    return () => {
      clearTimeout(timer);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("zuca-update-available", handleUpdate);
      window.removeEventListener("storage", () => setName(getFirstName()));
    };
  }, []);

  if (!show) return null;

  const version = `v${__APP_VERSION__.split(".").slice(0, 2).join(".")}`;

  const message = isUpdating
    ? `Hold tight, ${name}. We're refreshing ZUCA Portal for you.`
    : isOnline
      ? `Welcome back, ${name}. You're connected to ZUCA Portal ${version}.`
      : `Hey ${name}, you're offline, but most pages still work from cache.`;

  return (
    <div style={{
      position: "fixed",
      bottom: "calc(16px + env(safe-area-inset-bottom, 0px))",
      left: "50%",
      transform: "translateX(-50%)",
      width: "fit-content",
      maxWidth: "min(92vw, 680px)",
      background: isUpdating
        ? "#1e40af"
        : isOnline
          ? "#0f172a"
          : "#b91c1c",
      color: "white",
      padding: "10px 16px",
      borderRadius: "14px",
      boxShadow: "0 10px 25px rgba(0,0,0,0.2)",
      zIndex: 99999,
      fontSize: "13px",
      fontWeight: 500,
      display: "flex",
      alignItems: "flex-start",
      gap: "10px",
      lineHeight: 1.4,
      boxSizing: "border-box"
    }}>
      <span style={{ display: "flex", alignItems: "center", flexShrink: 0, marginTop: 1 }}>
        {isUpdating ? (
          <FaSyncAlt style={{ animation: "spin 1s linear infinite" }} />
        ) : isOnline ? (
          <FiWifi />
        ) : (
          <FiWifiOff />
        )}
      </span>
      <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere", wordBreak: "break-word" }}>
        {message}
      </span>
      <style>{`@keyframes spin { 100% { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
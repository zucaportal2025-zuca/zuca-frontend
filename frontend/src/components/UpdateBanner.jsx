import React, { useState, useEffect } from "react";
import { FiWifi, FiWifiOff } from "react-icons/fi";
import { FaSyncAlt } from "react-icons/fa";

export default function UpdateBanner() {
  const [show, setShow] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    setShow(true);
    const timer = setTimeout(() => setShow(false), 60000);

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleUpdate = () => setIsUpdating(true);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("zuca-update-available", handleUpdate);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("zuca-update-available", handleUpdate);
    };
  }, []);

  if (!show) return null;

  return (
    <div style={{
      position: "fixed",
      bottom: 20,
      left: "50%",
      transform: "translateX(-50%)",
      background: isOnline ? "#0f172a" : "#b91c1c",
      color: "white",
      padding: "12px 24px",
      borderRadius: "12px",
      boxShadow: "0 10px 25px rgba(0,0,0,0.2)",
      zIndex: 99999,
      fontSize: "14px",
      fontWeight: 500,
      display: "flex",
      alignItems: "center",
      gap: "10px"
    }}>
      {isUpdating ? (
        <>
          <FaSyncAlt style={{ animation: "spin 1s linear infinite" }} />
          <span>Updating ZUCA Portal to the latest version...</span>
        </>
      ) : (
        <>
          {isOnline ? <FiWifi /> : <FiWifiOff />}
          <span>
                        {isOnline 
              ? `ZUCA Portal v4 — You are online.` 
              : `ZUCA Portal v4 — You are offline. Some features may be limited.`}
          </span>
        </>
      )}
      <style>{`@keyframes spin { 100% { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
import { AnimatePresence, motion } from "framer-motion";
import { FiX, FiMinimize2, FiMaximize2, FiExternalLink } from "react-icons/fi";
import { useFloatingPlayer } from "../contexts/FloatingPlayerContext";
import { useNavigate } from "react-router-dom";
import { useRef, useEffect } from "react";

const extractVideoId = (input) => {
  if (!input) return null;
  if (/^[\w-]{11}$/.test(input)) return input;
  try {
    const u = new URL(input);
    if (u.hostname === "youtu.be") return u.pathname.slice(1, 12);
    if (u.hostname.includes("youtube.com")) {
      if (u.pathname.startsWith("/embed/")) return u.pathname.slice(7, 18);
      if (u.pathname.startsWith("/shorts/")) return u.pathname.slice(8, 19);
      return u.searchParams.get("v");
    }
  } catch { return null; }
  return null;
};

export default function FloatingPlayer() {
  const {
    video, isVisible, isMinimized, position,
    closeFloating, minimize, expand,
    onDragStart, onDragMove, onDragEnd,
    setLastTime, getLastTime,
  } = useFloatingPlayer();
  const navigate = useNavigate();
  const iframeRef = useRef(null);

  useEffect(() => {
    if (!isVisible || isMinimized) return;
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const poll = setInterval(() => {
      try {
        win.postMessage(
          JSON.stringify({ event: "command", func: "getCurrentTime", args: [] }),
          "*"
        );
      } catch {}
    }, 1000);
    const handler = (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.event === "infoDelivery" && data.info?.currentTime != null) {
          setLastTime(data.info.currentTime);
        }
      } catch {}
    };
    window.addEventListener("message", handler);
    return () => {
      clearInterval(poll);
      window.removeEventListener("message", handler);
    };
  }, [isVisible, isMinimized, setLastTime]);

  if (!video) return null;
  const vid = extractVideoId(video.id);

  const goToWatchPage = () => {
    const t = Math.floor(getLastTime() || 0);
    navigate(`/youtube#watch=${vid}&t=${t}`);
  };

  return (
    <>
      <AnimatePresence>
        {isVisible && (
          <motion.div
            className={`yt-float ${isMinimized ? "yt-float-min" : ""}`}
            style={{ right: position.x, bottom: position.y }}
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            transition={{ duration: 0.18 }}
          >
            <div
              className="yt-float-bar"
              onPointerDown={(e) => {
                if (e.target.closest(".yt-float-actions")) return;
                onDragStart(e);
              }}
              onPointerMove={onDragMove}
              onPointerUp={onDragEnd}
              onPointerCancel={onDragEnd}
            >
              <span className="yt-float-title">
                {isMinimized ? video.title : "Now playing"}
              </span>
              <div className="yt-float-actions">
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={isMinimized ? expand : minimize}
                  aria-label="Minimize"
                >
                  {isMinimized ? <FiMaximize2 /> : <FiMinimize2 />}
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={goToWatchPage}
                  aria-label="Open watch page"
                >
                  <FiExternalLink />
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={closeFloating}
                  aria-label="Close"
                >
                  <FiX />
                </button>
              </div>
            </div>

            <div
              className="yt-float-body"
              style={{ display: isMinimized ? "none" : "block" }}
            >
              {vid ? (
                <iframe
                  ref={iframeRef}
                  key={`${vid}-${video._startAt || 0}`}
                  src={`https://www.youtube.com/embed/${vid}?autoplay=1&rel=0&modestbranding=1&enablejsapi=1${video._startAt ? `&start=${video._startAt}` : ""}`}
                  title={video.title}
                  frameBorder="0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                />
              ) : (
                <div className="yt-float-unavailable">Video unavailable</div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <FloatingPlayerStyles />
    </>
  );
}

function FloatingPlayerStyles() {
  return (
    <style>{`
      .yt-float {
        position: fixed;
        z-index: 9999;
        width: 380px;
        background: #fff;
        border: 1px solid #e5e5e5;
        border-radius: 12px;
        box-shadow: 0 12px 40px rgba(0, 0, 0, 0.25);
        overflow: hidden;
        user-select: none;
        touch-action: none;
      }
      .yt-float-min { width: 260px; }
      .yt-float-bar {
        display: flex; align-items: center; justify-content: space-between;
        gap: 8px; padding: 10px 8px;
        background: #0f0f0f; color: #fff;
        cursor: move; touch-action: none;
        font-size: 12px; font-weight: 600;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
      }
      .yt-float-title {
        overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        max-width: 220px;
      }
      .yt-float-actions { display: flex; gap: 4px; flex-shrink: 0; }
      .yt-float-actions button {
        width: 26px; height: 26px; border: 0; border-radius: 6px;
        background: transparent; color: #fff; cursor: pointer;
        display: grid; place-items: center; font-size: 14px;
      }
      .yt-float-actions button:hover { background: rgba(255,255,255,.15); }
      .yt-float-body {
        position: relative; padding-bottom: 56.25%; height: 0; background: #000;
      }
      .yt-float-body iframe { position: absolute; inset: 0; width: 100%; height: 100%; }
      .yt-float-unavailable {
        position: absolute; inset: 0; display: grid; place-items: center;
        color: #bbb; font-size: 13px;
      }
      @media (max-width: 600px) {
        .yt-float { width: calc(100vw - 24px); right: 12px !important; bottom: 12px !important; }
        .yt-float-min { width: 220px; }
        .yt-float-title { max-width: 120px; }
      }
    `}</style>
  );
}
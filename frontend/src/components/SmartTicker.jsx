import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { FiX, FiExternalLink } from "react-icons/fi";
import { motion, AnimatePresence } from "framer-motion";
import BASE_URL from "../api";

const PRESET_COLORS = {
  purple: "#7c3aed",
  red: "#dc2626",
  amber: "#f59e0b",
  green: "#16a34a",
  blue: "#2563eb",
  slate: "#1e293b",
};

const ROTATE_INTERVAL_MS = 7000;
const REFETCH_MS = 60000;
const SCROLL_SPEED_PX_PER_SEC = 45;
const LS_KEY = "zuca_ticker_dismissed";

function getReadableTextColor(hex) {
  if (!hex) return "#ffffff";
  const clean = String(hex).replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return "#ffffff";

  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 >= 150
    ? "#172033"
    : "#ffffff";
}

function resolveColors(ticker) {
  if (ticker.color === "custom") {
    const bg = ticker.customBg || "#1e293b";
    return { bg, text: ticker.customText || getReadableTextColor(bg) };
  }

  const bg = PRESET_COLORS[ticker.color] || PRESET_COLORS.slate;
  return { bg, text: ticker.customText || getReadableTextColor(bg) };
}

function isPersonalOrAckRequired(ticker) {
  return ticker.target !== "all" || ticker.requireAck === true;
}

function loadLocalDismissed() {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(LS_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalDismissed(ids) {
  try {
    window.localStorage.setItem(LS_KEY, JSON.stringify(ids));
  } catch {
    // Storage may be unavailable.
  }
}

function getLinkText(ticker) {
  return ticker.linkText || ticker.linkLabel || ticker.buttonText || "View details";
}

function getScrollDuration(text) {
  const estimatedWidth = Math.max(String(text || "").length * 7, 180);
  return Math.max(8, estimatedWidth / SCROLL_SPEED_PX_PER_SEC);
}

function TickerAction({ ticker, color, onAcknowledge }) {
  if (ticker.requireAck) {
    return (
      <button
        type="button"
        className="zuca-ticker-action"
        style={{ color }}
        onClick={() => onAcknowledge(ticker.id)}
      >
        I understand
      </button>
    );
  }

  if (!ticker.linkUrl) return null;

  const external = /^https?:\/\//i.test(ticker.linkUrl);

  return (
    <a
      href={ticker.linkUrl}
      className="zuca-ticker-action"
      style={{ color }}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
    >
      <span>{getLinkText(ticker)}</span>
      {external && <FiExternalLink size={12} aria-hidden="true" />}
    </a>
  );
}

export default function SmartTicker() {
  const [tickers, setTickers] = useState([]);
  const [localDismissed, setLocalDismissed] = useState(loadLocalDismissed);
  const [activeIndex, setActiveIndex] = useState(0);
  const tickerRef = useRef([]);
  const fetching = useRef(false);
  const rotateTimerRef = useRef(null);

  const token =
    typeof window !== "undefined"
      ? window.localStorage.getItem("token")
      : null;

  tickerRef.current = tickers;

  const fetchTickers = useCallback(async () => {
    if (!token || fetching.current) return;
    fetching.current = true;

    try {
      const { data } = await axios.get(`${BASE_URL}/api/ticker/active`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setTickers(Array.isArray(data) ? data : []);
    } catch {
      // Keep the last successful result visible.
    } finally {
      fetching.current = false;
    }
  }, [token]);

  useEffect(() => {
    fetchTickers();
    const id = window.setInterval(fetchTickers, REFETCH_MS);
    return () => window.clearInterval(id);
  }, [fetchTickers]);

  useEffect(() => {
    if (!token) return undefined;

    let cancelled = false;
    let retryTimer;
    let socket;
    let handler;

    const attach = () => {
      if (cancelled) return;
      const currentSocket = window.__zucaSocket;

      if (!currentSocket) {
        retryTimer = window.setTimeout(attach, 300);
        return;
      }

      socket = currentSocket;
      handler = () => fetchTickers();
      socket.on("ticker_updated", handler);
      socket.on("ticker_acknowledged", handler);
    };

    attach();

    return () => {
      cancelled = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      if (socket && handler) {
        socket.off("ticker_updated", handler);
        socket.off("ticker_acknowledged", handler);
      }
    };
  }, [token, fetchTickers]);

  const visibleTickers = useMemo(
    () => tickers.filter((ticker) => !localDismissed.includes(ticker.id)),
    [tickers, localDismissed]
  );

  useEffect(() => {
    setActiveIndex((current) =>
      visibleTickers.length
        ? Math.min(current, visibleTickers.length - 1)
        : 0
    );
  }, [visibleTickers.length]);

  useEffect(() => {
    if (rotateTimerRef.current) {
      window.clearTimeout(rotateTimerRef.current);
      rotateTimerRef.current = null;
    }

    if (visibleTickers.length < 2) return undefined;

    const current = visibleTickers[activeIndex];
    if (!current) return undefined;

    const isScroll = current.style === "scroll";
    const delay = isScroll
      ? Math.max(1000, getScrollDuration(current.text) * 1000 + 600)
      : ROTATE_INTERVAL_MS;

    rotateTimerRef.current = window.setTimeout(() => {
      setActiveIndex((currentIdx) =>
        (currentIdx + 1) % visibleTickers.length
      );
    }, delay);

    return () => {
      if (rotateTimerRef.current) {
        window.clearTimeout(rotateTimerRef.current);
        rotateTimerRef.current = null;
      }
    };
  }, [visibleTickers, activeIndex]);

  const dismissLocal = useCallback((id) => {
    setLocalDismissed((previous) => {
      const next = Array.from(new Set([...previous, id]));
      saveLocalDismissed(next);
      return next;
    });
  }, []);

  const dismissServer = useCallback(async (id, acknowledged) => {
    const previous = tickerRef.current;
    setTickers((current) => current.filter((ticker) => ticker.id !== id));

    try {
      await axios.post(
        `${BASE_URL}/api/ticker/${id}/dismiss`,
        { acknowledged: Boolean(acknowledged) },
        { headers: { Authorization: `Bearer ${token}` } }
      );
    } catch {
      setTickers(previous);
    }
  }, [token]);

  const handleDismiss = useCallback((id) => {
    const ticker = tickerRef.current.find((item) => item.id === id);
    if (!ticker) return;

    if (isPersonalOrAckRequired(ticker)) dismissServer(id, false);
    else dismissLocal(id);
  }, [dismissLocal, dismissServer]);

  const handleAcknowledge = useCallback(
    (id) => dismissServer(id, true),
    [dismissServer]
  );

  if (!visibleTickers.length) return null;

  const current = visibleTickers[activeIndex] || visibleTickers[0];
  const colors = resolveColors(current);
  const scrolling = current.style === "scroll";
  const canDismiss = current.dismissible && !current.requireAck;
  const scrollDuration = getScrollDuration(current.text);

  return (
    <div className="zuca-ticker-shell" aria-live="polite">
      <div
        className="zuca-ticker-bar"
        style={{
          "--ticker-bg": colors.bg,
          "--ticker-text": colors.text,
        }}
      >
        <div className="zuca-ticker-content">
          <div className="zuca-ticker-viewport">
            <AnimatePresence mode="wait" initial={false}>
              {scrolling ? (
                <motion.div
                  key={`scroll-${current.id}`}
                  className="zuca-ticker-marquee"
                  style={{ "--ticker-duration": `${scrollDuration}s` }}
                  initial={{ opacity: 0, x: 30 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -30 }}
                  transition={{ duration: 0.35, ease: "easeInOut" }}
                >
                  <span className="zuca-ticker-message">{current.text}</span>
                  <span className="zuca-ticker-message" aria-hidden="true">
                    {current.text}
                  </span>
                </motion.div>
              ) : (
                <motion.span
                  key={`message-${current.id}`}
                  className="zuca-ticker-message zuca-ticker-static"
                  initial={{ opacity: 0, x: 30 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -30 }}
                  transition={{ duration: 0.35, ease: "easeInOut" }}
                >
                  {current.text}
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          <TickerAction
            ticker={current}
            color={colors.text}
            onAcknowledge={handleAcknowledge}
          />

          {canDismiss && (
            <button
              type="button"
              className="zuca-ticker-dismiss"
              onClick={() => handleDismiss(current.id)}
              aria-label="Dismiss this announcement"
              title="Dismiss announcement"
            >
              <FiX size={15} />
            </button>
          )}
        </div>

        {visibleTickers.length > 1 && (
          <div className="zuca-ticker-footer">
            <div className="zuca-ticker-indicators">
              {visibleTickers.map((ticker, index) => (
                <button
                  key={ticker.id}
                  type="button"
                  className={`zuca-ticker-indicator ${
                    index === activeIndex ? "is-active" : ""
                  }`}
                  onClick={() => setActiveIndex(index)}
                  aria-label={`Show announcement ${index + 1} of ${visibleTickers.length}`}
                  aria-current={index === activeIndex ? "true" : undefined}
                />
              ))}
            </div>
            <span className="zuca-ticker-count">
              {activeIndex + 1} / {visibleTickers.length}
            </span>
          </div>
        )}
      </div>

      <style>{tickerCSS}</style>
    </div>
  );
}

const tickerCSS = `
  .zuca-ticker-shell {
    position: sticky;
    top: 0;
    z-index: 40;
    width: 100%;
    max-width: 100%;
    font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }

  .zuca-ticker-bar {
    box-sizing: border-box;
    width: 100%;
    overflow: hidden;
   padding: 4px 16px 3px;
    color: var(--ticker-text, #fff);
    background: var(--ticker-bg, #1e293b);
    box-shadow: 0 2px 8px rgba(15, 23, 42, 0.12);
    transition: background 0.3s ease, color 0.3s ease;
  }

  .zuca-ticker-content {
    display: flex;
    align-items: center;
    gap: 14px;
    width: 100%;
    min-height: 17px;
    
  }

  .zuca-ticker-viewport {
    position: relative;
    display: flex;
    flex: 1 1 auto;
    align-items: center;
    min-width: 0;
    overflow: hidden;
  }

  .zuca-ticker-message {
    font-size: 13px;
    line-height: 1.5;
    font-weight: 550;
    letter-spacing: 0.005em;
  }

  .zuca-ticker-static {
    display: block;
    width: 100%;
    overflow-wrap: anywhere;
  }

  .zuca-ticker-marquee {
    display: flex;
    align-items: center;
    gap: 64px;
    width: max-content;
    min-width: max-content;
    white-space: nowrap;
    animation: zucaTickerMarquee var(--ticker-duration, 18s) linear infinite;
    will-change: transform, opacity;
  }

  .zuca-ticker-bar:hover .zuca-ticker-marquee,
  .zuca-ticker-bar:focus-within .zuca-ticker-marquee {
    animation-play-state: paused;
  }

  .zuca-ticker-action {
    display: inline-flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: center;
    gap: 5px;
    margin: 0;
    padding: 3px 0;
    border: 0;
    color: inherit;
    background: transparent;
    font: inherit;
    font-size: 12px;
    font-weight: 700;
    line-height: 1.4;
    text-decoration: underline;
    text-underline-offset: 3px;
    white-space: nowrap;
    cursor: pointer;
  }

  .zuca-ticker-dismiss {
    display: inline-flex;
    flex: 0 0 26px;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    padding: 0;
    border: 0;
    border-radius: 5px;
    color: inherit;
    background: transparent;
    cursor: pointer;
    opacity: 0.85;
  }

  .zuca-ticker-dismiss:hover {
    opacity: 1;
    background: rgba(255, 255, 255, 0.13);
  }

  .zuca-ticker-footer {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 1px;
    margin-top: 4px;
  }

  .zuca-ticker-indicators {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
  }

  .zuca-ticker-indicator {
    width: 6px;
    height: 1px;
    min-width: 6px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--ticker-text);
    opacity: 0.38;
    cursor: pointer;
  }

  .zuca-ticker-indicator.is-active {
    width: 17px;
    border-radius: 5px;
    opacity: 1;
  }

  .zuca-ticker-count {
    position: absolute;
    right: 0;
    font-size: 10px;
    line-height: 1;
    opacity: 0.75;
    font-variant-numeric: tabular-nums;
  }

  @keyframes zucaTickerMarquee {
    from { transform: translateX(0); }
    to { transform: translateX(-50%); }
  }

  @media (max-width: 640px) {
    .zuca-ticker-bar { padding: 8px 10px 6px; }
    .zuca-ticker-content { gap: 9px; }
    .zuca-ticker-message { font-size: 12px; line-height: 1.45; }
    .zuca-ticker-action { font-size: 11px; }
    .zuca-ticker-dismiss {
      width: 23px;
      height: 23px;
      flex-basis: 23px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .zuca-ticker-marquee {
      animation: none !important;
      transform: none !important;
    }
  }
`;
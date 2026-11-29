// frontend/src/components/FloatingInstallButton.jsx
import { useState, useEffect, useRef, useCallback, Fragment } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FaDownload, FaTimes, FaBell, FaCheck } from "react-icons/fa";

const STORAGE_KEYS = {
  position: "zuca_install_btn_pos",
  dismissedUntil: "zuca_install_dismissed_until",
  installed: "zuca_app_installed",
};

const BUTTON_SIZE = 55;
const POPUP_WIDTH = 340;
const POPUP_HEIGHT = 300;
const INITIAL_DELAY_MS = 10_000;   // 10s
const RECUR_INTERVAL_MS = 400_000; // ~6.6 min
const AUTO_CLOSE_MS = 30_000;      // 30s
const DISMISS_COOLDOWN_MS = 60 * 60 * 1000; // 1h after clicking "Later"

const FloatingInstallButton = () => {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showPopup, setShowPopup] = useState(false);
  const [user, setUser] = useState(null);
  const [installed, setInstalled] = useState(false);

  // Position (persisted)
  const [position, setPosition] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.position) || "null");
      if (saved && typeof saved.x === "number" && typeof saved.y === "number") {
        return {
          x: Math.max(0, Math.min(saved.x, window.innerWidth - BUTTON_SIZE)),
          y: Math.max(0, Math.min(saved.y, window.innerHeight - BUTTON_SIZE)),
        };
      }
    } catch {}
    return { x: window.innerWidth - BUTTON_SIZE - 20, y: window.innerHeight - BUTTON_SIZE - 20 };
  });

  // Popup position — MUST be state, not ref, so render is triggered
  const [popupPos, setPopupPos] = useState({ top: 0, left: 0 });

  const [isDragging, setIsDragging] = useState(false);
  const dragOffsetRef = useRef({ x: 0, y: 0 });
  const didDragRef = useRef(false);

  const buttonRef = useRef(null);
  const autoCloseTimer = useRef(null);
  const recurringTimer = useRef(null);
  const initialTimer = useRef(null);

  // ---------- Detect installed ----------
  const isAppInstalled = useCallback(() => {
    if (typeof window === "undefined") return false;
    return (
      window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: minimal-ui)").matches ||
      window.matchMedia("(display-mode: fullscreen)").matches ||
      window.navigator.standalone === true ||
      localStorage.getItem(STORAGE_KEYS.installed) === "1"
    );
  }, []);

  // ---------- Load user + installed state ----------
  useEffect(() => {
    try {
      const storedUser = localStorage.getItem("user");
      if (storedUser) setUser(JSON.parse(storedUser));
    } catch (e) {
      console.error("Failed to parse user:", e);
    }
    setInstalled(isAppInstalled());
  }, [isAppInstalled]);

  // ---------- Dismissed cooldown ----------
  const isDismissCooledDown = useCallback(() => {
    try {
      const until = parseInt(localStorage.getItem(STORAGE_KEYS.dismissedUntil) || "0", 10);
      return Date.now() > until;
    } catch {
      return true;
    }
  }, []);

  const setDismissedCooldown = () => {
    try {
      localStorage.setItem(STORAGE_KEYS.dismissedUntil, String(Date.now() + DISMISS_COOLDOWN_MS));
    } catch {}
  };

  // ---------- Popup positioning ----------
  const calculatePopupPosition = useCallback(() => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    let top = rect.top - POPUP_HEIGHT - 15;
    let left = rect.left + rect.width / 2 - POPUP_WIDTH / 2;

    if (top < 20) top = rect.bottom + 15;
    if (left < 20) left = 20;
    if (left + POPUP_WIDTH > window.innerWidth - 20) {
      left = window.innerWidth - POPUP_WIDTH - 20;
    }
    if (top + POPUP_HEIGHT > window.innerHeight - 20) {
      top = window.innerHeight - POPUP_HEIGHT - 20;
    }

    setPopupPos({ top, left });
  }, []);

  // ---------- Timers ----------
  const clearAllTimers = () => {
    if (autoCloseTimer.current) { clearTimeout(autoCloseTimer.current); autoCloseTimer.current = null; }
    if (recurringTimer.current) { clearInterval(recurringTimer.current); recurringTimer.current = null; }
    if (initialTimer.current) { clearTimeout(initialTimer.current); initialTimer.current = null; }
  };

  const openPopup = useCallback(() => {
    if (installed || isAppInstalled()) return;
    if (!isDismissCooledDown()) return;
    calculatePopupPosition();
    setShowPopup(true);
    if (autoCloseTimer.current) clearTimeout(autoCloseTimer.current);
    autoCloseTimer.current = setTimeout(() => setShowPopup(false), AUTO_CLOSE_MS);
  }, [installed, isAppInstalled, isDismissCooledDown, calculatePopupPosition]);

  // ---------- Lifecycle ----------
  useEffect(() => {
    if (installed) return;

    const beforeInstallHandler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", beforeInstallHandler);

    const appInstalledHandler = () => {
      localStorage.setItem(STORAGE_KEYS.installed, "1");
      setInstalled(true);
      setShowPopup(false);
      clearAllTimers();
    };
    window.addEventListener("appinstalled", appInstalledHandler);

    // Initial popup after 10s
    initialTimer.current = setTimeout(() => {
      openPopup();
    }, INITIAL_DELAY_MS);

    // Recurring every ~6.6 min
    recurringTimer.current = setInterval(() => {
      openPopup();
    }, RECUR_INTERVAL_MS);

    return () => {
      window.removeEventListener("beforeinstallprompt", beforeInstallHandler);
      window.removeEventListener("appinstalled", appInstalledHandler);
      clearAllTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [installed]);

  // ---------- Reposition popup on resize ----------
  useEffect(() => {
    if (!showPopup) return;
    const onResize = () => calculatePopupPosition();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [showPopup, calculatePopupPosition]);

  // ---------- Install ----------
  const handleInstall = async () => {
    if (!deferredPrompt) {
      alert(
        "📱 To install ZUCA Portal on your device:\n\n" +
          "🔵 Android (Chrome):\n" +
          "• Tap the menu button (⋮) at top right\n" +
          "• Select \"Add to Home screen\"\n" +
          "• Tap \"Add\" or \"Install\"\n\n" +
          "🍎 iPhone/iPad (Safari):\n" +
          "• Tap the Share button (📤) at bottom\n" +
          "• Scroll down and tap \"Add to Home Screen\"\n" +
          "• Tap \"Add\" in top right\n\n" +
          "💻 Desktop (Chrome/Edge):\n" +
          "• Click the install icon (➕) in address bar\n" +
          "• Click \"Install\""
      );
      return;
    }
    try {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setDeferredPrompt(null);
        setShowPopup(false);
        localStorage.setItem(STORAGE_KEYS.installed, "1");
        setInstalled(true);
        clearAllTimers();
      }
    } catch (err) {
      console.error("Install prompt error:", err);
    }
  };

  const handleButtonClick = async () => {
    // Don't trigger on drag-release
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    if (installed || isAppInstalled()) return;
    if (deferredPrompt) {
      await handleInstall();
    } else {
      openPopup();
    }
  };

  const handleDismiss = () => {
    setShowPopup(false);
    setDismissedCooldown();
    if (autoCloseTimer.current) {
      clearTimeout(autoCloseTimer.current);
      autoCloseTimer.current = null;
    }
  };

  // ---------- Drag ----------
  const handleDragStart = (e) => {
    const touch = e.touches ? e.touches[0] : e;
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragOffsetRef.current = {
      x: touch.clientX - rect.left,
      y: touch.clientY - rect.top,
    };
    didDragRef.current = false;
    setIsDragging(true);
  };

  const handleDragMove = useCallback((e) => {
    if (!isDragging) return;
    const touch = e.touches ? e.touches[0] : e;
    const newX = touch.clientX - dragOffsetRef.current.x;
    const newY = touch.clientY - dragOffsetRef.current.y;

    // Only count as drag after moving 4px
    const cur = buttonRef.current?.getBoundingClientRect();
    if (cur) {
      const dx = Math.abs(newX - cur.left);
      const dy = Math.abs(newY - cur.top);
      if (dx > 4 || dy > 4) didDragRef.current = true;
    }

    const maxX = window.innerWidth - BUTTON_SIZE;
    const maxY = window.innerHeight - BUTTON_SIZE;

    setPosition({
      x: Math.max(0, Math.min(newX, maxX)),
      y: Math.max(0, Math.min(newY, maxY)),
    });
  }, [isDragging]);

  const handleDragEnd = useCallback(() => {
    setIsDragging(false);
    // Snap to nearest side
    setPosition((p) => {
      const centerX = window.innerWidth / 2;
      const snapX =
        p.x + BUTTON_SIZE / 2 < centerX ? 12 : window.innerWidth - BUTTON_SIZE - 12;
      try {
        localStorage.setItem(
          STORAGE_KEYS.position,
          JSON.stringify({ x: snapX, y: p.y })
        );
      } catch {}
      return { x: snapX, y: p.y };
    });
  }, []);

  useEffect(() => {
    if (!isDragging) return;
    const move = (e) => handleDragMove(e);
    const end = () => handleDragEnd();
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", end);
    window.addEventListener("touchmove", move, { passive: false });
    window.addEventListener("touchend", end);
    return () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", end);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", end);
    };
  }, [isDragging, handleDragMove, handleDragEnd]);

  // ---------- Don't render anything if installed ----------
  if (installed) return null;

  const userName = user?.fullName?.split(" ")[0];
  const greeting = userName ? `Hey ${userName}!` : "Hey there!";

  const personalMessage = userName
    ? `Welcome back ${userName}! Install our app for a faster, smoother experience with quick login and better performance.\n\nWhat you'll enjoy:\n1. Faster attendance scanning\n2. Quick access to all ZUCA features\n3. Stay logged in across visits\n4. ZUCA links open directly in the app\n5. No pop-ups — just a clean experience\n\nRefresh the page and press Install again if it doesn't open.`
    : "Welcome to ZUCA! Install our app for faster access and push notifications.";

  return (
    <>
      <motion.button
        ref={buttonRef}
        onClick={handleButtonClick}
        onMouseDown={handleDragStart}
        onTouchStart={handleDragStart}
        style={{
          ...styles.floatingButton,
          left: position.x,
          top: position.y,
          cursor: isDragging ? "grabbing" : "grab",
          boxShadow: isDragging
            ? "0 10px 30px rgba(255, 215, 0, 0.6)"
            : "0 6px 20px rgba(255, 215, 0, 0.4)",
          scale: isDragging ? 1.1 : 1,
        }}
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", damping: 15, delay: 1 }}
        aria-label="Install ZUCA app"
      >
        <FaDownload size={18} color="#1a1a2e" />
        <span style={styles.buttonLabel}>Install</span>
      </motion.button>

      <AnimatePresence>
        {showPopup && (
          <motion.div
            initial={{ scale: 0.3, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.3, opacity: 0, y: 20 }}
            transition={{ type: "spring", damping: 20, stiffness: 300 }}
            style={{
              ...styles.popupContainer,
              top: popupPos.top,
              left: popupPos.left,
            }}
          >
            <div style={styles.popupCard}>
              <div
                style={{
                  ...styles.connectionLine,
                  left: Math.max(
                    10,
                    Math.min(
                      POPUP_WIDTH - 40,
                      position.x + BUTTON_SIZE / 2 - popupPos.left - 9
                    )
                  ),
                  right: "auto",
                }}
              />

              <div style={styles.iconWrapper}>
                <FaBell size={22} color="#ffd700" />
              </div>

              <div style={styles.content}>
                <h3 style={styles.title}>Install ZUCA App 🚀</h3>
                <p style={styles.description}>
                  <strong>{greeting}</strong>
                  <br />
                  {personalMessage.split("\n").map((line, index) => (
                    <Fragment key={index}>
                      {line}
                      {index < personalMessage.split("\n").length - 1 && <br />}
                    </Fragment>
                  ))}
                </p>
                <p style={styles.benefits}>
                  ✓ Faster access • ✓ Push notifications • ✓ Better experience
                </p>
              </div>

              <div style={styles.actions}>
                <motion.button
                  onClick={handleInstall}
                  style={styles.installButton}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <FaDownload size={14} />
                  Install Now
                </motion.button>

                <motion.button
                  onClick={handleDismiss}
                  style={styles.laterButton}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  Later
                </motion.button>
              </div>

              <button onClick={handleDismiss} style={styles.closeButton} aria-label="Close">
                <FaTimes size={13} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

const styles = {
  floatingButton: {
    position: "fixed",
    zIndex: 9999,
    width: `${BUTTON_SIZE}px`,
    height: `${BUTTON_SIZE}px`,
    borderRadius: "50%",
    background: "linear-gradient(135deg, #ffd700, #ffaa00)",
    border: "none",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "1px",
    transition: "box-shadow 0.25s ease, transform 0.2s ease",
    userSelect: "none",
    touchAction: "none",
  },
  buttonLabel: {
    fontSize: "8px",
    fontWeight: "700",
    color: "#1a1a2e",
    textTransform: "uppercase",
    letterSpacing: "0.3px",
  },
  popupContainer: {
    position: "fixed",
    zIndex: 10000,
    width: `${POPUP_WIDTH}px`,
    maxWidth: "calc(100vw - 24px)",
  },
  popupCard: {
    background: "linear-gradient(135deg, #1e293b, #0f172a)",
    borderRadius: "18px",
    padding: "18px",
    boxShadow: "0 20px 60px rgba(0, 0, 0, 0.5)",
    border: "1px solid rgba(255, 215, 0, 0.3)",
    position: "relative",
    backdropFilter: "blur(10px)",
  },
  connectionLine: {
    position: "absolute",
    bottom: "-18px",
    width: "18px",
    height: "18px",
    background: "linear-gradient(135deg, #1e293b, #0f172a)",
    clipPath: "polygon(50% 100%, 0 0, 100% 0)",
    borderBottom: "1px solid rgba(255, 215, 0, 0.3)",
    borderRight: "1px solid rgba(255, 215, 0, 0.3)",
    borderLeft: "1px solid rgba(255, 215, 0, 0.3)",
    borderBottomLeftRadius: "4px",
    borderBottomRightRadius: "4px",
  },
  iconWrapper: {
    position: "absolute",
    top: "-14px",
    left: "18px",
    background: "#1e293b",
    borderRadius: "50%",
    width: "36px",
    height: "36px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    border: "2px solid #ffd700",
  },
  content: { marginTop: "8px", marginBottom: "16px" },
  title: { color: "white", fontSize: "16px", fontWeight: "700", marginBottom: "6px" },
  description: {
    color: "#cbd5e1",
    fontSize: "12px",
    lineHeight: "1.5",
    margin: "0 0 6px 0",
  },
  benefits: { color: "#ffd700", fontSize: "10px", margin: "6px 0 0 0" },
  actions: { display: "flex", gap: "10px" },
  installButton: {
    flex: 2,
    background: "linear-gradient(135deg, #ffd700, #ffaa00)",
    color: "#1a1a2e",
    border: "none",
    borderRadius: "10px",
    padding: "8px 14px",
    fontSize: "13px",
    fontWeight: "600",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "6px",
  },
  laterButton: {
    flex: 1,
    background: "rgba(255, 255, 255, 0.1)",
    color: "white",
    border: "1px solid rgba(255, 255, 255, 0.2)",
    borderRadius: "10px",
    padding: "8px 14px",
    fontSize: "13px",
    fontWeight: "500",
    cursor: "pointer",
  },
  closeButton: {
    position: "absolute",
    top: "10px",
    right: "10px",
    background: "rgba(255, 255, 255, 0.1)",
    border: "none",
    borderRadius: "50%",
    width: "26px",
    height: "26px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    color: "#94a3b8",
    transition: "all 0.2s",
  },
};

export default FloatingInstallButton;
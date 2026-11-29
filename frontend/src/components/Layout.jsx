// frontend/src/components/Layout.jsx
import { Outlet, NavLink, useLocation } from "react-router-dom";
import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import logo from "../assets/zuca-logo.png";
import Notifications from "./Notifications";
import axios from "axios";
import BASE_URL, { api } from "../api";
import AnimatedBackground from "./AnimatedBackground";
import SmartTicker from "./SmartTicker";
import {
  FiBell, FiMusic, FiMessageSquare, FiLogOut, FiChevronDown,
  FiMenu, FiX, FiChevronLeft, FiChevronRight,
} from "react-icons/fi";
import {
  FaYoutube, FaComments, FaUserTie, FaImages,
  FaThLarge, FaDonate, FaHandHoldingHeart, FaDove,
  FaPrayingHands, FaGamepad, FaCalendarPlus,
  FaBirthdayCake, FaUser, FaRegFilePdf, FaSun, FaFilePdf,
  FaBible, FaRegistered, FaFileImport,
} from "react-icons/fa";
import { GiCalendar, GiPrayerBeads } from "react-icons/gi";
import { toggleDark } from "../utils/darkReader";
import { io } from "socket.io-client";

const SIDEBAR_FULL = 256;
const SIDEBAR_RAIL_DESKTOP = 56;  
const SIDEBAR_RAIL_MOBILE = 40;    
const TABLET_BREAK = 1024;
const MOBILE_BREAK = 768;

/* ============================================================
   PAGE META
============================================================ */
const PAGE_META = {
  "/dashboard":             { title: "Home" },
  "/announcements":         { title: "Announcements" },
  "/schedules":             { title: "Semester Schedule" },
  "/mass-programs":         { title: "Mass Programs" },
  "/mass-readings":         { title: "Mass Readings" },
  "/liturgical-calendar":   { title: "Liturgical Calendar" },
  "/member/attendance":     { title: "My Attendance" },
  "/join-jumuia":           { title: "Join a Jumuia" },
  "/jumuia-contributions":  { title: "My Jumuia" },
  "/executive":             { title: "Executive Team" },
  "/executive/minutes":     { title: "Meeting Minutes" },
  "/hymns":                 { title: "Lyrics Book" },
  "/prayer":                { title: "Prayer Book" },
  "/youtube":               { title: "ZUCA / TUBE" },
  "/tools/pdf":             { title: "PDF Tools" },
  "/gallery":               { title: "Gallery" },
  "/messenger":             { title: "Messages" },
  "/chat":                  { title: "Chat" },
  "/games":                 { title: "Games Arcade" },
  "/contributions":         { title: "Contributions" },
  "/profile":               { title: "Birthday Settings" },
  "/profile-settings":      { title: "Profile Settings" },
  "/semester-registration": { title: "Registration" },
};

function metaForPath(pathname) {
  if (!pathname) return { title: "Dashboard" };
  if (PAGE_META[pathname]) return PAGE_META[pathname];
  const match = Object.keys(PAGE_META)
    .filter((k) => pathname.startsWith(k))
    .sort((a, b) => b.length - a.length)[0];
  return match ? PAGE_META[match] : { title: "Home" };
}

function getViewport() {
  if (typeof window === "undefined") return "desktop";
  const w = window.innerWidth;
  if (w < MOBILE_BREAK) return "mobile";
  if (w < TABLET_BREAK) return "tablet";
  return "desktop";
}

/* ============================================================
   Messenger Icon with Badge
============================================================ */
const MessengerIcon = () => {
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const fetchUnreadCount = async () => {
      try {
        const token = localStorage.getItem("token");
        if (!token) return;
        const res = await api.get("/api/messenger/unread/count", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setUnreadCount(res.data.unreadCount || 0);
      } catch (err) {
        console.error("Error fetching unread count:", err);
      }
    };

    fetchUnreadCount();
    const socket = io(BASE_URL, {
      transports: ["websocket"],
      auth: { token: localStorage.getItem("token") },
    });
    window.__zucaSocket = socket;
    socket.on("dm:new_message", () => setUnreadCount((p) => p + 1));
    socket.on("dm:message_read", () => fetchUnreadCount());
    return () => socket.disconnect();
  }, []);

  return (
    <div style={{ position: "relative", display: "inline-flex" }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9l-5.05 1.9z" />
        <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1z" />
        <path d="M14 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1z" />
      </svg>
      {unreadCount > 0 && (
        <span className="messenger-badge">{unreadCount > 99 ? "99+" : unreadCount}</span>
      )}
    </div>
  );
};

/* ============================================================
   LAYOUT
============================================================ */
function Layout() {
  const location = useLocation();

  const [viewport, setViewport] = useState(() => getViewport());
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    const saved = localStorage.getItem("member_sidebar_collapsed");
    if (saved === "1") return true;
    if (saved === "0") return false;
    return window.innerWidth < TABLET_BREAK;
  });

  const [user, setUser] = useState(null);
  const [sidebarShadow, setSidebarShadow] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [jumuiaName, setJumuiaName] = useState("");
  const [isExecutive, setIsExecutive] = useState(false);

  const scrollContainerRef = useRef(null);
  const userMenuRef = useRef(null);

  /* ---------- viewport ---------- */
  useEffect(() => {
    const onResize = () => {
      const vp = getViewport();
      setViewport(vp);
      if (vp === "mobile") setMenuOpen(false);
      if (vp === "tablet") setCollapsed(true);
      if (vp === "desktop") {
        const saved = localStorage.getItem("member_sidebar_collapsed");
        if (saved !== "1") setCollapsed(false);
      }
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    localStorage.setItem("member_sidebar_collapsed", collapsed ? "1" : "0");
  }, [collapsed]);

  useEffect(() => {
    setMenuOpen(false);
    setShowUserMenu(false);
  }, [location.pathname]);

  /* ---------- user ---------- */
  useEffect(() => {
    const stored = JSON.parse(localStorage.getItem("user") || "null");
    if (stored) setUser(stored);
    const token = localStorage.getItem("token");
    if (!token) return;

    (async () => {
      try {
        const res = await axios.get(`${BASE_URL}/api/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.data.homeJumuia?.name) setJumuiaName(res.data.homeJumuia.name);
        setUser(res.data);
      } catch (err) {
        console.error("Failed to fetch user details", err);
      }
    })();

    (async () => {
      try {
        const u = JSON.parse(localStorage.getItem("user") || "{}");
        const res = await axios.get(
          `${BASE_URL}/api/executive/check-user/${u.id}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        setIsExecutive(res.data.hasPosition || false);
      } catch {
        setIsExecutive(false);
      }
    })();
  }, []);

  /* ---------- click outside dropdown ---------- */
  useEffect(() => {
    const handler = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  /* ---------- sidebar scroll shadow ---------- */
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const onScroll = () => setSidebarShadow(el.scrollTop > 5);
    el.addEventListener("scroll", onScroll);
    return () => el.removeEventListener("scroll", onScroll);
  }, [collapsed, viewport]);

  if (!user) return null;

  const profileImageUrl = user.profileImage
    ? user.profileImage.startsWith("http")
      ? user.profileImage
      : `${BASE_URL}/${user.profileImage}`
    : null;

  const handleLogout = () => {
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    window.location.href = "/login";
  };

  const currentMeta = metaForPath(location.pathname);
  const firstName = user.fullName?.split(" ")[0] || "Member";

  /* ---------- nav ---------- */
  const navSections = [
    {
      label: "Main",
      items: [
        { path: "/dashboard", label: "Home", icon: <FaThLarge /> },
        { path: "/announcements", label: "Announcements", icon: <FiBell /> },
        { path: "/semester-registration", label: "Registration", icon: <FaRegistered /> },
        { path: "/schedules", label: "Semester Schedule", icon: <FaCalendarPlus /> },
        { path: "/contributions", label: "Contributions", icon: <FaHandHoldingHeart /> },
        { path: "/member/attendance", label: "Attendance / Records", icon: <FaUser style={{ color: "#ee0e46" }} /> },
      ],
    },
    {
      label: "Liturgy Tools",
      items: [
        { path: "/mass-programs", label: "Mass Programs", icon: <FaFileImport /> },
        { path: "/mass-readings", label: "Mass Readings", icon: <FaBible /> },
        { path: "/hymns", label: "Lyrics Book", icon: <FiMusic /> },
        { path: "https://mycatholic.life/upcoming-reflections/#cal", label: "Liturgical Calendar", icon: <GiCalendar />, external: true },
        { path: "/prayer", label: "Prayer Book", icon: <GiPrayerBeads /> },
      ],
    },
    {
      label: "ZUCA Family",
      items: [
        { path: "/join-jumuia", label: "Join a Jumuia", icon: <FaPrayingHands /> },
        { path: "/jumuia-contributions", label: `JUMUIA - ${jumuiaName || "My Jumuia"}`, icon: <FaDove /> },
        { path: "/executive", label: "Executive Team", icon: <FaUserTie /> },
        ...(isExecutive || user?.role === "admin" || user?.specialRole === "admin"
          ? [{ path: "/executive/minutes", label: "Meeting Minutes", icon: <FaRegFilePdf /> }]
          : []),
      ],
    },
    {
      label: "Resources",
      items: [
        { path: "/youtube", label: "ZUCA / TUBE", icon: <FaYoutube /> },
        { path: "/tools/pdf", label: "PDF Tools", icon: <FaFilePdf style={{ color: "red" }} size={15} /> },
      ],
    },
    {
      label: "Media & Social",
      items: [
        { path: "/gallery", label: "Gallery", icon: <FaImages /> },
        { path: "/messenger", label: "Messages", icon: <FiMessageSquare /> },
        { path: "/chat", label: "Chat", icon: <FaComments /> },
        { path: "/games", label: "Games Arcade", icon: <FaGamepad /> },
      ],
    },
  ];

   const isMobile = viewport === "mobile";

  const isDesktopRail = collapsed && !isMobile;

  const sidebarWidth = isMobile
    ? (menuOpen ? SIDEBAR_FULL : SIDEBAR_RAIL_MOBILE)
    : (isDesktopRail ? SIDEBAR_RAIL_DESKTOP : SIDEBAR_FULL);

  const mainOffset = isMobile
    ? 0                                    
    : sidebarWidth;

 
  const renderAsRail = isDesktopRail;

  return (
    <div className="ml-root" style={{ "--sidebar-w": `${mainOffset}px` }}>
      <AnimatedBackground />

      {/* BACKDROP */}
    <AnimatePresence>
  {isMobile && menuOpen && (
    <motion.div
      className="ml-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={() => setMenuOpen(false)}
    />
  )}
</AnimatePresence>
      {/* SIDEBAR */}
     <motion.aside
  className={`ml-sidebar ${renderAsRail ? "is-rail" : ""} ${isMobile ? "is-mobile" : ""} ${isMobile ? (menuOpen ? "is-open" : "is-closed") : ""}`}
  initial={false}
  animate={
    isMobile
      ? { x: menuOpen ? 0 : -SIDEBAR_FULL, width: SIDEBAR_FULL }
      : { x: 0, width: sidebarWidth }
  }
    transition={
    isMobile
      ? {
          type: "spring",
          stiffness: 420,
          damping: 38,
          mass: 0.9,
        }
      : { type: "spring", damping: 26, stiffness: 220 }
  }
>
        <div className="ml-brand">
          <img src={logo} alt="ZUCA" className="ml-brand-img" />
          {!renderAsRail && (
            <div className="ml-brand-text">
              <h3>ZETECH UNIVERSITY</h3>
              <p>Catholic Action</p>
            </div>
          )}
        </div>

        {!renderAsRail && (
          <div className="ml-user-badge">
            {profileImageUrl ? (
              <img src={profileImageUrl} alt={user.fullName} className="ml-user-avatar" />
            ) : (
              <div className="ml-user-fallback">{user.fullName.charAt(0).toUpperCase()}</div>
            )}
            <div className="ml-user-info">
              <span className="ml-user-name">{firstName}</span>
              <span className="ml-user-role">{user.role || "Member"}</span>
            </div>
          </div>
        )}

        {!renderAsRail && (user?.specialRole || user?.role === "admin") && (
          <div className="ml-role-switch">
            {user?.role === "admin" && user?.specialRole ? (
              <select
                className="ml-role-select"
                defaultValue=""
                onChange={async (e) => {
                  const targetRole = e.target.value;
                  if (!targetRole) return;
                  try {
                    const token = localStorage.getItem("token");
                    const res = await axios.post(
                      `${BASE_URL}/api/switch-role`,
                      { targetRole },
                      { headers: { Authorization: `Bearer ${token}` } }
                    );
                    localStorage.setItem("token", res.data.token);
                    const stored = JSON.parse(localStorage.getItem("user") || "{}");
                    stored.role = res.data.role;
                    stored.jumuiaCode = res.data.jumuiaCode || stored.homeJumuia?.code;
                    localStorage.setItem("user", JSON.stringify(stored));
                    const paths = {
                      member: "/dashboard",
                      admin: "/admin",
                      secretary: "/secretary",
                      treasurer: "/treasurer",
                      choir_moderator: "/choir",
                      media_moderator: "/media-moderator",
                    };
                    if (targetRole === "jumuia_leader") {
                      const code = res.data.jumuiaCode || user?.homeJumuia?.code;
                      window.location.href = code ? `/jumuia/${code.toLowerCase()}` : "/leader";
                    } else {
                      window.location.href = paths[targetRole] || "/dashboard";
                    }
                  } catch {
                    alert("Failed to switch role");
                    e.target.value = "";
                  }
                }}
              >
                <option value="">Switch role...</option>
                {window.location.pathname.startsWith("/admin") ||
                window.location.pathname.startsWith("/jumuia") ||
                window.location.pathname.startsWith("/secretary") ||
                window.location.pathname.startsWith("/treasurer") ||
                window.location.pathname.startsWith("/choir") ||
                window.location.pathname.startsWith("/leader") ||
                window.location.pathname.startsWith("/media-moderator") ? (
                  <option value="member">Back to Member Mode</option>
                ) : (
                  <>
                    <option value="admin">Admin Mode</option>
                    <option value={user.specialRole}>
                      {user.specialRole?.replace(/_/g, " ").toUpperCase()} Mode
                    </option>
                  </>
                )}
              </select>
            ) : (
              <button
                className="ml-role-btn"
                onClick={async () => {
                  const stored = JSON.parse(localStorage.getItem("user") || "{}");
                  const onRolePage =
                    window.location.pathname.includes("/admin") ||
                    window.location.pathname.includes("/secretary") ||
                    window.location.pathname.includes("/treasurer") ||
                    window.location.pathname.includes("/choir") ||
                    window.location.pathname.includes("/leader") ||
                    window.location.pathname.includes("/media-moderator");
                  const targetRole = onRolePage ? "member" : user.specialRole || user.role;
                  try {
                    const token = localStorage.getItem("token");
                    const res = await axios.post(
                      `${BASE_URL}/api/switch-role`,
                      { targetRole },
                      { headers: { Authorization: `Bearer ${token}` } }
                    );
                    localStorage.setItem("token", res.data.token);
                    stored.role = res.data.role;
                    stored.jumuiaCode = res.data.jumuiaCode || stored.homeJumuia?.code;
                    localStorage.setItem("user", JSON.stringify(stored));
                    const paths = {
                      member: "/dashboard",
                      secretary: "/secretary",
                      treasurer: "/treasurer",
                      choir_moderator: "/choir",
                      admin: "/admin",
                      media_moderator: "/media-moderator",
                    };
                    if (targetRole === "jumuia_leader") {
                      const code = res.data.jumuiaCode || user?.homeJumuia?.code;
                      window.location.href = code ? `/jumuia/${code.toLowerCase()}` : "/leader";
                    } else {
                      window.location.href = paths[targetRole] || "/dashboard";
                    }
                  } catch (err) {
                    alert(err.response?.data?.error || "Failed to switch role");
                  }
                }}
              >
                {window.location.pathname.includes("/admin") ||
                window.location.pathname.includes("/secretary") ||
                window.location.pathname.includes("/treasurer") ||
                window.location.pathname.includes("/choir") ||
                window.location.pathname.includes("/leader") ||
                window.location.pathname.includes("/media-moderator")
                  ? "Back to Member Mode"
                  : `Switch to ${(user.specialRole || "ADMIN")?.replace(/_/g, " ").toUpperCase()}`}
              </button>
            )}
          </div>
        )}

        <div
          ref={scrollContainerRef}
          className={`ml-nav-scroll ${sidebarShadow ? "has-shadow" : ""}`}
        >
          <nav className="ml-nav">
            {navSections.map((section) => (
              <div key={section.label} className="ml-nav-section">
                {!renderAsRail && <div className="ml-nav-label">{section.label}</div>}
                {renderAsRail && <div className="ml-nav-divider" />}
                {section.items.map((item) =>
                  item.external ? (
                    <a
                      key={item.path}
                      href={item.path}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={renderAsRail ? item.label : undefined}
                      className={`ml-nav-row ${renderAsRail ? "is-rail" : ""}`}
                      onClick={() => isMobile && setMenuOpen(false)}
                    >
                      <span className="ml-nav-icon">{item.icon}</span>
                      {!renderAsRail && <span className="ml-nav-text">{item.label}</span>}
                    </a>
                  ) : (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      title={renderAsRail ? item.label : undefined}
                      className={({ isActive }) =>
                        `ml-nav-row ${isActive ? "is-active" : ""} ${renderAsRail ? "is-rail" : ""}`
                      }
                      onClick={() => isMobile && setMenuOpen(false)}
                    >
                      <span className="ml-nav-icon">{item.icon}</span>
                      {!renderAsRail && <span className="ml-nav-text">{item.label}</span>}
                    </NavLink>
                  )
                )}
              </div>
            ))}
          </nav>
        </div>

        <div className="ml-footer">
          <div className="ml-footer-divider" />
          <button
            className="ml-logout"
            onClick={handleLogout}
            title={renderAsRail ? "Sign out" : undefined}
          >
            <FiLogOut />
            {!renderAsRail && <span>Sign Out</span>}
          </button>
        </div>
      </motion.aside>

      {/* MAIN */}
      <main className="ml-main">
        <header className="ml-header">
          <div className="ml-header-left">
            {isMobile ? (
              <button
                className="ml-icon-btn"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="Toggle menu"
              >
                {menuOpen ? <FiX size={18} /> : <FiMenu size={18} />}
              </button>
            ) : (
              <button
  className="ml-icon-btn"
  onClick={() => setCollapsed((v) => !v)}
  aria-label={isDesktopRail ? "Expand sidebar" : "Collapse sidebar"}
>
  {isDesktopRail ? <FiChevronRight size={18} /> : <FiChevronLeft size={18} />}
</button>
            )}
            <span className="ml-header-eyebrow">Member</span>
            <span className="ml-header-title">{currentMeta.title}</span>
          </div>

          <div className="ml-header-right">
            <span className="ml-online" title="Online">
              <span className="ml-online-dot" />
              <span className="ml-online-text">Online</span>
            </span>

            <button
              className="ml-header-btn"
              onClick={toggleDark}
              aria-label="Toggle dark mode"
              title="Toggle theme"
            >
              <FaSun size={12} />
              <span className="ml-btn-label">Theme</span>
            </button>

            <div className="ml-notif-wrap">
              <Notifications userId={user.id} />
            </div>

            <div className="ml-user-wrap" ref={userMenuRef}>
              <button
                type="button"
                className="ml-user-trigger"
                onClick={() => setShowUserMenu((v) => !v)}
                aria-label="User menu"
                aria-expanded={showUserMenu}
              >
                <div className="ml-user-avatar-ring">
                  {profileImageUrl ? (
                    <img src={profileImageUrl} alt={firstName} />
                  ) : (
                    <span className="ml-avatar-fallback">{firstName[0].toUpperCase()}</span>
                  )}
                </div>
                <FiChevronDown
                  size={14}
                  className="ml-user-caret"
                  style={{ transform: showUserMenu ? "rotate(180deg)" : "rotate(0deg)" }}
                />
              </button>

              <AnimatePresence>
                {showUserMenu && (
                  <motion.div
                    className="ml-dropdown"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.12 }}
                  >
                    <div className="ml-dropdown-head">
                      <strong>{user.fullName}</strong>
                      <span>{user.email}</span>
                    </div>
                    <div className="ml-dropdown-divider" />
                    <button
                      className="ml-dropdown-item"
                      onClick={() => {
                        setShowUserMenu(false);
                        window.location.href = "/profile";
                      }}
                    >
                      <FaBirthdayCake size={13} />
                      <span>Birthday Settings</span>
                    </button>
                    <button
                      className="ml-dropdown-item"
                      onClick={() => {
                        setShowUserMenu(false);
                        window.location.href = "/profile-settings";
                      }}
                    >
                      <FaUser size={13} />
                      <span>Profile Settings</span>
                    </button>
                    <div className="ml-dropdown-divider" />
                    <button className="ml-dropdown-item danger" onClick={handleLogout}>
                      <FiLogOut size={13} />
                      <span>Sign Out</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        <SmartTicker />

        <div className="ml-content">
          <Outlet />
        </div>
      </main>

      <style>{styles}</style>
    </div>
  );
}

/* ===================== styles ===================== */
const styles = `
  *{margin:0;padding:0;box-sizing:border-box}
  html,body,#root{height:100%;width:100%;overflow:hidden}
  

  .ml-root{
    height:100vh;width:100vw;position:relative;overflow:hidden;
    background:#f8fafc;
    font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;
    color:#0f172a;
    -webkit-font-smoothing:antialiased;
    -moz-osx-font-smoothing:grayscale;
  }

  /* ---------- BACKDROP ---------- */
  .ml-backdrop{
    position:fixed;inset:0;background:rgba(15,23,42,.4);
    backdrop-filter:blur(2px);z-index:40;
  }

  /* ---------- SIDEBAR ---------- */
    .ml-sidebar{
    position:fixed;top:0;left:0;height:100vh;
    background:#ffffff;border-right:1px solid #e2e8f0;
    display:flex;flex-direction:column;
    z-index:50;overflow:hidden;
    transition:width .25s ease;
    will-change:transform,width;
  }
    .ml-sidebar.is-mobile{z-index:60}

  .ml-brand{
    display:flex;align-items:center;gap:12px;
    padding:14px 16px;border-bottom:1px solid #f1f5f9;
    min-height:64px;flex-shrink:0;
  }
  .ml-brand-img{width:38px;height:38px;border-radius:8px;flex-shrink:0;object-fit:cover}
  .ml-brand-text{flex:1;min-width:0}
  .ml-brand-text h3{
    font-size:12px;font-weight:700;line-height:1.3;letter-spacing:.4px;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#0f172a;
  }
  .ml-brand-text p{color:#94a3b8;font-size:11px;font-weight:500;margin-top:2px}
  .ml-sidebar.is-rail .ml-brand{justify-content:center;padding:14px 6px}

  .ml-user-badge{
    display:flex;align-items:center;gap:10px;
    padding:8px 12px;margin:10px 8px 6px;
  }
  .ml-user-avatar{
    width:34px;height:34px;border-radius:50%;object-fit:cover;flex-shrink:0;
  }
  .ml-user-fallback{
    width:34px;height:34px;border-radius:50%;
    background:linear-gradient(135deg,#4af705,#46e553);
    display:flex;align-items:center;justify-content:center;
    font-size:14px;font-weight:600;color:#fff;flex-shrink:0;
  }
  .ml-user-info{flex:1;min-width:0}
  .ml-user-name{
    display:block;font-size:13px;font-weight:600;color:#0f172a;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  }
  .ml-user-role{
    display:block;color:#94a3b8;font-size:10px;font-weight:600;
    text-transform:uppercase;letter-spacing:.5px;
  }

  .ml-role-switch{padding:0 8px 8px}
  .ml-role-select{
    width:100%;padding:8px 10px;
    border-radius:8px;border:1px solid #e2e8f0;background:#fff;
    font-size:12px;font-weight:600;color:#0f172a;cursor:pointer;outline:none;
  }
  .ml-role-btn{
    width:100%;padding:9px 12px;
    background:#46e569e1;color:#080808;border:none;border-radius:8px;
    font-size:12px;font-weight:600;cursor:pointer;
  }
  .ml-role-btn:hover{background:#2ee65c}

  .ml-nav-scroll{
    flex:1;overflow-y:auto;padding:6px 10px 8px;
    transition:box-shadow .3s;
  }
  .ml-nav-scroll.has-shadow{box-shadow:inset 0 8px 10px -8px rgba(0,0,0,.04)}
  .ml-nav-scroll::-webkit-scrollbar{width:6px}
  .ml-nav-scroll::-webkit-scrollbar-thumb{background:#e2e8f0;border-radius:10px}
  .ml-nav-scroll::-webkit-scrollbar-thumb:hover{background:#cbd5e1}

  .ml-nav{display:flex;flex-direction:column;gap:2px;padding-bottom:8px}
  .ml-nav-section{display:flex;flex-direction:column;gap:1px;margin-bottom:14px}
  .ml-nav-label{
    font-size:10px;font-weight:700;color:#94a3b8;
    text-transform:uppercase;letter-spacing:.08em;
    padding:6px 12px;user-select:none;
  }
  .ml-nav-divider{height:1px;background:#f1f5f9;margin:6px 6px 8px}

  .ml-nav-row{
    display:flex;align-items:center;gap:12px;
    padding:9px 12px;border-radius:8px;
    font-size:13.5px;font-weight:500;
    color:#475569;text-decoration:none;
    position:relative;cursor:pointer;
    transition:background .15s ease,color .15s ease;
  }
  .ml-nav-row:hover{background:#f1f5f9;color:#0f172a}
  .ml-nav-row.is-active{background:#eef2ff;color:#0f172a;font-weight:600}
  .ml-nav-row.is-active::before{
    content:"";position:absolute;left:-10px;top:8px;bottom:8px;
    width:3px;border-radius:0 3px 3px 0;background:#0f172a;
  }
  .ml-sidebar.is-rail .ml-nav-row{justify-content:center;padding:11px 0}
  .ml-sidebar.is-rail .ml-nav-row.is-active::before{left:-10px;top:10px;bottom:10px}
  .ml-nav-icon{
    display:flex;align-items:center;justify-content:center;
    width:18px;height:18px;font-size:17px;flex-shrink:0;color:inherit;
  }
  .ml-nav-text{
    flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  }

  .ml-footer{padding:10px 10px 14px;flex-shrink:0}
  .ml-footer-divider{height:1px;background:#f1f5f9;margin:0 0 10px}
  .ml-sidebar.is-rail .ml-footer{padding:6px 8px 12px}
  .ml-sidebar.is-rail .ml-footer-divider{margin:0 6px 8px}

  .ml-logout{
    width:100%;padding:9px 12px;border-radius:8px;
    border:1px solid #e2e8f0;background:#fff;color:#475569;
    font-size:13px;font-weight:600;cursor:pointer;
    display:flex;align-items:center;justify-content:center;gap:8px;
    transition:all .15s ease;
  }
  .ml-logout:hover{background:#fef2f2;color:#dc2626;border-color:#fecaca}

  .ml-sidebar.is-rail .ml-logout{
    width:100%;height:40px;padding:0;
    border-radius:8px;border:1px solid transparent;
    background:transparent;color:#737373;
    font-size:17px;justify-content:center;
  }
  .ml-sidebar.is-rail .ml-logout:hover{
    background:#f1f5f9;color:#0f172a;
  }

   /* Mobile drawer — clean open/closed states, no rail */
  .ml-sidebar.is-mobile.is-closed{
    box-shadow:none;
    border-right:1px solid #e2e8f0;
  }
  .ml-sidebar.is-mobile.is-open{
    box-shadow:0 12px 40px rgba(0,0,0,.22);
    border-right:none;
  }

  /* ---------- MAIN ---------- */
  .ml-main{
    margin-left:var(--sidebar-w);
    height:100vh;display:flex;flex-direction:column;
    transition:margin-left .25s ease;
    background:#f8fafc;position:relative;z-index:1;
  }

  /* ---------- HEADER ---------- */
  .ml-header{
    display:flex;align-items:center;justify-content:space-between;
    gap:12px;padding:10px 20px;
    background:#ffffff;border-bottom:1px solid #e2e8f0;
    position:sticky;top:0;z-index:30;flex-shrink:0;
    min-height:58px;
  }
  .ml-header-left{display:flex;align-items:center;gap:12px;min-width:0;flex:1}
  .ml-header-eyebrow{
    font-size:10.5px;font-weight:700;letter-spacing:.08em;
    text-transform:uppercase;color:#94a3b8;padding-right:10px;
    border-right:1px solid #e2e8f0;flex-shrink:0;
  }
  .ml-header-title{
    font-size:15px;font-weight:600;color:#0f172a;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  }
  .ml-icon-btn{
    position:relative;flex-shrink:0;
    display:inline-flex;align-items:center;justify-content:center;
    width:36px;height:36px;
    border:1px solid #e2e8f0;background:#fff;color:#475569;
    border-radius:8px;cursor:pointer;transition:all .15s ease;
  }
  .ml-icon-btn:hover{background:#f1f5f9;color:#0f172a}
  .ml-header-right{display:flex;align-items:center;gap:8px;flex-shrink:0}

  .ml-header-btn{
    display:inline-flex;align-items:center;gap:6px;
    height:34px;padding:0 11px;
    border:1px solid #e2e8f0;background:#fff;color:#475569;
    border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;
    transition:all .15s ease;white-space:nowrap;
  }
  .ml-header-btn:hover{background:#f1f5f9;color:#0f172a}

  .ml-online{
    display:flex;align-items:center;gap:6px;
    padding:5px 10px;border-radius:99px;
    background:#f8fafc;border:1px solid #e2e8f0;
    font-size:12px;font-weight:500;color:#475569;white-space:nowrap;
  }
  .ml-online-dot{
    width:7px;height:7px;border-radius:50%;background:#16a34a;
  }

  .ml-notif-wrap{display:flex;align-items:center;justify-content:center;height:34px}

  .ml-user-wrap{position:relative}
  .ml-user-trigger{
    display:inline-flex;align-items:center;gap:4px;
    height:34px;padding:0 4px;
    background:transparent;border:0;border-radius:6px;
    cursor:pointer;transition:background .12s ease;
  }
  .ml-user-trigger:hover{background:#f1f5f9}
  .ml-user-avatar-ring{
    width:30px;height:30px;border-radius:50%;overflow:hidden;
    background:#fafafa;flex-shrink:0;
    display:grid;place-items:center;
    box-shadow:0 0 0 2px #22c55e;
    border:2px solid #fff;
  }
  .ml-user-avatar-ring img{width:100%;height:100%;object-fit:cover;display:block}
  .ml-avatar-fallback{font-size:11px;font-weight:700;color:#525252}
  .ml-user-caret{color:#737373;transition:transform .18s ease;flex-shrink:0}

  .ml-dropdown{
    position:absolute;top:44px;right:0;
    width:240px;max-width:calc(100vw - 24px);
    background:#fff;border:1px solid #e2e8f0;border-radius:8px;
    box-shadow:0 4px 16px -4px rgba(0,0,0,.08),0 2px 4px -2px rgba(0,0,0,.04);
    overflow:hidden;z-index:9999;
  }
  .ml-dropdown-head{padding:10px 12px 8px}
  .ml-dropdown-head strong{
    display:block;font-size:13px;font-weight:600;color:#0f172a;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  }
  .ml-dropdown-head span{
    display:block;font-size:12px;color:#a3a3a3;margin-top:1px;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  }
  .ml-dropdown-divider{height:1px;background:#f0f0f0;margin:2px 0}
  .ml-dropdown-item{
    width:100%;display:flex;align-items:center;gap:8px;
    padding:8px 12px;
    background:transparent;border:0;
    color:#404040;font-size:13px;font-weight:500;text-align:left;cursor:pointer;
    transition:background .1s ease;
  }
  .ml-dropdown-item svg{color:#737373;flex-shrink:0}
  .ml-dropdown-item:hover{background:#f5f5f5}
  .ml-dropdown-item.danger{color:#dc2626}
  .ml-dropdown-item.danger svg{color:#dc2626}
  .ml-dropdown-item.danger:hover{background:#fef2f2}

  /* ---------- CONTENT ---------- */
  .ml-content{
    flex:1;overflow-y:auto;overflow-x:hidden;background:#f8fafc;
    scrollbar-width:thin;scrollbar-color:#cbd5e1 transparent;
  }
  .ml-content::-webkit-scrollbar{width:6px;height:6px}
  .ml-content::-webkit-scrollbar-thumb{background:#cbd5e1;border-radius:10px}
  .ml-content::-webkit-scrollbar-thumb:hover{background:#94a3b8}

  /* ---------- MISC ---------- */
  .messenger-badge{
    position:absolute;top:-8px;right:-12px;
    background:#25D366;color:#fff;font-size:10px;font-weight:600;
    min-width:18px;height:18px;border-radius:20px;
    display:flex;align-items:center;justify-content:center;padding:0 5px;
    box-shadow:0 1px 2px rgba(0,0,0,.2);
  }

  /* ---------- RESPONSIVE ---------- */
  @media (max-width:1024px){
    .ml-online-text{display:none}
    .ml-header-title{font-size:14px}
  }
  @media (max-width:768px){
    .ml-header{padding:8px 12px;min-height:54px}
    .ml-header-right{gap:6px}
    .ml-btn-label{display:none}
    .ml-header-btn{padding:0 8px}
    .ml-online{padding:6px}
    .ml-header-eyebrow{display:none}
    .ml-header-title{font-size:13.5px}
    .ml-dropdown{width:calc(100vw - 32px);right:-8px}
    .ml-user-avatar-ring{width:28px;height:28px}
  }
  @media (max-width:480px){
    .ml-header{padding:8px 10px;gap:8px;min-height:50px}
    .ml-header-title{font-size:13px;max-width:140px}
    .ml-icon-btn{width:32px;height:32px}
    .ml-header-btn{height:32px;padding:0 7px}
    .ml-user-avatar-ring{width:26px;height:26px}
  }
  @media (max-width:380px){
    .ml-header-btn{display:none}
    .ml-header-title{max-width:100px}
  }
  @media (prefers-reduced-motion: reduce){
    *{animation:none !important;transition:none !important}
  }
`;

export default Layout;
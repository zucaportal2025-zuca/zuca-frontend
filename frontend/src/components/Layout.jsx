// frontend/src/components/Layout.jsx
import { Outlet, NavLink, useLocation } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import logo from "../assets/zuca-logo.png";
import Notifications from "./Notifications";
import axios from "axios";
import BASE_URL, { api } from "../api";
import AnimatedBackground from "./AnimatedBackground";
import SmartTicker from "./SmartTicker";
import {
  FiBell, FiMusic, FiMessageSquare, FiLogOut, FiChevronDown,
  FiMenu, FiX, FiChevronLeft, FiChevronRight, FiClock, FiCalendar,
  FiUserCheck,
} from "react-icons/fi";
import {
  FaYoutube, FaComments, FaUserTie, FaImages,
  FaThLarge, FaHandHoldingHeart, FaDove,
  FaPrayingHands, FaGamepad, FaCalendarPlus,
  FaBirthdayCake, FaUser, FaRegFilePdf, FaSun, FaFilePdf,
  FaBible, FaRegistered, FaFileImport, FaHistory,FaUserCheck
} from "react-icons/fa";
import { GiCalendar, GiPrayerBeads } from "react-icons/gi";
import { toggleDark } from "../utils/darkReader";
import { io } from "socket.io-client";
import FloatingInstallButton from "./FloatingInstallButton";
import { MdWavingHand } from "react-icons/md";
import { FaUsers, FaCheck } from "react-icons/fa"; // or "react-icons/fa6"

const FaUsersCheck = ({ color = "#ee0e46" }) => (
  <span style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
    <FaUsers style={{ color }} />
    <FaCheck 
      style={{ 
        color, 
        fontSize: "0.6em", 
        position: "absolute", 
        bottom: "0px", 
  
        right: "-5px",
        background: "#fff", // Change this to match your sidebar background color
        borderRadius: "50%"
      }} 
    />
  </span>
);



const SIDEBAR_FULL = 230;
const SIDEBAR_RAIL_DESKTOP = 56;
const SIDEBAR_RAIL_MOBILE = 0;
const TABLET_BREAK = 1024;
const MOBILE_BREAK = 768;

const USER_THEMES = {
  emerald:  "linear-gradient(135deg, #059669 0%, #0d9488 40%, #7c3aed 100%)",
  sunset:   "linear-gradient(135deg, #f97316 0%, #ef4444 50%, #be185d 100%)",
  ocean:    "linear-gradient(135deg, #0ea5e9 0%, #3b82f6 50%, #6366f1 100%)",
  forest:   "linear-gradient(135deg, #15803d 0%, #166534 50%, #365314 100%)",
  midnight: "linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #334155 100%)",
  royal:    "linear-gradient(135deg, #7c3aed 0%, #a855f7 50%, #ec4899 100%)",
  rose:     "linear-gradient(135deg, #f43f5e 0%, #ec4899 50%, #d946ef 100%)",
  amber:    "linear-gradient(135deg, #f59e0b 0%, #f97316 50%, #ef4444 100%)",
  sky:      "linear-gradient(135deg, #38bdf8 0%, #0ea5e9 50%, #2563eb 100%)",
  navy:     "linear-gradient(135deg, #0c4a6e 0%, #075985 50%, #1e3a8a 100%)",
  aurora:   "linear-gradient(135deg, #06b6d4 0%, #8b5cf6 50%, #f43f5e 100%)",
  twilight: "linear-gradient(135deg, #7c3aed 0%, #db2777 50%, #f59e0b 100%)",
  neon:     "linear-gradient(135deg, #06b6d4 0%, #f0abfc 50%, #a3e635 100%)",
  candy:    "linear-gradient(135deg, #f472b6 0%, #c084fc 50%, #60a5fa 100%)",
  jade:     "linear-gradient(135deg, #14b8a6 0%, #0d9488 50%, #115e59 100%)",
  gold:     "linear-gradient(135deg, #fde047 0%, #eab308 50%, #ca8a04 100%)",
  fire:     "linear-gradient(135deg, #facc15 0%, #f97316 50%, #dc2626 100%)",
  violet:   "linear-gradient(135deg, #8b5cf6 0%, #a855f7 50%, #d946ef 100%)",
  slate:    "linear-gradient(135deg, #64748b 0%, #475569 50%, #1e293b 100%)",
  ink:      "linear-gradient(135deg, #1f2937 0%, #0f172a 50%, #000000 100%)",
};




const PAGE_META = {
  "/dashboard":             { title: "Home" },
  "/announcements":         { title: "Announcements" },
  "/schedules":             { title: "Semester Schedule" },
  "/mass-programs":         { title: "Mass Programs" },
  "/mass-readings":         { title: "Mass Readings" },
  "/liturgical-calendar":   { title: "Liturgical Calendar" },
  "/member/attendance":     { title: "My Attendance" },
  "/member/attendance-history": { title: "Attendance History" },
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

function readUserTheme() {
  try {
    const u = JSON.parse(localStorage.getItem("user") || "{}");
    const id = u.profileTheme || localStorage.getItem("profileTheme") || "navy";
    return USER_THEMES[id] ? id : "navy";
  } catch {
    return "navy";
  }
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 16) return "Good afternoon";
  return "Good evening";
}

function timeUntil(iso) {
  if (!iso) return "";
  const ms = new Date(iso) - new Date();
  if (ms < 0) return "now";
  const mins = Math.floor(ms / 60000);
  if (mins < 60) return `in ${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `in ${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `in ${days}d`;
}

function Layout() {
  const location = useLocation();

  const [viewport, setViewport] = useState(() => getViewport());
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    const w = window.innerWidth;
    if (w >= TABLET_BREAK) return false;
    const saved = localStorage.getItem("member_sidebar_collapsed");
    return saved === "0" ? false : true;
  });

  const [user, setUser] = useState(null);
  const [sidebarShadow, setSidebarShadow] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [jumuiaName, setJumuiaName] = useState("");
  const [isExecutive, setIsExecutive] = useState(false);
  const [userTheme, setUserTheme] = useState(() => readUserTheme());
  const [nextEvent, setNextEvent] = useState(null);
  const [unreadMsgs, setUnreadMsgs] = useState(0);
  const [activeMeetings, setActiveMeetings] = useState(0);
    const [switchingRole, setSwitchingRole] = useState(null);

  const scrollContainerRef = useRef(null);
  const userMenuRef = useRef(null);

  useEffect(() => {
    const onResize = () => {
      const vp = getViewport();
      setViewport(vp);
      if (vp === "mobile") setMenuOpen(false);
      if (vp === "tablet") setCollapsed(true);
      if (vp === "desktop") setCollapsed(false);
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

  useEffect(() => {
    const stored = JSON.parse(localStorage.getItem("user") || "null");
    if (stored) {
      setUser(stored);
      setUserTheme(
        stored.profileTheme && USER_THEMES[stored.profileTheme]
          ? stored.profileTheme
          : "navy"
      );
    }
    const token = localStorage.getItem("token");
    if (!token) return;

    (async () => {
      try {
        const res = await axios.get(`${BASE_URL}/api/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.data.homeJumuia?.name) setJumuiaName(res.data.homeJumuia.name);
        setUser(res.data);
        if (res.data.profileTheme && USER_THEMES[res.data.profileTheme]) {
          setUserTheme(res.data.profileTheme);
        }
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

    (async () => {
      try {
        const [evRes, msgRes, meetRes] = await Promise.allSettled([
          axios.get(`${BASE_URL}/api/upcoming-events?limit=1`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          api.get("/api/messenger/unread/count", {
            headers: { Authorization: `Bearer ${token}` },
          }),
          axios.get(`${BASE_URL}/api/attendance/active`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        if (evRes.status === "fulfilled" && evRes.value?.data?.length) {
          setNextEvent(evRes.value.data[0]);
        }
        if (msgRes.status === "fulfilled") {
          setUnreadMsgs(msgRes.value?.data?.unreadCount || 0);
        }
        if (meetRes.status === "fulfilled") {
          setActiveMeetings(meetRes.value?.data?.sheets?.length || 0);
        }
      } catch {
        // silent — sidebar live strip just stays empty
      }
    })();
  }, []);

  useEffect(() => {
    const handler = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const onScroll = () => setSidebarShadow(el.scrollTop > 5);
    el.addEventListener("scroll", onScroll);
    return () => el.removeEventListener("scroll", onScroll);
  }, [collapsed, viewport]);

  useEffect(() => {
    const onTheme = () => setUserTheme(readUserTheme());
    window.addEventListener("storage", onTheme);
    window.addEventListener("themeChanged", onTheme);
    return () => {
      window.removeEventListener("storage", onTheme);
      window.removeEventListener("themeChanged", onTheme);
    };
  }, []);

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
  const themeGradient = USER_THEMES[userTheme] || USER_THEMES.navy;

  const navSections = [
    {
      label: "Main",
      items: [
        { path: "/dashboard", label: "Home", icon: <FaThLarge /> },
        { path: "/announcements", label: "Announcements", icon: <FiBell /> },
        { path: "/semester-registration", label: "Registration", icon: <FaRegistered /> },
        { path: "/schedules", label: "Semester Schedule", icon: <FaCalendarPlus /> },
        { path: "/contributions", label: "Contributions", icon: <FaHandHoldingHeart /> },
{ path: "/member/attendance", label: "Active Attendance", icon: <FaUsersCheck /> },
        { path: "/member/attendance-history", label: "Attendance History", icon: <FaHistory /> }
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
        { path: "/youtube", label: "ZUCA / TUBE", icon: <FaYoutube color="red" /> },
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
  const isMobileRail = isMobile && !menuOpen;

  const sidebarWidth = isMobile
    ? (menuOpen ? SIDEBAR_FULL : SIDEBAR_RAIL_MOBILE)
    : (isDesktopRail ? SIDEBAR_RAIL_DESKTOP : SIDEBAR_FULL);

  const mainOffset = isMobile ? SIDEBAR_RAIL_MOBILE : sidebarWidth;

  const renderAsRail = isDesktopRail || isMobileRail;

  const isOnRolePage =
    window.location.pathname.includes("/admin") ||
    window.location.pathname.includes("/secretary") ||
    window.location.pathname.includes("/treasurer") ||
    window.location.pathname.includes("/choir") ||
    window.location.pathname.includes("/leader") ||
    window.location.pathname.includes("/media-moderator");

  const greeting = getGreeting();

  return (
    <div
      className="ml-root"
      style={{
        "--sidebar-w": `${mainOffset}px`,
        "--user-theme": themeGradient,
      }}
    >
      <AnimatedBackground />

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

      <motion.aside
        className={`ml-sidebar ${isDesktopRail ? "is-rail" : ""} ${isMobile ? "is-mobile" : ""} ${isMobile ? (menuOpen ? "is-open" : "is-closed") : ""}`}
        initial={false}
        animate={{ x: 0, width: sidebarWidth }}
        transition={{ type: "spring", damping: 26, stiffness: 220 }}
      >
        <div className="ml-brand">
          <div className="ml-brand-shade" />
          <div className="ml-brand-crest">
            <img src={logo} alt="ZUCA" className="ml-brand-img" />
          </div>
          {!renderAsRail && (
            <div className="ml-brand-text">
              <h3>ZETECH UNIVERSITY</h3>
              <p>Catholic Action</p>
            </div>
          )}
        </div>

        {!renderAsRail && (
          <>
            <div className="ml-greeting">
              <div className="ml-greeting-name">
                Haning a {greeting}? 
              </div>
              <div className="ml-greeting-date">
                {new Date().toLocaleDateString("en-US", {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                })}
              </div>
            </div>

            <div className="ml-live-strip">
              {nextEvent ? (
                <button
                  className="ml-live-item"
                  onClick={() => window.location.assign("/schedules")}
                >
                  <span className="ml-live-icon" style={{ background: "#eff6ff", color: "#2563eb" }}>
                    <FiCalendar size={12} />
                  </span>
                  <span className="ml-live-text">
                    <b>{nextEvent.title}</b>
                    <small>{timeUntil(nextEvent.eventDate)} · {nextEvent.eventTime || "TBA"}</small>
                  </span>
                </button>
              ) : (
                <div className="ml-live-item ml-live-muted">
                  <span className="ml-live-icon" style={{ background: "#f1f5f9", color: "#94a3b8" }}>
                    <FiCalendar size={12} />
                  </span>
                  <span className="ml-live-text">
                    <b>No upcoming events</b>
                    <small>Check schedules soon</small>
                  </span>
                </div>
              )}

              {unreadMsgs > 0 && (
                <button
                  className="ml-live-item"
                  onClick={() => window.location.assign("/messenger")}
                >
                  <span className="ml-live-icon" style={{ background: "#f0fdfa", color: "#0d9488" }}>
                    <FiMessageSquare size={12} />
                  </span>
                  <span className="ml-live-text">
                    <b>{unreadMsgs} unread message{unreadMsgs === 1 ? "" : "s"}</b>
                    <small>Tap to open</small>
                  </span>
                </button>
              )}

              {activeMeetings > 0 && (
                <button
                  className="ml-live-item"
                  onClick={() => window.location.assign("/member/attendance")}
                >
                  <span className="ml-live-icon" style={{ background: "#fef2f2", color: "#dc2626" }}>
                    <FiClock size={12} />
                  </span>
                  <span className="ml-live-text">
                    <b>{activeMeetings} active meeting{activeMeetings === 1 ? "" : "s"}</b>
                    <small>Check in now</small>
                  </span>
                </button>
              )}
            </div>
          </>
        )}

        {!renderAsRail && (
          <div className="ml-user-badge">
            {profileImageUrl ? (
              <img src={profileImageUrl} alt={user.fullName} className="ml-user-avatar" />
            ) : (
              <div
                className="ml-user-fallback"
                style={{ background: themeGradient }}
              >
                {user.fullName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="ml-user-info">
              <span className="ml-user-name">{firstName}</span>
              <span className="ml-user-role">{user.role || "Member"}</span>
              {jumuiaName && (
                <span className="ml-user-jumuia">{jumuiaName}</span>
              )}
            </div>
          </div>
        )}

        {!renderAsRail && (user?.specialRole || user?.role === "admin") && (
          <div className="ml-role-switch">
            {user?.role === "admin" && user?.specialRole ? (
                            <div className="ml-role-wrap">
                <select
                  className="ml-role-select"
                  defaultValue=""
                  disabled={!!switchingRole}
                  onChange={(e) => {
                    const targetRole = e.target.value;
                    e.target.value = "";
                    if (!targetRole || switchingRole) return;
                    setSwitchingRole(targetRole);
                    (async () => {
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
                        setSwitchingRole(null);
                        alert("Failed to switch role");
                      }
                    })();
                  }}
                >
                  <option value="" disabled={!!switchingRole}>
                    {switchingRole ? "Switching role…" : "Switch role..."}
                  </option>
                  {isOnRolePage ? (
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
                {switchingRole && (
                  <span className="ml-role-spinner" aria-hidden="true" />
                )}
              </div>
            ) : (
              <button
                className="ml-role-btn"
                disabled={!!switchingRole}
                onClick={() => {
                  if (switchingRole) return;
                  const targetRole = isOnRolePage ? "member" : user.specialRole || user.role;
                  setSwitchingRole(targetRole);
                  (async () => {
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
                      setSwitchingRole(null);
                      alert(err.response?.data?.error || "Failed to switch role");
                    }
                  })();
                }}
              >
                {switchingRole ? (
                  <>
                    <span className="ml-role-spinner light" aria-hidden="true" />
                    <span>Switching…</span>
                  </>
                ) : isOnRolePage ? (
                  "Back to Member Mode"
                ) : (
                  `Switch to ${(user.specialRole || "ADMIN")?.replace(/_/g, " ").toUpperCase()}`
                )}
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
                {!renderAsRail && (
                  <div className="ml-nav-label">
                    <span className="ml-nav-label-bar" />
                    {section.label}
                  </div>
                )}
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
          {!renderAsRail && (
            <div className="ml-footer-meta">
              <span>ZUCA Portal</span>
              <small>v1.2</small>
            </div>
          )}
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
                className="ml-icon-btn ml-collapse-btn"
                onClick={() => setCollapsed((v) => !v)}
                aria-label={isDesktopRail ? "Expand sidebar" : "Collapse sidebar"}
              >
                {isDesktopRail ? <FiChevronRight size={18} /> : <FiChevronLeft size={18} />}
              </button>
            )}
            <span className="ml-header-eyebrow">{firstName}</span>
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
                    <span
                      className="ml-avatar-fallback"
                      style={{ background: themeGradient, color: "#fff" }}
                    >
                      {firstName[0].toUpperCase()}
                    </span>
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

      <FloatingInstallButton />

      <style>{styles}</style>
    </div>
  );
}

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

  .ml-backdrop{
    position:fixed;inset:0;background:rgba(15,23,42,.4);
    backdrop-filter:blur(2px);z-index:40;
  }

  .ml-sidebar{
    position:fixed;top:0;left:0;height:100vh;
    background:#ffffff;
    border-right:1px solid #e2e8f0;
    display:flex;flex-direction:column;
    z-index:50;overflow:hidden;
    transition:width .25s ease;
    will-change:transform,width;
  }
  .ml-sidebar.is-mobile{z-index:60}
  .ml-sidebar.is-mobile.is-closed{
    box-shadow:2px 0 12px rgba(0,0,0,.06);
    border-right:1px solid #e2e8f0;
  }
  .ml-sidebar.is-mobile.is-open{
    box-shadow:0 12px 40px rgba(0,0,0,.22);
    border-right:none;
  }

  .ml-sidebar.is-mobile.is-closed .ml-brand{
    justify-content:center;
    padding:14px 4px;
  }
  .ml-sidebar.is-mobile.is-closed .ml-brand-text{display:none}
  .ml-sidebar.is-mobile.is-closed .ml-nav-scroll{
    padding:6px 4px;
    overflow-x:hidden;
  }
  .ml-sidebar.is-mobile.is-closed .ml-nav-label{display:none}
  .ml-sidebar.is-mobile.is-closed .ml-nav-divider{margin:6px 4px 8px}
  .ml-sidebar.is-mobile.is-closed .ml-nav-row{
    justify-content:center;
    padding:10px 0;
  }
  .ml-sidebar.is-mobile.is-closed .ml-nav-text{display:none}
  .ml-sidebar.is-mobile.is-closed .ml-nav-icon{
    width:18px;height:18px;font-size:17px;
  }
  .ml-sidebar.is-mobile.is-closed .ml-footer{padding:10px 6px 14px}
  .ml-sidebar.is-mobile.is-closed .ml-logout{
    height:38px;padding:0;justify-content:center;font-size:16px;
  }

  /* ============================================================
     BRAND BANNER — same gradient as the user's dashboard cover
     ============================================================ */

  .ml-brand{
    position:relative;
    display:flex;align-items:center;gap:12px;
    padding:18px 16px 20px;
    min-height:88px;
    height: auto; /* Forces the box to grow with the text */
    box-sizing: border-box;
    flex-shrink:0;
    overflow:hidden;
    background: var(--user-theme, linear-gradient(135deg,#0c4a6e,#1e3a8a));
  }
  .ml-brand-shade{
    position:absolute;inset:0;
    background:
      radial-gradient(circle at 100% 0%, rgba(255,255,255,.22), transparent 55%),
      linear-gradient(180deg, rgba(0,0,0,0) 30%, rgba(0,0,0,.32) 100%);
    pointer-events:none;
  }
  .ml-brand-crest{
    position:relative;z-index:2;
    width: 42px; 
    height: 48px; /* Taller to fit the shield logo */
    border-radius: 10px; /* Smoother corners */
    background: #fff;
    padding: 5px; /* More breathing room */
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    box-shadow: 0 4px 12px rgba(0,0,0,.28);
  }
  .ml-brand-img{
    width:100%;height:100%;border-radius:6px;
    object-fit:contain;
  }
  .ml-brand-text{
    flex:1;
    min-width:0;
    position:relative;
    z-index:2;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .ml-brand-text h3{
    font-size:12px;font-weight:800;line-height:1.3;letter-spacing:.06em;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#fff;
    text-shadow: 0 1px 3px rgba(0,0,0,.35);
  }
  .ml-brand-text p{
    color:rgba(255,255,255,.78);font-size:11px;font-weight:600;
    margin-top:3px;letter-spacing:.04em;
    white-space: nowrap;
    line-height: 1.2;
  }
  .ml-sidebar.is-rail .ml-brand{
    justify-content:center;
    padding:16px 6px 18px;
    min-height:88px;
  }
  .ml-sidebar.is-rail .ml-brand-crest{
    width:36px;height:36px;
  }

  /* ============================================================
     GREETING + LIVE STRIP
     ============================================================ */

  .ml-greeting{
    padding:14px 16px 4px;
    flex-shrink:0;
  }
  .ml-greeting-name{
    display:flex;align-items:center;gap:6px;
    font-size:13.5px;font-weight:700;color:#0f172a;
    letter-spacing:-.1px;line-height:1.25;
  }
  .ml-greeting-name .ml-wave{
    color:#eab308;
    animation: ml-wave-anim 2.4s ease-in-out infinite;
    transform-origin: 70% 70%;
  }
  @keyframes ml-wave-anim{
    0%, 60%, 100% { transform: rotate(0deg); }
    10% { transform: rotate(14deg); }
    20% { transform: rotate(-8deg); }
    30% { transform: rotate(14deg); }
    40% { transform: rotate(-4deg); }
    50% { transform: rotate(10deg); }
  }
  .ml-greeting-date{
    margin-top:3px;
    font-size:10.5px;color:#94a3b8;font-weight:600;
    letter-spacing:.02em;text-transform:uppercase;
  }

  .ml-live-strip{
    display:flex;flex-direction:column;gap:4px;
    padding:10px 10px 4px;
    flex-shrink:0;
  }
  .ml-live-item{
    display:flex;align-items:center;gap:10px;
    padding:8px 10px;
    border-radius:10px;
    background:#f8fafc;
    border:1px solid #eef2f6;
    text-align:left;
    cursor:pointer;
    transition: background .15s ease, border-color .15s ease, transform .15s ease;
    width:100%;
    font-family:inherit;
  }
  .ml-live-item:hover{
    background:#f1f5f9;
    border-color:#e2e8f0;
    transform:translateX(2px);
  }
  .ml-live-item.ml-live-muted{
    cursor:default;
    opacity:.7;
  }
  .ml-live-item.ml-live-muted:hover{ transform:none; }

  .ml-live-icon{
    width:26px;height:26px;border-radius:7px;
    display:grid;place-items:center;
    flex-shrink:0;
  }
  .ml-live-text{
    flex:1;min-width:0;display:flex;flex-direction:column;gap:1px;
  }
  .ml-live-text b{
    font-size:11.5px;font-weight:700;color:#0f172a;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
    line-height:1.3;
  }
  .ml-live-text small{
    font-size:10px;color:#94a3b8;font-weight:500;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  }

  /* ============================================================
     USER BADGE
     ============================================================ */

  .ml-user-badge{
    display:flex;align-items:center;gap:11px;
    margin:6px 10px 8px;
    padding:10px 12px;
    background:#f8fafc;
    border:1px solid #e8edf3;
    border-radius:12px;
  }
  .ml-user-avatar{
    width:38px;height:38px;border-radius:50%;object-fit:cover;flex-shrink:0;
    box-shadow: 0 0 0 2px #fff, 0 0 0 3px #e2e8f0;
  }
  .ml-user-fallback{
    width:38px;height:38px;border-radius:50%;
    display:flex;align-items:center;justify-content:center;
    font-size:15px;font-weight:700;color:#fff;flex-shrink:0;
    box-shadow: 0 0 0 2px #fff, 0 0 0 3px #e2e8f0;
  }
  .ml-user-info{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
  .ml-user-name{
    display:block;font-size:13px;font-weight:700;color:#0f172a;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
    line-height:1.2;
  }
  .ml-user-role{
    display:block;color:#94a3b8;font-size:10px;font-weight:600;
    text-transform:uppercase;letter-spacing:.5px;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  }
  .ml-user-jumuia{
    display:block;color:#64748b;font-size:10px;font-weight:500;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
    margin-top:1px;
  }

  /* ============================================================
     ROLE SWITCH
     ============================================================ */

  .ml-role-switch{padding:0 10px 10px}
  .ml-role-select{
    width:100%;padding:8px 10px;
    border-radius:8px;border:1px solid #e2e8f0;background:#fff;
    font-size:12px;font-weight:600;color:#0f172a;cursor:pointer;outline:none;
    transition: border-color .15s ease;
  }
  .ml-role-select:hover{border-color:#cbd5e1}
  .ml-role-btn{
    width:100%;padding:9px 12px;
    background:#0f172a;color:#fff;border:none;border-radius:8px;
    font-size:12px;font-weight:700;cursor:pointer;
    transition: background .15s ease, transform .15s ease;
  }
  .ml-role-btn:hover{background:#1e293b;transform:translateY(-1px)}
  .ml-role-btn:active{transform:translateY(0)}
  .ml-role-btn:disabled{
    background:#334155;
    cursor:wait;
    transform:none;
    display:inline-flex;align-items:center;justify-content:center;gap:8px;
  }

  .ml-role-wrap{position:relative}
  .ml-role-wrap .ml-role-select{padding-right:28px}
  .ml-role-wrap .ml-role-spinner{
    position:absolute;right:10px;top:50%;
    margin-top:-7px;
  }

  .ml-role-spinner{
    display:inline-block;
    width:14px;height:14px;
    border:2px solid #cbd5e1;
    border-top-color:#0f172a;
    border-radius:50%;
    animation:ml-role-spin .7s linear infinite;
    flex-shrink:0;
  }
  .ml-role-spinner.light{
    border-color:rgba(255,255,255,.35);
    border-top-color:#fff;
  }

  @keyframes ml-role-spin{
    to { transform: rotate(360deg); }
  }

  /* ============================================================
     NAV — with tinted sections
     ============================================================ */

  .ml-nav-scroll{
    flex:1;overflow-y:auto;padding:4px 10px 8px;
    transition:box-shadow .3s;
  }
  .ml-nav-scroll.has-shadow{box-shadow:inset 0 8px 10px -8px rgba(0,0,0,.04)}
  .ml-nav-scroll::-webkit-scrollbar{width:6px}
  .ml-nav-scroll::-webkit-scrollbar-thumb{background:#e2e8f0;border-radius:10px}
  .ml-nav-scroll::-webkit-scrollbar-thumb:hover{background:#cbd5e1}

  .ml-nav{display:flex;flex-direction:column;gap:2px;padding-bottom:8px}
  .ml-nav-section{display:flex;flex-direction:column;gap:1px;margin-bottom:14px}

  .ml-nav-label{
    display:flex;align-items:center;gap:8px;
    font-size:9.5px;font-weight:800;
    color:#94a3b8;
    text-transform:uppercase;letter-spacing:.1em;
    padding:8px 12px 6px;user-select:none;
  }
  .ml-nav-label-bar{
    width:14px;height:3px;border-radius:2px;
    background:#cbd5e1;
    flex-shrink:0;
  }

  .ml-nav-divider{height:1px;background:#f1f5f9;margin:6px 6px 8px}

  .ml-nav-row{
    display:flex;align-items:center;gap:12px;
    padding:9px 12px;border-radius:8px;
    font-size:13px;font-weight:500;
    color:#475569;text-decoration:none;
    position:relative;cursor:pointer;
    transition:background .15s ease,color .15s ease;
  }
  .ml-nav-row:hover{
    background:#f1f5f9;
    color:#0f172a;
  }
  .ml-nav-row:hover .ml-nav-icon{ color:#0f172a; }

  .ml-nav-row.is-active{
    background:#eef2f7;
    color:#0f172a;
    font-weight: 700;
  }
  .ml-nav-row.is-active::before{
    content:"";position:absolute;left:-10px;top:8px;bottom:8px;
    width:3px;border-radius:0 3px 3px 0;
    background:#0f172a;
  }
  .ml-nav-row.is-active .ml-nav-icon{ color:#0f172a; }

  .ml-sidebar.is-rail .ml-nav-row{justify-content:center;padding:11px 0}
  .ml-sidebar.is-rail .ml-nav-row.is-active::before{left:-10px;top:10px;bottom:10px}

  .ml-nav-icon{
    display:flex;align-items:center;justify-content:center;
    width:18px;height:18px;font-size:17px;flex-shrink:0;color:inherit;
    transition: color .15s ease;
  }
  .ml-nav-text{
    flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  }

  /* ============================================================
     FOOTER
     ============================================================ */

  .ml-footer{padding:10px 10px 14px;flex-shrink:0}
  .ml-footer-divider{height:1px;background:#f1f5f9;margin:0 0 10px}

  .ml-footer-meta{
    display:flex;justify-content:space-between;align-items:center;
    padding:0 12px 10px;
    font-size:10px;color:#94a3b8;font-weight:600;
  }
  .ml-footer-meta small{font-size:9.5px;color:#cbd5e1;font-weight:700}

  .ml-logout{
    width:100%;padding:9px 12px;border-radius:8px;
    border:1px solid #e2e8f0;background:#fff;color:#475569;
    font-size:13px;font-weight:600;cursor:pointer;
    display:flex;align-items:center;justify-content:center;gap:8px;
    transition:all .15s ease;
  }
  .ml-logout:hover{background:#fef2f2;color:#dc2626;border-color:#fecaca}

  .ml-sidebar.is-rail{background:linear-gradient(180deg,#ffffff 0%,#f8fafc 100%)}
  .ml-sidebar.is-rail .ml-footer{padding:6px 8px 12px}
  .ml-sidebar.is-rail .ml-footer-divider{margin:0 6px 8px}
  .ml-sidebar.is-rail .ml-logout{
    width:100%;height:40px;padding:0;
    border-radius:8px;border:1px solid transparent;
    background:transparent;color:#737373;
    font-size:17px;justify-content:center;
  }
  .ml-sidebar.is-rail .ml-logout:hover{
    background:#f1f5f9;color:#0f172a;
  }

  /* ============================================================
     MAIN / HEADER
     ============================================================ */

  .ml-main{
    margin-left:var(--sidebar-w);
    height:100vh;display:flex;flex-direction:column;
    transition:margin-left .25s ease;
    background:#f8fafc;position:relative;z-index:1;
  }

  .ml-header{
    display:flex;align-items:center;justify-content:space-between;
    gap:12px;padding:10px 20px;
    background:#ffffff;border-bottom:1px solid #e2e8f0;
    position:sticky;top:0;z-index:30;flex-shrink:0;
    min-height:58px;
  }
  .ml-header-left{display:flex;align-items:center;gap:12px;min-width:0;flex:1}
  .ml-header-eyebrow{
    font-size:10.5px;font-weight:800;letter-spacing:.09em;
    text-transform:uppercase;color:#94a3b8;padding-right:10px;
    border-right:1px solid #e2e8f0;flex-shrink:0;
    max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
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

  .ml-collapse-btn:hover svg{
    transform: scale(1.15);
    transition: transform .18s ease;
  }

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
    width:7px;height:7px;border-radius:50%;background:#22c55e;
    box-shadow: 0 0 0 3px rgba(34,197,94,.15);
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
    box-shadow: 0 0 0 2px #22c55e;
    border:2px solid #fff;
  }
  .ml-user-avatar-ring img{width:100%;height:100%;object-fit:cover;display:block}
  .ml-avatar-fallback{
    width:100%;height:100%;
    display:grid;place-items:center;
    font-size:11px;font-weight:700;
  }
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

  .ml-content{
    flex:1;overflow-y:auto;overflow-x:hidden;background:#f8fafc;
    scrollbar-width:thin;scrollbar-color:#cbd5e1 transparent;
  }
  .ml-content::-webkit-scrollbar{width:6px;height:6px}
  .ml-content::-webkit-scrollbar-thumb{background:#cbd5e1;border-radius:10px}
  .ml-content::-webkit-scrollbar-thumb:hover{background:#94a3b8}

  .messenger-badge{
    position:absolute;top:-8px;right:-12px;
    background:#25D366;color:#fff;font-size:10px;font-weight:600;
    min-width:18px;height:18px;border-radius:20px;
    display:flex;align-items:center;justify-content:center;padding:0 5px;
    box-shadow:0 1px 2px rgba(0,0,0,.2);
  }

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
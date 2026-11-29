// frontend/src/layouts/AdminLayout.jsx
import { Outlet, NavLink, useNavigate, useLocation } from "react-router-dom";
import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import io from "socket.io-client";
import {
  FiMessageSquare, FiBell, FiUsers, FiCalendar,
  FiLogOut, FiMenu, FiX, FiChevronLeft, FiChevronRight,
} from "react-icons/fi";
import {
  FaYoutube, FaUser, FaComments, FaUserTie, FaImages,
  FaHandHoldingHeart, FaPrayingHands, FaFileAlt, FaShieldAlt,
  FaBookReader, FaUniversity, FaCogs, FaWhatsapp, FaMusic,
  FaPray, FaMailBulk, FaClock, FaAdversal, FaBirthdayCake,
  FaExclamationTriangle, FaRegistered, FaChartLine,
} from "react-icons/fa";
import logoImg from "../../assets/zuca-logo.png";
import BASE_URL from "../../api";
import badgeManager from "../../utils/badgeManager";

const SIDEBAR_FULL = 256;
const SIDEBAR_RAIL_DESKTOP = 56;
const SIDEBAR_RAIL_MOBILE = 46;
const TABLET_BREAK = 1024;
const MOBILE_BREAK = 768;

export default function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  const [viewport, setViewport] = useState(() => getViewport());
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    const w = window.innerWidth;
    if (w >= TABLET_BREAK) return false;
    const saved = localStorage.getItem("admin_sidebar_collapsed");
    return saved === "0" ? false : true;
  });

  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [user] = useState(() => {
    try { return JSON.parse(localStorage.getItem("user") || "{}"); } catch { return {}; }
  });
  const [onlineMembers, setOnlineMembers] = useState(0);
  const [sidebarShadow, setSidebarShadow] = useState(false);
  const [messengerUnreadCount, setMessengerUnreadCount] = useState(0);

  const notificationRef = useRef(null);
  const scrollContainerRef = useRef(null);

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
    localStorage.setItem("admin_sidebar_collapsed", collapsed ? "1" : "0");
  }, [collapsed]);

  useEffect(() => {
    setMenuOpen(false);
    setShowNotifications(false);
  }, [location.pathname]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const onScroll = () => setSidebarShadow(el.scrollTop > 5);
    el.addEventListener("scroll", onScroll);
    return () => el.removeEventListener("scroll", onScroll);
  }, [collapsed, viewport]);

  useEffect(() => {
    const handler = (e) => {
      if (notificationRef.current && !notificationRef.current.contains(e.target)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const fetchMessengerUnreadCount = useCallback(async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${BASE_URL}/api/messenger/unread/count`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMessengerUnreadCount(data.totalUnread || 0);
      }
    } catch (err) {
      console.error("Failed to fetch messenger unread count:", err);
    }
  }, []);

  useEffect(() => {
    const socket = io(BASE_URL);
    socket.on("connect", () => {
      const u = JSON.parse(localStorage.getItem("user") || "{}");
      if (u.id) socket.emit("join", u.id);
    });
    socket.on("new_notification", (notification) => {
      setNotifications((prev) => [notification, ...prev].slice(0, 20));
      if (badgeManager) badgeManager.increment();
    });
    socket.on("online_members", (data) => setOnlineMembers(data.count));
    socket.on("dm:new_message", () => fetchMessengerUnreadCount());
    return () => socket.disconnect();
  }, [fetchMessengerUnreadCount]);

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const token = localStorage.getItem("token");
        const u = JSON.parse(localStorage.getItem("user") || "{}");
        if (!u.id) return;
        const res = await fetch(`${BASE_URL}/api/notifications/${u.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = await res.json();
        const unread = (Array.isArray(data) ? data : []).filter((n) => !n.read);
        setNotifications(
          unread.slice(0, 20).map((n) => ({
            id: n.id,
            type: n.type,
            title: n.title,
            message: n.message,
            icon: iconForType(n.type),
            read: n.read || false,
            createdAt: n.createdAt,
          }))
        );
        if (badgeManager) badgeManager.updateBadgeCount(unread.length);
      } catch (err) {
        console.error("Failed to fetch notifications:", err);
      }
    };
    fetchNotifications();
    fetchMessengerUnreadCount();
  }, [fetchMessengerUnreadCount]);

  const iconForType = (type) => {
    const map = {
      announcement: <FiBell />,
      pledge_approved: <FaHandHoldingHeart />,
      payment_added: <FaUniversity />,
      new_pledge: <FaHandHoldingHeart />,
      program: <FaPrayingHands />,
      message: <FaComments />,
      media_comment: <FaComments />,
      contribution: <FaHandHoldingHeart />,
      pledge_message: <FaComments />,
      executive_appointment: <FaUserTie />,
      executive_removed: <FaUserTie />,
    };
    return map[type] || <FiBell />;
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate("/login");
  };

  const openAI = () => {
    window.dispatchEvent(
      new CustomEvent("openAdminAI", { detail: { fullPage: true } })
    );
  };

  const markAllAsRead = async () => {
    try {
      const token = localStorage.getItem("token");
      const u = JSON.parse(localStorage.getItem("user") || "{}");
      if (!u.id) return;
      const res = await fetch(`${BASE_URL}/api/notifications/${u.id}/read-all`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });
      if (res.ok) {
        setNotifications([]);
        if (badgeManager) badgeManager.updateBadgeCount(0);
      }
    } catch (err) {
      console.error("Failed to mark notifications as read:", err);
    }
  };

  const markAsRead = async (id) => {
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${BASE_URL}/api/notifications/${id}/read`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });
      if (res.ok) {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
        if (badgeManager) badgeManager.decrement();
      }
    } catch (err) {
      console.error("Failed to mark notification as read:", err);
    }
  };

  const navSections = [
    {
      label: "Mains",
      items: [
        { label: "Home View", path: "", icon: <FaShieldAlt />, end: true },
        { label: "Attendance", path: "attendance", icon: <FiUsers /> },
        { label: "Registration", path: "semesters", icon: <FaRegistered /> },
        { label: "Feedback Management", path: "feedback", icon: <FaComments /> },
        { label: "Announcements", path: "announcements", icon: <FiBell /> },
      ],
    },
    {
      label: "WhatsApp",
      items: [
        { label: "WhatsApp Bot", path: "whatsapp", icon: <FaWhatsapp color="green" /> },
        { label: "WhatsApp Chat", path: "whatsapp-chat", icon: <FaWhatsapp color="green" /> },
      ],
    },
    {
      label: "Members",
      items: [
        { label: "Members", path: "users", icon: <FiUsers /> },
        { label: "All Jumuias", path: "jumuia-management", icon: <FaPrayingHands /> },
        { label: "Executive Team", path: "executive", icon: <FaUserTie /> },
        { label: "Role Management", path: "roles", icon: <FaUserTie /> },
      ],
    },
    {
      label: "Resources",
      items: [
        { label: "Mass Programs", path: "songs", icon: <FaFileAlt /> },
        { label: "Hymn Book", path: "hymns", icon: <FaMusic /> },
        { label: "Prayer Settings", path: "prayers", icon: <FaPray /> },
        { label: "Semester Schedule", path: "schedules", icon: <FiCalendar /> },
        { label: "Minutes Section", path: "minutes", icon: <FaFileAlt /> },
      ],
    },
    {
      label: "Tools",
      items: [
        { label: "Birthdays", path: "/admin/birthday", icon: <FaBirthdayCake /> },
        { label: "Header Notices", path: "/admin/ticker", icon: <FaExclamationTriangle /> },
        { label: "Countdown Settings", path: "/admin/countdown-settings", icon: <FaClock /> },
        { label: "System Monitor", path: "/admin/health-centre", icon: <FaShieldAlt /> },
        { label: "Adverts", path: "/admin/advertisements", icon: <FaAdversal /> },
      ],
    },
    {
      label: "Finance",
      items: [
        { label: "Treasury Report", path: "/treasurer/reports", icon: <FaChartLine /> },
        { label: "Contributions", path: "contributions", icon: <FaHandHoldingHeart /> },
        { label: "Bank Payments", path: "bank-payments", icon: <FaUniversity /> },
      ],
    },
    {
      label: "Media",
      items: [
        { label: "Gallery", path: "media", icon: <FaImages /> },
        { label: "YouTube Analytics", path: "analytics", icon: <FaYoutube /> },
        { label: "Messenger", path: "messenger", icon: <FaComments />, badge: messengerUnreadCount },
      ],
    },
    {
      label: "System",
      items: [
        { label: "Email Dashboard", path: "email", icon: <FaMailBulk /> },
        { label: "Email Settings", path: "email-settings", icon: <FaCogs /> },
        { label: "Admin Manual", path: "security", icon: <FaBookReader /> },
      ],
    },
  ];

  const isMobile = viewport === "mobile";
  const isDesktopRail = collapsed && !isMobile;
  const isMobileRail = isMobile && !menuOpen;

  const sidebarWidth = isMobile
    ? (menuOpen ? SIDEBAR_FULL : SIDEBAR_RAIL_MOBILE)
    : (isDesktopRail ? SIDEBAR_RAIL_DESKTOP : SIDEBAR_FULL);

  const mainOffset = isMobile
    ? SIDEBAR_RAIL_MOBILE
    : sidebarWidth;

  const renderAsRail = isDesktopRail || isMobileRail;

  return (
    <div className="al-root" style={{ "--sidebar-w": `${mainOffset}px` }}>
      <AnimatePresence>
        {isMobile && menuOpen && (
          <motion.div
            className="al-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMenuOpen(false)}
          />
        )}
      </AnimatePresence>

      <motion.aside
        className={`al-sidebar ${isDesktopRail ? "is-rail" : ""} ${isMobile ? "is-mobile" : ""} ${isMobile ? (menuOpen ? "is-open" : "is-closed") : ""}`}
        initial={false}
        animate={{ x: 0, width: sidebarWidth }}
        transition={{ type: "spring", damping: 26, stiffness: 220 }}
      >
        <div className="al-brand">
          <img src={logoImg} alt="ZUCA" className="al-brand-img" />
          {!renderAsRail && (
            <div className="al-brand-text">
              <h3>ZETECH UNIVERSITY</h3>
              <p>Catholic Action</p>
            </div>
          )}
        </div>

        <div
          ref={scrollContainerRef}
          className={`al-nav-scroll ${sidebarShadow ? "has-shadow" : ""}`}
        >
          <nav className="al-nav">
            {navSections.map((section) => (
              <div key={section.label} className="al-nav-section">
                {!renderAsRail && (
                  <div className="al-nav-label">{section.label}</div>
                )}
                {renderAsRail && <div className="al-nav-divider" />}
                {section.items.map((item) => (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.end}
                    title={renderAsRail ? item.label : undefined}
                    className={({ isActive }) =>
                      `al-nav-row ${isActive ? "is-active" : ""} ${renderAsRail ? "is-rail" : ""}`
                    }
                    onClick={() => isMobile && setMenuOpen(false)}
                  >
                    <span className="al-nav-icon">{item.icon}</span>
                    {!renderAsRail && (
                      <>
                        <span className="al-nav-text">{item.label}</span>
                        {item.badge > 0 && (
                          <span className="al-nav-badge">
                            {item.badge > 99 ? "99+" : item.badge}
                          </span>
                        )}
                      </>
                    )}
                    {renderAsRail && item.badge > 0 && (
                      <span className="al-nav-badge-rail">
                        {item.badge > 9 ? "9+" : item.badge}
                      </span>
                    )}
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>
        </div>

        <div className="al-footer">
          <div className="al-footer-divider" />
          <button
            className="al-logout"
            onClick={handleLogout}
            title={renderAsRail ? "Sign out" : undefined}
          >
            <FiLogOut />
            {!renderAsRail && <span>Sign Out</span>}
          </button>
        </div>
      </motion.aside>

      <main className="al-main">
        <header className="al-header">
          <div className="al-header-left">
            {isMobile ? (
              <button
                className="al-icon-btn"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="Toggle menu"
              >
                {menuOpen ? <FiX size={18} /> : <FiMenu size={18} />}
              </button>
            ) : (
              <button
                className="al-icon-btn"
                onClick={() => setCollapsed((v) => !v)}
                aria-label={isDesktopRail ? "Expand sidebar" : "Collapse sidebar"}
              >
                {isDesktopRail ? <FiChevronRight size={18} /> : <FiChevronLeft size={18} />}
              </button>
            )}
            <span className="al-title">
              ADMIN - {user?.fullName?.split(" ")[0] || "Admin"}
            </span>
          </div>

          <div className="al-header-right">
            <button
              className="al-member-btn"
              onClick={async (e) => {
                const btn = e.currentTarget;
                const originalHTML = btn.innerHTML;
                btn.innerHTML = `<span class="al-spin"></span><span class="al-btn-label">Switching...</span>`;
                btn.disabled = true;
                try {
                  const token = localStorage.getItem("token");
                  const res = await fetch(`${BASE_URL}/api/switch-role`, {
                    method: "POST",
                    headers: {
                      "Content-Type": "application/json",
                      Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({ targetRole: "member" }),
                  });
                  if (!res.ok) throw new Error("Failed");
                  const data = await res.json();
                  localStorage.setItem("token", data.token);
                  const stored = JSON.parse(localStorage.getItem("user") || "{}");
                  stored.role = "member";
                  localStorage.setItem("user", JSON.stringify(stored));
                  window.location.href = "/dashboard";
                } catch (err) {
                  btn.innerHTML = originalHTML;
                  btn.disabled = false;
                  alert("Failed to switch back");
                }
              }}
              title="Switch to member view"
            >
              <FaUser size={13} />
              <span className="al-btn-label">MEMBER</span>
            </button>

            <button className="al-ai-btn" onClick={openAI} title="AI Assistant">
              <FiMessageSquare size={15} />
              <span className="al-btn-label">AI</span>
            </button>

            <div className="al-online" title={`${onlineMembers} online`}>
              <span className="al-online-dot" />
              <span className="al-online-label">{onlineMembers} Online</span>
            </div>

            <div className="al-notif-wrap" ref={notificationRef}>
              <button
                className="al-icon-btn"
                onClick={() => setShowNotifications((v) => !v)}
                aria-label="Notifications"
              >
                <FiBell size={16} />
                {notifications.length > 0 && (
                  <span className="al-notif-badge">
                    {notifications.length > 99 ? "99+" : notifications.length}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {showNotifications && (
                  <motion.div
                    className="al-notif-panel"
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                  >
                    <div className="al-notif-head">
                      <h3>Notifications</h3>
                      {notifications.length > 0 && (
                        <button onClick={markAllAsRead}>Mark all read</button>
                      )}
                    </div>
                    <div className="al-notif-list">
                      {notifications.length === 0 ? (
                        <div className="al-notif-empty">No new notifications</div>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.id}
                            className="al-notif-item"
                            onClick={() => markAsRead(n.id)}
                          >
                            <div className="al-notif-icon">{n.icon}</div>
                            <div className="al-notif-body">
                              <div className="al-notif-title">{n.title}</div>
                              <div className="al-notif-msg">{n.message}</div>
                              <div className="al-notif-time">
                                {new Date(n.createdAt).toLocaleTimeString()}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="al-avatar-wrap">
              <img src={logoImg} alt="ZUCA" className="al-avatar" />
            </div>
          </div>
        </header>

        <div className="al-content">
          <Outlet />
        </div>
      </main>

      <style>{styles}</style>
    </div>
  );
}

function getViewport() {
  if (typeof window === "undefined") return "desktop";
  const w = window.innerWidth;
  if (w < MOBILE_BREAK) return "mobile";
  if (w < TABLET_BREAK) return "tablet";
  return "desktop";
}

const styles = `
  *{margin:0;padding:0;box-sizing:border-box}
  html,body,#root{height:100%;width:100%;overflow:hidden}
  body{
    font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;
    background:#fafafa;color:#0f0f0f;
    -webkit-font-smoothing:antialiased;
    -moz-osx-font-smoothing:grayscale;
  }

  .al-root{
    height:100vh;width:100vw;position:relative;overflow:hidden;
    background:#fafafa;
  }

  .al-backdrop{
    position:fixed;inset:0;background:rgba(15,15,15,.35);
    backdrop-filter:blur(2px);z-index:40;
  }

  .al-sidebar{
    position:fixed;top:0;left:0;height:100vh;
    background:#ffffff;border-right:1px solid #e5e5e5;
    display:flex;flex-direction:column;
    z-index:50;overflow:hidden;
    transition:width .25s ease;
  }

  .al-sidebar.is-mobile.is-closed{
    box-shadow: 2px 0 12px rgba(0,0,0,.06);
    border-right: 1px solid #e5e5e5;
  }
  .al-sidebar.is-mobile.is-open{
    box-shadow: 0 12px 40px rgba(0,0,0,.22);
    border-right: none;
  }

  .al-sidebar.is-mobile.is-closed .al-brand{
    justify-content: center;padding: 12px 4px;
  }
  .al-sidebar.is-mobile.is-closed .al-nav-scroll{
    padding: 6px 4px;
    overflow-x: hidden;
  }
  .al-sidebar.is-mobile.is-closed .al-nav-row{
    justify-content: center;
    padding: 10px 0;
  }
  .al-sidebar.is-mobile.is-closed .al-nav-icon{
    width: 18px;height: 18px;font-size: 17px;
  }
  .al-sidebar.is-mobile.is-closed .al-footer{
    padding: 10px 6px 14px;
  }
  .al-sidebar.is-mobile.is-closed .al-logout{
    height: 38px;
    font-size: 16px;
  }
  .al-sidebar.is-mobile.is-closed .al-nav-badge-rail{
    right: 4px;top: 3px;
    min-width: 12px;height: 12px;font-size: 8px;padding: 0 3px;
  }
  .al-sidebar.is-mobile{z-index:60}

  .al-brand{
    display:flex;align-items:center;gap:12px;
    padding:14px 16px;border-bottom:1px solid #f5f5f5;
    min-height:64px;flex-shrink:0;
  }
  .al-brand-img{width:38px;height:38px;border-radius:8px;flex-shrink:0;object-fit:cover}
  .al-brand-text{flex:1;min-width:0}
  .al-brand-text h3{
    color:#0f0f0f;font-size:12px;font-weight:700;
    line-height:1.3;letter-spacing:.4px;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  }
  .al-brand-text p{color:#a3a3a3;font-size:11px;font-weight:500;margin-top:2px}
  .al-sidebar.is-rail .al-brand{justify-content:center;padding:14px 8px}

  .al-nav-scroll{
    flex:1;overflow-y:auto;padding:8px 10px 8px;
    transition:box-shadow .3s;
  }
  .al-nav-scroll.has-shadow{box-shadow:inset 0 8px 10px -8px rgba(0,0,0,.04)}
  .al-nav-scroll::-webkit-scrollbar{width:6px}
  .al-nav-scroll::-webkit-scrollbar-thumb{background:#e5e5e5;border-radius:10px}
  .al-nav-scroll::-webkit-scrollbar-thumb:hover{background:#d4d4d4}

  .al-nav{display:flex;flex-direction:column;gap:2px;padding-bottom:8px}
  .al-nav-section{display:flex;flex-direction:column;gap:1px;margin-bottom:14px}

  .al-nav-label{
    font-size:10px;font-weight:700;color:#a3a3a3;
    text-transform:uppercase;letter-spacing:.08em;
    padding:6px 12px;user-select:none;
  }
  .al-nav-divider{height:1px;background:#f5f5f5;margin:6px 8px 8px}

  .al-nav-row{
    display:flex;align-items:center;gap:12px;
    padding:9px 12px;border-radius:8px;
    font-size:13.5px;font-weight:500;
    color:#525252;text-decoration:none;
    position:relative;cursor:pointer;
    transition:background .15s ease,color .15s ease;
  }
  .al-nav-row:hover{background:#f5f5f5;color:#0f0f0f}
  .al-nav-row.is-active{background:#f5f5f5;color:#0f0f0f;font-weight:600}
  .al-nav-row.is-active::before{
    content:"";position:absolute;left:-10px;top:8px;bottom:8px;
    width:3px;border-radius:0 3px 3px 0;background:#0f0f0f;
  }
  .al-sidebar.is-rail .al-nav-row{justify-content:center;padding:11px 0;position:relative}
  .al-sidebar.is-rail .al-nav-row.is-active::before{left:-10px;top:10px;bottom:10px}

  .al-nav-icon{
    display:flex;align-items:center;justify-content:center;
    width:18px;height:18px;font-size:17px;flex-shrink:0;color:inherit;
  }
  .al-nav-text{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .al-nav-badge{
    margin-left:auto;background:#0f0f0f;color:#fff;
    font-size:10px;font-weight:700;padding:2px 6px;border-radius:10px;
    min-width:18px;text-align:center;line-height:1.3;
  }
  .al-nav-badge-rail{
    position:absolute;top:4px;right:8px;
    min-width:14px;height:14px;padding:0 4px;
    background:#0f0f0f;color:#fff;font-size:9px;font-weight:700;
    border-radius:99px;display:flex;align-items:center;justify-content:center;
  }

  .al-footer{padding:10px 10px 14px;flex-shrink:0}
  .al-footer-divider{height:1px;background:#f5f5f5;margin:0 0 10px}
  .al-sidebar.is-rail .al-footer{padding:6px 8px 12px}
  .al-sidebar.is-rail .al-footer-divider{margin:0 6px 8px}

  .al-logout{
    width:100%;padding:9px 12px;border-radius:8px;
    border:1px solid #e5e5e5;background:#fff;color:#525252;
    font-size:13px;font-weight:600;cursor:pointer;
    display:flex;align-items:center;justify-content:center;gap:8px;
    transition:all .15s ease;
  }
  .al-logout:hover{background:#f5f5f5;color:#0f0f0f;border-color:#d4d4d4}

  .al-sidebar.is-rail .al-logout{
    width:100%;height:40px;padding:0;margin:0;
    border-radius:8px;border:1px solid transparent;
    background:transparent;color:#737373;
    font-size:17px;justify-content:center;
  }
  .al-sidebar.is-rail .al-logout:hover{background:#f5f5f5;color:#0f0f0f}

  .al-main{
    margin-left:var(--sidebar-w);
    height:100vh;display:flex;flex-direction:column;
    transition:margin-left .25s ease;
    background:#fafafa;position:relative;z-index:1;
  }

  .al-header{
    display:flex;align-items:center;justify-content:space-between;
    gap:12px;padding:10px 20px;
    background:#ffffff;border-bottom:1px solid #e5e5e5;
    position:sticky;top:0;z-index:30;flex-shrink:0;
    min-height:58px;
  }
  .al-header-left{display:flex;align-items:center;gap:12px;min-width:0;flex:1}
  .al-title{
    font-size:15px;font-weight:600;color:#0f0f0f;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  }
  .al-icon-btn{
    position:relative;flex-shrink:0;
    display:inline-flex;align-items:center;justify-content:center;
    width:36px;height:36px;
    border:1px solid #e5e5e5;background:#fff;color:#525252;
    border-radius:8px;cursor:pointer;transition:all .15s ease;
  }
  .al-icon-btn:hover{background:#f5f5f5;color:#0f0f0f}

  .al-header-right{display:flex;align-items:center;gap:8px;flex-shrink:0}

  .al-member-btn,.al-ai-btn{
    display:inline-flex;align-items:center;gap:6px;
    padding:7px 11px;border-radius:8px;
    font-size:12px;font-weight:600;cursor:pointer;
    transition:all .15s ease;white-space:nowrap;
    border:1px solid transparent;
  }
  .al-member-btn{background:#fff;color:#0f0f0f;border-color:#d4d4d4}
  .al-member-btn:hover{background:#f5f5f5}
  .al-member-btn:disabled{opacity:.7;cursor:wait}
  .al-ai-btn{background:#0f0f0f;color:#fff;border-color:#0f0f0f}
  .al-ai-btn:hover{background:#262626}
  .al-spin{
    display:inline-block;width:12px;height:12px;border-radius:50%;
    border:2px solid rgba(0,0,0,.15);border-top-color:#0f0f0f;
    animation:al-spin .6s linear infinite;
  }
  @keyframes al-spin{to{transform:rotate(360deg)}}

  .al-online{
    display:flex;align-items:center;gap:6px;
    padding:5px 10px;border-radius:99px;
    background:#fafafa;border:1px solid #e5e5e5;
    font-size:12px;font-weight:500;color:#525252;
    white-space:nowrap;flex-shrink:0;
  }
  .al-online-dot{
    width:7px;height:7px;border-radius:50%;background:#00c853;
    box-shadow:0 0 0 0 rgba(0,200,83,.5);animation:al-pulse 2s infinite;
  }
  @keyframes al-pulse{
    0%,100%{box-shadow:0 0 0 0 rgba(0,200,83,.5)}
    50%{box-shadow:0 0 0 6px rgba(0,200,83,0)}
  }

  .al-notif-wrap{position:relative;flex-shrink:0}
  .al-notif-badge{
    position:absolute;top:-5px;right:-5px;
    background:#0f0f0f;color:#fff;font-size:9px;font-weight:700;
    min-width:16px;height:16px;padding:0 4px;border-radius:99px;
    display:flex;align-items:center;justify-content:center;
    border:2px solid #fff;
  }
  .al-notif-panel{
    position:absolute;top:44px;right:0;
    width:360px;max-width:calc(100vw - 24px);
    background:#fff;border:1px solid #e5e5e5;border-radius:12px;
    box-shadow:0 10px 25px -5px rgba(15,15,15,.12),0 8px 10px -6px rgba(15,15,15,.06);
    z-index:100;overflow:hidden;
  }
  .al-notif-head{
    display:flex;justify-content:space-between;align-items:center;
    padding:12px 16px;border-bottom:1px solid #f5f5f5;
  }
  .al-notif-head h3{font-size:13px;font-weight:600}
  .al-notif-head button{
    background:none;border:none;color:#525252;font-size:11px;
    font-weight:600;cursor:pointer;
  }
  .al-notif-head button:hover{color:#0f0f0f}
  .al-notif-list{max-height:400px;overflow-y:auto}
  .al-notif-empty{padding:32px;text-align:center;color:#a3a3a3;font-size:13px}
  .al-notif-item{
    display:flex;gap:12px;padding:12px 16px;
    border-bottom:1px solid #f5f5f5;cursor:pointer;
    transition:background .12s ease;
  }
  .al-notif-item:hover{background:#fafafa}
  .al-notif-item:last-child{border-bottom:none}
  .al-notif-icon{
    width:32px;height:32px;border-radius:8px;background:#f5f5f5;
    display:flex;align-items:center;justify-content:center;
    flex-shrink:0;color:#525252;
  }
  .al-notif-body{flex:1;min-width:0}
  .al-notif-title{font-size:13px;font-weight:600;color:#0f0f0f}
  .al-notif-msg{
    font-size:12px;color:#737373;
    overflow:hidden;text-overflow:ellipsis;
    display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;
  }
  .al-notif-time{font-size:10px;color:#a3a3a3;margin-top:4px}

  .al-avatar-wrap{flex-shrink:0}
  .al-avatar{
    width:34px;height:34px;border-radius:8px;
    border:1px solid #e5e5e5;object-fit:cover;background:#fafafa;
  }

  .al-content{
    flex:1;overflow-y:auto;overflow-x:hidden;
    background:#fafafa;padding:0;
  }
  .al-content::-webkit-scrollbar{width:8px}
  .al-content::-webkit-scrollbar-thumb{background:#d4d4d4;border-radius:10px}
  .al-content::-webkit-scrollbar-thumb:hover{background:#a3a3a3}

  @media (max-width:1024px){
    .al-title{font-size:14px}
    .al-online{padding:5px 8px}
    .al-online-label{display:none}
  }
  @media (max-width:768px){
    .al-header{padding:8px 12px;min-height:54px}
    .al-header-right{gap:6px}
    .al-btn-label{display:none}
    .al-member-btn,.al-ai-btn{padding:7px}
    .al-online{padding:6px}
    .al-online-label{display:none}
    .al-title{font-size:13.5px}
    .al-notif-panel{width:320px;right:-8px}
    .al-avatar{width:30px;height:30px}
  }
  @media (max-width:420px){
    .al-header{padding:8px 10px;gap:8px}
    .al-title{font-size:12.5px;max-width:110px}
    .al-notif-panel{width:calc(100vw - 16px);right:-6px}
  }
`;


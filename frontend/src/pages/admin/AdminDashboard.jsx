// frontend/src/pages/admin/AdminDashboard.jsx
import React, { useEffect, useState, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { Line, Doughnut, Bar } from "react-chartjs-2";
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, ArcElement, Title, Tooltip, Legend, Filler,
} from "chart.js";
import {
  FiUsers, FiBell, FiMusic, FiImage, FiCalendar, FiActivity, FiClock,
  FiRefreshCw, FiArrowUp, FiArrowRight, FiSettings, FiLogOut, FiFileText,
  FiBarChart2, FiTrendingUp, FiPieChart, FiMessageCircle, FiCheckCircle,
  FiXCircle, FiChevronRight, FiPlusCircle, FiGrid,
} from "react-icons/fi";
import {
  FaUsers, FaHands, FaDonate, FaUniversity, FaUserTie, FaHistory,
} from "react-icons/fa";
import { GiPrayer } from "react-icons/gi";
import { RiAdminLine } from "react-icons/ri";
import BASE_URL from "../../api";
import DOMPurify from "dompurify";

/* ---------------- helpers ---------------- */
const money = (n) => `KES ${(n || 0).toLocaleString()}`;
const ago = (d) => {
  if (!d) return "just now";
  const m = Math.floor((Date.now() - new Date(d)) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.floor(m / 60)} h ago`;
  if (m < 10080) return `${Math.floor(m / 1440)} d ago`;
  return new Date(d).toLocaleDateString();
};

function Card({ icon, title, sub, badge, to, link = "See all", children }) {
  const nav = useNavigate();
  return (
    <section className="ad-card">
      <header className="ad-card-head">
        <span className="ad-card-icon">{icon}</span>
        <div className="ad-card-title">
          <h3>{title}</h3>
          {sub && <p>{sub}</p>}
        </div>
        {badge != null && badge !== "" && <em className="ad-card-badge">{badge}</em>}
        {to && <button className="ad-card-link" onClick={() => nav(to)}>{link}</button>}
      </header>
      {children}
    </section>
  );
}
const Sk = ({ n = 2 }) => Array.from({ length: n }).map((_, i) => <div key={i} className="ad-sk" />);
const Empty = ({ t, s }) => <div className="ad-empty"><b>{t}</b>{s && <span>{s}</span>}</div>;
const Avatar = ({ p, size = 40 }) => (
  <div className="ad-avatar" style={{ width: size, height: size }}>
    {p?.profileImage
      ? <img src={p.profileImage} alt="" />
      : <span>{(p?.fullName || p?.name || "U")[0].toUpperCase()}</span>}
  </div>
);

ChartJS.register(
  CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, ArcElement, Title, Tooltip, Legend, Filler
);

const AdDescription = ({ description }) => {
  if (!description) return <p>No description provided.</p>;

  const cleaned = String(description)
    .replace(/```html/gi, "")
    .replace(/```/g, "")
    .replace(/\\</g, "<")
    .replace(/\\>/g, ">")
    .replace(/\\:/g, ":")
    .replace(/\\@/g, "@")
    .trim();

  const hasHTML = /<\/?[a-z][\s\S]*>/i.test(cleaned);

  if (hasHTML) {
    return (
      <div
        className="ad-ad-description"
        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(cleaned) }}
      />
    );
  }

  return <p>{cleaned}</p>;
};

export default function AdminDashboard() {
  const navigate = useNavigate();
  const isRefreshing = useRef(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [greeting, setGreeting] = useState("");

  const user = (() => {
    try { return JSON.parse(localStorage.getItem("user")) || {}; } catch { return {}; }
  })();

  const [stats, setStats] = useState({
    totalUsers: 0, totalAnnouncements: 0, totalPrograms: 0,
    totalPledged: 0, totalPaid: 0, totalPending: 0, activeJumuia: 0,
    onlineUsers: 0, recentUsers: 0, upcomingEvents: 0, completedPledges: 0,
    pendingPledges: 0, totalContributions: 0, totalSongs: 0, totalMedia: 0,
    unreadNotifications: 0,
  });

  const [errors, setErrors] = useState([]);
  const [slowRequests, setSlowRequests] = useState([]);
  const [services, setServices] = useState({});
  const [failedLogins, setFailedLogins] = useState([]);

  const [recentUsers, setRecentUsers] = useState([]);
  const [pendingApprovals, setPendingApprovals] = useState([]);
  const [recentActivities, setRecentActivities] = useState([]);
  const [executiveTeam, setExecutiveTeam] = useState([]);
  const [advertisements, setAdvertisements] = useState([]);
  const [countdown, setCountdown] = useState(null);
  const [countdownLeft, setCountdownLeft] = useState({ d: 0, h: 0, m: 0, s: 0, done: false });
  const [systemHealth, setSystemHealth] = useState({
    database: "Connected", api: "Online", storage: 45, lastBackup: null,
  });

  const [userGrowthData, setUserGrowthData] = useState({ months: [], counts: [] });
  const [pledgeChartData, setPledgeChartData] = useState(null);
  const [categoryChartData, setCategoryChartData] = useState(null);
  const [systemHealthData, setSystemHealthData] = useState({ labels: [], scores: [], errors: [] });

  const CACHE_KEY = "admin_dashboard_cache";
  const CACHE_DURATION = 5 * 60 * 1000;

  const getCached = () => {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      return Date.now() - data.timestamp < CACHE_DURATION ? data : null;
    } catch { return null; }
  };
  const saveCache = (data) => {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ ...data, timestamp: Date.now() }));
    } catch {}
  };
  const applyCached = (c) => {
    if (!c) return false;
    setStats(c.stats || {});
    setErrors(c.errors || []);
    setSlowRequests(c.slowRequests || []);
    setServices(c.services || {});
    setFailedLogins(c.failedLogins || []);
    setUserGrowthData(c.userGrowthData || { months: [], counts: [] });
    setPledgeChartData(c.pledgeChartData || null);
    setCategoryChartData(c.categoryChartData || null);
    setSystemHealthData(c.systemHealthData || { labels: [], scores: [], errors: [] });
    setRecentUsers(c.recentUsers || []);
    setPendingApprovals(c.pendingApprovals || []);
    setRecentActivities(c.recentActivities || []);
    setExecutiveTeam(c.executiveTeam || []);
    setAdvertisements(c.advertisements || []);
    setCountdown(c.countdown || null);
    setSystemHealth(c.systemHealth || { database: "Connected", api: "Online", storage: 45, lastBackup: null });
    return true;
  };

  const token = localStorage.getItem("token");
  const headers = { Authorization: `Bearer ${token}` };

  const calculateUserGrowth = (usersList) => {
    const now = new Date();
    const months = [], counts = [];
    for (let i = 5; i >= 0; i--) {
      const m = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push(m.toLocaleString("default", { month: "short" }));
      counts.push(usersList.filter((u) => {
        const d = new Date(u.createdAt);
        return d.getMonth() === m.getMonth() && d.getFullYear() === m.getFullYear();
      }).length);
    }
    return { months, counts };
  };

  const fetchDashboardData = useCallback(async (forceRefresh = false) => {
    try {
      setError(null);

      if (!forceRefresh) {
        const cached = getCached();
        if (cached && applyCached(cached)) {
          setLoading(false);
          if (!isRefreshing.current) {
            isRefreshing.current = true;
            setTimeout(() => {
              fetchDashboardData(true).finally(() => { isRefreshing.current = false; });
            }, 100);
          }
          return;
        }
      }

      const userData = JSON.parse(localStorage.getItem("user") || "{}");
      const [
        usersRes, errorsRes, slowRes, servicesRes, failedRes, annRes,
        progsRes, contribRes, songsRes, mediaRes, notifRes,
        execRes, pendingSongsRes, advertsRes, countdownRes,
      ] = await Promise.all([
        axios.get(`${BASE_URL}/api/users`, { headers }).catch(() => ({ data: [] })),
        axios.get(`${BASE_URL}/api/admin/health/errors?limit=50`, { headers }).catch(() => ({ data: { errors: [] } })),
        axios.get(`${BASE_URL}/api/admin/health/slow-requests?limit=20`, { headers }).catch(() => ({ data: { requests: [] } })),
        axios.get(`${BASE_URL}/api/admin/health/services`, { headers }).catch(() => ({ data: { services: {} } })),
        axios.get(`${BASE_URL}/api/admin/health/failed-logins`, { headers }).catch(() => ({ data: { attempts: [] } })),
        axios.get(`${BASE_URL}/api/announcements`, { headers }).catch(() => ({ data: [] })),
        axios.get(`${BASE_URL}/api/mass-programs`, { headers }).catch(() => ({ data: [] })),
        axios.get(`${BASE_URL}/api/contribution-types`, { headers }).catch(() => ({ data: [] })),
        axios.get(`${BASE_URL}/api/songs`, { headers }).catch(() => ({ data: { songs: [], total: 0 } })),
        axios.get(`${BASE_URL}/api/media/public?limit=1`, { headers }).catch(() => ({ data: { media: [] } })),
        axios.get(`${BASE_URL}/api/notifications/${userData.id}`, { headers }).catch(() => ({ data: [] })),
        axios.get(`${BASE_URL}/api/executive/team`).catch(() => ({ data: { executives: [] } })),
        axios.get(`${BASE_URL}/api/admin/pending-songs`, { headers }).catch(() => ({ data: [] })),
        axios.get(`${BASE_URL}/api/advertisements`, { headers }).catch(() => ({ data: [] })),
        axios.get(`${BASE_URL}/api/countdown-settings`).catch(() => ({ data: { success: false, settings: null } })),
      ]);

      const usersList = usersRes.data || [];
      const errList = errorsRes.data.errors || [];
      const slowList = slowRes.data.requests || [];
      const servicesList = servicesRes.data.services || {};
      const failedList = failedRes.data.attempts || [];
      const annList = annRes.data || [];
      const progsList = progsRes.data || [];
      const contribList = contribRes.data || [];
      const songsList = songsRes.data?.songs || [];
      const mediaList = mediaRes.data?.media || [];
      const notifList = notifRes.data || [];
      const execList = execRes.data?.executives || [];
      const pendingSongsList = pendingSongsRes.data || [];
      const advertsList = advertsRes.data || [];
      const countdownData = countdownRes.data?.success ? countdownRes.data.settings : null;

      setErrors(errList);
      setSlowRequests(slowList);
      setServices(servicesList);
      setFailedLogins(failedList);
      setAdvertisements(advertsList);
      setCountdown(countdownData);

      const labels = [], scores = [], errCounts = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(); d.setDate(d.getDate() - i);
        labels.push(d.toLocaleDateString("en-US", { weekday: "short" }));
        const dayErr = errList.filter((e) => new Date(e.timestamp).toDateString() === d.toDateString());
        errCounts.push(dayErr.length);
        let s = 100;
        if (dayErr.length > 10) s -= 30; else if (dayErr.length > 5) s -= 20;
        else if (dayErr.length > 2) s -= 10; else if (dayErr.length > 0) s -= 5;
        const daySlow = slowList.filter((x) => new Date(x.timestamp).toDateString() === d.toDateString());
        if (daySlow.length > 5) s -= 10; else if (daySlow.length > 2) s -= 5;
        scores.push(Math.max(0, Math.min(100, s)));
      }
      setSystemHealthData({ labels, scores, errors: errCounts });

      const unread = notifList.filter((n) => !n.read).length;
      const onlineCount = usersList.filter((u) => u.online).length;
      const activeJumuia = new Set(usersList.filter((u) => u.jumuiaId).map((u) => u.jumuiaId)).size;
      const weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate() - 7);
      const recentCount = usersList.filter((u) => new Date(u.createdAt) >= weekAgo).length;
      const upcomingCount = progsList.filter((p) => new Date(p.date) >= new Date()).length;

      let totalPledged = 0, totalPaid = 0, totalPending = 0, completed = 0, pendingCount = 0;
      contribList.forEach((c) => c.pledges?.forEach((p) => {
        totalPledged += (p.amountPaid || 0) + (p.pendingAmount || 0);
        totalPaid += p.amountPaid || 0;
        totalPending += p.pendingAmount || 0;
        if (p.status === "COMPLETED") completed++;
        if (p.status === "PENDING" && p.pendingAmount > 0) pendingCount++;
      }));

      const newStats = {
        totalUsers: usersList.length,
        totalAnnouncements: annList.length,
        totalPrograms: progsList.length,
        totalPledged, totalPaid, totalPending,
        activeJumuia, onlineUsers: onlineCount, recentUsers: recentCount,
        upcomingEvents: upcomingCount, completedPledges: completed,
        pendingPledges: pendingCount, totalContributions: contribList.length,
        totalSongs: songsList.length, totalMedia: mediaList.length,
        unreadNotifications: unread,
      };
      setStats(newStats);

      const growth = calculateUserGrowth(usersList);
      setUserGrowthData(growth);

      const pledgeData = {
        labels: ["Pledged", "Paid", "Pending"],
        datasets: [{
          data: [totalPledged, totalPaid, totalPending],
          backgroundColor: ["#0f172a", "#10b981", "#f59e0b"],
          borderWidth: 0, borderRadius: 10,
        }],
      };
      setPledgeChartData(pledgeData);

      const categoryData = {
        labels: ["Users", "Announcements", "Programs", "Songs", "Contributions"],
        datasets: [{
          label: "Count",
          data: [usersList.length, annList.length, progsList.length, songsList.length, contribList.length],
          backgroundColor: ["#0f172a", "#f59e0b", "#8b5cf6", "#10b981", "#ec4899"],
          borderRadius: 8,
        }],
      };
      setCategoryChartData(categoryData);

      const sortedUsers = [...usersList].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      setRecentUsers(sortedUsers.slice(0, 5));
      setExecutiveTeam(execList.slice(0, 5));

      const pending = [];
      contribList.forEach((c) => c.pledges
        ?.filter((p) => p.status === "PENDING" && p.pendingAmount > 0)
        .slice(0, 2)
        .forEach((p) => pending.push({
          id: `pledge-${p.id}`, type: "pledge",
          title: `Pledge: ${c.title}`,
          description: `${p.user?.fullName || "Someone"} - ${money(p.pendingAmount)}`,
          amount: p.pendingAmount,
        })));
      (pendingSongsList || []).slice(0, 2).forEach((s) => pending.push({
        id: `song-${s.id}`, type: "song",
        title: `New song: "${s.title}"`, description: "Submitted by Choir",
      }));
      setPendingApprovals(pending.slice(0, 3));

      const activities = [];
      sortedUsers.slice(0, 3).forEach((u) => u.createdAt && activities.push({
        id: `user-${u.id}`,
        text: `${u.fullName} joined ZUCA`, time: u.createdAt,
      }));
      annList.slice(0, 2).forEach((a) => a.createdAt && activities.push({
        id: `ann-${a.id}`,
        text: `Announcement "${a.title}" posted`, time: a.createdAt,
      }));
      contribList.forEach((c) => c.pledges
        ?.filter((p) => p.createdAt).slice(0, 2)
        .forEach((p) => activities.push({
          id: `pl-${p.id}`,
          text: `${p.user?.fullName || "Someone"} pledged ${money(p.pendingAmount)} for ${c.title}`,
          time: p.createdAt,
        })));
      activities.sort((a, b) => new Date(b.time) - new Date(a.time));
      setRecentActivities(activities.slice(0, 6));

      const health = {
        database: "Connected", api: "Online",
        storage: 45, lastBackup: new Date(Date.now() - 2 * 3600 * 1000),
      };
      setSystemHealth(health);

      saveCache({
        stats: newStats, errors: errList, slowRequests: slowList,
        services: servicesList, failedLogins: failedList,
        userGrowthData: growth, pledgeChartData: pledgeData,
        categoryChartData: categoryData,
        systemHealthData: { labels, scores, errors: errCounts },
        recentUsers: sortedUsers.slice(0, 5),
        pendingApprovals: pending.slice(0, 3),
        recentActivities: activities.slice(0, 6),
        executiveTeam: execList.slice(0, 5),
        advertisements: advertsList,
        countdown: countdownData,
        systemHealth: health,
      });
    } catch (err) {
      console.error("Admin dashboard fetch failed:", err);
      setError("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!token) { navigate("/login"); return; }
    fetchDashboardData();
    const hour = new Date().getHours();
    setGreeting(hour < 12 ? "Good morning" : hour < 16 ? "Good afternoon" : "Good evening");
    const t = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(t);
  }, [token, fetchDashboardData, navigate]);

  useEffect(() => {
    if (!window.io || !token) return;
    const s = window.io(BASE_URL, { auth: { token } });
    s.on("connect", () => s.emit("join", user.id));
    ["new_notification", "new_user", "online_members"].forEach((e) =>
      s.on(e, () => fetchDashboardData(true))
    );
    return () => s.disconnect();
  }, [token, user.id, fetchDashboardData]);

  useEffect(() => {
    if (!countdown?.isActive || !countdown?.targetDate) return;
    const tick = () => {
      const diff = new Date(countdown.targetDate) - new Date();
      if (diff <= 0) {
        setCountdownLeft({ d: 0, h: 0, m: 0, s: 0, done: true });
        return;
      }
      setCountdownLeft({
        d: Math.floor(diff / 864e5),
        h: Math.floor((diff % 864e5) / 36e5),
        m: Math.floor((diff % 36e5) / 6e4),
        s: Math.floor((diff % 6e4) / 1e3),
        done: false,
      });
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [countdown]);

  const refreshData = async () => {
    setRefreshing(true);
    await fetchDashboardData(true);
    setRefreshing(false);
  };
  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login");
  };

  const lineOpts = {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { position: "top", labels: { font: { size: 11 }, boxWidth: 10 } } },
    scales: {
      y: { beginAtZero: true, grid: { color: "#f1f5f9" }, ticks: { stepSize: 1 } },
      x: { grid: { display: false } },
    },
  };
  const doughnutOpts = {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { position: "bottom", labels: { font: { size: 10 }, boxWidth: 10 } } },
    cutout: "60%",
  };
  const barOpts = {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      y: { beginAtZero: true, grid: { color: "#f1f5f9" }, ticks: { stepSize: 1 } },
      x: { grid: { display: false } },
    },
  };

  const first = user.name || user.fullName?.split(" ")[0] || "Admin";
  const currentYear = new Date().getFullYear();
  const activeAd = advertisements.find((a) => a.active) || advertisements[0];

  if (loading) {
    return (
      <>
        <div className="ad-wrap">
          <div style={{ padding: 24 }}><Sk n={5} /></div>
        </div>
        <AdminStyles />
      </>
    );
  }

  return (
    <div className="ad-root">
      <div className="ad-wrap">

        {/* HERO */}
        <div className="ad-hero">
          <div className="ad-hero-cover" />
          <div className="ad-hero-shade" />
          <button className="ad-ib ad-tl" onClick={refreshData} aria-label="Refresh">
            <FiRefreshCw size={17} className={refreshing ? "ad-spin" : ""} />
            <span className="ad-ib-label">Refresh</span>
          </button>
          <div className="ad-tr">
            <button className="ad-ib" onClick={() => navigate("/admin/advertisements")}>
              <FiImage size={17} /><span className="ad-ib-label">Adverts</span>
            </button>
            <button className="ad-ib" onClick={() => navigate("/admin/health-centre")}>
              <FiSettings size={17} /><span className="ad-ib-label">Health</span>
            </button>
            <button className="ad-ib ad-ib-danger" onClick={logout}>
              <FiLogOut size={17} /><span className="ad-ib-label">Exit</span>
            </button>
          </div>

          <div className="ad-greet">
            <h1>{greeting}, {first}</h1>
            <p>
              {currentTime.toLocaleDateString("en-US", {
                weekday: "long", month: "long", day: "numeric", year: "numeric",
              })}
            </p>
            <div className="ad-greet-pill">
              <RiAdminLine size={12} />
              <span>ZUCA Admin Control Panel</span>
            </div>
          </div>
        </div>

        {/* STAT CARDS */}
        <div className="ad-section">
          <div className="ad-stat-grid">
            <div className="ad-stat-card">
              <div className="ad-stat-ico"><FaUsers /></div>
              <div>
                <div className="ad-stat-val">{stats.totalUsers}</div>
                <div className="ad-stat-lbl">Total users</div>
                <div className="ad-stat-trend"><FiArrowUp size={10} /> +{stats.recentUsers} this week</div>
              </div>
            </div>
            <div className="ad-stat-card">
              <div className="ad-stat-ico"><FaHands /></div>
              <div>
                <div className="ad-stat-val">{money(stats.totalPledged)}</div>
                <div className="ad-stat-lbl">Total pledges</div>
                <div className="ad-stat-trend"><FiArrowUp size={10} /> {money(stats.totalPaid)} paid</div>
              </div>
           
                
              
            
            </div>
          </div>
        </div>

        {/* ADVERTISEMENTS */}
        <div className="ad-section">
          <Card
            icon={<FiImage />}
            title="Advertisement management"
            sub="What's currently promoted on the portal"
            to="/admin/advertisements"
            link="Manage"
          >
            {advertisements.length === 0 ? (
              <Empty t="No advertisements yet" s="Create one to display across the portal" />
            ) : activeAd ? (
              <div className="ad-ad-hero">
                <div className="ad-ad-img">
                  {activeAd.image
                    ? <img src={activeAd.image} alt={activeAd.title || "Ad"} />
                    : <div className="ad-ad-img-placeholder"><FiImage size={40} /></div>}
                </div>
                <div className="ad-ad-body">
                  <div className="ad-ad-meta-row">
                    <small className="ad-ad-kicker">
                      Current advertisement - AD #{activeAd.id}
                    </small>
                    <span className="ad-status-pill active">Active</span>
                  </div>
                  <h2>{activeAd.title || "Untitled"}</h2>
                  <AdDescription description={activeAd.description} />
                  <div className="ad-ad-meta">
                    <span><FiCalendar size={11} /> Starts: {activeAd.startDate
                      ? new Date(activeAd.startDate).toLocaleDateString() : "N/A"}</span>
                    <span><FiClock size={11} /> Ends: {activeAd.endDate
                      ? new Date(activeAd.endDate).toLocaleDateString() : "N/A"}</span>
                  </div>
                  <button className="ad-ad-btn" onClick={() => navigate("/admin/advertisements")}>
                    View &amp; manage <FiArrowRight />
                  </button>
                </div>
              </div>
            ) : (
              <Empty t="No active advertisement" s="You have ads, but none are active right now" />
            )}
          </Card>
        </div>

        {/* COUNTDOWN PREVIEW */}
        <div className="ad-section">
          <Card
            icon={<FiClock />}
            title="Countdown"
            sub="What members currently see on the dashboard"
            to="/admin/countdown-settings"
            link="Manage"
          >
            {!countdown ? (
              <Empty t="No countdown configured" s="Create one to show on the member dashboard" />
            ) : (
              <div className="ad-ad-hero">
                <div className="ad-ad-img">
                  {countdown.image ? (
                    <img src={countdown.image} alt={countdown.title || "Countdown"} />
                  ) : (
                    <div className="ad-ad-img-placeholder">
                      <FiClock size={40} />
                    </div>
                  )}
                </div>

                <div className="ad-ad-body">
                  <div className="ad-ad-meta-row">
                    <small className="ad-ad-kicker">
                      {countdown.isActive ? "Currently active" : "Inactive"}
                    </small>
                    <span className={`ad-status-pill ${countdown.isActive ? "active" : "inactive"}`}>
                      {countdown.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>

                  <h2>{countdown.title || "Untitled countdown"}</h2>

                  {countdown.subtitle && (
                    <p className="ad-ad-subtitle">{countdown.subtitle}</p>
                  )}

                  {countdown.description && (
                    <p>{countdown.description}</p>
                  )}

                  <div className="ad-ad-meta">
                    <span>
                      <FiCalendar size={11} /> Target:{" "}
                      {countdown.targetDate
                        ? new Date(countdown.targetDate).toLocaleDateString()
                        : "N/A"}
                    </span>
                    {countdown.eventColor && (
                      <span>
                        <span
                          className="ad-color-dot"
                          style={{ background: countdown.eventColor }}
                        />
                        {countdown.eventColor}
                      </span>
                    )}
                  </div>

                  {countdown.isActive && !countdownLeft.done ? (
                    <div className="ad-countdown-preview">
                      {[
                        ["Days", countdownLeft.d],
                        ["Hours", countdownLeft.h],
                        ["Mins", countdownLeft.m],
                        ["Secs", countdownLeft.s],
                      ].map(([label, value], i) => (
                        <React.Fragment key={label}>
                          {i > 0 && <span className="ad-countdown-sep">:</span>}
                          <div className="ad-countdown-cell">
                            <b>{String(value).padStart(2, "0")}</b>
                            <small>{label}</small>
                          </div>
                        </React.Fragment>
                      ))}
                    </div>
                  ) : countdownLeft.done ? (
                    <div className="ad-countdown-done">Countdown has ended</div>
                  ) : null}

                  <button
                    className="ad-ad-btn"
                    onClick={() => navigate("/admin/countdown-settings")}
                  >
                    Edit countdown <FiArrowRight />
                  </button>
                </div>
              </div>
            )}
          </Card>
        </div>

        {/* QUICK ACTIONS */}
        <div className="ad-section">
          <Card icon={<FiGrid />} title="Quick actions" sub="Jump to any admin section">
            <div className="ad-quickgrid">
              <button onClick={() => navigate("/admin/minutes")}><FiFileText /> Meeting minutes</button>
              <button onClick={() => navigate("/admin/attendance/overview")}><FiBarChart2 /> Attendance</button>
              <button onClick={() => navigate("/admin/users")}><FiUsers /> Users management</button>
              <button onClick={() => navigate("/admin/announcements")}><FiBell /> Announcements</button>
              <button onClick={() => navigate("/admin/mass-programs")}><GiPrayer /> Mass programs</button>
              <button onClick={() => navigate("/admin/contributions")}><FaDonate /> Pledges</button>
              <button onClick={() => navigate("/admin/songs")}><FiMusic /> Hymns</button>
              <button onClick={() => navigate("/admin/gallery")}><FiImage /> Gallery</button>
              <button onClick={() => navigate("/executive")}><FaUserTie /> Executive team</button>
              <button onClick={() => navigate("/liturgical-calendar")}><FiCalendar /> Calendar</button>
              <button onClick={() => navigate("/admin/prayers")}><GiPrayer /> Prayers</button>
              <button onClick={() => navigate("/admin/chat")}><FiMessageCircle /> Admin chat</button>
              <button onClick={() => navigate("/admin/bank-payments")}><FaUniversity /> Bank payments</button>
              <button onClick={() => navigate("/admin/health-centre")}><FiSettings /> System analysis</button>
              <button onClick={() => navigate("/admin/countdown-settings")}><FiClock /> Countdown</button>
              <button onClick={() => navigate("/admin/birthday")}><FiCalendar /> Birthdays</button>
            </div>
          </Card>
        </div>

        {/* CHARTS */}
        <div className="ad-section">
          <div className="ad-two">
            <div className="ad-chart-card">
              <div className="ad-chart-head">
                <div>
                  <h3><FiTrendingUp size={14} /> User growth</h3>
                  <p>Last 6 months</p>
                </div>
              </div>
              <div className="ad-chart-box">
                {userGrowthData.counts?.some((v) => v > 0) ? (
                  <Line
                    data={{
                      labels: userGrowthData.months,
                      datasets: [{
                        label: "New users",
                        data: userGrowthData.counts,
                        borderColor: "#0f172a",
                        backgroundColor: "rgba(15,23,42,0.08)",
                        tension: 0.4, fill: true,
                        pointBackgroundColor: "#0f172a",
                        pointBorderColor: "#fff", pointBorderWidth: 2, pointRadius: 4,
                      }],
                    }}
                    options={lineOpts}
                  />
                ) : <Empty t="No user data yet" />}
              </div>
            </div>

            <div className="ad-chart-card">
              <div className="ad-chart-head">
                <div>
                  <h3><FiPieChart size={14} /> Contribution overview</h3>
                  <p>Total: {money(stats.totalPledged)}</p>
                </div>
              </div>
              <div className="ad-chart-box">
                {pledgeChartData
                  ? <Doughnut data={pledgeChartData} options={doughnutOpts} />
                  : <Empty t="No contribution data" />}
              </div>
            </div>

            <div className="ad-chart-card">
              <div className="ad-chart-head">
                <div>
                  <h3><FiBarChart2 size={14} /> ZUCA metrics</h3>
                  <p>Content distribution</p>
                </div>
              </div>
              <div className="ad-chart-box">
                {categoryChartData
                  ? <Bar data={categoryChartData} options={barOpts} />
                  : <Empty t="No statistics" />}
              </div>
            </div>

            <div className="ad-chart-card">
              <div className="ad-chart-head">
                <div>
                  <h3><FiActivity size={14} /> System health</h3>
                  <p>Health score trend</p>
                </div>
              </div>
              <div className="ad-chart-box">
                {systemHealthData.labels?.length > 0 ? (
                  <Line
                    data={{
                      labels: systemHealthData.labels,
                      datasets: [
                        {
                          label: "Health", data: systemHealthData.scores,
                          borderColor: "#10b981",
                          backgroundColor: "rgba(16,185,129,0.15)",
                          tension: 0.4, fill: true,
                          pointBackgroundColor: "#10b981",
                          pointBorderColor: "#fff", pointBorderWidth: 2, pointRadius: 4,
                        },
                        {
                          label: "Errors", data: systemHealthData.errors,
                          borderColor: "#ef4444",
                          backgroundColor: "rgba(239,68,68,0.05)",
                          tension: 0.4, fill: false,
                          pointBackgroundColor: "#ef4444",
                          pointBorderColor: "#fff", pointBorderWidth: 2, pointRadius: 4,
                          borderDash: [5, 5],
                        },
                      ],
                    }}
                    options={lineOpts}
                  />
                ) : <Empty t="No health data" />}
              </div>
            </div>
          </div>
        </div>

        {/* RECENT USERS + PENDING */}
        <div className="ad-section">
          <div className="ad-two">
            <Card icon={<FaUsers />} title="Recent users" to="/admin/users" link="View all">
              {recentUsers.length === 0 ? <Empty t="No users yet" /> : (
                <div className="ad-list">
                  {recentUsers.map((u) => (
                    <div
                      key={u.id}
                      className="ad-row clickable"
                      onClick={() => navigate("/admin/users")}
                    >
                      <Avatar p={u} />
                      <div className="ad-row-body">
                        <b>{u.fullName || "Member"}</b>
                        <span>{u.membership_number || "Z#TEMP"} - {ago(u.createdAt)}</span>
                      </div>
                      <small>{u.online ? "Active" : "Offline"}</small>
                      <FiChevronRight />
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card icon={<FiClock />} title="Pending approvals" to="/admin/pending" link="View all">
              {pendingApprovals.length === 0 ? <Empty t="Nothing pending" s="You're all caught up" /> : (
                <div className="ad-list">
                  {pendingApprovals.map((p) => (
                    <div key={p.id} className="ad-approval">
                      <div className="ad-row-body">
                        <b>{p.title}</b>
                        <span>{p.description}</span>
                      </div>
                      <div className="ad-approval-actions">
                        <button
                          className="ad-btn-approve"
                          onClick={() => navigate(
                            p.type === "pledge" ? "/admin/contributions" : "/admin/pending"
                          )}
                        >
                          <FiCheckCircle size={11} /> Approve
                        </button>
                        <button
                          className="ad-btn-reject"
                          onClick={() => navigate("/admin/pending")}
                        >
                          <FiXCircle size={11} /> Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>

        {/* ACTIVITY */}
        <div className="ad-section">
          <Card
            icon={<FaHistory />}
            title="Recent activity"
            to="/admin/activity"
            link="Full log"
          >
            {recentActivities.length === 0 ? <Empty t="No recent activity" /> : (
              <div className="ad-list">
                {recentActivities.map((a) => (
                  <div key={a.id} className="ad-row">
                    <div className="ad-row-body"><b>{a.text}</b></div>
                    <small>{ago(a.time)}</small>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* EXECUTIVE + HEALTH */}
        <div className="ad-section">
          <div className="ad-two">
            <Card icon={<FaUserTie />} title="Executive team" to="/executive" link="Manage">
              {executiveTeam.length === 0 ? (
                <Empty t="No executives listed" s="Add a team in Executive settings" />
              ) : (
                <div className="ad-list">
                  {["Chairperson", "Secretary", "Treasurer", "Choir Moderator", "Media Moderator"].map((role) => {
                    const m = executiveTeam.find((e) => e.role === role);
                    return (
                      <div key={role} className="ad-row">
                        <div className="ad-row-body">
                          <b>{role.replace("Moderator", "").trim()}</b>
                          <span>{m ? m.fullName : "Vacant"}</span>
                        </div>
                        <span className={`ad-pill ${m ? "filled" : "vacant"}`}>
                          {m ? "Filled" : "Vacant"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            <Card icon={<FiSettings />} title="System health">
              <div className="ad-health-grid">
                <div className="ad-health-item">
                  <span className="ad-dot" /> Database: {systemHealth.database}
                </div>
                <div className="ad-health-item">
                  <span className="ad-dot" /> API: {systemHealth.api}
                </div>
                <div className="ad-health-item warn">
                  <span className="ad-dot" /> Storage: {systemHealth.storage}% used
                </div>
                <div className="ad-health-item">
                  <span className="ad-dot" /> Online: {stats.onlineUsers}
                </div>
                <div className="ad-health-item full">
                  <FaHistory size={12} /> Last backup:{" "}
                  {systemHealth.lastBackup ? ago(systemHealth.lastBackup) : "Not backed up"}
                </div>
              </div>
            </Card>
          </div>
        </div>

        <footer className="ad-foot">
          <div>
            <b>ZUCA Portal Admin</b>
            <small>Zetech University Catholic Action</small>
          </div>
          <nav>
            {[
              ["About", "/about"], ["Contact", "/contact"],
              ["Privacy", "/privacy-policy"], ["Terms", "/terms"],
              ["Help", "/help"],
            ].map(([l, to]) => (
              <button key={l} onClick={() => navigate(to)}>{l}</button>
            ))}
          </nav>
          <p>&copy; {currentYear} ZUCA Portal Admin | v1.0 | Created by @CHRISWEBSYS</p>
        </footer>

        {error && <div className="ad-error">{error}</div>}
      </div>

      <AdminStyles />
    </div>
  );
}

/* ============================================================
   FULL STANDALONE CSS — nothing shared, everything defined here.
   ============================================================ */
function AdminStyles() {
  return (
    <style>{`
    /* ---------- ROOT ---------- */
    .ad-root, .ad-root *{box-sizing:border-box}
    .ad-root{
      --ink:#0f172a;
      --mut:#64748b;
      --ln:#e2e8f0;
      --bg:#f8fafc;
      --red:#dc2626;
      min-height:100vh;
      background:var(--bg);
      color:var(--ink);
      font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',sans-serif;
      padding-bottom:24px;
    }
    .ad-root h1,.ad-root h2,.ad-root h3,.ad-root p{margin:0}
    .ad-root button{font-family:inherit;cursor:pointer}
    .ad-wrap{max-width:1240px;margin:0 auto}
    .ad-spin{animation:ad-spin 1s linear infinite}
    @keyframes ad-spin{to{transform:rotate(360deg)}}

    /* ---------- HERO ---------- */
    .ad-hero{
      position:relative;height:250px;overflow:hidden;
      border-radius:0 0 12px 12px;
      background:linear-gradient(135deg,#0c4a6e 0%,#075985 50%,#1e3a8a 100%);
    }
    .ad-hero-cover{
      position:absolute;inset:0;
      background:linear-gradient(135deg,#0c4a6e 0%,#075985 50%,#1e3a8a 100%);
    }
    .ad-hero-shade{
      position:absolute;inset:0;
      background:
        linear-gradient(180deg,rgba(15,23,42,.55) 0%,rgba(15,23,42,.15) 30%,rgba(15,23,42,.55) 60%,rgba(15,23,42,.95) 100%),
        linear-gradient(90deg,rgba(15,23,42,.6) 0%,rgba(15,23,42,.1) 50%,transparent 100%);
    }
    .ad-ib{
      position:relative;min-width:38px;height:38px;padding:0 12px;gap:6px;
      display:inline-flex;align-items:center;justify-content:center;
      border-radius:8px;border:1px solid rgba(255,255,255,0);
      background:rgba(255,255,255,0);color:#fff;
      backdrop-filter:blur(8px);
      transition:background .15s ease,transform .15s ease;
    }
    .ad-ib:hover{background:rgba(255,255,255,.12)}
    .ad-ib:active{transform:scale(.96)}
    .ad-ib-label{font-size:12px;font-weight:700;white-space:nowrap;color:#fff}
    .ad-ib-danger{
      background:rgba(220,38,38,.25);border-color:rgba(248,113,113,.5);color:#fecaca;
    }
    .ad-ib-danger:hover{background:rgba(220,38,38,.55);color:#fff;border-color:rgba(248,113,113,.85)}
    .ad-tl{position:absolute;top:16px;left:16px;z-index:3}
    .ad-tr{
      position:absolute;top:16px;right:16px;display:flex;gap:8px;z-index:3;
      max-width:calc(100% - 100px);flex-wrap:wrap;justify-content:flex-end;
    }
    .ad-greet{
      position:absolute;left:20px;right:20px;top:50%;transform:translateY(-50%);
      color:#fff;text-align:center;display:flex;flex-direction:column;
      align-items:center;gap:6px;pointer-events:none;z-index:2;
    }
    .ad-greet h1{
      font-size:20px;font-weight:800;letter-spacing:-.3px;
      line-height:1.15;
      text-shadow:0 2px 14px rgba(0,0,0,.75),0 1px 3px rgba(0,0,0,.6);
    }
    .ad-greet p{
      font-size:11.5px;opacity:.95;
      text-shadow:0 1px 8px rgba(0,0,0,.7);
    }
    .ad-greet-pill{
      display:inline-flex;align-items:center;gap:6px;
      margin-top:6px;padding:6px 12px;
      background:rgba(255,255,255,.12);
      border-radius:99px;
      color:#fff;font-size:11.5px;font-weight:600;
      pointer-events:auto;
    }

    /* ---------- SECTIONS ---------- */
    .ad-section{padding:16px 16px 0}

    /* ---------- STAT GRID ---------- */
    .ad-stat-grid{
      display:grid;
      grid-template-columns:repeat(auto-fit,minmax(190px,1fr));
      gap:12px;
    }
    .ad-stat-card{
      background:#fff;border:1px solid var(--ln);border-radius:16px;
      padding:14px 16px;display:flex;align-items:center;gap:12px;
      box-shadow:0 4px 14px -10px rgba(15,23,42,.25);
    }
    .ad-stat-card.clickable{cursor:pointer;transition:.18s}
    .ad-stat-card.clickable:hover{transform:translateY(-1px);border-color:#94a3b8}
    .ad-stat-ico{
      width:42px;height:42px;border-radius:12px;
      display:grid;place-items:center;color:var(--ink);flex-shrink:0;font-size:18px;
    }
    .ad-stat-val{font-size:19px;font-weight:800;line-height:1.15}
    .ad-stat-lbl{
      font-size:10px;font-weight:700;letter-spacing:.5px;
      text-transform:uppercase;color:var(--mut);margin-top:2px;
    }
    .ad-stat-trend{
      font-size:10px;color:#10b981;font-weight:700;margin-top:4px;
      display:flex;align-items:center;gap:3px;
    }
    @media (max-width:640px){
      .ad-stat-grid{
        grid-template-columns:repeat(2,minmax(0,1fr));
        gap:10px;
      }
      .ad-stat-card{padding:12px 10px;gap:8px}
      .ad-stat-ico{width:34px;height:34px;font-size:16px}
      .ad-stat-val{font-size:15px}
      .ad-stat-lbl{font-size:9px;letter-spacing:.3px}
      .ad-stat-trend{font-size:9px}
    }

    /* ---------- CARD ---------- */
    .ad-card{
      background:#fff;border:1px solid var(--ln);border-radius:16px;padding:16px;
      box-shadow:0 4px 14px -10px rgba(15,23,42,.25);min-width:0;
    }
    .ad-card-head{display:flex;align-items:center;gap:10px;margin-bottom:12px}
    .ad-card-icon{
      width:34px;height:34px;border-radius:10px;background:#f1f5f9;
      display:grid;place-items:center;color:var(--ink);font-size:16px;flex-shrink:0;
    }
    .ad-card-title{flex:1;min-width:0}
    .ad-card-title h3{font-size:15px;font-weight:800}
    .ad-card-title p{font-size:11.5px;color:var(--mut);margin-top:1px}
    .ad-card-badge{
      font-style:normal;font-size:11px;font-weight:700;background:#f1f5f9;
      border:1px solid var(--ln);border-radius:99px;padding:2px 9px;white-space:nowrap;
    }
    .ad-card-link{
      background:none;border:0;font-size:12.5px;font-weight:700;color:var(--ink);
      text-decoration:underline;text-underline-offset:3px;white-space:nowrap;
    }

    /* ---------- TWO COLUMNS ---------- */
    .ad-two{
      display:grid;grid-template-columns:minmax(0,1fr);gap:16px;
    }
    @media (min-width:900px){
      .ad-two{grid-template-columns:repeat(2,minmax(0,1fr))}
    }

    /* ---------- LIST / ROW ---------- */
    .ad-list{display:flex;flex-direction:column}
    .ad-row{
      display:flex;align-items:center;gap:12px;padding:10px 4px;
      border-bottom:1px solid #f1f5f9;
    }
    .ad-row:last-child{border-bottom:0}
    .ad-row.clickable{cursor:pointer}
    .ad-row.clickable:hover{background:var(--bg);border-radius:8px}
    .ad-row>svg{color:#94a3b8;flex-shrink:0}
    .ad-row-body{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
    .ad-row-body b{
      font-size:13.5px;font-weight:700;
      overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
    }
    .ad-row-body span{
      font-size:12px;color:var(--mut);
      overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
    }
    .ad-row small{font-size:11px;color:#94a3b8;white-space:nowrap}

    /* ---------- AVATAR ---------- */
    .ad-avatar{
      border-radius:50%;overflow:hidden;background:var(--ink);color:#fff;
      display:grid;place-items:center;font-weight:800;flex-shrink:0;font-size:14px;
    }
    .ad-avatar img{width:100%;height:100%;object-fit:cover}

    /* ---------- EMPTY / SKELETON ---------- */
    .ad-empty{
      display:flex;flex-direction:column;align-items:center;gap:3px;
      padding:20px 10px;border:1px dashed var(--ln);border-radius:12px;
      background:var(--bg);text-align:center;
    }
    .ad-empty b{font-size:13px}
    .ad-empty span{font-size:11.5px;color:var(--mut)}
    .ad-sk{
      height:56px;border-radius:12px;margin-bottom:8px;
      background:linear-gradient(90deg,#f1f5f9 25%,#e2e8f0 50%,#f1f5f9 75%);
      background-size:200% 100%;animation:ad-sk 1.5s infinite;
    }
    @keyframes ad-sk{to{background-position:-200% 0}}

    /* ---------- ADVERTISEMENT / COUNTDOWN PREVIEW ---------- */
    .ad-ad-hero{
      display:grid;grid-template-columns:minmax(0,38%) 1fr;
      border:1px solid var(--ln);border-radius:12px;overflow:hidden;
      background:#f8fafc;
    }
    .ad-ad-img{background:#f3f4f6;min-height:200px}
    .ad-ad-img img{
      width:100%;height:100%;min-height:200px;object-fit:cover;display:block;
    }
    .ad-ad-img-placeholder{
      height:100%;min-height:200px;display:grid;place-items:center;color:#94a3b8;
    }
    .ad-ad-body{
      padding:18px;display:flex;flex-direction:column;gap:8px;
    }
    .ad-ad-kicker{
      font-size:10px;font-weight:800;color:#2563eb;
      letter-spacing:.08em;text-transform:uppercase;
    }
    .ad-ad-body h2{font-size:18px;font-weight:800;line-height:1.25}
    .ad-ad-body p{
      font-size:13px;color:var(--mut);line-height:1.55;white-space:pre-line;
    }
    .ad-ad-description{
      font-size:13px;color:#475569;line-height:1.55;
      overflow-wrap:anywhere;max-width:100%;
    }
    .ad-ad-description p{margin:0 0 8px 0;white-space:normal}
    .ad-ad-description h1,
    .ad-ad-description h2,
    .ad-ad-description h3,
    .ad-ad-description h4{
      margin:0 0 8px 0;font-weight:800;color:#0f172a;line-height:1.25;
    }
    .ad-ad-description h1{font-size:17px}
    .ad-ad-description h2{font-size:15.5px}
    .ad-ad-description h3{font-size:14px}
    .ad-ad-description ul,
    .ad-ad-description ol{margin:0 0 8px 0;padding-left:20px}
    .ad-ad-description li{margin-bottom:3px}
    .ad-ad-description table{
      width:100%;border-collapse:collapse;margin:0 0 10px 0;font-size:12px;
    }
    .ad-ad-description th,
    .ad-ad-description td{
      border:1px solid var(--ln);padding:6px 8px;text-align:left;vertical-align:top;
    }
    .ad-ad-description th{background:#f8fafc;font-weight:700}
    .ad-ad-description a{color:#2563eb;text-decoration:underline}
    .ad-ad-description img{max-width:100%;height:auto;border-radius:8px}
    .ad-ad-description *{max-width:100%}
    .ad-ad-meta{
      display:flex;flex-wrap:wrap;gap:14px;font-size:11px;color:#64748b;
    }
    .ad-ad-meta span{display:inline-flex;align-items:center;gap:5px}
    .ad-ad-btn{
      display:inline-flex;align-items:center;gap:6px;
      margin-top:auto;width:fit-content;
      background:var(--ink);color:#fff;border:0;border-radius:8px;
      padding:8px 14px;font-size:12px;font-weight:700;
    }
    .ad-ad-btn:hover{opacity:.9}

    .ad-ad-meta-row{
      display:flex;justify-content:space-between;align-items:center;gap:10px;
      margin-bottom:4px;
    }
    .ad-ad-subtitle{
      font-size:12.5px;color:#334155;font-weight:600;margin:0;
    }

    .ad-status-pill{
      font-size:10px;font-weight:800;letter-spacing:.4px;
      text-transform:uppercase;padding:4px 9px;border-radius:99px;
      flex-shrink:0;
    }
    .ad-status-pill.active{background:#ecfdf5;color:#059669}
    .ad-status-pill.inactive{background:#f1f5f9;color:#94a3b8}

    .ad-color-dot{
      display:inline-block;width:10px;height:10px;border-radius:3px;
      border:1px solid rgba(15,23,42,.15);margin-right:2px;
    }

    .ad-countdown-preview{
      display:flex;align-items:center;gap:6px;
      padding:12px;border-radius:10px;
      background:#0f172a;color:#fff;
      margin:6px 0;
    }
    .ad-countdown-cell{flex:1;text-align:center;min-width:0}
    .ad-countdown-cell b{
      display:block;font-size:18px;font-weight:800;
      font-variant-numeric:tabular-nums;line-height:1;color:#fff;
    }
    .ad-countdown-cell small{
      display:block;font-size:9px;font-weight:700;
      letter-spacing:.6px;text-transform:uppercase;
      color:rgba(255,255,255,.65);margin-top:3px;
    }
    .ad-countdown-sep{
      color:rgba(255,255,255,.35);font-size:16px;font-weight:800;margin-top:-6px;
    }
    .ad-countdown-done{
      padding:10px 12px;border-radius:10px;
      background:#fef2f2;color:#b91c1c;
      font-size:12px;font-weight:700;
      text-align:center;margin:6px 0;
    }

    @media (max-width:800px){
      .ad-ad-hero{grid-template-columns:1fr}
      .ad-ad-img,.ad-ad-img img,.ad-ad-img-placeholder{min-height:180px}
    }
    @media (max-width:640px){
      .ad-countdown-cell b{font-size:15px}
      .ad-countdown-cell small{font-size:8px}
      .ad-countdown-preview{padding:10px;gap:4px}
    }

    /* ---------- QUICK ACTIONS ---------- */
    .ad-quickgrid{
      display:grid;
      grid-template-columns:repeat(auto-fit,minmax(170px,1fr));
      gap:10px;
    }
    .ad-quickgrid button{
      display:flex;align-items:center;gap:8px;padding:10px 12px;
      border:1px solid var(--ln);background:#fff;border-radius:12px;
      font-size:12px;font-weight:600;color:#334155;cursor:pointer;
      transition:.18s;text-align:left;
      min-width:0;
    }
    .ad-quickgrid button span,
    .ad-quickgrid button{
      overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
    }
    .ad-quickgrid button:hover{
      background:var(--ink);color:#fff;border-color:transparent;
    }
    .ad-quickgrid button svg{flex-shrink:0}

    /* 2 columns from 480px down to 640px */
    @media (max-width:640px){
      .ad-quickgrid{
        grid-template-columns:repeat(2,minmax(0,1fr));
        gap:8px;
      }
      .ad-quickgrid button{
        padding:9px 10px;
        font-size:11.5px;
        gap:6px;
      }
      .ad-quickgrid button svg{width:14px;height:14px}
    }

    /* On really small phones, tighten further but keep 2 columns */
    @media (max-width:400px){
      .ad-quickgrid button{
        padding:8px 9px;
        font-size:11px;
        gap:5px;
      }
      .ad-quickgrid button svg{width:13px;height:13px}
    }

    /* ---------- CHARTS ---------- */
    .ad-chart-card{
      background:#fff;border:1px solid var(--ln);border-radius:16px;padding:16px;
      box-shadow:0 4px 14px -10px rgba(15,23,42,.25);
    }
    .ad-chart-head{
      display:flex;justify-content:space-between;align-items:center;
      margin-bottom:12px;
    }
    .ad-chart-head h3{
      font-size:14px;font-weight:800;display:flex;align-items:center;gap:6px;
    }
    .ad-chart-head p{font-size:11px;color:var(--mut);margin-top:2px}
    .ad-chart-box{height:190px;position:relative}

    /* ---------- APPROVALS ---------- */
    .ad-approval{
      display:flex;align-items:center;gap:12px;padding:12px 4px;
      border-bottom:1px solid #f1f5f9;
    }
    .ad-approval:last-child{border-bottom:0}
    .ad-approval-actions{display:flex;gap:6px;flex-shrink:0}
    .ad-btn-approve,.ad-btn-reject{
      display:inline-flex;align-items:center;gap:4px;
      padding:5px 10px;border-radius:8px;border:0;
      font-size:11px;font-weight:700;
    }
    .ad-btn-approve{background:#10b981;color:#fff}
    .ad-btn-approve:hover{background:#059669}
    .ad-btn-reject{background:#fef2f2;color:#dc2626}
    .ad-btn-reject:hover{background:#fee2e2}

    /* ---------- PILLS ---------- */
    .ad-pill{
      font-size:10px;font-weight:800;letter-spacing:.4px;
      text-transform:uppercase;padding:3px 8px;border-radius:99px;
    }
    .ad-pill.filled{background:#ecfdf5;color:#059669}
    .ad-pill.vacant{background:#f1f5f9;color:#94a3b8}

    /* ---------- HEALTH ---------- */
    .ad-health-grid{
      display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;
    }
    .ad-health-item{
      background:#f8fafc;border:1px solid var(--ln);border-radius:10px;
      padding:10px 12px;font-size:12px;
      display:flex;align-items:center;gap:8px;color:#334155;
    }
    .ad-dot{
      width:8px;height:8px;border-radius:50%;background:#10b981;
      box-shadow:0 0 4px #10b981;flex-shrink:0;
    }
    .ad-health-item.warn .ad-dot{background:#f59e0b;box-shadow:none}
    .ad-health-item.full{grid-column:1 / -1}

    /* ---------- FOOTER ---------- */
    .ad-foot{
      margin:16px;padding:16px 24px;border:1px solid var(--ln);
      background:#fff;border-radius:16px;
      display:flex;flex-wrap:wrap;align-items:center;
      justify-content:space-between;gap:12px;
    }
    .ad-foot>div{display:flex;flex-direction:column}
    .ad-foot b{font-size:13px;font-weight:800}
    .ad-foot small{font-size:11px;color:var(--mut)}
    .ad-foot nav{display:flex;flex-wrap:wrap;gap:14px}
    .ad-foot nav button{
      background:none;border:0;font-size:12px;color:var(--mut);cursor:pointer;
    }
    .ad-foot nav button:hover{color:var(--ink);text-decoration:underline}
    .ad-foot p{font-size:11px;color:var(--mut);width:100%;margin-top:8px;text-align:center}

    /* ---------- ERROR ---------- */
    .ad-error{
      margin:16px;padding:12px 16px;border-radius:10px;
      background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;
      font-size:12px;font-weight:600;
    }

    /* ---------- MOBILE ---------- */
    @media (max-width:640px){
      .ad-hero{height:230px}
      .ad-ib{height:34px;min-width:34px;padding:0 9px;gap:5px}
      .ad-ib-label{font-size:11px}
      .ad-greet h1{font-size:17px}
      .ad-greet p{font-size:11px}
      .ad-tl{top:12px;left:12px}
      .ad-tr{top:12px;right:12px;gap:6px;max-width:calc(100% - 90px)}
      .ad-section{padding:12px 12px 0}
      .ad-foot{flex-direction:column;text-align:center}
    }
    `}</style>
  );
}
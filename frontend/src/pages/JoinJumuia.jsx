import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import logo from "../assets/zuca-logo.png";
import {
  Search,
  X,
  Users,
  Check,
  AlertCircle,
  MessageCircle,
  ArrowLeft,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";

function JoinJumuia() {
  const navigate = useNavigate();
  const [jumuiaList, setJumuiaList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [joinedJumuia, setJoinedJumuia] = useState(null);
  const [joiningId, setJoiningId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [user, setUser] = useState(null);

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (storedUser) setUser(JSON.parse(storedUser));
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const jRes = await api.get("/api/jumuia");
        setJumuiaList(jRes.data);
        const uRes = await api.get("/api/me");
        setJoinedJumuia(uRes.data?.jumuiaId || null);
      } catch (err) {
        console.error(err);
        setError("Unable to load jumuia groups");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
    const handleFocus = () => fetchData();
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, []);

  const handleJoin = async (id) => {
    setJoiningId(id);
    try {
      await api.patch("/api/join-jumuia", { jumuiaId: id });
      setJoinedJumuia(id);
    } catch (err) {
      console.error("Join Jumuia Error:", err.response || err);
      alert(err.response?.data?.error || "Unable to join. Please try again.");
    } finally {
      setJoiningId(null);
    }
  };

  const handleWhatsAppClick = (jumuia, e) => {
    if (joinedJumuia !== jumuia.id) {
      e.preventDefault();
      alert(`Please join ${jumuia.name} first to access their WhatsApp group.`);
      return;
    }
    if (!jumuia.whatsappLink) {
      e.preventDefault();
      alert("No WhatsApp group link available for this jumuia.");
    }
  };

  const filteredJumuia = jumuiaList.filter(
    (j) =>
      j.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (j.description &&
        j.description.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  if (loading) {
    return (
      <div style={styles.stateScreen}>
        <div style={styles.stateInner}>
          <div style={styles.spinner} />
          <p style={styles.stateText}>
            Loading jumuia groups
            {user?.fullName ? ` for ${user.fullName.split(" ")[0]}` : ""}…
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={styles.stateScreen}>
        <div style={styles.stateInner}>
          <AlertCircle size={28} style={{ color: "#b91c1c" }} />
          <p style={styles.stateText}>{error}</p>
          <button
            onClick={() => window.location.reload()}
            style={styles.textButton}
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.wrap}>
        <button onClick={() => navigate("/dashboard")} style={styles.back}>
          <ArrowLeft size={14} /> Dashboard
        </button>

        <header style={styles.header}>
          <div>
            <h1 style={styles.title}>Join a Jumuia</h1>
            <p style={styles.subtitle}>
              {user?.fullName
                ? `${user.fullName.split(" ")[0]}, select the jumuia you belong to.`
                : "Select the jumuia you belong to."}{" "}
              You can only be part of one.
            </p>
          </div>
          <span style={styles.count}>
            {jumuiaList.length} {jumuiaList.length === 1 ? "group" : "groups"}
          </span>
        </header>

        <div style={styles.searchRow}>
          <Search size={16} style={styles.searchIcon} />
          <input
            type="text"
            placeholder="Search by name or description"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={styles.searchInput}
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm("")}
              style={styles.searchClear}
              aria-label="Clear search"
            >
              <X size={12} />
            </button>
          )}
        </div>

        {filteredJumuia.length === 0 ? (
          <div style={styles.empty}>
            <p style={styles.emptyTitle}>
              {searchTerm
                ? `No groups match "${searchTerm}"`
                : "No jumuia groups available right now"}
            </p>
            {searchTerm && (
              <button onClick={() => setSearchTerm("")} style={styles.textButton}>
                Clear search
              </button>
            )}
          </div>
        ) : (
          <ul style={styles.list}>
            {filteredJumuia.map((j, i) => {
              const isJoined = joinedJumuia === j.id;
              const isLocked = joinedJumuia && joinedJumuia !== j.id;
              const isJoining = joiningId === j.id;

              return (
                <li
                  key={j.id}
                  style={{
                    ...styles.row,
                    ...(isJoined ? styles.rowJoined : {}),
                    ...(isLocked ? styles.rowLocked : {}),
                  }}
                >
                  <span style={styles.index}>
                    {String(i + 1).padStart(2, "0")}
                  </span>

                  <div style={styles.info}>
                    <div style={styles.nameRow}>
                      <span style={styles.name}>{j.name}</span>
                      {isJoined && (
                        <span style={styles.joinedTag}>
                          <Check size={11} /> Joined
                        </span>
                      )}
                    </div>
                    {j.description && (
                      <p style={styles.desc}>{j.description}</p>
                    )}

                    {j.whatsappLink && (
                      <a
                        href={j.whatsappLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => handleWhatsAppClick(j, e)}
                        style={{
                          ...styles.waLink,
                          ...(isJoined ? {} : styles.waLinkDisabled),
                        }}
                      >
                        <FaWhatsapp size={13} />
                        {isJoined
                          ? "Open WhatsApp group"
                          : "WhatsApp group (join first)"}
                      </a>
                    )}
                  </div>

                  <div style={styles.action}>
                    {isJoining ? (
                      <span style={styles.quietText}>Joining…</span>
                    ) : isJoined ? (
                      <span style={styles.joinedText}>Your jumuia</span>
                    ) : isLocked ? (
                      <span style={styles.quietText}>Unavailable</span>
                    ) : (
                      <button
                        onClick={() => handleJoin(j.id)}
                        style={styles.joinBtn}
                        onMouseEnter={(e) =>
                          (e.currentTarget.style.background = "#27272a")
                        }
                        onMouseLeave={(e) =>
                          (e.currentTarget.style.background = "#18181b")
                        }
                      >
                        Join
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {!joinedJumuia && jumuiaList.length > 0 && (
          <p style={styles.footnote}>
            Joining unlocks that group's WhatsApp chat. You can only belong to
            one jumuia, so pick carefully.
          </p>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#ffffff",
    padding: "0 20px 80px",
    fontFamily:
      "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif",
    color: "#18181b",
  },
  wrap: {
    maxWidth: "720px",
    margin: "0 auto",
    paddingTop: "40px",
  },
  back: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    background: "none",
    border: "none",
    padding: 0,
    fontSize: "13px",
    color: "#71717a",
    cursor: "pointer",
    fontFamily: "inherit",
    marginBottom: "36px",
  },
  header: {
    display: "flex",
    alignItems: "flex-end",
    justifyContent: "space-between",
    borderBottom: "1px solid #18181b",
    paddingBottom: "14px",
    gap: "16px",
    flexWrap: "wrap",
  },
  title: {
    fontSize: "20px",
    fontWeight: 600,
    margin: 0,
    letterSpacing: "-0.01em",
  },
  subtitle: {
    fontSize: "13px",
    color: "#71717a",
    margin: "6px 0 0",
    lineHeight: 1.5,
    maxWidth: "480px",
  },
  count: {
    fontSize: "12px",
    color: "#a1a1aa",
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
  },
  searchRow: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    marginTop: "20px",
    marginBottom: "4px",
  },
  searchIcon: {
    position: "absolute",
    left: "12px",
    color: "#a1a1aa",
    pointerEvents: "none",
  },
  searchInput: {
    width: "100%",
    padding: "10px 36px 10px 36px",
    fontSize: "13px",
    fontFamily: "inherit",
    border: "1px solid #e4e4e7",
    borderRadius: "8px",
    outline: "none",
    color: "#18181b",
    background: "#fafafa",
  },
  searchClear: {
    position: "absolute",
    right: "10px",
    width: "20px",
    height: "20px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    border: "none",
    borderRadius: "4px",
    background: "#e4e4e7",
    color: "#52525b",
    cursor: "pointer",
  },
  list: {
    listStyle: "none",
    margin: 0,
    padding: 0,
  },
  row: {
    display: "flex",
    alignItems: "flex-start",
    gap: "16px",
    padding: "20px 8px",
    borderBottom: "1px solid #f1f1f1",
    transition: "background 0.12s",
  },
  rowJoined: {
    background: "#f8faf9",
  },
  rowLocked: {
    opacity: 0.55,
  },
  index: {
    fontSize: "12px",
    color: "#a1a1aa",
    fontVariantNumeric: "tabular-nums",
    width: "22px",
    flexShrink: 0,
    paddingTop: "2px",
  },
  info: {
    flex: 1,
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: "4px",
  },
  nameRow: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    flexWrap: "wrap",
  },
  name: {
    fontSize: "15px",
    fontWeight: 500,
    color: "#18181b",
  },
  joinedTag: {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    fontSize: "11px",
    fontWeight: 500,
    color: "#15803d",
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    borderRadius: "4px",
    padding: "1px 6px",
  },
  desc: {
    fontSize: "13px",
    color: "#71717a",
    margin: 0,
    lineHeight: 1.5,
  },
  waLink: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    marginTop: "6px",
    fontSize: "12.5px",
    color: "#15803d",
    textDecoration: "none",
    width: "fit-content",
  },
  waLinkDisabled: {
    color: "#a1a1aa",
    cursor: "not-allowed",
  },
  action: {
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    paddingTop: "2px",
  },
  joinBtn: {
    padding: "7px 18px",
    fontSize: "13px",
    fontWeight: 500,
    fontFamily: "inherit",
    color: "#ffffff",
    background: "#18181b",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    transition: "background 0.15s",
  },
  joinedText: {
    fontSize: "12.5px",
    color: "#15803d",
    fontWeight: 500,
  },
  quietText: {
    fontSize: "12.5px",
    color: "#a1a1aa",
  },
  empty: {
    padding: "60px 8px",
    textAlign: "center",
  },
  emptyTitle: {
    fontSize: "14px",
    color: "#52525b",
    margin: "0 0 12px",
  },
  textButton: {
    background: "none",
    border: "none",
    padding: 0,
    fontSize: "13px",
    color: "#18181b",
    textDecoration: "underline",
    cursor: "pointer",
    fontFamily: "inherit",
  },
  footnote: {
    fontSize: "12px",
    color: "#a1a1aa",
    marginTop: "32px",
    lineHeight: 1.6,
  },
  stateScreen: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#ffffff",
    fontFamily:
      "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif",
    padding: "0 20px",
  },
  stateInner: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "14px",
    textAlign: "center",
  },
  stateText: {
    fontSize: "13px",
    color: "#71717a",
    margin: 0,
  },
  spinner: {
    width: "20px",
    height: "20px",
    border: "2px solid #e4e4e7",
    borderTopColor: "#18181b",
    borderRadius: "50%",
    animation: "spin 0.7s linear infinite",
  },
};

// Inject keyframes once
if (typeof document !== "undefined" && !document.getElementById("jj-keyframes")) {
  const s = document.createElement("style");
  s.id = "jj-keyframes";
  s.textContent = `@keyframes spin { to { transform: rotate(360deg); } }`;
  document.head.appendChild(s);
}

export default JoinJumuia;
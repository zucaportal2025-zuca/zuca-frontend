
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";

const GameIcon = ({ type, size = 34 }) => {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };

  const icons = {
    tictactoe: (
      <svg {...common}>
        <path d="M9 3v18M15 3v18M3 9h18M3 15h18" />
        <circle cx="6" cy="6" r="1.3" />
        <path d="m17 5 3 3m0-3-3 3" />
        <circle cx="6" cy="18" r="1.3" />
        <path d="m17 16 3 3m0-3-3 3" />
      </svg>
    ),
    snake: (
      <svg {...common}>
        <path d="M5 7h5a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h8a3 3 0 0 0 0-6h-1" />
        <path d="M5 7 3 5m2 2-2 2" />
        <circle cx="17" cy="10" r="1" />
        <path d="M17 7V5" />
      </svg>
    ),
    trivia: (
      <svg {...common}>
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21z" />
        <path d="M4 5.5v13A2.5 2.5 0 0 1 6.5 16H20" />
        <path d="M12 7a2 2 0 1 1 2 2c-1 0-1.5.8-1.5 1.5" />
        <path d="M12.5 13.5h.01" />
      </svg>
    ),
    chess: (
      <svg {...common}>
        <path d="M8 21h12M10 18h8M11 18c0-2 1-3 3-5l-2-2 2-3 2 2 2-2-3-3-3 2-2-2-3 3 2 3c-2 2-3 4-3 7" />
        <path d="M11 5 9 3M15 3l1 2" />
      </svg>
    ),
  };

  return icons[type] || null;
};

const games = [
  {
    id: "tictactoe",
    name: "Tic Tac Toe",
    description: "Play the classic game against the computer or challenge a friend.",
    type: "tictactoe",
  },
  {
    id: "snake",
    name: "Snake",
    description: "Collect food, grow longer and avoid hitting the walls.",
    type: "snake",
  },
  {
    id: "trivia",
    name: "Bible Trivia",
    description: "Test your knowledge of the Bible with challenging questions.",
    type: "trivia",
  },
  {
    id: "chess",
    name: "Chess",
    description: "Develop your strategy and challenge another player.",
    type: "chess",
  },
];

function Games() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    try {
      const storedUser = localStorage.getItem("user");
      setUser(storedUser ? JSON.parse(storedUser) : null);
    } catch (error) {
      console.error("Error loading user:", error);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  if (loading) {
    return (
      <div style={styles.loading}>
        <div style={styles.spinner} />
        <span>Loading games...</span>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.35 }}
      style={styles.container}
    >
      <div style={styles.content}>
        <div style={styles.header}>
          <button
            onClick={() => navigate("/dashboard")}
            style={styles.backButton}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "#123665";
              e.currentTarget.style.color = "#fff";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "#fff";
              e.currentTarget.style.color = "#475569";
            }}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round"
              strokeLinejoin="round">
              <path d="m15 18-6-6 6-6M9 12h12" />
            </svg>
            Back
          </button>

          <div style={styles.heading}>
            <h1 style={styles.title}>Games Arcade</h1>
            <p style={styles.subtitle}>
              Take a break and enjoy some friendly competition.
            </p>
          </div>
        </div>

        <div style={styles.welcome}>
          <div>
            <h2 style={styles.welcomeTitle}>
              Welcome{user?.fullName ? `, ${user.fullName.split(" ")[0]}` : ""}
            </h2>
            <p style={styles.welcomeText}>
              Choose a game below to get started.
            </p>
          </div>
          <div style={styles.count}>
            <span style={styles.countNumber}>04</span>
            <span style={styles.countLabel}>GAMES</span>
          </div>
        </div>

        <div style={styles.sectionHeader}>
          <h2 style={styles.sectionTitle}>Available Games</h2>
          <span style={styles.sectionSubtitle}>Select a game to play</span>
        </div>

        <div style={styles.grid}>
          {games.map((game, index) => (
            <motion.div
              key={game.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.07 }}
              whileHover={{ y: -3 }}
              onClick={() => navigate(`/games/${game.id}`)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  navigate(`/games/${game.id}`);
                }
              }}
              role="button"
              tabIndex={0}
              style={styles.card}
            >
              <div style={styles.cardTop}>
                <div style={styles.iconBox}>
                  <GameIcon type={game.type} />
                </div>
                <svg
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M7 17 17 7M7 7h10v10" />
                </svg>
              </div>

              <h3 style={styles.gameName}>{game.name}</h3>
              <p style={styles.description}>{game.description}</p>

              <div style={styles.cardFooter}>
                <span>Play Now</span>
                <svg width="17" height="17" viewBox="0 0 24 24"
                  fill="none" stroke="currentColor" strokeWidth="2"
                  strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14m-6-6 6 6-6 6" />
                </svg>
              </div>
            </motion.div>
          ))}
        </div>

        <div style={styles.footer}>
          © {new Date().getFullYear()} ZUCA Portal
        </div>
      </div>
    </motion.div>
  );
}

const styles = {
  container: {
    minHeight: "100vh",
    background: "#F8FAFC",
    padding: "28px 24px 65px",
    fontFamily: "'Inter', 'Segoe UI', sans-serif",
    color: "#1E293B",
  },
  content: {
    maxWidth: "1150px",
    margin: "0 auto",
  },
  loading: {
    minHeight: "60vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "12px",
    color: "#64748B",
  },
  spinner: {
    width: "23px",
    height: "23px",
    border: "2px solid #E2E8F0",
    borderTopColor: "#123665",
    borderRadius: "50%",
    animation: "gamesSpin 0.8s linear infinite",
  },
  header: {
    display: "flex",
    alignItems: "center",
    gap: "20px",
    marginBottom: "28px",
  },
  backButton: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    background: "#fff",
    border: "1px solid #E2E8F0",
    borderRadius: "7px",
    padding: "10px 15px",
    color: "#475569",
    fontSize: "13px",
    fontWeight: "600",
    cursor: "pointer",
    transition: "all .2s ease",
  },
  heading: {
    flex: 1,
  },
  title: {
    margin: 0,
    fontSize: "27px",
    fontWeight: "700",
    color: "#123665",
    letterSpacing: "-0.5px",
  },
  subtitle: {
    color: "#64748B",
    fontSize: "13px",
    margin: "5px 0 0",
  },
  welcome: {
    background: "#fff",
    border: "1px solid #E2E8F0",
    borderLeft: "4px solid #123665",
    borderRadius: "8px",
    padding: "20px 23px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "32px",
  },
  welcomeTitle: {
    fontSize: "19px",
    fontWeight: "700",
    color: "#123665",
    margin: 0,
  },
  welcomeText: {
    color: "#64748B",
    fontSize: "13px",
    margin: "6px 0 0",
  },
  count: {
    textAlign: "center",
    paddingLeft: "24px",
    borderLeft: "1px solid #E2E8F0",
    minWidth: "75px",
  },
  countNumber: {
    display: "block",
    fontSize: "25px",
    fontWeight: "700",
    color: "#123665",
  },
  countLabel: {
    fontSize: "9px",
    color: "#94A3B8",
    fontWeight: "700",
    letterSpacing: "1px",
  },
  sectionHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: "10px",
    marginBottom: "17px",
  },
  sectionTitle: {
    fontSize: "17px",
    fontWeight: "700",
    margin: 0,
    color: "#1E293B",
  },
  sectionSubtitle: {
    fontSize: "12px",
    color: "#94A3B8",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 245px), 1fr))",
    gap: "17px",
  },
  card: {
    background: "#fff",
    border: "1px solid #E2E8F0",
    borderRadius: "9px",
    padding: "21px",
    cursor: "pointer",
    transition: "box-shadow .2s ease, border-color .2s ease",
    boxShadow: "0 2px 5px rgba(15,23,42,0.025)",
  },
  cardTop: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: "21px",
  },
  iconBox: {
    width: "55px",
    height: "55px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "8px",
    background: "#EFF4FA",
    color: "#123665",
  },
  gameName: {
    fontSize: "16px",
    fontWeight: "700",
    color: "#1E293B",
    margin: "0 0 8px",
  },
  description: {
    fontSize: "12px",
    lineHeight: "1.7",
    color: "#64748B",
    minHeight: "42px",
    margin: 0,
  },
  cardFooter: {
    borderTop: "1px solid #EEF1F5",
    marginTop: "17px",
    paddingTop: "13px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    color: "#123665",
    fontSize: "12px",
    fontWeight: "700",
  },
  footer: {
    borderTop: "1px solid #E2E8F0",
    marginTop: "45px",
    paddingTop: "18px",
    textAlign: "center",
    color: "#94A3B8",
    fontSize: "11px",
  },
};

export default Games;

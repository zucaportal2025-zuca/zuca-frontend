// frontend/src/pages/HymnBook.jsx
import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import { useSearchParams, useNavigate } from "react-router-dom";
import {
  FiSearch,
  FiHeart,
  FiShare2,
  FiCopy,
  FiPlus,
  FiUpload,
  FiX,
} from "react-icons/fi";
import {
  BsWhatsapp,
  BsTelegram,
  BsTwitter,
} from "react-icons/bs";
import {
  GiPrayerBeads,
} from "react-icons/gi";
import { IoTimeOutline } from "react-icons/io5";
import { Link } from "react-router-dom";
import BASE_URL from "../api";
import { FaMusic } from "react-icons/fa";
import SmartTicker from "../components/SmartTicker";
import { prefetchById, prefetchByTitle } from "../lib/hymnCache";

export default function HymnBook() {
  const [searchParams] = useSearchParams();
  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [favorites, setFavorites] = useState([]);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  const [viewMode, setViewMode] = useState("grid");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [totalSongs, setTotalSongs] = useState(0);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [shareModal, setShareModal] = useState(null);
  const initialLoadDone = useRef(false);
  const backButtonRef = useRef(null);

  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
    const [newHymnModal, setNewHymnModal] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newReference, setNewReference] = useState("");
  const [newLyrics, setNewLyrics] = useState("");
  const [creating, setCreating] = useState(false);
  const [extractingNew, setExtractingNew] = useState(false);
  const [isSearchingLive, setIsSearchingLive] = useState(false);
  const debounceTimer = useRef(null);

  const allSongsRef = useRef([]);
  const songsLoadedRef = useRef(false);

  const token = localStorage.getItem("token");
  const navigate = useNavigate();

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem("songFavorites");
    if (saved) setFavorites(JSON.parse(saved));

    const viewed = localStorage.getItem("recentSongs");
    if (viewed) setRecentlyViewed(JSON.parse(viewed).slice(0, 5));
  }, []);

  useEffect(() => {
    localStorage.setItem("songFavorites", JSON.stringify(favorites));
  }, [favorites]);

  const fetchSongs = useCallback(async (pageNum = 1, search = "", reset = false, isInitial = false) => {
    try {
      if (pageNum === 1) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }

      const params = new URLSearchParams({
        page: pageNum,
        limit: 20,
      });

      if (search) {
        params.append("search", search);
      }

      const res = await axios.get(`${BASE_URL}/api/songs?${params.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      let newSongs = res.data?.songs || [];

      if (search && newSongs.length > 0) {
        const searchLower = search.toLowerCase();
        newSongs.sort((a, b) => {
          const aTitleMatch = a.title?.toLowerCase().includes(searchLower);
          const bTitleMatch = b.title?.toLowerCase().includes(searchLower);

          if (aTitleMatch && !bTitleMatch) return -1;
          if (!aTitleMatch && bTitleMatch) return 1;
          return 0;
        });
      }

      if (reset || pageNum === 1) {
        setSongs(newSongs);
      } else {
        setSongs((prev) => [...(prev || []), ...newSongs]);
      }

      setHasMore(res.data?.hasMore || false);

      if (res.data?.total) {
        setTotalSongs(res.data.total);
      }
    } catch (err) {
      console.error(err);
      showToast("❌ Failed to load songs");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [token]);

  const fetchSuggestions = useCallback(async (query) => {
    if (!query || query.trim().length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    setIsSearchingLive(true);
    try {
      const params = new URLSearchParams({ search: query, limit: 8 });
      const res = await axios.get(`${BASE_URL}/api/songs?${params.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const items = res.data?.songs || [];
      setSuggestions(items);
      setShowSuggestions(items.length > 0);
    } catch (err) {
      console.error("Suggestions error:", err);
      setSuggestions([]);
      setShowSuggestions(false);
    } finally {
      setIsSearchingLive(false);
    }
  }, [token]);

  useEffect(() => {
    if (songsLoadedRef.current) return;
    songsLoadedRef.current = true;

    axios
      .get(`${BASE_URL}/api/songs`, {
        params: { limit: 10000 },
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      .then((res) => {
        const items = res.data?.songs || [];
        allSongsRef.current = items.map((s) => ({
          id: s.id,
          title: s.title || "",
          reference: s.reference || "",
          preview: s.firstLine || "",
          _t: (s.title || "").toLowerCase(),
          _r: (s.reference || "").toLowerCase(),
          _f: (s.firstLine || "").toLowerCase(),
        }));
        console.log(`[hymns] preloaded ${allSongsRef.current.length} songs`);
      })
      .catch((err) => {
        console.error("[hymns] preload failed:", err);
        songsLoadedRef.current = false;
      });
  }, [token]);

  const performLocalSearch = useCallback((query) => {
    const q = (query || "").trim().toLowerCase();

    if (q.length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      setIsSearchingLive(false);
      return;
    }

    if (!songsLoadedRef.current || allSongsRef.current.length === 0) {
      fetchSuggestions(query);
      return;
    }

    const all = allSongsRef.current;
    const hits = [];

    for (let i = 0; i < all.length; i++) {
      const s = all[i];
      let score = 0;
      if (s._t.includes(q)) score = s._t.startsWith(q) ? 4 : 3;
      else if (s._r.includes(q)) score = 2;
      else if (s._f.includes(q)) score = 1;
      else continue;
      hits.push({ score, song: s });
    }

    hits.sort(
      (a, b) => b.score - a.score || a.song.title.localeCompare(b.song.title)
    );

    const results = hits.slice(0, 8).map(({ song }) => ({
      id: song.id,
      title: song.title,
      reference: song.reference,
      firstLine: song.preview,
    }));

    setSuggestions(results);
    setShowSuggestions(results.length > 0);
    setIsSearchingLive(false);
  }, [fetchSuggestions]);

  useEffect(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);

    if (searchInput.trim().length >= 2) {
      debounceTimer.current = setTimeout(() => {
        performLocalSearch(searchInput);
      }, 120);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }

    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [searchInput, performLocalSearch]);

  useEffect(() => {
    if (!token || suggestions.length === 0) return;
    suggestions.slice(0, 3).forEach((s) =>
      prefetchById({ id: s.id, title: s.title }, token)
    );
  }, [suggestions, token]);

  const localMatchCount = useMemo(() => {
    const q = activeSearch.trim().toLowerCase();
    if (!q) return null;
    if (!songsLoadedRef.current || allSongsRef.current.length === 0) return null;
    let count = 0;
    const all = allSongsRef.current;
    for (let i = 0; i < all.length; i++) {
      const s = all[i];
      if (s._t.includes(q) || s._r.includes(q) || s._f.includes(q)) count++;
    }
    return count;
  }, [activeSearch]);

  useEffect(() => {
    if (!token || songs.length === 0) return;
    let cancelled = false;
    (async () => {
      for (const s of songs.slice(0, 12)) {
        if (cancelled) break;
        prefetchById(s, token);
        await new Promise((r) => setTimeout(r, 120));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [songs, token]);

  const selectSuggestion = (suggestion) => {
    setShowSuggestions(false);
    setSuggestions([]);
    setSearchInput("");
    navigate(
      `/hymn/${encodeURIComponent(suggestion.title)}?id=${suggestion.id}`
    );
  };

  useEffect(() => {
    if (initialLoadDone.current) return;
    initialLoadDone.current = true;

    const searchQuery = searchParams.get("search");
    const savedSearch = sessionStorage.getItem("hymnSearch");
    const initialSearch = searchQuery || savedSearch || "";

    const cached = sessionStorage.getItem("hymnBookCache");
    if (cached && !searchQuery && !savedSearch) {
      try {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed.songs) && parsed.songs.length > 0) {
          setSongs(parsed.songs);
          setPage(parsed.page || 1);
          setActiveSearch(parsed.activeSearch || "");
          setSearchInput(parsed.activeSearch || "");
          setHasMore(!!parsed.hasMore);
          setTotalSongs(parsed.totalSongs || 0);
          return;
        }
      } catch (e) {
        console.warn("hymnBookCache parse failed", e);
        sessionStorage.removeItem("hymnBookCache");
      }
    }

    if (initialSearch) {
      setSearchInput(initialSearch);
      setActiveSearch(initialSearch);
      fetchSongs(1, initialSearch, true, true);
      if (savedSearch) sessionStorage.removeItem("hymnSearch");
    } else {
      fetchSongs(1, "", true, true);
    }
  }, []);

  useEffect(() => {
    if (!songs || songs.length === 0) return;
    try {
      sessionStorage.setItem("hymnBookCache", JSON.stringify({
        songs,
        page,
        activeSearch,
        hasMore,
        totalSongs,
      }));
    } catch (e) {
      // quota exceeded
    }
  }, [songs, page, activeSearch, hasMore, totalSongs]);

  const handleSearch = () => {
    if (searchInput === activeSearch) return;
    setActiveSearch(searchInput);
    setPage(1);
    sessionStorage.removeItem("hymnBookCache");
    fetchSongs(1, searchInput, true, false);
    setShowSuggestions(false);
  };

  const clearSearch = () => {
    setSearchInput("");
    setActiveSearch("");
    setShowFavoritesOnly(false);
    setPage(1);
    sessionStorage.removeItem("hymnBookCache");
    fetchSongs(1, "", true, false);
    setSuggestions([]);
    setShowSuggestions(false);
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  const loadMore = () => {
    if (!loadingMore && hasMore) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchSongs(nextPage, activeSearch, false, false);
    }
  };

  const safeSongs = songs || [];

  const displayedSongs = showFavoritesOnly
    ? safeSongs.filter((song) => favorites.includes(song?.id))
    : safeSongs;

  const trackView = (song) => {
    if (!song) return;
    const updated = [song, ...(recentlyViewed || []).filter((s) => s?.id !== song.id)].slice(0, 5);
    setRecentlyViewed(updated);
    localStorage.setItem("recentSongs", JSON.stringify(updated));
  };

  const toggleFavorite = (id, e) => {
    e?.stopPropagation();
    const newFavorites = favorites.includes(id)
      ? favorites.filter((x) => x !== id)
      : [...favorites, id];
    setFavorites(newFavorites);
    showToast(newFavorites.includes(id) ? "❤️ Added to favorites" : "❤️ Removed from favorites");
  };

  const copyToClipboard = (song) => {
    if (!song) return;
    const text = `${song.title || ""}\n${song.reference ? `(${song.reference})\n` : ""}\n${song.firstLine || ""}`;
    navigator.clipboard.writeText(text);
    showToast("📋 Song info copied!");
  };

  const shareSong = (song, platform) => {
    if (!song) return;

    const hymnUrl = `${window.location.origin}/hymn/${encodeURIComponent(song.title)}`;
    const text = `Check out this hymn: ${song.title || ""} ${song.reference ? `(${song.reference})` : ""}`;
    const fullMessage = `${text}\n\n🔗 ${hymnUrl}`;

    if (platform === "whatsapp") {
      window.open(`https://wa.me/?text=${encodeURIComponent(fullMessage)}`, "_blank");
    } else if (platform === "telegram") {
      window.open(`https://t.me/share/url?url=${encodeURIComponent(hymnUrl)}&text=${encodeURIComponent(text)}`, "_blank");
    } else if (platform === "twitter") {
      window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(fullMessage)}`, "_blank");
    } else {
      navigator.clipboard.writeText(`${text}\n\n🔗 ${hymnUrl}`);
      showToast("📋 Link copied to clipboard!");
    }
  };

  const showToast = (message) => {
    const toast = document.createElement("div");
    toast.textContent = message;
    toast.style.cssText = toastStyle;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  };

    /* ---------- New hymn modal ---------- */
  const openNewHymnModal = () => {
    setNewTitle("");
    setNewReference("");
    setNewLyrics("");
    setNewHymnModal(true);
  };

  const handleNewImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExtractingNew(true);
    showToast("Extracting lyrics...");
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await axios.post(
        `${BASE_URL}/api/songs/extract-lyrics-from-image`,
        fd,
        { headers: { Authorization: `Bearer ${token}`, "Content-Type": "multipart/form-data" } }
      );
      if (res.data?.lyrics) {
        setNewLyrics(res.data.lyrics);
        showToast("Extracted — review and save");
      } else {
        showToast("No lyrics extracted");
      }
    } catch (err) {
      console.error(err);
      showToast("Could not extract lyrics");
    } finally {
      setExtractingNew(false);
      e.target.value = "";
    }
  };

  const createNewHymn = async () => {
    if (!newTitle.trim()) {
      showToast("Please enter a title");
      return;
    }
    if (creating) return;
    setCreating(true);
    try {
      const res = await axios.post(
        `${BASE_URL}/api/songs`,
        { title: newTitle.trim(), lyrics: newLyrics, reference: newReference.trim() },
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );
      if (res.data?.song) {
        showToast("Hymn added");
        setNewHymnModal(false);
        // Refresh the list + navigate
        sessionStorage.removeItem("hymnBookCache");
        songsLoadedRef.current = false;
        navigate(`/hymn/${encodeURIComponent(res.data.song.title)}`);
      }
    } catch (err) {
      console.error(err);
      const msg = err?.response?.data?.error || "Could not create hymn";
      showToast(msg);
    } finally {
      setCreating(false);
    }
  };

  if (loading && page === 1 && songs.length === 0) {
    return (
      <div style={container}>
        <div style={headerSection}>
          <div style={skeletonHeader} />
        </div>
        <div style={skeletonGrid}>
          {[...Array(8)].map((_, i) => (
            <div key={i} style={skeletonCard}>
              <div style={skeletonIcon} />
              <div style={skeletonContent}>
                <div style={skeletonTitle} />
                <div style={skeletonLine} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={container}
    >
      <div style={headerSection}>
        <SmartTicker />
        <div style={headerTop}>
          <div style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "10px",
            flexWrap: "wrap",
          }}>
            <div style={titleWrapper}>
              <div style={titleIcon}><FaMusic color="#000000" /></div>
              <div>
                <h1 style={title}>ZUCA LYRICS BOOK</h1>
                <p style={titleSub}>{totalSongs || safeSongs.length || 0} hymns</p>
              </div>
            </div>

            <Link
              to="/dashboard"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 16px",
                background: "white",
                border: "2px solid #000000",
                borderRadius: "50px",
                color: "#000000",
                textDecoration: "none",
                fontSize: "13px",
                fontWeight: "600",
                whiteSpace: "nowrap",
                transition: "all 0.2s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "#4f46e5";
                e.currentTarget.style.color = "white";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "white";
                e.currentTarget.style.color = "#4f46e5";
              }}
            >
              ← Home
            </Link>

                        <button
              onClick={openNewHymnModal}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 16px",
                background: "#0f0f0f",
                border: "2px solid #0f0f0f",
                borderRadius: "50px",
                color: "#ffffff",
                fontSize: "13px",
                fontWeight: 600,
                whiteSpace: "nowrap",
                cursor: "pointer",
                transition: "all 0.2s ease",
                fontFamily: "inherit",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "#262626";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "#0f0f0f";
              }}
            >
              <FiPlus size={14} /> New Hymn
            </button>
          </div>
        </div>

        <div style={compactStats}>
          <motion.div
            style={compactStat}
            whileTap={{ scale: 0.95 }}
            onClick={() => {
              setShowFavoritesOnly(false);
              clearSearch();
            }}
          >
            <span style={compactStatValue}>{totalSongs || safeSongs.length || 0}</span>
            <span style={compactStatLabel}>Total</span>
          </motion.div>
          <motion.div
            style={compactStat}
            whileTap={{ scale: 0.95 }}
          >
            <span style={compactStatValue}>{safeSongs.length || 0}</span>
            <span style={compactStatLabel}>Loaded</span>
          </motion.div>
          <motion.div
            style={compactStat}
            whileTap={{ scale: 0.95 }}
            onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
          >
            <span style={{ ...compactStatValue, color: showFavoritesOnly ? "#ec4899" : "#64748b" }}>
              <FiHeart style={{ fill: showFavoritesOnly ? "#ec4899" : "none" }} />
            </span>
            <span style={compactStatLabel}>Fav</span>
          </motion.div>
          <motion.div
            style={compactStat}
            whileTap={{ scale: 0.95 }}
            onClick={() => setViewMode(viewMode === "grid" ? "list" : "grid")}
          >
            <span style={compactStatValue}>
              {viewMode === "grid" ? "☷" : "▦"}
            </span>
            <span style={compactStatLabel}>View</span>
          </motion.div>
        </div>

        <div style={searchContainer}>
          <div style={searchWrapper}>
            <FiSearch style={searchIcon} />
            <input
              type="text"
              placeholder="Search by title or lyrics..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyPress={handleKeyPress}
              onFocus={() => {
                if (suggestions.length > 0 && searchInput.trim().length >= 2) {
                  setShowSuggestions(true);
                }
              }}
              onBlur={() => setShowSuggestions(false)}
              style={searchInputStyle}
            />
            {searchInput && (
              <button onClick={clearSearch} style={searchClearBtn}>
                ✕
              </button>
            )}
            {showSuggestions && suggestions.length > 0 && (
              <div style={suggestionsContainer}>
                {suggestions.map((suggestion, index) => (
                  <div
                    key={suggestion.id}
                    style={{
                      ...suggestionItem,
                      animationDelay: `${index * 0.03}s`,
                    }}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      prefetchById({ id: suggestion.id, title: suggestion.title }, token);
                    }}
                    onMouseEnter={() =>
                      prefetchById({ id: suggestion.id, title: suggestion.title }, token)
                    }
                    onTouchStart={() =>
                      prefetchById({ id: suggestion.id, title: suggestion.title }, token)
                    }
                    onClick={() => selectSuggestion(suggestion)}
                  >
                    <div style={suggestionIcon}>🎵</div>
                    <div style={suggestionContent}>
                      <div style={suggestionTitle}>{suggestion.title}</div>
                      {suggestion.reference && (
                        <div style={suggestionPreview}>{suggestion.reference}</div>
                      )}
                      {suggestion.firstLine && (
                        <div style={suggestionPreview}>
                          {suggestion.firstLine.substring(0, 60)}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <button onClick={handleSearch} style={searchButton}>
            <FiSearch /> Search
          </button>
        </div>

        <div style={resultsCount}>
          <span style={resultsBold}>{displayedSongs?.length || 0}</span> hymns shown
          {totalSongs > 0 && !activeSearch && ` of ${totalSongs} total`}
          {activeSearch && ` matching "${activeSearch}"`}
          {activeSearch && loading && localMatchCount !== null && (
            <span style={{ marginLeft: 6, color: "#94a3b8" }}>
              (~{localMatchCount} matches)
            </span>
          )}
          {showFavoritesOnly && " • Favorites only"}
        </div>

        {recentlyViewed?.length > 0 && !activeSearch && !showFavoritesOnly && (
          <div style={recentSection}>
            <div style={recentHeader}>
              <IoTimeOutline size={14} />
              <span>Recently viewed</span>
            </div>
            <div style={recentList}>
              {recentlyViewed.map((song) => song && (
                <Link
                  to={`/hymn/${encodeURIComponent(song.title)}`}
                  key={song.id}
                  style={recentItem}
                  onClick={() => trackView(song)}
                  onMouseEnter={() => prefetchById(song, token)}
                  onFocus={() => prefetchById(song, token)}
                >
                  <span style={recentTitle}>{song.title || ""}</span>
                  {song.reference && <span style={recentRef}>{song.reference}</span>}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      <div style={viewMode === "grid" ? songsGrid : songsList}>
        <AnimatePresence>
          {displayedSongs?.map((song) => song && (
            <motion.div
              key={song.id}
              layout
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              style={{
                ...songCard,
                ...(viewMode === "list" && songCardList),
              }}
            >
              <Link
                to={`/hymn/${encodeURIComponent(song.title)}`}
                style={{ textDecoration: "none", color: "inherit", flex: 1 }}
                onClick={() => trackView(song)}
                onMouseEnter={() => prefetchById(song, token)}
                onFocus={() => prefetchById(song, token)}
                onTouchStart={() => prefetchById(song, token)}
              >
                <div style={songCardHeader}>
                  <div style={songIconWrapper}>
                    <GiPrayerBeads style={songCardIcon} />
                  </div>
                  <div style={songCardInfo}>
                    <div style={songCardTitleRow}>
                      <h3 style={songCardTitle}>{song.title || ""}</h3>
                      {favorites.includes(song.id) && (
                        <FiHeart size={12} color="#ec4899" style={{ fill: "#ec4899" }} />
                      )}
                    </div>
                    {song.reference && (
                      <div style={songCardRef}>{song.reference}</div>
                    )}
                    {song.firstLine && (
                      <div style={songCardPreview}>
                        {song.firstLine}
                      </div>
                    )}
                  </div>
                </div>
              </Link>

              <div style={songCardActions}>
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  onClick={(e) => toggleFavorite(song.id, e)}
                  style={actionIconButton}
                >
                  <FiHeart style={{
                    color: favorites.includes(song.id) ? "#ec4899" : "#94a3b8",
                    fill: favorites.includes(song.id) ? "#ec4899" : "none",
                  }} />
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  onClick={() => copyToClipboard(song)}
                  style={actionIconButton}
                >
                  <FiCopy size={14} />
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  onClick={() => shareSong(song)}
                  style={actionIconButton}
                >
                  <FiShare2 size={14} />
                </motion.button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {hasMore && displayedSongs.length > 0 && (
        <motion.button
          whileTap={{ scale: 0.95 }}
          onClick={loadMore}
          disabled={loadingMore}
          style={loadMoreButton}
        >
          {loadingMore ? (
            <>
              <span style={loadingSpinnerSmall} />
              Loading more...
            </>
          ) : (
            `Load More (${totalSongs - displayedSongs.length} remaining)`
          )}
        </motion.button>
      )}

      {(!displayedSongs || displayedSongs.length === 0) && !loading && (
        <div style={emptyState}>
          <div style={emptyIcon}>🎵</div>
          <h3 style={emptyTitle}>No hymns found</h3>
          <p style={emptyText}>
            {activeSearch
              ? `No hymns matching "${activeSearch}" in title or lyrics`
              : showFavoritesOnly
                ? "You haven't added any favorites yet"
                : "Try searching by title or lyrics"}
          </p>
          <button
            onClick={clearSearch}
            style={emptyButton}
          >
            Clear filters
          </button>
        </div>
      )}

      <AnimatePresence>
        {shareModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={modalOverlay}
            onClick={() => setShareModal(null)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              style={modalContent}
              onClick={(e) => e.stopPropagation()}
            >
              <h3 style={modalTitle}>Share Hymn</h3>
              <p style={modalSongTitle}>{shareModal?.title || ""}</p>

              <div style={modalOptions}>
                <button onClick={() => shareSong(shareModal, "whatsapp")} style={modalOption}>
                  <BsWhatsapp size={24} color="#25D366" />
                  <span>WhatsApp</span>
                </button>
                <button onClick={() => shareSong(shareModal, "telegram")} style={modalOption}>
                  <BsTelegram size={24} color="#0088cc" />
                  <span>Telegram</span>
                </button>
                <button onClick={() => shareSong(shareModal, "twitter")} style={modalOption}>
                  <BsTwitter size={24} color="#1DA1F2" />
                  <span>Twitter</span>
                </button>
              </div>

              <button onClick={() => setShareModal(null)} style={modalClose}>Close</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
            {newHymnModal && (
        <div style={newModalOverlay} onClick={() => !creating && setNewHymnModal(false)}>
          <div style={newModalContent} onClick={(e) => e.stopPropagation()}>
            <div style={newModalHead}>
              <strong>Add New Hymn</strong>
              <button
                style={newModalCloseBtn}
                onClick={() => setNewHymnModal(false)}
                disabled={creating}
                aria-label="Close"
              >
                <FiX size={16} />
              </button>
            </div>

            <div style={newModalBody}>
              <div style={newFormRow}>
                <label style={newFormLabel}>
                  Title <span style={{ color: "#dc2626" }}>*</span>
                </label>
                <input
                  style={newFormInput}
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Enter hymn title"
                  autoFocus
                />
              </div>

              <div style={newFormRow}>
                <label style={newFormLabel}>
                  Reference <span style={{ color: "#94a3b8", fontWeight: 500 }}>(optional)</span>
                </label>
                <input
                  style={newFormInput}
                  type="text"
                  value={newReference}
                  onChange={(e) => setNewReference(e.target.value)}
                  placeholder="e.g. ATM 133 21-F"
                />
              </div>

              <div style={newFormRow}>
                <div style={newFormLabelRow}>
                  <label style={newFormLabel}>Lyrics</label>
                  <label style={newUploadBtn}>
                    <FiUpload size={12} /> {extractingNew ? "Extracting..." : "Extract from image"}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleNewImageUpload}
                      disabled={extractingNew}
                      style={{ display: "none" }}
                    />
                  </label>
                </div>
                <textarea
                  style={newFormTextarea}
                  value={newLyrics}
                  onChange={(e) => setNewLyrics(e.target.value)}
                  placeholder="Write or paste lyrics here, or upload an image of the hymn..."
                  rows={14}
                />
              </div>
            </div>

            <div style={newModalFoot}>
              <button
                style={newBtnCancel}
                onClick={() => setNewHymnModal(false)}
                disabled={creating}
              >
                Cancel
              </button>
              <button
                style={newBtnSave}
                onClick={createNewHymn}
                disabled={creating || extractingNew || !newTitle.trim()}
              >
                {creating ? "Creating..." : "Create Hymn"}
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}

// ====== STYLES ======

const container = {
  padding: "12px",
  maxWidth: "100%",
  fontFamily: "'Inter', -apple-system, sans-serif",
  background: "#f8fafc",
  marginBottom: "60px",
  minHeight: "100vh",
  borderRadius: "0px",
};

const skeletonCard = {
  background: "#ffffff",
  borderRadius: "16px",
  padding: "12px",
  border: "1px solid #e2e8f0",
  display: "flex",
  gap: "12px",
  animation: "pulse 1.5s ease-in-out infinite",
};

const skeletonIcon = {
  width: "36px",
  height: "36px",
  borderRadius: "10px",
  background: "#e2e8f0",
};

const skeletonContent = {
  flex: 1,
};

const skeletonTitle = {
  width: "70%",
  height: "16px",
  background: "#e2e8f0",
  borderRadius: "4px",
  marginBottom: "8px",
};

const skeletonLine = {
  width: "90%",
  height: "12px",
  background: "#e2e8f0",
  borderRadius: "4px",
};

const skeletonHeader = {
  height: "100px",
  background: "#e2e8f0",
  borderRadius: "12px",
  marginBottom: "16px",
};

const skeletonGrid = {
  display: "grid",
  gridTemplateColumns: "repeat(2, 1fr)",
  gap: "10px",
  padding: "12px",
};

const headerSection = {
  marginBottom: "16px",
};

const headerTop = {
  marginBottom: "12px",
};

const titleWrapper = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
};

const titleIcon = {
  width: "44px",
  height: "44px",
  borderRadius: "12px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "22px",
  color: "#ffffff",
};

const title = {
  fontSize: "22px",
  fontWeight: "700",
  color: "#0f172a",
  margin: 0,
};

const titleSub = {
  fontSize: "12px",
  color: "#64748b",
  margin: 0,
};

const compactStats = {
  display: "grid",
  gridTemplateColumns: "repeat(4, 1fr)",
  gap: "6px",
  marginBottom: "12px",
};

const compactStat = {
  background: "#ffffff",
  padding: "10px 4px",
  borderRadius: "12px",
  border: "1px solid #e2e8f0",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "2px",
  cursor: "pointer",
};

const compactStatValue = {
  fontSize: "18px",
  fontWeight: "700",
  color: "#0f172a",
};

const compactStatLabel = {
  fontSize: "10px",
  color: "#64748b",
  textTransform: "uppercase",
};

const searchContainer = {
  marginBottom: "12px",
  display: "flex",
  gap: "8px",
};

const searchWrapper = {
  position: "relative",
  flex: 1,
};

const searchIcon = {
  position: "absolute",
  left: "12px",
  top: "50%",
  transform: "translateY(-50%)",
  color: "#94a3b8",
  fontSize: "14px",
};

const searchInputStyle = {
  width: "100%",
  padding: "12px 12px 12px 40px",
  borderRadius: "30px",
  border: "1px solid #e2e8f0",
  background: "#ffffff",
  fontSize: "14px",
  outline: "none",
};

const searchClearBtn = {
  position: "absolute",
  right: "12px",
  top: "50%",
  transform: "translateY(-50%)",
  background: "none",
  border: "none",
  color: "#94a3b8",
  fontSize: "16px",
  cursor: "pointer",
  padding: "4px 8px",
  borderRadius: "20px",
};

const searchButton = {
  padding: "0 20px",
  background: "#0c0c0eb6",
  color: "white",
  border: "none",
  borderRadius: "30px",
  fontSize: "14px",
  fontWeight: "500",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  gap: "6px",
  whiteSpace: "nowrap",
};

const resultsCount = {
  fontSize: "12px",
  color: "#64748b",
  marginBottom: "12px",
};

const resultsBold = {
  fontWeight: "700",
  color: "#0f172a",
  margin: "0 2px",
};

const recentSection = {
  marginBottom: "16px",
};

const recentHeader = {
  display: "flex",
  alignItems: "center",
  gap: "6px",
  fontSize: "11px",
  color: "#64748b",
  marginBottom: "8px",
  textTransform: "uppercase",
};

const recentList = {
  display: "flex",
  flexWrap: "wrap",
  gap: "6px",
};

const recentItem = {
  padding: "6px 12px",
  background: "#ffffff",
  border: "1px solid #e2e8f0",
  borderRadius: "20px",
  fontSize: "12px",
  color: "#0f172a",
  textDecoration: "none",
  display: "flex",
  alignItems: "center",
  gap: "6px",
};

const recentTitle = {
  fontWeight: "500",
};

const recentRef = {
  fontSize: "9px",
  color: "#64748b",
};

const songsGrid = {
  display: "grid",
  gridTemplateColumns: "repeat(1, 1fr)",
  gap: "11px",
};

const songsList = {
  display: "flex",
  flexDirection: "column",
  gap: "8px",
};

const songCard = {
  background: "#ffffff",
  borderRadius: "16px",
  padding: "12px",
  border: "1px solid #e2e8f0",
  boxShadow: "0 2px 4px rgba(0,0,0,0.02)",
  display: "flex",
  flexDirection: "column",
  gap: "8px",
};

const songCardList = {
  flexDirection: "row",
  alignItems: "center",
};

const songCardHeader = {
  display: "flex",
  gap: "10px",
};

const songIconWrapper = {
  width: "36px",
  height: "36px",
  borderRadius: "10px",
  background: "#f1f5f9",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

const songCardIcon = {
  fontSize: "18px",
  color: "#4f46e5",
};

const songCardInfo = {
  flex: 1,
};

const songCardTitleRow = {
  display: "flex",
  alignItems: "center",
  gap: "6px",
  marginBottom: "2px",
};

const songCardTitle = {
  fontSize: "14px",
  fontWeight: "600",
  color: "#0f172a",
  margin: 0,
  lineHeight: 1.3,
};

const songCardRef = {
  fontSize: "10px",
  color: "#64748b",
  marginBottom: "4px",
};

const songCardPreview = {
  fontSize: "11px",
  color: "#475569",
  lineHeight: 1.4,
  display: "-webkit-box",
  WebkitLineClamp: 2,
  WebkitBoxOrient: "vertical",
  overflow: "hidden",
  textOverflow: "ellipsis",
};

const songCardActions = {
  display: "flex",
  justifyContent: "flex-end",
  gap: "8px",
  marginTop: "4px",
};

const actionIconButton = {
  background: "#f1f5f9",
  border: "none",
  borderRadius: "8px",
  padding: "6px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  color: "#475569",
};

const loadMoreButton = {
  width: "100%",
  padding: "14px",
  background: "#4f46e5",
  color: "white",
  border: "none",
  borderRadius: "30px",
  fontSize: "14px",
  fontWeight: "500",
  cursor: "pointer",
  marginTop: "16px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
};

const loadingSpinnerSmall = {
  width: "16px",
  height: "16px",
  border: "2px solid rgba(255,255,255,0.3)",
  borderTopColor: "white",
  borderRadius: "50%",
  animation: "spin 1s linear infinite",
  display: "inline-block",
};

const emptyState = {
  textAlign: "center",
  padding: "40px 20px",
};

const emptyIcon = {
  fontSize: "48px",
  marginBottom: "16px",
  opacity: 0.5,
};

const emptyTitle = {
  fontSize: "18px",
  fontWeight: "600",
  color: "#0f172a",
  marginBottom: "8px",
};

const emptyText = {
  fontSize: "14px",
  color: "#64748b",
  marginBottom: "20px",
};

const emptyButton = {
  padding: "10px 20px",
  background: "#4f46e5",
  color: "#ffffff",
  border: "none",
  borderRadius: "30px",
  fontSize: "14px",
  fontWeight: "500",
  cursor: "pointer",
};

const modalOverlay = {
  position: "fixed",
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: "rgba(0,0,0,0.5)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "16px",
  zIndex: 1000,
};

const modalContent = {
  background: "#ffffff",
  borderRadius: "24px",
  padding: "24px",
  maxWidth: "320px",
  width: "100%",
};

const modalTitle = {
  fontSize: "18px",
  fontWeight: "700",
  color: "#0f172a",
  marginBottom: "8px",
  textAlign: "center",
};

const modalSongTitle = {
  fontSize: "14px",
  color: "#64748b",
  marginBottom: "20px",
  textAlign: "center",
  padding: "0 10px",
};

const modalOptions = {
  display: "flex",
  justifyContent: "center",
  gap: "16px",
  marginBottom: "20px",
};

const modalOption = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "4px",
  padding: "12px",
  background: "#f8fafc",
  border: "1px solid #e2e8f0",
  borderRadius: "12px",
  cursor: "pointer",
  fontSize: "11px",
  color: "#0f172a",
  flex: 1,
};

const modalClose = {
  width: "100%",
  padding: "12px",
  background: "#4f46e5",
  border: "none",
  borderRadius: "12px",
  color: "#ffffff",
  fontSize: "14px",
  fontWeight: "600",
  cursor: "pointer",
};

const toastStyle = `
  position: fixed;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  background: #0f172a;
  color: white;
  padding: 12px 24px;
  border-radius: 30px;
  font-size: 14px;
  font-weight: 500;
  box-shadow: 0 10px 25px -5px rgba(0,0,0,0.3);
  z-index: 9999;
  animation: slideIn 0.3s ease;
  white-space: nowrap;
  max-width: 90%;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const suggestionsContainer = {
  position: "absolute",
  top: "calc(100% + 8px)",
  left: 0,
  right: 0,
  background: "#39393bfb",
  borderRadius: "16px",
  maxHeight: "400px",
  overflowY: "auto",
  zIndex: 1000,
  boxShadow: "0 10px 25px -5px rgba(0,0,0,0.3)",
  border: "1px solid rgba(255,255,255,0.1)",
};

const suggestionItem = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  padding: "12px 16px",
  cursor: "pointer",
  transition: "background 0.2s",
  borderBottom: "1px solid rgba(255,255,255,0.05)",
  animation: "fadeInUp 0.3s ease backwards",
};

const suggestionIcon = {
  fontSize: "20px",
  minWidth: "32px",
};

const suggestionContent = {
  flex: 1,
};

const suggestionTitle = {
  fontSize: "14px",
  fontWeight: "600",
  color: "white",
  marginBottom: "4px",
};

const suggestionPreview = {
  fontSize: "12px",
  color: "#94a3b8",
};

const newModalOverlay = {
  position: "fixed",
  inset: 0,
  zIndex: 9998,
  background: "rgba(15,23,42,0.65)",
  backdropFilter: "blur(4px)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "16px",
};

const newModalContent = {
  background: "#ffffff",
  borderRadius: "16px",
  width: "100%",
  maxWidth: "640px",
  maxHeight: "92vh",
  display: "flex",
  flexDirection: "column",
  boxShadow: "0 30px 60px -20px rgba(0,0,0,0.55)",
  overflow: "hidden",
};

const newModalHead = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  padding: "16px 20px",
  borderBottom: "1px solid #e5e5e5",
  fontSize: "15px",
  fontWeight: 700,
  color: "#0f0f0f",
};

const newModalCloseBtn = {
  width: "32px",
  height: "32px",
  borderRadius: "8px",
  border: 0,
  background: "#f5f5f5",
  color: "#525252",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
};

const newModalBody = {
  padding: "16px 20px",
  display: "flex",
  flexDirection: "column",
  gap: "14px",
  overflowY: "auto",
  flex: 1,
};

const newModalFoot = {
  padding: "14px 20px",
  display: "flex",
  justifyContent: "flex-end",
  gap: "8px",
  borderTop: "1px solid #e5e5e5",
  background: "#fafafa",
};

const newFormRow = {
  display: "flex",
  flexDirection: "column",
  gap: "6px",
};

const newFormLabelRow = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "10px",
};

const newFormLabel = {
  fontSize: "12px",
  fontWeight: 700,
  color: "#525252",
  textTransform: "uppercase",
  letterSpacing: "0.04em",
};

const newFormInput = {
  padding: "10px 12px",
  borderRadius: "9px",
  border: "1px solid #e5e5e5",
  background: "#fafafa",
  fontSize: "13px",
  color: "#171717",
  fontFamily: "inherit",
  outline: "none",
};

const newUploadBtn = {
  display: "inline-flex",
  alignItems: "center",
  gap: "5px",
  padding: "6px 10px",
  borderRadius: "7px",
  background: "#eff6ff",
  border: "1px solid #bfdbfe",
  color: "#1d4ed8",
  fontSize: "11px",
  fontWeight: 700,
  cursor: "pointer",
  fontFamily: "inherit",
};

const newFormTextarea = {
  width: "100%",
  minHeight: "220px",
  padding: "12px",
  borderRadius: "10px",
  border: "1px solid #e5e5e5",
  background: "#fafafa",
  fontFamily: "'SF Mono', Menlo, Consolas, monospace",
  fontSize: "13px",
  lineHeight: 1.6,
  color: "#171717",
  resize: "vertical",
  outline: "none",
};

const newBtnCancel = {
  padding: "10px 20px",
  borderRadius: "9px",
  fontSize: "13px",
  fontWeight: 700,
  cursor: "pointer",
  fontFamily: "inherit",
  border: "1px solid #e5e5e5",
  background: "#fff",
  color: "#525252",
};

const newBtnSave = {
  padding: "10px 20px",
  borderRadius: "9px",
  fontSize: "13px",
  fontWeight: 700,
  cursor: "pointer",
  fontFamily: "inherit",
  border: "1px solid transparent",
  background: "#0f0f0f",
  color: "#ffffff",
};

const style = document.createElement("style");
style.innerHTML = `
  @keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.5; }
  }
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
  @keyframes slideIn {
    from { transform: translateX(100%); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
  }
  @keyframes fadeInUp {
    from { opacity: 0; transform: translateY(10px); }
    to { opacity: 1; transform: translateY(0); }
  }
`;
document.head.appendChild(style);
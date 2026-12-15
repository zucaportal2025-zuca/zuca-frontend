// frontend/src/pages/UserYoutubeHub.jsx
import { useEffect, useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiPlay, FiThumbsUp, FiMessageCircle, FiShare2, FiBell,
  FiSearch, FiChevronLeft, FiChevronRight, FiCopy, FiCheck,
  FiEye, FiClock, FiUsers, FiRefreshCw, FiVideo, FiX, FiArrowLeft,
  FiMinimize2,
} from "react-icons/fi";
import { FaYoutube, FaWhatsapp, FaFacebook, FaTwitter } from "react-icons/fa";
import { publicApi } from "../api";
import { useFloatingPlayer } from "../contexts/FloatingPlayerContext";

const CACHE_TTL = 30 * 60 * 1000;
const CHANNEL_ID = "UCJ7NvR5_ZUwhtM16sJY4anQ";

const storageKey = (key) => `yt_cache_${key}`;
const readCache = (key) => {
  try {
    const raw = localStorage.getItem(storageKey(key));
    if (!raw) return null;
    const { data, ts } = JSON.parse(raw);
    if (Date.now() - ts > CACHE_TTL) return null;
    return data;
  } catch { return null; }
};
const writeCache = (key, data) => {
  try { localStorage.setItem(storageKey(key), JSON.stringify({ data, ts: Date.now() })); } catch {}
};

const formatNumber = (n) => {
  if (!n && n !== 0) return "0";
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return String(n);
};

const formatRelativeTime = (d) => {
  if (!d) return "Unknown";
  const date = new Date(d);
  const diff = Date.now() - date.getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "Just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(diff / 3600000);
  if (h < 24) return `${h} hour${h > 1 ? "s" : ""} ago`;
  const days = Math.floor(diff / 86400000);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.floor(days / 7)} week${days >= 14 ? "s" : ""} ago`;
  if (days < 365) return `${Math.floor(days / 30)} month${days >= 60 ? "s" : ""} ago`;
  return `${Math.floor(days / 365)} year${days >= 730 ? "s" : ""} ago`;
};

const formatUpcoming = (iso) => {
  if (!iso) return "soon";
  const d = new Date(iso);
  const diff = d.getTime() - Date.now();
  if (diff <= 0) return "soon";
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `in ${mins}m`;
  const hours = Math.floor(diff / 3600000);
  if (hours < 24) return `in ${hours}h`;
  const days = Math.floor(diff / 86400000);
  if (days < 7) return `in ${days}d`;
  return `on ${d.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
};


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

const extractVideos = (raw) => {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  const candidates = [
    raw.videos, raw.results, raw.data, raw.items,
    raw.data?.videos, raw.data?.results,
  ];
  for (const c of candidates) if (Array.isArray(c)) return c;
  return [];
};

const upgradeThumb = (url) =>
  url ? url.replace("mqdefault.jpg", "hqdefault.jpg") : url;

function UserYoutubeHub() {
   const { openFloating, video: floatingVideo, isVisible: floatingVisible, setLastTime, getLastTime } = useFloatingPlayer();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [channel, setChannel] = useState(null);
  const [videos, setVideos] = useState([]);
  const [isLive, setIsLive] = useState(false);
  const [liveVideo, setLiveVideo] = useState(null);
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [resumeTime, setResumeTime] = useState(0);
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [searchMode, setSearchMode] = useState("channel");
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
    const [relatedVideos, setRelatedVideos] = useState([]);
  const [relatedLoading, setRelatedLoading] = useState(false);

  // Suggestions
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [suggestLoading, setSuggestLoading] = useState(false);

  const [page, setPage] = useState(1);
  const [perPage] = useState(12);
  const [showShareMenu, setShowShareMenu] = useState(false);
  const [showShareMenuForVideo, setShowShareMenuForVideo] = useState(null);
  const [copied, setCopied] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [liked, setLiked] = useState(false);

  const searchInputRef = useRef(null);
  const pageScrollRef = useRef(null);
  const suggestTimerRef = useRef(null);
  const searchWrapperRef = useRef(null);
  const suggestCacheRef = useRef(new Map());
  const latestSelectedRef = useRef(null);
    const watchIframeRef = useRef(null);

  const currentYear = new Date().getFullYear();
    const [upNextCount, setUpNextCount] = useState(8);
  useEffect(() => {
    const compute = () => {
      const w = window.innerWidth;
      if (w >= 1600) return 14;
      if (w >= 1280) return 12;
      if (w >= 1024) return 10;
      return 8;
    };
    const onResize = () => setUpNextCount(compute());
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // ---------- Load latest ----------
  const loadLatest = useCallback(async (force = false) => {
    if (!force) {
      const cached = readCache("latest");
      if (cached) {
        setChannel(cached.channel);
        setVideos(cached.videos || []);
        setIsLive(!!cached.isLive);
        setLiveVideo(cached.liveVideo || null);
        setSelectedVideo(
          cached.isLive && cached.liveVideo ? cached.liveVideo : cached.videos?.[0] || null
        );
        setLoading(false);
        return;
      }
    }
    try {
      if (force) setRefreshing(true);
      const res = await publicApi.get("/api/youtube/latest");
      const vids = extractVideos(res.data);
      const payload = {
        channel: res.data.channel || null,
        videos: vids,
        isLive: !!(res.data.isLive || res.data.live),
        liveVideo: res.data.liveVideo || res.data.live || null,
      };
      writeCache("latest", payload);
      setChannel(payload.channel);
      setVideos(payload.videos);
      setIsLive(payload.isLive);
      setLiveVideo(payload.liveVideo);
      setSelectedVideo(
        payload.isLive && payload.liveVideo ? payload.liveVideo : payload.videos[0] || null
      );
    } catch (err) {
      console.error("Failed to load YouTube data:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadLatest(); }, [loadLatest]);

  useEffect(() => {
    const hash = window.location.hash;
    if (!hash.startsWith("#watch=")) return;
    const raw = hash.replace("#watch=", "");
    const [id, tParam] = raw.split("&t=");
    const t = parseInt(tParam, 10) || 0;
    const found = videos.find((v) => v.id === id);
    if (found) {
      setSelectedVideo(found);
      setResumeTime(t);
    }
  }, [videos]);

  useEffect(() => {
    latestSelectedRef.current = selectedVideo;
  }, [selectedVideo]);

  useEffect(() => {
    return () => {
      const v = latestSelectedRef.current;
      if (!v) return;
      const t = Math.floor(getLastTime() || 0);
      openFloating({ ...v, _startAt: t });
    };
  }, [openFloating, getLastTime]);

  useEffect(() => {
    if (!selectedVideo) return;
    const win = watchIframeRef.current?.contentWindow;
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
  }, [selectedVideo, setLastTime]);
    useEffect(() => {
    if (!selectedVideo) return;
    if (searchMode === "all") {
      const vid = extractVideoId(selectedVideo.id) || selectedVideo.id;
      setRelatedVideos([]);
      setRelatedLoading(true);
      publicApi
        .get(
          `/api/youtube/related?videoId=${encodeURIComponent(vid)}&title=${encodeURIComponent(
            selectedVideo.title || ""
          )}&maxResults=25`
        )
        .then((r) => {
          const list = Array.isArray(r.data?.videos) ? r.data.videos : [];
          setRelatedVideos(list.filter((v) => v.id !== vid));
        })
        .catch(() => setRelatedVideos([]))
        .finally(() => setRelatedLoading(false));
    } else {
      setRelatedVideos([]);
      setRelatedLoading(false);
    }
  }, [searchMode, selectedVideo]);

  // ---------- Search ----------
  const runSearch = useCallback(async (q, mode) => {
    if (!q.trim()) {
      setSearchResults([]);
      setIsSearching(false);
      setSearchError("");
      return;
    }

    setSelectedVideo(null);

    const cacheKey = `search_${mode}_${q.trim().toLowerCase()}`;
    const cached = readCache(cacheKey);
    if (cached && Array.isArray(cached) && cached.length) {
      setSearchResults(cached);
      setIsSearching(true);
      setSearchError("");
      setPage(1);
      return;
    }

    try {
      setIsSearching(true);
      setSearchError("");
      setPage(1);

     const endpoint =
  mode === "all"
    ? `/api/youtube/search-any?q=${encodeURIComponent(q.trim())}&maxResults=50`
    : `/api/youtube/search?q=${encodeURIComponent(q.trim())}&maxResults=50`;

      console.log(`🔍 [${mode.toUpperCase()}] ${endpoint}`);
      const res = await publicApi.get(endpoint);
      console.log("📦 Raw response:", res.data);

      const results = extractVideos(res.data);
      console.log(`✅ Found ${results.length} results`);

      writeCache(cacheKey, results);
      setSearchResults(results);

      if (results.length === 0) {
        setSearchError(
          mode === "all"
            ? `No results on YouTube for "${q}". Try different keywords.`
            : `No results in ZUCA channel for "${q}". Try "All YouTube" mode.`
        );
      }
    } catch (err) {
      console.error(`❌ [${mode.toUpperCase()}] Search failed:`, err);
      const status = err?.response?.status;

      if (status === 429 || status === 403) {
        setSearchError("YouTube quota reached. Try again later.");
      } else if (status === 404) {
        setSearchError(
          `Endpoint /api/youtube/${mode === "all" ? "search-any" : "search"} not found on backend.`
        );
      } else if (status === 401) {
        setSearchError("Search endpoint requires auth — should be public.");
      } else {
        setSearchError(
          err?.response?.data?.error ||
          err?.message ||
          "Search failed. Check browser console."
        );
      }
      setSearchResults([]);
    }
  }, []);

  const handleSubmitSearch = (e) => {
    e?.preventDefault?.();
    const q = query.trim();
    if (!q) return;
    setSelectedVideo(null);
    setSubmittedQuery(q);
    setShowSuggestions(false);
    runSearch(q, searchMode);
  };

  const clearSearch = () => {
    if (suggestTimerRef.current) clearTimeout(suggestTimerRef.current);
    setQuery("");
    setSubmittedQuery("");
    setSearchResults([]);
    setIsSearching(false);
    setSearchError("");
    setSuggestions([]);
    setShowSuggestions(false);
    setPage(1);
  };

  const handleModeChange = (mode) => {
    setSearchMode(mode);
    setSearchError("");
    setSelectedVideo(null);
    if (submittedQuery.trim()) runSearch(submittedQuery, mode);
  };

  // ---------- Suggestions ----------
  const buildLocalSuggestions = (q) => {
    if (!q || q.length < 1) return [];
    const lower = q.toLowerCase();
    const pool = isSearching ? searchResults : videos;
    const titles = pool
      .map((v) => v.title)
      .filter((t) => t && t.toLowerCase().includes(lower));
    return [...new Set(titles)].slice(0, 6);
  };

  const fetchRemoteSuggestions = async (q) => {
    if (!q || q.trim().length < 3) return [];
    const key = q.trim().toLowerCase();
    if (suggestCacheRef.current.has(key)) {
      return suggestCacheRef.current.get(key);
    }
    try {
      setSuggestLoading(true);
      const res = await publicApi.get(
        `/api/youtube/suggest?q=${encodeURIComponent(q.trim())}`
      );
      const list = Array.isArray(res.data?.suggestions) ? res.data.suggestions : [];
      suggestCacheRef.current.set(key, list);
      return list;
    } catch {
      return [];
    } finally {
      setSuggestLoading(false);
    }
  };

  const handleQueryChange = (e) => {
    const value = e.target.value;
    setQuery(value);

    const local = buildLocalSuggestions(value);
    setSuggestions(local);
    setShowSuggestions(value.trim().length > 0);
    setActiveSuggestion(-1);

    if (suggestTimerRef.current) clearTimeout(suggestTimerRef.current);
    if (value.trim().length >= 3) {
      suggestTimerRef.current = setTimeout(async () => {
        const remote = await fetchRemoteSuggestions(value);
        const localSet = new Set(local.map((t) => t.toLowerCase()));
        const merged = [
          ...local,
          ...remote.filter((t) => !localSet.has(t.toLowerCase())),
        ].slice(0, 10);
        setSuggestions(merged);
      }, 300);
    }
  };

  const handleQueryKeyDown = (e) => {
    if (!showSuggestions) {
      if (e.key === "Enter") handleSubmitSearch(e);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveSuggestion((p) => (p < suggestions.length - 1 ? p + 1 : p));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveSuggestion((p) => (p > 0 ? p - 1 : -1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeSuggestion >= 0 && suggestions[activeSuggestion]) {
        const picked = suggestions[activeSuggestion];
        setQuery(picked);
        setShowSuggestions(false);
        setSelectedVideo(null);
        setSubmittedQuery(picked);
        runSearch(picked, searchMode);
      } else {
        handleSubmitSearch(e);
      }
    } else if (e.key === "Escape") {
      setShowSuggestions(false);
    }
  };

  const pickSuggestion = (text) => {
    setQuery(text);
    setShowSuggestions(false);
    setSelectedVideo(null);
    setSubmittedQuery(text);
    runSearch(text, searchMode);
    searchInputRef.current?.blur();
  };

  // Close suggestions on outside click
  useEffect(() => {
    const onDocClick = (e) => {
      if (searchWrapperRef.current && !searchWrapperRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  // ---------- Player ----------
  const openVideo = (video) => {
    if (selectedVideo && selectedVideo.id !== video.id) {
      openFloating(selectedVideo);
    }

        

    setSelectedVideo(video);
    setResumeTime(0);
    setLiked(false);
    history.pushState({ ytVideo: video.id }, "", `#watch=${video.id}`);
    pageScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });

    if (searchMode !== "all") {
      setRelatedVideos([]);
      setRelatedLoading(false);
      return;
    }

    const vid = extractVideoId(video.id) || video.id;
    setRelatedVideos([]);
    setRelatedLoading(true);
    publicApi
      .get(
        `/api/youtube/related?videoId=${encodeURIComponent(vid)}&title=${encodeURIComponent(
          video.title || ""
        )}&maxResults=25`
      )
      .then((r) => {
        const list = Array.isArray(r.data?.videos) ? r.data.videos : [];
        setRelatedVideos(list.filter((v) => v.id !== vid));
      })
      .catch(() => setRelatedVideos([]))
      .finally(() => setRelatedLoading(false));
  };

  const closeVideo = () => {
    setSelectedVideo(null);
    if (window.location.hash.startsWith("#watch=")) history.back();
    pageScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Back-button support
  useEffect(() => {
    const onPop = () => { if (selectedVideo) setSelectedVideo(null); };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [selectedVideo]);

  // ---------- Share ----------
  const handleShare = async (platform, videoId, videoTitle) => {
    const url = `https://www.youtube.com/watch?v=${videoId}`;
    const text = `Watch "${videoTitle}" on ZUCA!`;
    switch (platform) {
      case "whatsapp":
        window.open(`https://wa.me/?text=${encodeURIComponent(text + " " + url)}`, "_blank");
        break;
      case "facebook":
        window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, "_blank");
        break;
      case "twitter":
        window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, "_blank");
        break;
      case "copy":
        try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {}
        break;
      default: break;
    }
    setShowShareMenu(false);
    setShowShareMenuForVideo(null);
  };

  // ---------- Subscribe ----------
  const handleSubscribe = () => {
    const cid = channel?.id || CHANNEL_ID;
    window.open(`https://www.youtube.com/channel/${cid}?sub_confirmation=1`, "_blank");
    setSubscribed(true);
    setTimeout(() => setSubscribed(false), 3000);
  };

  // ---------- Derived ----------
  const activeList = isSearching ? searchResults : videos;
  const totalPages = Math.max(1, Math.ceil(activeList.length / perPage));
  const visibleVideos = activeList.slice((page - 1) * perPage, page * perPage);
  const isRealYouTube = (id) => extractVideoId(id) !== null;
     const getLiveState = (v) => {
    if (!v) return "none";
    if (v.isLive) return "live";
    if (v.liveBroadcastContent === "live") return "live";
    if (v.liveBroadcastContent === "upcoming") return "upcoming";
    if (v.isUpcoming) return "upcoming";
    return "none";
  };

  if (loading) {
    return (
      <div className="yt-page">
        <div className="yt-loader">
          <div className="yt-spinner" />
          <p>Loading YouTube…</p>
        </div>
        <YtStyles />
      </div>
    );
  }

  return (
    <div className="yt-page">
      {/* ---------- TOPBAR ---------- */}
      <header className="yt-topbar">
        <div className="yt-topbar-left">
          {selectedVideo && (
            <button className="yt-back-btn" onClick={closeVideo} aria-label="Back">
              <FiArrowLeft />
            </button>
          )}
          <FaYoutube className="yt-logo-icon" />
          <span className="yt-logo-text">ZUCA<span className="yt-logo-red">Tube</span></span>
        </div>

        {/* ✅ SINGLE search form — with suggestions */}
        <form
          className="yt-search-form"
          onSubmit={handleSubmitSearch}
          ref={searchWrapperRef}
        >
          <div className="yt-search-input-wrap">
            <FiSearch className="yt-search-icon" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={handleQueryChange}
              onKeyDown={handleQueryKeyDown}
              onFocus={() => query.trim() && setShowSuggestions(true)}
              placeholder={searchMode === "channel" ? "Search ZUCA channel" : "Search YouTube"}
              aria-label="Search videos"
              autoComplete="off"
            />
            {query && (
              <button type="button" className="yt-search-clear" onClick={clearSearch} aria-label="Clear">
                <FiX />
              </button>
            )}
          </div>
          <button type="submit" className="yt-search-submit" aria-label="Search">
            <FiSearch />
          </button>
          <div className="yt-mode-toggle">
            <button
              type="button"
              className={`yt-mode ${searchMode === "channel" ? "active" : ""}`}
              onClick={() => handleModeChange("channel")}
            >
              Channel
            </button>
            <button
              type="button"
              className={`yt-mode ${searchMode === "all" ? "active" : ""}`}
              onClick={() => handleModeChange("all")}
            >
              All YouTube
            </button>
          </div>

          {/* SUGGESTIONS DROPDOWN */}
          <AnimatePresence>
            {showSuggestions && (
              <motion.div
                className="yt-suggest-box"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.12 }}
              >
                {suggestions.length === 0 && !suggestLoading && (
                  <div className="yt-suggest-empty">No suggestions</div>
                )}
                {suggestLoading && suggestions.length === 0 && (
                  <div className="yt-suggest-empty">
                    <span className="yt-suggest-spin" /> Searching…
                  </div>
                )}
                {suggestions.map((s, i) => (
                  <button
                    key={s + i}
                    type="button"
                    className={`yt-suggest-item ${activeSuggestion === i ? "active" : ""}`}
                    onMouseEnter={() => setActiveSuggestion(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickSuggestion(s)}
                  >
                    <FiSearch className="yt-suggest-icon" />
                    <span className="yt-suggest-text">{s}</span>
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </form>

        <div className="yt-topbar-right">
          <button className="yt-icon-btn" onClick={() => loadLatest(true)} disabled={refreshing} aria-label="Refresh">
            <FiRefreshCw className={refreshing ? "spin" : ""} />
          </button>
        </div>
      </header>

      <div className="yt-body" ref={pageScrollRef}>
        {/* LIVE banner */}
        {isLive && liveVideo && (
          <AnimatePresence>
            <motion.div className="yt-live-banner" initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
              <div className="yt-live-dot" />
              <div className="yt-live-info">
                <strong>LIVE NOW</strong>
                <span>{liveVideo.title}</span>
              </div>
              <button className="yt-live-watch" onClick={() => openVideo(liveVideo)}>Watch</button>
            </motion.div>
          </AnimatePresence>
        )}

        {selectedVideo ? (
          /* ================== WATCH PAGE ================== */
          <section className="yt-watch">
            <div className="yt-watch-main">
              <div className="yt-player-wrap">
                {floatingVisible && floatingVideo && floatingVideo.id === selectedVideo.id ? (
                  <div className="yt-player-placeholder">
                    <p>▶ Playing in mini-player (bottom-right)</p>
                  </div>
                ) : isRealYouTube(selectedVideo.id) ? (
                  <iframe
                    ref={watchIframeRef}
                    key={`${selectedVideo.id}-${resumeTime}`}
                    src={`https://www.youtube.com/embed/${extractVideoId(selectedVideo.id)}?autoplay=1&rel=0&modestbranding=1&enablejsapi=1&start=${resumeTime}`}
                    title={selectedVideo.title}
                    frameBorder="0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                    allowFullScreen
                  />
                ) : (
                  <div className="yt-player-placeholder"><p>Video unavailable</p></div>
                )}
              </div>

              <div className="yt-watch-meta">
                <h2>{selectedVideo.title}</h2>
                <div className="yt-watch-sub">
                  {getLiveState(selectedVideo) === "live" && (
                    <span className="yt-live-indicator">
                      <span className="yt-live-dot-sm" /> LIVE
                    </span>
                  )}
                  {getLiveState(selectedVideo) === "upcoming" && (
                    <span className="yt-upcoming-indicator">UPCOMING</span>
                  )}
                  {selectedVideo.channelTitle && (
                    <span className="yt-channel-tag">{selectedVideo.channelTitle}</span>
                  )}
                  <span><FiEye /> {formatNumber(selectedVideo.views)} views</span>
                  <span>
                    <FiClock />{" "}
                    {getLiveState(selectedVideo) === "live"
                      ? "Live now"
                      : getLiveState(selectedVideo) === "upcoming"
                      ? `Premieres ${formatUpcoming(selectedVideo.scheduledStartTime)}`
                      : formatRelativeTime(selectedVideo.publishedAt)}
                  </span>
                </div>

                <div className="yt-watch-actions">
                  <button className={`yt-chip ${liked ? "active" : ""}`} onClick={() => setLiked((v) => !v)}>
                    <FiThumbsUp /> {liked ? "Liked" : "Like"}
                  </button>
                  <button
                    className="yt-chip"
                    onClick={() => {
                      openFloating(selectedVideo);
                      setSelectedVideo(null);
                      if (window.location.hash.startsWith("#watch=")) history.back();
                    }}
                  >
                    <FiMinimize2 /> Float
                  </button>
                  <button className="yt-chip" onClick={() => window.open(`https://www.youtube.com/watch?v=${extractVideoId(selectedVideo.id)}`, "_blank")}>
                    <FiMessageCircle /> Comment
                  </button>
                  <div className="yt-share-wrap">
                    <button className="yt-chip" onClick={() => setShowShareMenu((v) => !v)}>
                      <FiShare2 /> Share
                    </button>
                    <AnimatePresence>
                      {showShareMenu && (
                        <motion.div className="yt-share-menu" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }}>
                          <button onClick={() => handleShare("whatsapp", selectedVideo.id, selectedVideo.title)}>
                            <FaWhatsapp color="#25D366" /> WhatsApp
                          </button>
                          <button onClick={() => handleShare("facebook", selectedVideo.id, selectedVideo.title)}>
                            <FaFacebook color="#1877F2" /> Facebook
                          </button>
                          <button onClick={() => handleShare("twitter", selectedVideo.id, selectedVideo.title)}>
                            <FaTwitter color="#1DA1F2" /> Twitter
                          </button>
                          <button onClick={() => handleShare("copy", selectedVideo.id, selectedVideo.title)}>
                            <FiCopy /> {copied ? "Copied!" : "Copy link"}
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                  <button className="yt-chip" onClick={handleSubscribe}>
                    <FiBell /> Subscribe
                  </button>
                </div>

                {selectedVideo.description && (
                  <div className="yt-desc">{selectedVideo.description}</div>
                )}
              </div>
            </div>

            <div className="yt-recommended">
              <h3>Up next</h3>
              {searchMode === "all" && relatedLoading && (
                <div className="yt-suggest-empty">
                  <span className="yt-suggest-spin" /> Loading…
                </div>
              )}
              {searchMode === "all" && !relatedLoading && relatedVideos.length === 0 && (
                <div className="yt-suggest-empty">No related videos</div>
              )}
              {(searchMode === "all"
                ? relatedVideos
                : videos.filter((v) => v.id !== selectedVideo.id)
              ).slice(0, upNextCount).map((v) => (
                <button key={v.id} className="yt-recommended-item" onClick={() => openVideo(v)}>
                  <div className="yt-recommended-thumb">
                    <img src={upgradeThumb(v.thumbnail)} alt={v.title} loading="lazy" />
                    {getLiveState(v) === "live" && (
                      <span className="yt-badge-live">LIVE</span>
                    )}
                    {getLiveState(v) === "upcoming" && (
                      <span className="yt-badge-upcoming">UPCOMING</span>
                    )}
                  </div>
                  <div className="yt-recommended-meta">
                    <b>{v.title}</b>
                    <span>{v.channelTitle || "ZUCA"}</span>
                    <span className={getLiveState(v) === "live" ? "yt-live-text" : ""}>
                      {getLiveState(v) === "live"
                        ? "Live now"
                        : getLiveState(v) === "upcoming"
                        ? `Premieres ${formatUpcoming(v.scheduledStartTime)}`
                        : `${formatNumber(v.views)} views · ${formatRelativeTime(v.publishedAt)}`}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        ) : (
          <>
            {/* Channel header */}
            {channel && (
              <section className="yt-channel-card">
                <div className="yt-channel-avatar">
                  {channel.thumbnail ? <img src={channel.thumbnail} alt={channel.name} /> : <FaYoutube />}
                </div>
                <div className="yt-channel-info">
                  <h2>{channel.name}</h2>
                  <div className="yt-channel-stats">
                    <span><FiUsers /> {formatNumber(channel.subscribers)} subscribers</span>
                    <span><FiEye /> {formatNumber(channel.totalViews)} views</span>
                    <span><FiVideo /> {channel.totalVideos} videos</span>
                  </div>
                  {channel.description && <p>{channel.description.slice(0, 160)}…</p>}
                </div>
                <button className="yt-subscribe-btn" onClick={handleSubscribe}>
                  <FiBell /> Subscribe
                </button>
              </section>
            )}

            {/* Search notice */}
            {isSearching && searchError && (
              <div className="yt-notice yt-notice-error">
                <span>⚠️ {searchError}</span>
                <button onClick={() => runSearch(submittedQuery, searchMode)}>Retry</button>
              </div>
            )}
            {isSearching && !searchError && (
              <div className="yt-notice">
                <span>Results for "{submittedQuery}" · {searchResults.length} found ({searchMode === "all" ? "All YouTube" : "ZUCA Channel"})</span>
                <button onClick={clearSearch}><FiX /> Clear</button>
              </div>
            )}

            {/* Video grid */}
            <section className="yt-grid-section">
              <div className="yt-grid-header">
                <h2>{isSearching ? "Search results" : "Latest uploads"}</h2>
                <span>{activeList.length} videos</span>
              </div>

              {visibleVideos.length === 0 ? (
                <div className="yt-empty">
                  <FaYoutube size={48} />
                  <p>{isSearching ? "No search results" : "No videos available"}</p>
                  {isSearching ? (
                    <button className="yt-btn" onClick={clearSearch}>Back to all videos</button>
                  ) : (
                    <button className="yt-btn" onClick={() => loadLatest(true)}>Refresh</button>
                  )}
                </div>
              ) : (
                <div className="yt-grid">
                  {visibleVideos.map((video) => (
                    <motion.div
                      key={video.id}
                      className="yt-card"
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18 }}
                    >
                      <button className="yt-card-thumb" onClick={() => openVideo(video)} aria-label={`Play ${video.title}`}>
                        <img src={upgradeThumb(video.thumbnail)} alt={video.title} loading="lazy" />
                                             {getLiveState(video) === "live" && (
                          <span className="yt-badge-live">LIVE</span>
                        )}
                        {getLiveState(video) === "upcoming" && (
                          <span className="yt-badge-upcoming">UPCOMING</span>
                        )}
                        <span className="yt-play-hover"><FiPlay /></span>
                      </button>
                      <div className="yt-card-info">
                        <h4>{video.title}</h4>
                        {video.channelTitle && searchMode === "all" && (
                          <div className="yt-card-channel">{video.channelTitle}</div>
                        )}
                        <div className="yt-card-stats">
                          <span><FiEye /> {formatNumber(video.views)}</span>
                          <span><FiThumbsUp /> {formatNumber(video.likes)}</span>
                                                   <span className={getLiveState(video) === "live" ? "yt-live-text" : ""}>
                            <FiClock />{" "}
                            {getLiveState(video) === "live"
                              ? "Live now"
                              : getLiveState(video) === "upcoming"
                              ? `Premieres ${formatUpcoming(video.scheduledStartTime)}`
                              : formatRelativeTime(video.publishedAt)}
                          </span>
                        </div>
                        <div className="yt-card-actions">
                          <button className="yt-chip yt-chip-primary" onClick={() => openVideo(video)}>
                            <FiPlay /> Watch
                          </button>
                          <div className="yt-share-wrap">
                            <button
                              className="yt-chip"
                              aria-label="Share"
                              onClick={() => setShowShareMenuForVideo(showShareMenuForVideo === video.id ? null : video.id)}
                            >
                              <FiShare2 />
                            </button>
                            <AnimatePresence>
                              {showShareMenuForVideo === video.id && (
                                <motion.div className="yt-share-menu yt-share-menu-up" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }}>
                                  <button onClick={() => handleShare("whatsapp", video.id, video.title)}><FaWhatsapp color="#25D366" /> WhatsApp</button>
                                  <button onClick={() => handleShare("facebook", video.id, video.title)}><FaFacebook color="#1877F2" /> Facebook</button>
                                  <button onClick={() => handleShare("twitter", video.id, video.title)}><FaTwitter color="#1DA1F2" /> Twitter</button>
                                  <button onClick={() => handleShare("copy", video.id, video.title)}><FiCopy /> Copy link</button>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}

              {totalPages > 1 && (
                <div className="yt-pager">
                  <button
                    onClick={() => { setPage((p) => Math.max(1, p - 1)); pageScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" }); }}
                    disabled={page === 1}
                  >
                    <FiChevronLeft /> Prev
                  </button>
                  <span>Page {page} / {totalPages}</span>
                  <button
                    onClick={() => { setPage((p) => Math.min(totalPages, p + 1)); pageScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" }); }}
                    disabled={page === totalPages}
                  >
                    Next <FiChevronRight />
                  </button>
                </div>
              )}
            </section>
          </>
        )}

        <footer className="yt-footer">
          © {currentYear} ZUCA Portal · YouTube Media Hub · Data from YouTube Data API v3
        </footer>
      </div>

      <YtStyles />
    </div>
  );
}

function YtStyles() {
  return (
    <style>{`
    .yt-page{
      --yt-red:#ff0000;
      --yt-bg:#f9f9f9;
      --yt-card:#ffffff;
      --yt-ink:#0f0f0f;
      --yt-mut:#606060;
      --yt-line:#e5e5e5;
      --yt-chip:#f2f2f2;
      --yt-hover:#f2f2f2;
      min-height:100vh;
      background:var(--yt-bg);
      color:var(--yt-ink);
      font-family:'Roboto',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
      -webkit-font-smoothing:antialiased;
    }
    *{box-sizing:border-box}
    .yt-loader{
      display:flex;flex-direction:column;align-items:center;justify-content:center;
      min-height:100vh;gap:16px;color:var(--yt-mut);
    }
    .yt-spinner{
      width:48px;height:48px;border-radius:50%;
      border:4px solid #eee;border-top-color:var(--yt-red);
      animation:yt-spin .8s linear infinite;
    }
    @keyframes yt-spin{to{transform:rotate(360deg)}}
    .spin{animation:yt-spin .9s linear infinite}

    /* TOPBAR */
    .yt-topbar{
      position:sticky;top:0;z-index:20;
      display:flex;align-items:center;gap:12px;
      padding:8px 16px;height:56px;
      background:#fff;border-bottom:1px solid var(--yt-line);
    }
    .yt-topbar-left{display:flex;align-items:center;gap:8px;flex-shrink:0}
    .yt-back-btn{
      width:40px;height:40px;border-radius:50%;border:0;background:transparent;
      display:grid;place-items:center;color:var(--yt-ink);cursor:pointer;
    }
    .yt-back-btn:hover{background:var(--yt-hover)}
    .yt-logo-icon{color:var(--yt-red);font-size:26px}
    .yt-logo-text{font-weight:700;font-size:18px;letter-spacing:-.5px}
    .yt-logo-red{color:var(--yt-red)}

    .yt-search-form{
      flex:1;display:flex;align-items:center;gap:8px;
      max-width:720px;margin:0 auto;position:relative;
    }
    .yt-search-input-wrap{
      flex:1;display:flex;align-items:center;gap:8px;
      height:40px;border:1px solid #ccc;border-radius:20px;
      padding:0 12px;background:#fff;
    }
    .yt-search-input-wrap:focus-within{border-color:#1c62b9}
    .yt-search-icon{color:#888;flex-shrink:0}
    .yt-search-input-wrap input{
      flex:1;border:0;outline:none;background:transparent;
      font-size:15px;color:var(--yt-ink);
    }
    .yt-search-input-wrap input::placeholder{color:#909090}
    .yt-search-clear{
      border:0;background:transparent;color:#606060;cursor:pointer;
      width:24px;height:24px;border-radius:50%;
      display:grid;place-items:center;
    }
    .yt-search-clear:hover{background:var(--yt-hover)}
    .yt-search-submit{
      width:48px;height:40px;border-radius:20px;
      border:1px solid #ccc;background:#f8f8f8;
      display:grid;place-items:center;color:#333;cursor:pointer;
    }
    .yt-search-submit:hover{background:#ececec}

    .yt-mode-toggle{
      display:inline-flex;border:1px solid var(--yt-line);
      border-radius:20px;overflow:hidden;background:#fff;flex-shrink:0;
    }
    .yt-mode{
      border:0;background:transparent;color:var(--yt-mut);
      font-size:12px;font-weight:600;padding:8px 14px;cursor:pointer;
      white-space:nowrap;
    }
    .yt-mode.active{background:#0f0f0f;color:#fff}

    /* SUGGESTIONS */
    .yt-suggest-box{
      position:absolute;top:calc(100% + 6px);left:0;right:0;
      background:#fff;border:1px solid var(--yt-line);border-radius:12px;
      box-shadow:0 8px 24px rgba(0,0,0,.12);
      padding:6px 0;z-index:40;max-height:380px;overflow-y:auto;
    }
    .yt-suggest-item{
      width:100%;display:flex;align-items:center;gap:12px;
      padding:8px 16px;background:transparent;border:0;
      cursor:pointer;font-size:14px;color:var(--yt-ink);text-align:left;
    }
    .yt-suggest-item:hover,.yt-suggest-item.active{background:var(--yt-hover)}
    .yt-suggest-icon{color:var(--yt-mut);font-size:16px;flex-shrink:0}
    .yt-suggest-text{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .yt-suggest-empty{
      padding:12px 16px;color:var(--yt-mut);font-size:13px;
      display:flex;align-items:center;gap:8px;
    }
    .yt-suggest-spin{
      width:14px;height:14px;border:2px solid #ddd;border-top-color:var(--yt-red);
      border-radius:50%;animation:yt-spin .8s linear infinite;display:inline-block;
    }

    .yt-topbar-right{display:flex;align-items:center;gap:8px;flex-shrink:0}
    .yt-icon-btn{
      width:40px;height:40px;border-radius:50%;border:0;background:transparent;
      display:grid;place-items:center;color:var(--yt-ink);cursor:pointer;
    }
    .yt-icon-btn:hover{background:var(--yt-hover)}
    .yt-icon-btn:disabled{opacity:.5}
    .yt-subscribe-btn{
      display:inline-flex;align-items:center;gap:8px;
      height:36px;padding:0 16px;border-radius:18px;
      border:0;background:#0f0f0f;color:#fff;
      font-size:13px;font-weight:600;cursor:pointer;
    }
    .yt-subscribe-btn:hover{background:#272727}
    .yt-channel-card .yt-subscribe-btn { margin-left: auto; }

    /* BODY */
    .yt-body{max-width:1600px;margin:0 auto;padding:16px 24px 48px}

    /* LIVE banner */
    .yt-live-banner{
      display:flex;align-items:center;gap:12px;
      background:linear-gradient(135deg,#ef4444,#dc2626);
      color:#fff;padding:12px 16px;border-radius:12px;margin-bottom:16px;
    }
    .yt-live-dot{
      width:10px;height:10px;border-radius:50%;background:#fff;
      animation:yt-blink 1.2s infinite;
    }
    @keyframes yt-blink{50%{opacity:.35}}
    .yt-live-info{flex:1;display:flex;flex-direction:column;gap:2px}
    .yt-live-info strong{font-size:13px}
    .yt-live-info span{font-size:12px;opacity:.9}
    .yt-live-watch{
      padding:8px 18px;border-radius:18px;border:0;background:#fff;
      color:#b91c1c;font-weight:700;font-size:12px;cursor:pointer;
    }

    /* WATCH PAGE */
    .yt-watch{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:24px}
    @media (min-width:1600px){
      .yt-watch{grid-template-columns:minmax(0,1fr) 400px;gap:32px}
    }
    @media (max-width:1100px){
      .yt-watch{grid-template-columns:1fr}
      .yt-recommended{order:2}
    }
    .yt-player-wrap{
      position:relative;padding-bottom:56.25%;height:0;
      background:#000;border-radius:12px;overflow:hidden;
    }
    .yt-player-wrap iframe{
      position:absolute;inset:0;width:100%;height:100%;
    }
    .yt-player-placeholder{
      position:absolute;inset:0;display:grid;place-items:center;color:#bbb;
    }
    .yt-watch-meta{
      padding:16px 0;border-bottom:1px solid var(--yt-line);
      display:flex;flex-direction:column;gap:10px;
    }
    .yt-watch-meta h2{font-size:20px;font-weight:600;line-height:1.3;margin:0}
    .yt-watch-sub{display:flex;flex-wrap:wrap;gap:12px;font-size:13px;color:var(--yt-mut)}
    .yt-watch-sub span{display:inline-flex;align-items:center;gap:6px}
    .yt-channel-tag{color:var(--yt-ink);font-weight:600}
    .yt-watch-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}

    .yt-chip{
      display:inline-flex;align-items:center;gap:6px;
      height:36px;padding:0 14px;border-radius:18px;
      border:0;background:var(--yt-chip);color:var(--yt-ink);
      font-size:13px;font-weight:600;cursor:pointer;
    }
    .yt-chip:hover{background:#e5e5e5}
    .yt-chip.active{background:#0f0f0f;color:#fff}
    .yt-chip-primary{background:#0f0f0f;color:#fff}
    .yt-chip-primary:hover{background:#272727}

    .yt-share-wrap{position:relative}
    .yt-share-menu{
      position:absolute;top:calc(100% + 6px);left:0;z-index:30;
      background:#fff;border:1px solid var(--yt-line);border-radius:12px;
      padding:6px;min-width:180px;
      box-shadow:0 8px 24px rgba(0,0,0,.15);
    }
    .yt-share-menu-up{top:auto;bottom:calc(100% + 6px);left:auto;right:0}
    .yt-share-menu button{
      width:100%;display:flex;align-items:center;gap:10px;
      padding:8px 10px;border:0;background:transparent;
      color:var(--yt-ink);font-size:13px;text-align:left;
      cursor:pointer;border-radius:8px;
    }
    .yt-share-menu button:hover{background:var(--yt-hover)}

    .yt-desc{
      margin-top:12px;padding:12px;background:var(--yt-chip);
      border-radius:12px;font-size:13.5px;line-height:1.6;
      white-space:pre-line;
    }

    /* UP NEXT */
    .yt-recommended{display:flex;flex-direction:column;gap:10px}
    @media (min-width:1101px){
      .yt-recommended{
        max-height:calc(100vh - 120px);
        overflow-y:auto;
        padding-right:4px;
      }
      .yt-recommended::-webkit-scrollbar{width:8px}
      .yt-recommended::-webkit-scrollbar-thumb{background:#d4d4d4;border-radius:4px}
      .yt-recommended::-webkit-scrollbar-thumb:hover{background:#b0b0b0}
    }
    .yt-recommended h3{font-size:16px;font-weight:600;margin:0 0 4px}
    .yt-recommended-item{
      display:flex;gap:10px;padding:6px;border:0;background:transparent;
      text-align:left;cursor:pointer;border-radius:8px;
    }
    .yt-recommended-item:hover{background:var(--yt-hover)}
    .yt-recommended-thumb{
      position:relative;
      width:160px;flex-shrink:0;aspect-ratio:16/9;border-radius:8px;
      overflow:hidden;background:#eee;
    }
    .yt-recommended-thumb img{width:100%;height:100%;object-fit:cover}
    .yt-recommended-meta{min-width:0;display:flex;flex-direction:column;gap:2px}
    .yt-recommended-meta b{
      font-size:13px;font-weight:600;line-height:1.3;
      display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;
      overflow:hidden;
    }
    .yt-recommended-meta span{font-size:11px;color:var(--yt-mut)}
    @media (max-width:1100px){.yt-recommended-thumb{width:120px}}

    /* CHANNEL CARD */
    .yt-channel-card{
      display:flex;align-items:center;gap:16px;
      background:var(--yt-card);border:1px solid var(--yt-line);
      border-radius:14px;padding:16px;margin-bottom:20px;flex-wrap:wrap;
    }
    .yt-channel-card > .yt-channel-info{flex:1 1 240px}
    .yt-channel-card > .yt-subscribe-btn{flex-shrink:0;margin-left:auto}
    .yt-channel-avatar{
      width:64px;height:64px;border-radius:50%;overflow:hidden;
      background:var(--yt-chip);display:grid;place-items:center;
      color:var(--yt-red);font-size:28px;flex-shrink:0;
    }
    .yt-channel-avatar img{width:100%;height:100%;object-fit:cover}
    .yt-channel-info{flex:1;min-width:200px}
    .yt-channel-info h2{font-size:18px;font-weight:700;margin:0 0 4px}
    .yt-channel-stats{
      display:flex;flex-wrap:wrap;gap:14px;margin:6px 0;
      font-size:12.5px;color:var(--yt-mut);
    }
    .yt-channel-stats span{display:inline-flex;align-items:center;gap:4px}
    .yt-channel-info p{font-size:12px;color:var(--yt-mut);line-height:1.4;margin:0}

    /* NOTICE */
    .yt-notice{
      display:flex;align-items:center;justify-content:space-between;gap:12px;
      background:#eff6ff;border:1px solid #bfdbfe;color:#1e40af;
      padding:10px 14px;border-radius:10px;margin-bottom:16px;font-size:13px;
    }
    .yt-notice button{
      border:0;background:transparent;color:inherit;cursor:pointer;
      display:inline-flex;align-items:center;gap:4px;font-weight:600;
    }
    .yt-notice-error{background:#fef2f2;border-color:#fecaca;color:#b91c1c}

    /* GRID */
    .yt-grid-section{
      background:var(--yt-card);border:1px solid var(--yt-line);
      border-radius:14px;padding:16px;margin-bottom:24px;
    }
    .yt-grid-header{
      display:flex;align-items:center;justify-content:space-between;
      margin-bottom:14px;
    }
    .yt-grid-header h2{font-size:17px;font-weight:700;margin:0}
    .yt-grid-header span{font-size:12px;color:var(--yt-mut)}

    .yt-grid{
      display:grid;gap:16px;
      grid-template-columns:repeat(auto-fill,minmax(260px,1fr));
    }
    .yt-card{
      display:flex;flex-direction:column;
      background:#fff;border-radius:12px;overflow:hidden;
      border:1px solid transparent;transition:border-color .15s ease;
    }
    .yt-card:hover{border-color:var(--yt-line)}
    .yt-card-thumb{
      position:relative;width:100%;aspect-ratio:16/9;
      border:0;padding:0;background:#eee;cursor:pointer;overflow:hidden;
    }
    .yt-card-thumb img{width:100%;height:100%;object-fit:cover;display:block}
    .yt-play-hover{
      position:absolute;inset:0;display:grid;place-items:center;
      background:rgba(0,0,0,.35);color:#fff;font-size:36px;
      opacity:0;transition:opacity .15s ease;
    }
    .yt-card-thumb:hover .yt-play-hover{opacity:1}
    .yt-badge-live,
    .yt-badge-upcoming{
      position:absolute;bottom:8px;left:8px;
      color:#fff;font-size:11px;font-weight:700;letter-spacing:.3px;
      padding:3px 6px;border-radius:2px;
      text-transform:uppercase;line-height:1;
    }
    .yt-badge-live{background:#cc0000;}
    .yt-badge-upcoming{background:rgba(0,0,0,.8);}
    .yt-live-text{color:#cc0000;font-weight:600;}
    .yt-live-indicator{
      display:inline-flex;align-items:center;gap:6px;
      background:#cc0000;color:#fff;
      padding:2px 8px;border-radius:3px;
      font-size:12px;font-weight:700;letter-spacing:.3px;
    }
    .yt-live-dot-sm{
      width:6px;height:6px;border-radius:50%;background:#fff;
      animation:yt-blink 1.2s infinite;
    }
    .yt-upcoming-indicator{
      display:inline-flex;align-items:center;
      background:rgba(0,0,0,.8);color:#fff;
      padding:2px 8px;border-radius:3px;
      font-size:12px;font-weight:700;letter-spacing:.3px;
    }
    .yt-card-info{padding:12px;display:flex;flex-direction:column;gap:6px}
    .yt-card-info h4{
      font-size:14px;font-weight:600;line-height:1.35;
      display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;
      overflow:hidden;margin:0;
    }
    .yt-card-channel{font-size:11.5px;color:var(--yt-mut)}
    .yt-card-stats{
      display:flex;flex-wrap:wrap;gap:10px;
      font-size:11.5px;color:var(--yt-mut);
    }
    .yt-card-stats span{display:inline-flex;align-items:center;gap:4px}
    .yt-card-actions{display:flex;gap:6px;margin-top:4px}

    .yt-empty{
      padding:48px 16px;text-align:center;color:var(--yt-mut);
      display:flex;flex-direction:column;align-items:center;gap:12px;
    }
    .yt-btn{
      border:1px solid var(--yt-line);background:#fff;color:var(--yt-ink);
      padding:8px 16px;border-radius:18px;font-size:13px;font-weight:600;
      cursor:pointer;
    }

    .yt-pager{
      display:flex;align-items:center;justify-content:center;gap:16px;
      margin-top:20px;padding-top:16px;border-top:1px solid var(--yt-line);
    }
    .yt-pager button{
      display:inline-flex;align-items:center;gap:6px;
      border:1px solid var(--yt-line);background:#fff;color:var(--yt-ink);
      padding:8px 16px;border-radius:18px;font-size:13px;font-weight:600;
      cursor:pointer;
    }
    .yt-pager button:disabled{opacity:.4;cursor:not-allowed}
    .yt-pager span{font-size:12.5px;color:var(--yt-mut)}

    .yt-footer{
      text-align:center;padding:24px 0 8px;color:var(--yt-mut);font-size:11px;
      border-top:1px solid var(--yt-line);margin-top:24px;
    }

    @media (max-width:768px){
      .yt-topbar{height:auto;flex-wrap:wrap;padding:8px 12px;gap:8px}
      .yt-search-form{order:3;width:100%;max-width:none;margin:0;flex-wrap:wrap}
      .yt-logo-text{font-size:15px}
      .yt-body{padding:12px 12px 40px}
      .yt-grid{grid-template-columns:1fr}
      .yt-recommended-thumb{width:120px}
      .yt-watch-meta h2{font-size:17px}
      .yt-topbar-right{gap:4px}
      .yt-channel-card .yt-subscribe-btn{margin-left:0;width:100%;justify-content:center;height:40px}
    }
    `}</style>
  );
}

export default UserYoutubeHub;
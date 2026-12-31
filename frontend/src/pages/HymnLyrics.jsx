// frontend/src/pages/HymnLyrics.jsx
import React, { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { motion, AnimatePresence } from "framer-motion";
import logo from "../assets/zuca-logo.png";
import {
  useParams, useNavigate, Link, useSearchParams,
} from "react-router-dom";
import axios from "axios";
import BASE_URL from "../api";
import {
  FiHeart, FiShare2, FiCopy, FiChevronLeft, FiChevronRight,
  FiDownload, FiEdit3, FiPlus, FiUpload, FiX,
} from "react-icons/fi";
import {
  BsWhatsapp, BsTelegram, BsTwitter, BsMusicNoteBeamed,
  BsFileImage, BsFilePdf, BsFileWord, BsFileText,
} from "react-icons/bs";
import { GiPrayerBeads } from "react-icons/gi";
import html2canvas from "html2canvas";
import SmartTicker from "../components/SmartTicker";
import {
  resolveByIdOrTitle, getCached, prefetchById,
} from "../lib/hymnCache";
import { buildPageCSS, formatLyricLine, PAPER } from "../components/BookletModal";

/* =========================================================
   SHARED LYRIC CLASSIFIER (for on-screen rendering)
========================================================= */
function classifyLyricLine(raw) {
  if (!raw || raw.trim() === "") return { kind: "spacer", text: "" };
  const t = raw.trim();

  if (t.includes("**{") && t.includes("}**")) {
    const m = t.match(/\*\*\{([^}]+)\}\*\*/);
    if (m) {
      const chorus = m[1];
      const rep = chorus.match(/(.+?)\s*[xX×]\s*(\d+)/);
      return { kind: "chorus", text: rep ? `${rep[1].trim()} ×${rep[2]}` : chorus };
    }
  }
  const voice = t.match(/\*\*(Sop|Alto|Tenor|Bass)\*\*/i);
  if (voice) {
    const v = voice[1];
    const rest = t
      .replace(/\*\*Sop\*\*/i, "").replace(/\*\*Alto\*\*/i, "")
      .replace(/\*\*Tenor\*\*/i, "").replace(/\*\*Bass\*\*/i, "").trim();
    return { kind: `voice-${v.toLowerCase()}`, text: rest, voice: v };
  }
  if (t.includes("**")) return { kind: "bold", text: t };
  if (/^\d+\./.test(t)) return { kind: "verse", text: t };
  const rep2 = t.match(/\{([^}]+)\}\s*[xX×]\s*(\d+)/);
  if (rep2) return { kind: "repeat", text: `${rep2[1].trim()} ×${rep2[2]}` };
  const cols = t.split(/\s{3,}/);
  if (cols.length >= 2)
    return { kind: "two-col", text: cols[0].trim(), text2: cols.slice(1).join("   ").trim() };
  if (t.includes("*2") || t.includes("x2") || t.includes("×2"))
    return { kind: "repeat", text: t.replace(/\*2/g, "×2").replace(/x2/g, "×2").replace(/X2/g, "×2") };
  if (t === t.toUpperCase() && t.length > 3 && !t.includes("*"))
    return { kind: "section", text: t };
  return { kind: "line", text: t };
}

const esc = (s) =>
  String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

const PLACEHOLDER_LYRICS = "[Pending - Add lyrics]";

/* =========================================================
   COMPONENT
========================================================= */
export default function HymnLyrics() {
  const { id } = useParams();
  const navigate = useNavigate();
  const songTitle = decodeURIComponent(id);
  const [searchParams] = useSearchParams();
  const hintedId = searchParams.get("id");

  const [song, setSong] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [favorites, setFavorites] = useState([]);
  const [fontSize, setFontSize] = useState(16);
  const [showShareMenu, setShowShareMenu] = useState(false);

  // Lyrics editor (for existing song)
  const [editingLyrics, setEditingLyrics] = useState(false);
  const [lyricsDraft, setLyricsDraft] = useState("");
  const [savingLyrics, setSavingLyrics] = useState(false);
  const [extracting, setExtracting] = useState(false);

  // New hymn modal
  const [newHymnModal, setNewHymnModal] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newReference, setNewReference] = useState("");
  const [newLyrics, setNewLyrics] = useState("");
  const [creating, setCreating] = useState(false);
  const [extractingNew, setExtractingNew] = useState(false);

  const token = localStorage.getItem("token");

  useEffect(() => {
    const saved = localStorage.getItem("songFavorites");
    if (saved) setFavorites(JSON.parse(saved));
  }, []);

  useEffect(() => {
    if (hintedId && !getCached({ title: songTitle })) {
      prefetchById({ id: hintedId, title: songTitle }, token);
    }
  }, [hintedId, songTitle, token]);

  useEffect(() => {
    let cancelled = false;
    const cached = getCached({ title: songTitle });
    if (cached) { setSong(cached); setLoading(false); setError(null); }
    (async () => {
      try {
        if (!cached) setLoading(true);
        const fresh = await resolveByIdOrTitle(songTitle, hintedId, token, { revalidate: true });
        if (cancelled) return;
        if (fresh) { setSong(fresh); setError(null); }
        else if (!cached) setError("Song not found");
      } catch (err) {
        if (cancelled) return;
        console.error(err);
        if (!cached) setError("Failed to load song");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [songTitle, hintedId, token]);

  const toggleFavorite = () => {
    const newFavorites = favorites.includes(id)
      ? favorites.filter((x) => x !== id)
      : [...favorites, id];
    setFavorites(newFavorites);
    localStorage.setItem("songFavorites", JSON.stringify(newFavorites));
    showToast(newFavorites.includes(id) ? "Added to favorites" : "Removed from favorites");
  };

  const copyToClipboard = () => {
    if (!song) return;
    const stripBold = (text) => text.replace(/\*\*([^*]+)\*\*/g, "$1");
    const text = `${song.title}\n${song.reference ? `(${song.reference})\n` : ""}\n${stripBold(song.lyrics || "")}`;
    navigator.clipboard.writeText(text);
    showToast("Lyrics copied to clipboard");
  };

  const shareSong = (platform) => {
    if (!song) return;
    const hymnUrl = `${window.location.origin}/hymn/${encodeURIComponent(song.title)}`;
    const text = `Check out this hymn: ${song.title}${song.reference ? ` (${song.reference})` : ""}`;
    const fullMessage = `${text}\n\n${hymnUrl}`;
    if (platform === "whatsapp")
      window.open(`https://wa.me/?text=${encodeURIComponent(fullMessage)}`, "_blank");
    else if (platform === "telegram")
      window.open(`https://t.me/share/url?url=${encodeURIComponent(hymnUrl)}&text=${encodeURIComponent(text)}`, "_blank");
    else if (platform === "twitter")
      window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(fullMessage)}`, "_blank");
    setShowShareMenu(false);
  };

  const showToast = (message) => {
    const toast = document.createElement("div");
    toast.textContent = message;
    toast.style.cssText = toastStyle;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  };

  /* =========================================================
     LYRICS EDITOR (existing song)
  ========================================================= */
  const openLyricsEditor = () => {
    setLyricsDraft(song?.lyrics || "");
    setEditingLyrics(true);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExtracting(true);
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
        setLyricsDraft(res.data.lyrics);
        showToast("Extracted — review and save");
      } else {
        showToast("No lyrics extracted");
      }
    } catch (err) {
      console.error(err);
      showToast("Could not extract lyrics");
    } finally {
      setExtracting(false);
      e.target.value = "";
    }
  };

  const saveLyrics = async () => {
    if (!song || savingLyrics) return;
    setSavingLyrics(true);
    try {
      const songKey = song.id || song.title;
      const res = await axios.patch(
        `${BASE_URL}/api/songs/${encodeURIComponent(songKey)}/lyrics`,
        { lyrics: lyricsDraft },
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );
      if (res.data?.song) {
        setSong({ ...song, lyrics: res.data.song.lyrics });
        setEditingLyrics(false);
        showToast("Lyrics saved");
      }
    } catch (err) {
      console.error(err);
      showToast("Could not save lyrics");
    } finally {
      setSavingLyrics(false);
    }
  };

  /* =========================================================
     NEW HYMN MODAL
  ========================================================= */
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
        {
          title: newTitle.trim(),
          lyrics: newLyrics,
          reference: newReference.trim(),
        },
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );
      if (res.data?.song) {
        showToast("Hymn added to the book");
        setNewHymnModal(false);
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

  /* =========================================================
     ON-SCREEN RENDERER
  ========================================================= */
  const parseLine = (line, key) => {
    const c = classifyLyricLine(line);
    if (c.kind === "spacer")
      return <p key={key} className="hl-line hl-spacer" style={{ fontSize: `${fontSize}px` }}>&nbsp;</p>;
    if (c.kind === "chorus")
      return <p key={key} className="hl-line hl-chorus" style={{ fontSize: `${fontSize}px` }}>{c.text}</p>;
    if (c.kind.startsWith("voice-"))
      return <p key={key} className={`hl-line hl-voice hl-${c.kind}`} style={{ fontSize: `${fontSize}px` }}><strong>{c.voice}:</strong> {c.text}</p>;
    if (c.kind === "bold") {
      const parts = c.text.split(/(\*\*[^*]+\*\*)/g);
      return (
        <p key={key} className="hl-line" style={{ fontSize: `${fontSize}px` }}>
          {parts.map((p, i) =>
            p.startsWith("**") && p.endsWith("**")
              ? <strong key={i} className="hl-strong">{p.slice(2, -2)}</strong>
              : <span key={i}>{p}</span>
          )}
        </p>
      );
    }
    if (c.kind === "verse")
      return <p key={key} className="hl-line hl-verse-number" style={{ fontSize: `${fontSize}px` }}>{c.text}</p>;
    if (c.kind === "repeat")
      return <p key={key} className="hl-line hl-repeat" style={{ fontSize: `${fontSize}px` }}>{c.text}</p>;
    if (c.kind === "two-col")
      return <p key={key} className="hl-line hl-two-col" style={{ fontSize: `${fontSize}px` }}><span>{c.text}</span><span>{c.text2}</span></p>;
    if (c.kind === "section")
      return <p key={key} className="hl-line hl-section-title" style={{ fontSize: `${fontSize}px` }}>{c.text}</p>;
    return <p key={key} className="hl-line" style={{ fontSize: `${fontSize}px` }}>{c.text}</p>;
  };

  const formatLyrics = (lyrics) => {
    if (!lyrics) return [];
    return lyrics.split(/\n\s*\n/).filter((v) => v.trim() !== "");
  };

  const renderVerse = (verse) => verse.split("\n").map((line, i) => parseLine(line, i));

  /* =========================================================
     FLOW HELPERS (unchanged)
  ========================================================= */
  const A4_MAX_LINES_BY_COL = { 1: 48, 2: 40 };

  const buildHymnLineItems = (s) => {
    const all = [];
    all.push({
      type: "song-title",
      content: s.title,
      html: `<div class="song-title">${esc(s.title)}</div>`,
      lines: 1.5,
      group: "hymn",
    });
    if (s.reference) {
      all.push({
        type: "lyric",
        html: `<div class="song-lyrics"><div class="lyric-line" style="font-style:italic;color:#64748b;text-align:center;font-size:10pt;">${esc(s.reference)}</div></div>`,
        lines: 1,
        group: "hymn",
      });
    }
    if (s.lyrics) {
      s.lyrics.split("\n").forEach((l) => {
        if (l && l.trim() !== "") {
          all.push({
            type: "lyric",
            html: `<div class="song-lyrics">${formatLyricLine(l)}</div>`,
            lines: 1,
            group: "hymn",
          });
        } else {
          all.push({
            type: "spacer",
            html: '<div class="song-lyrics"><div class="spacer-line">&nbsp;</div></div>',
            lines: 0.4,
            group: "hymn",
          });
        }
      });
    }
    return all;
  };

  const chooseColumnCount = (items) => {
    const total = items.reduce((s, it) => s + it.lines, 0);
    return total > 45 ? 2 : 1;
  };

  const flowIntoBookletPages = (items, colCount, balanceColumns = false) => {
    const maxPerCol = A4_MAX_LINES_BY_COL[colCount];
    const pages = [];
    const totalLines = items.reduce((s, it) => s + it.lines, 0);
    const totalCapacity = maxPerCol * colCount;

    if (balanceColumns && totalLines <= totalCapacity && colCount > 1) {
      const targetPerCol = totalLines / colCount;
      const cols = Array.from({ length: colCount }, () => []);
      let cIdx = 0, cLines = 0;
      for (const item of items) {
        if (cLines + item.lines > targetPerCol && cIdx < colCount - 1) {
          cIdx++; cLines = 0;
        }
        cols[cIdx].push(item);
        cLines += item.lines;
      }
      return [{ cols }];
    }

    let page = { cols: Array.from({ length: colCount }, () => []) };
    let colIdx = 0, colLines = 0;

    const nextColumn = () => {
      if (colIdx < colCount - 1) { colIdx++; colLines = 0; }
      else {
        pages.push(page);
        page = { cols: Array.from({ length: colCount }, () => []) };
        colIdx = 0; colLines = 0;
      }
    };

    for (const item of items) {
      if (colLines + item.lines > maxPerCol && colLines > 0) nextColumn();
      page.cols[colIdx].push(item);
      colLines += item.lines;
    }
    if (page.cols.some((c) => c.length > 0)) pages.push(page);
    return pages;
  };

  const buildPageHTML = (page, idx, totalPages, columns) => `
    <div class="bk-page hymn-sheet ${columns === 1 ? "single-col" : "two-col"}">
      <div class="bk-body">
        ${page.cols
          .map((col) => `<div class="bk-col">${col.map((l) => l.html).join("")}</div>`)
          .join("")}
      </div>
      ${totalPages > 1 ? `<div class="bk-page-num">Page ${idx + 1} of ${totalPages}</div>` : ""}
    </div>`;

  const buildHymnBookletDoc = (s, overrideColumns = null, balanceColumns = false) => {
    const items = buildHymnLineItems(s);
    const columns = overrideColumns || chooseColumnCount(items);
    const pages = flowIntoBookletPages(items, columns, balanceColumns);
    const fullDoc = pages.map((pg, i) => buildPageHTML(pg, i, pages.length, columns)).join("");

    let css = buildPageCSS("A4", columns, "", "#FFD700");

    css += `
      .bk-page.hymn-sheet { padding: 18mm 16mm !important; font-size: 12pt; }
      .bk-page.hymn-sheet .bk-body { align-items: start; }
      .bk-page.hymn-sheet .song-title {
        font-family: Georgia, "Times New Roman", serif;
        font-size: 18pt !important; font-weight: 700; color: #1e293b;
        text-align: center; border-bottom: 1px solid #e2e8f0;
        padding-bottom: 8px; margin: 0 0 12px 0 !important;
        letter-spacing: 0.01em;
      }
      .bk-page.hymn-sheet.single-col .song-lyrics {
        font-size: 13pt !important; line-height: 1.85 !important;
        margin-left: 0 !important; text-align: center;
      }
      .bk-page.hymn-sheet.single-col .song-lyrics .lyric-line { padding: 3px 0; }
      .bk-page.hymn-sheet.single-col .song-lyrics .chorus-line {
        text-align: left; margin: 8px auto; max-width: 90%;
      }
      .bk-page.hymn-sheet.single-col .song-lyrics .verse-number {
        font-size: 13pt; margin-top: 12px; text-align: center;
      }
      .bk-page.hymn-sheet.single-col .song-lyrics .section-title-line {
        font-size: 12pt; text-align: center; margin-top: 10px;
      }
      .bk-page.hymn-sheet.two-col .song-lyrics {
        font-size: 10.5pt !important; line-height: 1.65 !important;
        margin-left: 4px !important;
      }
    `;

    if (pages.length === 1) {
      css += `.bk-page.hymn-sheet { min-height: auto !important; }`;
    }

    return { fullDoc, css, columns, pages };
  };

  /* =========================================================
     EXPORTERS (unchanged — PDF, Word, Image, Text)
  ========================================================= */
  const downloadAsPDF = async () => {
    try {
      showToast("Preparing PDF...");
      const { jsPDF } = await import("jspdf");
      const paperSize = "A4";
      const p = PAPER[paperSize];
      const { fullDoc, css, pages } = buildHymnBookletDoc(song);

      const container = document.createElement("div");
      container.style.cssText = `position: fixed; left: -20000px; top: 0; width: ${p.w}mm; background: #fff; pointer-events: none; opacity: 1;`;
      container.innerHTML = `<style>${css}</style>${fullDoc}`;
      document.body.appendChild(container);

      try {
        if (document.fonts?.ready) await document.fonts.ready;
        const pageEls = Array.from(container.querySelectorAll(".bk-page"));
        if (!pageEls.length) throw new Error("No pages to render");

        const firstCanvas = await html2canvas(pageEls[0], {
          scale: 1.5, backgroundColor: "#ffffff", logging: false,
          useCORS: true,
          windowWidth: Math.max(pageEls[0].scrollWidth, pageEls[0].offsetWidth),
          windowHeight: Math.max(pageEls[0].scrollHeight, pageEls[0].offsetHeight),
        });

        const singlePageHeight = Math.min(p.h, Math.max(120, (firstCanvas.height / firstCanvas.width) * p.w + 8));

        const pdf = new jsPDF({
          orientation: "portrait", unit: "mm",
          format: pages.length === 1 ? [p.w, singlePageHeight] : [p.w, p.h],
          compress: true,
        });

        for (let i = 0; i < pageEls.length; i++) {
          const el = pageEls[i];
          const canvas = i === 0 ? firstCanvas : await html2canvas(el, {
            scale: 1.5, backgroundColor: "#ffffff", logging: false,
            useCORS: true,
            windowWidth: Math.max(el.scrollWidth, el.offsetWidth),
            windowHeight: Math.max(el.scrollHeight, el.offsetHeight),
          });
          if (!canvas.width || !canvas.height) throw new Error(`Page ${i + 1} rendered empty`);
          const imgData = canvas.toDataURL("image/jpeg", 0.92);

          if (pages.length === 1) {
            const ratio = canvas.height / canvas.width;
            pdf.addImage(imgData, "JPEG", 0, 0, p.w, p.w * ratio, undefined, "FAST");
          } else {
            if (i > 0) pdf.addPage([p.w, p.h], "portrait");
            pdf.addImage(imgData, "JPEG", 0, 0, p.w, p.h, undefined, "FAST");
          }
        }
        pdf.save(`${song.title.replace(/[^a-z0-9]/gi, "_")}.pdf`);
        showToast("PDF downloaded");
      } finally {
        if (container.parentNode) container.parentNode.removeChild(container);
      }
    } catch (error) {
      console.error("PDF download failed:", error);
      showToast("Failed to download PDF");
    }
  };

  const downloadAsWord = () => {
    try {
      showToast("Preparing Word document...");
      const { fullDoc, css } = buildHymnBookletDoc(song);
      const htmlContent = `<!DOCTYPE html>
        <html xmlns:o="urn:schemas-microsoft-com:office:office"
              xmlns:w="urn:schemas-microsoft-com:office:word"
              xmlns="http://www.w3.org/TR/REC-html40">
        <head>
          <meta charset="UTF-8">
          <meta name="ProgId" content="Word.Document">
          <title>${esc(song.title)} - ZUCA Hymn Book</title>
          <style>${css}</style>
        </head>
        <body>${fullDoc}</body>
        </html>`;
      const blob = new Blob([htmlContent], { type: "application/msword;charset=utf-8" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${song.title.replace(/[^a-z0-9]/gi, "_")}.doc`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      showToast("Word document downloaded");
    } catch (error) {
      console.error("Word download failed:", error);
      showToast("Failed to download Word document");
    }
  };

  const downloadAsImage = async () => {
    try {
      showToast("Preparing image...");
      const paperSize = "A4";
      const p = PAPER[paperSize];
      const { fullDoc, css } = buildHymnBookletDoc(song, 2, true);

      const container = document.createElement("div");
      container.style.cssText = `position: fixed; left: -20000px; top: 0; width: ${p.w}mm; background: #fff; pointer-events: none; opacity: 1;`;
      container.innerHTML = `<style>${css}</style>${fullDoc}`;
      document.body.appendChild(container);

      try {
        if (document.fonts?.ready) await document.fonts.ready;
        const pageEls = Array.from(container.querySelectorAll(".bk-page"));
        if (!pageEls.length) throw new Error("Nothing to render");

        let totalHeight = 0, maxWidth = 0;
        const metrics = pageEls.map((el) => {
          const r = el.getBoundingClientRect();
          totalHeight += r.height;
          maxWidth = Math.max(maxWidth, r.width);
          return { el, w: r.width, h: r.height };
        });

        const wrapper = document.createElement("div");
        wrapper.style.cssText = `position: fixed; left: -20000px; top: 0; width: ${maxWidth}px; background: #fff;`;
        metrics.forEach((m, i) => {
          const clone = m.el.cloneNode(true);
          if (i < metrics.length - 1) clone.style.marginBottom = "16px";
          wrapper.appendChild(clone);
        });
        document.body.appendChild(wrapper);

        try {
          const canvas = await html2canvas(wrapper, {
            scale: 2, backgroundColor: "#ffffff", logging: false,
            useCORS: true,
            windowWidth: maxWidth,
            windowHeight: totalHeight + metrics.length * 16,
          });
          const link = document.createElement("a");
          link.download = `${song.title.replace(/[^a-z0-9]/gi, "_")}.png`;
          link.href = canvas.toDataURL("image/png");
          link.click();
          showToast("Image downloaded");
        } finally {
          if (wrapper.parentNode) wrapper.parentNode.removeChild(wrapper);
        }
      } finally {
        if (container.parentNode) container.parentNode.removeChild(container);
      }
    } catch (error) {
      console.error("Image download failed:", error);
      showToast("Failed to download image");
    }
  };

  const downloadAsText = () => {
    try {
      showToast("Preparing text file...");
      const stripBold = (text) => text.replace(/\*\*([^*]+)\*\*/g, "$1");
      const textContent = `${song.title}\n${song.reference ? `(${song.reference})\n` : ""}\n${"=".repeat(50)}\n\n${stripBold(song.lyrics || "")}\n\n${"=".repeat(50)}\nZUCA Hymn Book • Generated on ${new Date().toLocaleDateString()}`;
      const blob = new Blob([textContent], { type: "text/plain" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${song.title.replace(/[^a-z0-9]/gi, "_")}.txt`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      showToast("Text file downloaded");
    } catch (error) {
      console.error("Text download failed:", error);
      showToast("Failed to download text file");
    }
  };

  if (loading && !song) {
    return (
      <div style={loadingContainer}>
        <motion.div
          animate={{ rotate: 360, scale: [1, 1.2, 1] }}
          transition={{ duration: 2, repeat: Infinity }}
          style={loadingSpinner}
        >
          <img src={logo} alt="Loading..." style={{ width: "37px", height: "50px" }} />
        </motion.div>
        <p style={loadingText}>Loading lyrics...</p>
      </div>
    );
  }

  if (error || !song) {
    return (
      <div className="hl-error-page">
        <h3 className="hl-error-title">Song not found</h3>
        <p className="hl-error-text">
          {error || "The hymn you're looking for doesn't exist"}
        </p>
        <button onClick={() => navigate("/hymns")} className="hl-error-btn">
          Back to Hymns
        </button>
      </div>
    );
  }

  const rawLyrics = song.lyrics || "";
  const hasLyrics = rawLyrics.trim() !== "" && rawLyrics.trim() !== PLACEHOLDER_LYRICS;
  const verses = formatLyrics(hasLyrics ? rawLyrics : "");
  const isFavorite = favorites.includes(id);
  const pageTitle = `${song.title} Lyrics | Zetech Catholic Action`;
  const pageDescription = `Read the full lyrics of ${song.title}${song.reference ? ` (${song.reference})` : ""} from the Zetech Catholic Action Hymn Book.`;

  return (
    <>
      <Helmet>
        <title>{pageTitle}</title>
        <meta name="description" content={pageDescription} key="description" />
        <link rel="canonical" href={`https://zetechcatholicaction.com/hymn/${encodeURIComponent(song.title)}`} />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={pageDescription} />
        <meta property="og:url" content={`https://zetechcatholicaction.com/hymn/${encodeURIComponent(song.title)}`} />
        <meta property="og:type" content="article" />
      </Helmet>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="hl-page">
        <SmartTicker />
        <div className="hl-container">
          <div className="hl-topbar">
            <button className="hl-back-btn" onClick={() => navigate(-1)}>
              <FiChevronLeft size={16} /> Back
            </button>
            <button className="hl-back-btn" onClick={() => navigate("/dashboard")}>
              <FiChevronLeft size={16} /> Home
            </button>
            <button className="hl-back-btn" onClick={() => navigate("/hymns")}>
              <FiChevronLeft size={16} /> All Hymns
            </button>
            <button className="hl-back-btn hl-back-btn-new" onClick={openNewHymnModal} title="Add a new hymn">
              <FiPlus size={16} /> New Hymn
            </button>
            <div className="hl-topbar-actions">
              <button className={`hl-action-btn ${isFavorite ? "active" : ""}`} onClick={toggleFavorite} title="Favorite">
                <FiHeart size={15} style={{ fill: isFavorite ? "currentColor" : "none" }} />
              </button>
              <button className="hl-action-btn" onClick={copyToClipboard} title="Copy lyrics">
                <FiCopy size={15} />
              </button>
              {hasLyrics && (
                <button className="hl-action-btn" onClick={openLyricsEditor} title="Edit lyrics">
                  <FiEdit3 size={15} />
                </button>
              )}
              <div className="hl-share-wrap">
                <button className={`hl-action-btn ${showShareMenu ? "active" : ""}`} onClick={() => setShowShareMenu(!showShareMenu)} title="Share">
                  <FiShare2 size={15} />
                </button>
                <AnimatePresence>
                  {showShareMenu && (
                    <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="hl-share-menu">
                      <button onClick={() => shareSong("whatsapp")}><BsWhatsapp size={14} color="#25D366" /> WhatsApp</button>
                      <button onClick={() => shareSong("telegram")}><BsTelegram size={14} color="#0088cc" /> Telegram</button>
                      <button onClick={() => shareSong("twitter")}><BsTwitter size={14} color="#1DA1F2" /> Twitter</button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>

          <div className="hl-grid">
            <div className="hl-main">
              <div className="hl-title-block">
                <div className="hl-title-icon"><GiPrayerBeads size={22} /></div>
                <h1 className="hl-title">{song.title}</h1>
                {song.reference && <div className="hl-reference">{song.reference}</div>}
              </div>

              <div className="hl-lyrics">
                {editingLyrics ? (
                  <div className="hl-edit-box">
                    <div className="hl-edit-head">
                      <strong>{hasLyrics ? "Edit Lyrics" : "Add Lyrics"}</strong>
                      <div className="hl-edit-head-actions">
                        <label className="hl-edit-upload">
                          <FiUpload size={12} /> {extracting ? "Extracting..." : "Extract from image"}
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleImageUpload}
                            disabled={extracting}
                            style={{ display: "none" }}
                          />
                        </label>
                        <button
                          className="hl-edit-btn hl-edit-cancel"
                          onClick={() => setEditingLyrics(false)}
                          disabled={savingLyrics}
                        >
                          Cancel
                        </button>
                        <button
                          className="hl-edit-btn hl-edit-save"
                          onClick={saveLyrics}
                          disabled={savingLyrics || extracting || !lyricsDraft.trim()}
                        >
                          {savingLyrics ? "Saving..." : "Save Lyrics"}
                        </button>
                      </div>
                    </div>
                    <textarea
                      className="hl-edit-textarea"
                      value={lyricsDraft}
                      onChange={(e) => setLyricsDraft(e.target.value)}
                      placeholder="Write or paste lyrics here, or upload an image of the hymn..."
                      rows={22}
                    />
                  </div>
                ) : verses.length > 0 ? (
                  verses.map((verse, index) => (
                    <div key={index} className="hl-verse">{renderVerse(verse)}</div>
                  ))
                ) : (
                  <div className="hl-empty-lyrics">
                    <div className="hl-empty-title">No lyrics yet</div>
                    <p>Help the choir by adding lyrics for this hymn.</p>
                    <button className="hl-add-lyrics-cta" onClick={openLyricsEditor}>
                      <FiEdit3 size={15} /> Add Lyrics
                    </button>
                  </div>
                )}
              </div>
            </div>

            <aside className="hl-side">
              <div className="hl-card">
                <div className="hl-card-title">Text size</div>
                <div className="hl-font-row">
                  <button className="hl-font-btn" onClick={() => setFontSize(Math.max(12, fontSize - 2))}>A−</button>
                  <span className="hl-font-value">{fontSize}px</span>
                  <button className="hl-font-btn" onClick={() => setFontSize(Math.min(24, fontSize + 2))}>A+</button>
                </div>
              </div>
              <div className="hl-card">
                <div className="hl-card-title"><FiDownload size={13} /> Download</div>
                <div className="hl-download-grid">
                  <button className="hl-dl-btn" onClick={downloadAsImage}><BsFileImage size={14} /> Image</button>
                  <button className="hl-dl-btn" onClick={downloadAsPDF}><BsFilePdf size={14} /> PDF</button>
                  <button className="hl-dl-btn" onClick={downloadAsWord}><BsFileWord size={14} /> Word</button>
                  <button className="hl-dl-btn" onClick={downloadAsText}><BsFileText size={14} /> Text</button>
                </div>
              </div>
              <div className="hl-card">
                <div className="hl-card-title">Navigation</div>
                <button className="hl-nav-btn" onClick={() => navigate(-1)}><FiChevronLeft size={14} /> Previous</button>
                <Link to="/hymns" className="hl-nav-btn"><BsMusicNoteBeamed size={13} /> All hymns</Link>
                <button className="hl-nav-btn" disabled>Next <FiChevronRight size={14} /></button>
              </div>
            </aside>
          </div>
        </div>

        {newHymnModal && (
          <div className="hl-modal-overlay" onClick={() => !creating && setNewHymnModal(false)}>
            <div className="hl-modal" onClick={(e) => e.stopPropagation()}>
              <div className="hl-modal-head">
                <strong>Add New Hymn</strong>
                <button
                  className="hl-modal-close"
                  onClick={() => setNewHymnModal(false)}
                  disabled={creating}
                  aria-label="Close"
                >
                  <FiX size={16} />
                </button>
              </div>
              <div className="hl-modal-body">
                <div className="hl-form-row">
                  <label className="hl-form-label">Title <span className="hl-form-required">*</span></label>
                  <input
                    className="hl-form-input"
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Enter hymn title"
                    autoFocus
                  />
                </div>
                <div className="hl-form-row">
                  <label className="hl-form-label">Reference <span className="hl-form-optional">(optional)</span></label>
                  <input
                    className="hl-form-input"
                    type="text"
                    value={newReference}
                    onChange={(e) => setNewReference(e.target.value)}
                    placeholder="e.g. ATM 133 21-F"
                  />
                </div>
                <div className="hl-form-row">
                  <div className="hl-form-label-row">
                    <label className="hl-form-label">Lyrics</label>
                    <label className="hl-edit-upload">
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
                    className="hl-edit-textarea"
                    value={newLyrics}
                    onChange={(e) => setNewLyrics(e.target.value)}
                    placeholder="Write or paste lyrics here, or upload an image of the hymn..."
                    rows={16}
                  />
                </div>
              </div>
              <div className="hl-modal-foot">
                <button
                  className="hl-edit-btn hl-edit-cancel"
                  onClick={() => setNewHymnModal(false)}
                  disabled={creating}
                >
                  Cancel
                </button>
                <button
                  className="hl-edit-btn hl-edit-save"
                  onClick={createNewHymn}
                  disabled={creating || extractingNew || !newTitle.trim()}
                >
                  {creating ? "Creating..." : "Create Hymn"}
                </button>
              </div>
            </div>
          </div>
        )}

        <style>{mainCSS}</style>
      </motion.div>
    </>
  );
}

const baseCSS = `
  .hl-page { background: #fafafa; min-height: 100vh; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #171717; -webkit-font-smoothing: antialiased; }
  .hl-container { padding: 24px 32px 60px; max-width: 1100px; margin: 0 auto; }
  .hl-topbar { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 24px; flex-wrap: wrap; }
  .hl-back-btn { display: inline-flex; align-items: center; gap: 4px; padding: 8px 14px; background: #ffffff; border: 1px solid #e5e5e5; border-radius: 9px; color: #262626; font-size: 12.5px; font-weight: 600; cursor: pointer; transition: all 0.15s ease; font-family: inherit; }
  .hl-back-btn:hover { background: #f5f5f5; border-color: #d4d4d4; }
  .hl-back-btn-new { background: #0f0f0f; color: #ffffff; border-color: #0f0f0f; }
  .hl-back-btn-new:hover { background: #262626; border-color: #262626; color: #fff; }
  .hl-topbar-actions { display: flex; gap: 8px; align-items: center; margin-left: auto; }
  .hl-action-btn { width: 38px; height: 38px; display: inline-flex; align-items: center; justify-content: center; background: #ffffff; border: 1px solid #e5e5e5; border-radius: 9px; color: #525252; cursor: pointer; transition: all 0.15s ease; }
  .hl-action-btn:hover { background: #f5f5f5; color: #171717; border-color: #d4d4d4; }
  .hl-action-btn.active { color: #dc2626; border-color: #fecaca; background: #fef2f2; }
  .hl-share-wrap { position: relative; }
  .hl-share-menu { position: absolute; top: calc(100% + 6px); right: 0; background: #ffffff; border: 1px solid #e5e5e5; border-radius: 10px; padding: 4px; min-width: 160px; box-shadow: 0 10px 25px -5px rgba(15,15,15,0.12); z-index: 30; display: flex; flex-direction: column; gap: 2px; }
  .hl-share-menu button { display: flex; align-items: center; gap: 10px; padding: 9px 12px; background: transparent; border: none; border-radius: 7px; font-size: 12.5px; font-weight: 600; color: #262626; text-align: left; cursor: pointer; transition: background 0.12s ease; font-family: inherit; }
  .hl-share-menu button:hover { background: #f5f5f5; }
  .hl-grid { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 32px; align-items: start; }
  @media (max-width: 900px) { .hl-grid { grid-template-columns: 1fr; gap: 24px; } }
  .hl-main { background: #ffffff; border: 1px solid #e5e5e5; border-radius: 16px; padding: 40px 48px; }
  @media (max-width: 900px) { .hl-main { padding: 28px 24px; } }
  .hl-title-block { text-align: center; padding-bottom: 28px; margin-bottom: 32px; border-bottom: 1px solid #f0f0f0; }
  .hl-title-icon { width: 48px; height: 48px; border-radius: 12px; background: #f5f5f5; color: #262626; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 14px; }
  .hl-title { font-size: 26px; font-weight: 700; color: #0f0f0f; margin: 0 0 10px 0; letter-spacing: -0.4px; line-height: 1.25; word-break: break-word; }
  @media (max-width: 600px) { .hl-title { font-size: 22px; } }
  .hl-reference { display: inline-block; font-size: 12px; font-weight: 600; color: #737373; background: #f5f5f5; padding: 4px 12px; border-radius: 999px; }
  .hl-lyrics { padding: 0 12px; }
  .hl-verse { margin-bottom: 28px; }
  .hl-verse:last-child { margin-bottom: 0; }
  .hl-line { margin: 0; padding: 3px 0; color: #262626; line-height: 1.7; text-align: center; word-break: break-word; }
  .hl-strong { font-weight: 700; color: #0f0f0f; }
  .hl-line.hl-spacer { height: 4px; padding: 0; }
  .hl-line.hl-chorus { font-style: italic; color: #8b4513; margin: 6px 0 6px 8px; padding: 3px 12px; border-left: 3px solid #8b4513; background: rgba(139, 69, 19, 0.06); border-radius: 0 4px 4px 0; text-align: left; }
  .hl-line.hl-verse-number { font-weight: 700; color: #2980b9; margin-top: 8px; text-align: left; }
  .hl-line.hl-section-title { font-weight: 700; color: #2c3e50; text-transform: uppercase; letter-spacing: 0.04em; border-bottom: 1px dashed #d4d4d4; padding-bottom: 3px; margin-top: 10px; text-align: left; }
  .hl-line.hl-repeat { color: #737373; font-style: italic; font-size: 0.94em; padding: 2px 8px; background: #f5f5f5; border-radius: 4px; display: inline-block; margin: 2px auto; text-align: center; }
  .hl-line.hl-voice { font-size: 0.94em; padding: 2px 10px; border-radius: 4px; font-weight: 500; text-align: left; }
  .hl-line.hl-voice-sop { color: #e74c3c; background: rgba(231, 76, 60, 0.08); }
  .hl-line.hl-voice-alto { color: #27ae60; background: rgba(39, 174, 96, 0.08); }
  .hl-line.hl-voice-tenor { color: #2980b9; background: rgba(41, 128, 185, 0.08); }
  .hl-line.hl-voice-bass { color: #8e44ad; background: rgba(142, 68, 173, 0.08); }
  .hl-line.hl-two-col { display: flex; justify-content: space-between; gap: 20px; background: #f8f8f8; padding: 3px 10px; border-radius: 4px; text-align: left; }
  .hl-line.hl-two-col span { flex: 1; }

  /* Empty lyrics CTA */
  .hl-empty-lyrics { text-align: center; padding: 56px 24px; color: #737373; }
  .hl-empty-title { font-size: 17px; font-weight: 700; color: #0f0f0f; margin-bottom: 6px; }
  .hl-empty-lyrics p { font-size: 13px; margin: 0 0 20px; line-height: 1.5; }
  .hl-add-lyrics-cta {
    display: inline-flex; align-items: center; gap: 8px;
    padding: 11px 22px; border-radius: 10px;
    background: #0f0f0f; color: #fff; border: 0;
    font-size: 13.5px; font-weight: 700; cursor: pointer;
    font-family: inherit;
  }
  .hl-add-lyrics-cta:hover { background: #262626; }

  /* Editor */
  .hl-edit-box { display: flex; flex-direction: column; gap: 12px; }
  .hl-edit-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
  .hl-edit-head strong { font-size: 14px; color: #0f0f0f; }
  .hl-edit-head-actions { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
  .hl-edit-upload {
    display: inline-flex; align-items: center; gap: 5px;
    padding: 7px 12px; border-radius: 8px;
    background: #eff6ff; border: 1px solid #bfdbfe;
    color: #1d4ed8; font-size: 12px; font-weight: 700;
    cursor: pointer; font-family: inherit;
  }
  .hl-edit-upload:hover { background: #dbeafe; }
  .hl-edit-btn {
    padding: 7px 14px; border-radius: 8px;
    font-size: 12px; font-weight: 700; cursor: pointer;
    font-family: inherit; border: 1px solid transparent;
  }
  .hl-edit-cancel { background: #f5f5f5; color: #525252; border-color: #e5e5e5; }
  .hl-edit-cancel:hover { background: #e5e5e5; }
  .hl-edit-save { background: #0f0f0f; color: #ffffff; }
  .hl-edit-save:hover { background: #262626; }
  .hl-edit-btn:disabled { opacity: 0.5; cursor: not-allowed; }
  .hl-edit-textarea {
    width: 100%; min-height: 420px;
    padding: 14px; border-radius: 10px;
    border: 1px solid #e5e5e5;
    font-family: 'SF Mono', Menlo, Consolas, monospace;
    font-size: 13px; line-height: 1.6;
    color: #171717; background: #fafafa;
    resize: vertical; outline: none;
  }
  .hl-edit-textarea:focus { border-color: #0f0f0f; background: #ffffff; }

  /* Modal */
  .hl-modal-overlay {
    position: fixed; inset: 0; z-index: 9998;
    background: rgba(15,23,42,0.65);
    backdrop-filter: blur(4px);
    display: flex; align-items: center; justify-content: center;
    padding: 16px;
  }
  .hl-modal {
    background: #fff; border-radius: 16px;
    width: 100%; max-width: 640px;
    max-height: 92vh; display: flex; flex-direction: column;
    box-shadow: 0 30px 60px -20px rgba(0,0,0,0.55);
    overflow: hidden;
  }
  .hl-modal-head {
    display: flex; align-items: center; justify-content: space-between;
    padding: 16px 20px; border-bottom: 1px solid #e5e5e5;
    font-size: 15px;
  }
  .hl-modal-head strong { font-weight: 700; color: #0f0f0f; }
  .hl-modal-close {
    width: 32px; height: 32px; border-radius: 8px;
    border: 0; background: #f5f5f5; color: #525252;
    cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
  }
  .hl-modal-close:hover { background: #e5e5e5; }
  .hl-modal-body {
    padding: 16px 20px; display: flex; flex-direction: column; gap: 14px;
    overflow-y: auto; flex: 1;
  }
  .hl-modal-foot {
    padding: 14px 20px;
    display: flex; justify-content: flex-end; gap: 8px;
    border-top: 1px solid #e5e5e5;
    background: #fafafa;
  }
  .hl-form-row { display: flex; flex-direction: column; gap: 6px; }
  .hl-form-label-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .hl-form-label { font-size: 12px; font-weight: 700; color: #525252; text-transform: uppercase; letter-spacing: 0.04em; }
  .hl-form-required { color: #dc2626; }
  .hl-form-optional { color: #94a3b8; font-weight: 500; text-transform: none; letter-spacing: 0; }
  .hl-form-input {
    padding: 10px 12px; border-radius: 9px;
    border: 1px solid #e5e5e5; background: #fafafa;
    font-size: 13px; color: #171717;
    font-family: inherit; outline: none;
  }
  .hl-form-input:focus { border-color: #0f0f0f; background: #fff; }

  .hl-side { display: flex; flex-direction: column; gap: 12px; position: sticky; top: 24px; }
  @media (max-width: 900px) { .hl-side { position: static; } }
  .hl-card { background: #ffffff; border: 1px solid #e5e5e5; border-radius: 12px; padding: 16px; }
  .hl-card-title { display: flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 700; color: #737373; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 12px; }
  .hl-font-row { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 8px; }
  .hl-font-btn { padding: 9px 0; border: 1px solid #e5e5e5; border-radius: 8px; background: #ffffff; cursor: pointer; font-size: 13px; font-weight: 700; color: #262626; transition: all 0.15s ease; font-family: inherit; }
  .hl-font-btn:hover { background: #f5f5f5; border-color: #d4d4d4; }
  .hl-font-value { font-size: 12px; color: #737373; font-weight: 600; text-align: center; min-width: 46px; }
  .hl-download-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
  .hl-dl-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 10px 8px; border: 1px solid #e5e5e5; border-radius: 9px; background: #fafafa; color: #262626; cursor: pointer; transition: all 0.15s ease; font-size: 12px; font-weight: 600; font-family: inherit; }
  .hl-dl-btn:hover { background: #f5f5f5; border-color: #d4d4d4; }
  .hl-nav-btn { display: flex; align-items: center; justify-content: center; gap: 6px; width: 100%; padding: 10px 12px; border: 1px solid #e5e5e5; border-radius: 9px; background: #ffffff; color: #262626; cursor: pointer; transition: all 0.15s ease; font-size: 12.5px; font-weight: 600; font-family: inherit; text-decoration: none; margin-bottom: 8px; }
  .hl-nav-btn:last-child { margin-bottom: 0; }
  .hl-nav-btn:hover:not(:disabled) { background: #f5f5f5; border-color: #d4d4d4; }
  .hl-nav-btn:disabled { opacity: 0.4; cursor: not-allowed; }
  .hl-error-page { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 24px; text-align: center; background: #fafafa; }
  .hl-error-title { font-size: 20px; font-weight: 700; color: #0f0f0f; margin: 0 0 8px 0; }
  .hl-error-text { font-size: 13.5px; color: #737373; margin: 0 0 20px 0; max-width: 380px; }
  .hl-error-btn { padding: 11px 22px; background: #0f0f0f; color: #ffffff; border: none; border-radius: 9px; font-size: 13px; font-weight: 600; cursor: pointer; transition: background 0.15s ease; font-family: inherit; }
  .hl-error-btn:hover { background: #262626; }
  @media (max-width: 640px) {
    .hl-container { padding: 16px 16px 40px; }
    .hl-topbar { margin-bottom: 16px; }
    .hl-lyrics { padding: 0; }
  }
`;

const mainCSS = `
  ${baseCSS}
  @keyframes slideIn {
    from { transform: translateX(-50%) translateY(10px); opacity: 0; }
    to { transform: translateX(-50%) translateY(0); opacity: 1; }
  }
`;

const loadingContainer = { minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#ffffff" };
const loadingSpinner = { width: "60px", height: "60px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "30px", background: "#ffffff", borderRadius: "50%", boxShadow: "0 4px 12px rgba(0,0,0,0.1)", marginBottom: "16px" };
const loadingText = { color: "#1e293b", fontSize: "16px", fontWeight: "600", marginBottom: "4px" };
const toastStyle = `
  position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%);
  background: #0f0f0f; color: white; padding: 12px 22px; border-radius: 999px;
  font-size: 13px; font-weight: 600; box-shadow: 0 10px 25px -5px rgba(15,15,15,0.3);
  z-index: 9999; animation: slideIn 0.3s ease; white-space: nowrap;
  max-width: 90%; overflow: hidden; text-overflow: ellipsis;
  font-family: 'Inter', sans-serif;
`;
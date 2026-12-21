// frontend/src/pages/admin/UsersPage.jsx

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import jsPDF from "jspdf";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import BASE_URL from "../../api";
import { createPortal } from "react-dom";
import {
  FiSearch, FiRefreshCw, FiDownload, FiChevronDown, FiChevronLeft,
  FiChevronRight, FiChevronsLeft, FiChevronsRight, FiUsers, FiShield,
  FiUserCheck, FiActivity, FiMoreHorizontal, FiEye, FiEdit2, FiTrash2,
  FiCopy, FiX, FiMail, FiPhone, FiMapPin, FiFilter,
  FiAlertCircle, FiCheckCircle, FiFileText, FiFile,
  FiArrowDown, FiCalendar, FiClock, FiAward, FiBriefcase,
  FiSend, FiUserPlus, FiUserMinus, FiStar, FiMessageSquare,
  FiCamera, FiFlag, FiLink, FiLock, FiUnlock, FiLayers,
  FiBarChart2, FiHash, FiCheck, FiChevronUp, FiTarget, FiGlobe,
  FiUpload, FiEyeOff, FiSave, FiExternalLink, FiImage, FiVolume2,
  FiUser, FiPlus, FiMinus, FiAlertTriangle, FiInfo, FiHelpCircle, 
} from "react-icons/fi";
import { FaBirthdayCake } from "react-icons/fa";

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

const SPECIAL_ROLES = {
  jumuia_leader: "Jumuia Leader",
  treasurer: "Treasurer",
  secretary: "Secretary",
  choir_moderator: "Choir Moderator",
  media_moderator: "Media Moderator",
  admin: "Administrator",
};

const CARD_BG_URL =
  "https://dcxuxitorpfujfbtyhhn.supabase.co/storage/v1/object/public/certificates/ZETECH%20UNIVERSITY%20CATHOLIC%20(1).png";

const initialFilters = {
  role: "all",
  status: "all",
  specialRole: "all",
  jumuia: "all",
};

/* =========================================================
   PAGE CSS (shared by PageSkeleton and main return)
   ========================================================= */
const PAGE_CSS = `
  .zu-users-page{--zu-navy:#123665;--zu-navy-dark:#0d294d;--zu-ink:#202938;--zu-muted:#667085;--zu-line:#e3e7ed;--zu-soft:#f5f7fa;--zu-white:#fff;--zu-danger:#b42318;min-height:100%;padding:28px;background:#f7f8fa;color:var(--zu-ink);font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;touch-action:auto;max-width:100%;overflow-x:hidden}
  .zu-users-page *{box-sizing:border-box}
  .zu-users-page > *{min-width:0;max-width:100%}
  .zu-users-page button,.zu-users-page input,.zu-users-page select{font:inherit}
  .zu-users-page button{cursor:pointer}
  .zu-users-page button:disabled{cursor:not-allowed;opacity:.45;filter:grayscale(.3)}
  /* Skeleton */
  .zu-skel-wrap{max-width:1400px;min-height:70vh}
  .zu-skel{background:linear-gradient(90deg,#e8ecf1 25%,#f3f5f8 50%,#e8ecf1 75%);background-size:200% 100%;animation:zu-shimmer 1.4s ease-in-out infinite;border-radius:6px}
  @keyframes zu-shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}
  .zu-skel-header{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;margin-bottom:25px}
  .zu-skel-btn{width:120px;height:37px;border-radius:6px}
  .zu-skel-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:22px}
  .zu-skel-stat{background:#fff;border:1px solid var(--zu-line);border-radius:7px;padding:16px 17px;min-height:93px}
  .zu-skel-panel{background:#fff;border:1px solid var(--zu-line);border-radius:7px;padding:20px}
  .zu-skel-row{display:flex;align-items:center;gap:12px;padding:14px 0;border-bottom:1px solid #f0f2f5}
  .zu-skel-row:last-child{border-bottom:0}
  .zu-skel-avatar{width:36px;height:36px;border-radius:50%;flex:0 0 36px}
  .zu-skel-avatar-lg{width:62px;height:62px;border-radius:50%;flex:0 0 62px}
  .zu-skel-pill{width:80px;height:22px;border-radius:99px}
  .zu-skel-btn-sm{width:60px;height:30px;border-radius:6px}
  .zu-skel-line{border-radius:4px}
  @media(max-width:900px){.zu-skel-stats{grid-template-columns:repeat(2,1fr)}}
  /* Base */
  .zu-users-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:20px;margin-bottom:25px}
  .zu-users-eyebrow{font-size:11px;letter-spacing:.09em;text-transform:uppercase;color:#667085;font-weight:700;margin-bottom:7px}
  .zu-users-title{font-size:25px;line-height:1.2;font-weight:700;letter-spacing:-.025em;margin:0;color:#172b45}
  .zu-users-subtitle{font-size:13px;color:#667085;margin:7px 0 0}
  .zu-users-head-actions{display:flex;gap:9px;align-items:center;flex-wrap:wrap}
  .zu-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:37px;padding:8px 13px;border:1px solid #d7dde5;border-radius:6px;background:#fff;color:#344054;font-size:12px;font-weight:600;white-space:nowrap}
  .zu-btn:hover{background:#f6f8fa;border-color:#b9c3d0}
  .zu-btn-primary{background:var(--zu-navy);border-color:var(--zu-navy);color:#fff}
  .zu-btn-primary:hover{background:var(--zu-navy-dark);border-color:var(--zu-navy-dark)}
  .zu-btn-danger{color:#b42318;border-color:#e7c4c1;background:#fff}
  .zu-btn-danger:hover{background:#fbf1f0}
  .zu-btn-quiet{border-color:transparent;background:transparent}
  .zu-btn-sm{min-height:30px;padding:5px 9px;font-size:11px}
  .zu-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:22px}
  .zu-stat{background:#fff;border:1px solid var(--zu-line);border-radius:7px;padding:16px 17px;min-height:93px}
  .zu-stat-top{display:flex;justify-content:space-between;align-items:center;color:#667085;font-size:12px;font-weight:500}
  .zu-stat-icon{width:30px;height:30px;border:1px solid #e5e9ef;border-radius:6px;display:grid;place-items:center;color:#42556f;background:#fafbfc}
  .zu-stat-value{font-size:25px;font-weight:700;letter-spacing:-.03em;color:#172b45;margin-top:8px;line-height:1}
  .zu-stat-note{font-size:11px;color:#98a2b3;margin-top:6px}
  .zu-directory{background:#fff;border:1px solid var(--zu-line);border-radius:7px;overflow:visible;touch-action:auto}
  .zu-directory-top{padding:17px 18px 14px;border-bottom:1px solid var(--zu-line)}
  .zu-directory-title-row{display:flex;justify-content:space-between;align-items:center;gap:15px;margin-bottom:15px}
  .zu-directory-title{font-size:14px;font-weight:700;color:#24364b;margin:0}
  .zu-record-count{font-size:11px;color:#667085}
  .zu-toolbar{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
  .zu-search{position:relative;flex:1;min-width:230px}
  .zu-search svg{position:absolute;left:11px;top:50%;transform:translateY(-50%);color:#8994a4}
  .zu-search input{width:100%;height:38px;padding:0 12px 0 35px;border:1px solid #d9dfe7;border-radius:6px;background:#fff;color:#202938;font-size:12px;outline:none}
  .zu-search input:focus,.zu-select:focus{border-color:#7890ad;box-shadow:0 0 0 2px rgba(18,54,101,.08)}
  .zu-select{height:38px;min-width:125px;padding:0 30px 0 10px;border:1px solid #d9dfe7;border-radius:6px;background:#fff;color:#344054;font-size:12px;outline:none}
  .zu-filter-toggle{height:38px}
  .zu-filter-panel{display:grid;grid-template-columns:repeat(4,minmax(130px,1fr));gap:10px;padding-top:13px}
  .zu-filter-field{display:flex;flex-direction:column;gap:5px}
  .zu-filter-field label{font-size:10px;font-weight:700;color:#667085;text-transform:uppercase;letter-spacing:.05em}
  .zu-filter-field select{width:100%}
  .zu-selection-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 18px;background:#f5f7fa;border-bottom:1px solid var(--zu-line);font-size:12px;color:#344054}
  .zu-selection-actions{display:flex;gap:8px;align-items:center}
  /* Auto-scrolling table wrapper */
  .zu-table-wrap{width:100%;overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch;scrollbar-width:thin;position:relative;touch-action:auto;min-height:100px}
  .zu-table-wrap::-webkit-scrollbar{height:8px}
  .zu-table-wrap::-webkit-scrollbar-track{background:#f5f7fa}
  .zu-table-wrap::-webkit-scrollbar-thumb{background:#cbd5e1;border-radius:4px}
  .zu-table-wrap::-webkit-scrollbar-thumb:hover{background:#94a3b8}
  .zu-table{width:100%;min-width:1050px;border-collapse:collapse;text-align:left}
  .zu-table th{height:43px;padding:0 13px;background:#f8f9fb;border-bottom:1px solid #e3e7ed;color:#667085;font-size:10px;font-weight:700;letter-spacing:.045em;text-transform:uppercase;white-space:nowrap}
  .zu-table td{height:65px;padding:9px 13px;border-bottom:1px solid #edf0f3;font-size:12px;color:#344054;white-space:nowrap}
  .zu-table tbody tr:last-child td{border-bottom:0}
  .zu-table tbody tr:hover{background:#fafbfd}
  .zu-check{width:15px;height:15px;accent-color:#123665;cursor:pointer}
  .zu-sort{display:inline-flex;align-items:center;gap:5px;padding:0;border:0;background:transparent;color:inherit;font-size:inherit;font-weight:inherit;text-transform:inherit;letter-spacing:inherit}
  .zu-user-cell{display:flex;align-items:center;gap:10px;min-width:205px}
  .zu-avatar{width:36px;height:36px;flex:0 0 36px;display:grid;place-items:center;border-radius:50%;background:#e9edf2;color:#31445e;font-size:11px;font-weight:700;overflow:hidden}
  .zu-avatar img{width:100%;height:100%;object-fit:cover}
  .zu-user-name{font-size:12px;font-weight:650;color:#24364b;max-width:190px;overflow:hidden;text-overflow:ellipsis}
  .zu-user-email{font-size:10px;color:#7b8796;margin-top:4px;max-width:190px;overflow:hidden;text-overflow:ellipsis}
  .zu-mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;color:#475467}
  .zu-muted{color:#98a2b3}
  .zu-role{display:inline-flex;align-items:center;padding:4px 8px;border:1px solid #dfe4eb;border-radius:4px;background:#f7f8fa;color:#475467;font-size:10px;font-weight:650}
  .zu-role-admin{border-color:#cbd5e1;background:#eef2f6;color:#263b55}
  .zu-special{font-size:11px;color:#475467}
  .zu-presence{display:inline-flex;align-items:center;gap:6px;font-size:11px;color:#596579}
  .zu-presence-dot{width:7px;height:7px;border-radius:50%;background:#98a2b3}
  .zu-presence-dot.online{background:#3b6b55}
  .zu-row-actions{display:flex;align-items:center;gap:4px}
  .zu-icon-btn{width:30px;height:30px;display:grid;place-items:center;border:1px solid transparent;border-radius:5px;background:transparent;color:#667085}
  .zu-icon-btn:hover{background:#f1f3f6;border-color:#e2e6eb;color:#24364b}
  .zu-menu-wrap{position:relative}
  .zu-menu{position:absolute;right:0;top:34px;z-index:30;width:174px;padding:5px;background:#fff;border:1px solid #e0e5eb;border-radius:6px;box-shadow:0 8px 24px rgba(16,24,40,.12)}
  .zu-menu button{display:flex;align-items:center;gap:9px;width:100%;padding:9px 10px;border:0;border-radius:4px;background:#fff;color:#344054;text-align:left;font-size:11px}
  .zu-menu button:hover{background:#f5f7fa}
  .zu-menu .zu-menu-danger{color:#b42318}
  .zu-empty{padding:55px 20px;text-align:center;color:#667085}
  .zu-empty-icon{width:42px;height:42px;margin:0 auto 12px;border:1px solid #e3e7ed;border-radius:8px;display:grid;place-items:center;color:#7b8796}
  .zu-empty strong{display:block;color:#344054;font-size:13px;margin-bottom:5px}
  .zu-empty p{font-size:11px;margin:0 0 14px}
  .zu-pagination{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 17px;border-top:1px solid var(--zu-line);color:#667085;font-size:11px}
  .zu-pagination-left,.zu-pagination-right{display:flex;align-items:center;gap:8px}
  .zu-pagination select{height:29px;padding:0 7px;border:1px solid #d9dfe7;border-radius:5px;background:#fff;color:#475467;font-size:11px}
  .zu-page-btn{width:29px;height:29px;display:grid;place-items:center;border:1px solid #d9dfe7;border-radius:5px;background:#fff;color:#475467}
  .zu-page-btn:disabled{opacity:.4}
  .zu-page-number{min-width:29px;height:29px;padding:0 7px;border:1px solid #123665;border-radius:5px;background:#123665;color:#fff;font-size:11px}
  .zu-notice{position:fixed;z-index:1200;right:22px;top:82px;display:flex;align-items:center;gap:9px;max-width:min(420px,calc(100vw - 32px));padding:12px 15px;border:1px solid #dce2e9;border-radius:6px;background:#fff;box-shadow:0 8px 28px rgba(16,24,40,.13);font-size:12px;color:#344054}
  .zu-notice.error{border-left:3px solid #b42318}.zu-notice.success{border-left:3px solid #3b6b55}

  /* ===== Drawer (redesigned) ===== */
  .zu-overlay{position:fixed;inset:0;z-index:1000;background:rgba(15,23,42,.45);display:flex;justify-content:flex-end;align-items:stretch;animation:zu-fade .18s ease}
  @keyframes zu-fade{from{opacity:0}to{opacity:1}}
  .zu-drawer{width:min(calc(100vw - 48px),1320px);height:100%;background:#fff;box-shadow:-12px 0 35px rgba(16,24,40,.15);display:flex;flex-direction:column;animation:zu-slide .22s ease}
  @keyframes zu-slide{from{transform:translateX(40px);opacity:.5}to{transform:translateX(0);opacity:1}}
  .zu-drawer-head{display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid var(--zu-line);flex-shrink:0;background:#fff;position:sticky;top:0;z-index:2}
  .zu-drawer-heading{font-size:13px;font-weight:700;color:#24364b}
  .zu-drawer-layout{display:flex;flex:1;min-height:0;overflow:hidden}
  .zu-drawer-tabs{display:flex;flex-direction:column;gap:2px;padding:10px 8px;overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;flex-shrink:0;width:168px;background:#fafbfc;border-right:1px solid var(--zu-line);transition:width .22s ease,padding .22s ease}
  .zu-drawer-tabs.collapsed{width:56px;padding:10px 6px}
  .zu-drawer-tabs::-webkit-scrollbar{width:4px}
  .zu-drawer-tabs::-webkit-scrollbar-thumb{background:#d9dfe7;border-radius:2px}
  .zu-drawer-tabs-toggle{display:flex;align-items:center;justify-content:center;width:100%;height:34px;margin-bottom:6px;border:0;background:transparent;color:#8792a2;cursor:pointer;border-radius:6px;flex-shrink:0;transition:background .15s,color .15s}
  .zu-drawer-tabs-toggle:hover{background:#eef1f5;color:#24364b}
  .zu-drawer-tabs.collapsed .zu-drawer-tabs-toggle svg{transform:rotate(180deg)}
  .zu-drawer-tabs-toggle svg{transition:transform .22s ease}
  .zu-drawer-tab{position:relative;display:flex;align-items:center;gap:9px;min-height:40px;padding:9px 12px;border:0;background:transparent;color:#667085;font-size:12px;font-weight:600;white-space:nowrap;cursor:pointer;flex-shrink:0;text-align:left;width:100%;border-radius:8px;overflow:hidden;transition:color .15s,background .15s,padding .22s ease}
  .zu-drawer-tab:hover{color:#24364b;background:#eef1f5}
  .zu-drawer-tab.active{color:#123665;background:#eef3f9;font-weight:700}
  .zu-drawer-tab.active::before{content:"";position:absolute;left:0;top:9px;bottom:9px;width:3px;background:#123665;border-radius:0 2px 2px 0}
  .zu-drawer-tab-label{transition:opacity .15s ease,width .22s ease;overflow:hidden}
  .zu-drawer-tabs.collapsed .zu-drawer-tab-label{opacity:0;width:0;margin:0}
  .zu-drawer-tabs.collapsed .zu-drawer-tab{padding:10px;justify-content:center}
  .zu-drawer-body{padding:22px 24px;flex:1;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
  .zu-section{padding-top:4px}
  .zu-section + .zu-section{margin-top:22px;padding-top:18px;border-top:1px solid #edf0f3}

  /* Drawer inner blocks */
  .zu-profile{display:flex;align-items:center;gap:14px;padding-bottom:20px;border-bottom:1px solid var(--zu-line)}
  .zu-profile .zu-avatar{width:62px;height:62px;flex-basis:62px;font-size:18px}
  .zu-profile-name{font-size:18px;font-weight:700;color:#172b45;margin:0 0 5px}
  .zu-profile-email{font-size:11px;color:#667085;overflow-wrap:anywhere}
  .zu-profile-meta{display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin-top:9px}
  .zu-section-label{margin:21px 0 10px;color:#667085;font-size:10px;font-weight:700;letter-spacing:.07em;text-transform:uppercase}
  .zu-detail-grid{display:grid;grid-template-columns:1fr 1fr;gap:0 18px}
  .zu-detail{padding:11px 0;border-bottom:1px solid #edf0f3;min-width:0}
  .zu-detail-label{font-size:10px;color:#8792a2;margin-bottom:5px}
  .zu-detail-value{font-size:12px;color:#344054;font-weight:550;overflow-wrap:anywhere}
  .zu-detail-value.with-copy{display:flex;align-items:center;gap:5px}
  .zu-drawer-actions{display:flex;gap:8px;flex-wrap:wrap;padding:16px 21px;border-top:1px solid var(--zu-line);background:#fff;flex-shrink:0}
  .zu-confirm-backdrop{position:fixed;inset:0;z-index:1100;background:rgba(15,23,42,.45);display:grid;place-items:center;padding:18px}
  .zu-confirm{width:min(420px,100%);padding:22px;border:1px solid #e0e5eb;border-radius:8px;background:#fff;box-shadow:0 15px 45px rgba(16,24,40,.18)}
  .zu-confirm h3{font-size:16px;color:#24364b;margin:0 0 8px}
  .zu-confirm p{font-size:12px;line-height:1.6;color:#667085;margin:0}
  .zu-confirm-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:22px}
  .zu-export-wrap{position:relative}
  .zu-export-menu{position:absolute;right:0;top:43px;z-index:50;width:200px;max-width:calc(100vw - 40px);padding:5px;border:1px solid #e0e5eb;border-radius:6px;background:#fff;box-shadow:0 8px 24px rgba(16,24,40,.12)}
  .zu-export-menu button{width:100%;display:flex;align-items:center;gap:9px;padding:10px;border:0;border-radius:4px;background:#fff;color:#344054;text-align:left;font-size:11px}
  .zu-export-menu button:hover{background:#f5f7fa}
  .zu-card{background:#fafbfc;border:1px solid #edf0f3;border-radius:8px;padding:14px;margin-bottom:10px}
  .zu-card-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px}
  .zu-card-title{font-size:12px;font-weight:700;color:#24364b}
  .zu-card-meta{font-size:10px;color:#8792a2}
  .zu-pill{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700}
  .zu-pill-ok{background:#edf3f0;color:#3b6b55}
  .zu-pill-warn{background:#fff6e5;color:#b45309}
  .zu-pill-danger{background:#fbf1f0;color:#b42318}
  .zu-pill-info{background:#edf3f9;color:#123665}
  .zu-pill-neutral{background:#f1f3f6;color:#667085}
  .zu-mini-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px}
  .zu-mini-stat{background:#f5f7fa;border:1px solid #edf0f3;border-radius:6px;padding:10px;text-align:center}
  .zu-mini-stat-value{font-size:16px;font-weight:800;color:#172b45}
  .zu-mini-stat-label{font-size:9px;color:#8792a2;text-transform:uppercase;letter-spacing:.05em;margin-top:2px;font-weight:700}
  .zu-bar-track{height:6px;background:#edf1f5;border-radius:99px;overflow:hidden}
  .zu-bar-fill{height:100%;border-radius:99px;transition:width .3s}
  .zu-form-row{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px}
  .zu-field{display:flex;flex-direction:column;gap:4px}
  .zu-field label{font-size:10px;font-weight:700;color:#667085;text-transform:uppercase;letter-spacing:.05em}
  .zu-field input,.zu-field select,.zu-field textarea{min-height:36px;padding:8px 10px;border:1px solid #d9dfe7;border-radius:6px;font-size:12px;background:#fff;color:#202938;outline:none;font-family:inherit;resize:vertical}
  .zu-field textarea{min-height:70px}
  .zu-field input:focus,.zu-field select:focus,.zu-field textarea:focus{border-color:#7890ad;box-shadow:0 0 0 2px rgba(18,54,101,.08)}
  .zu-empty-inline{padding:24px;text-align:center;color:#8792a2;font-size:12px}
  .zu-avatar-edit{position:relative;cursor:pointer}
  .zu-avatar-edit .zu-avatar-overlay{position:absolute;inset:0;border-radius:50%;background:rgba(18,54,101,.55);display:grid;place-items:center;color:#fff;opacity:0;transition:opacity .18s}
  .zu-avatar-edit:hover .zu-avatar-overlay{opacity:1}
  .zu-birthday-photo{width:100%;max-width:220px;aspect-ratio:1;border-radius:10px;overflow:hidden;background:#f0f2f5;border:1px solid #e3e7ed;display:grid;place-items:center;margin-bottom:12px}
  .zu-birthday-photo img{width:100%;height:100%;object-fit:cover}
  .zu-birthday-photo-empty{color:#98a2b3;font-size:11px;text-align:center;padding:20px}
  .zu-upload-btn{display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border:1px dashed #b9c3d0;border-radius:6px;background:#fafbfc;color:#475467;font-size:11px;font-weight:600;cursor:pointer;margin-right:6px}
  .zu-upload-btn:hover{background:#f0f3f7;border-color:#7890ad}
  .zu-report-preview{width:100%;height:440px;border:1px solid #e3e7ed;border-radius:8px;overflow:hidden;background:#525659;margin-top:12px;display:flex;flex-direction:column;align-items:center;padding:12px;overflow-y:auto;gap:12px}
  .zu-report-preview .react-pdf__Page{box-shadow:0 4px 12px rgba(0,0,0,.3);background:#fff;max-width:100%}
  .zu-report-actions{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
  .zu-email-row{display:flex;align-items:flex-start;gap:10px;padding:12px;border:1px solid #edf0f3;border-radius:7px;margin-bottom:6px;background:#fff;cursor:pointer;transition:background .15s}
  .zu-email-row:hover{background:#fafbfc}
  .zu-email-body{flex:1;min-width:0}
  .zu-email-subject{font-size:12px;color:#24364b;font-weight:600;word-break:break-word;line-height:1.4}
  .zu-email-time{font-size:10px;color:#8792a2;white-space:nowrap;flex-shrink:0}
  .zu-idcard-wrap{display:flex;justify-content:center;margin-bottom:8px}
  .zu-exec-card{background:#fafbfc;border:1px solid #edf0f3;border-radius:8px;padding:14px;margin-bottom:10px}
  .zu-exec-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px}
  .zu-exec-title{font-size:13px;font-weight:700;color:#24364b}
  .zu-exec-meta{font-size:11px;color:#8792a2}
  .zu-modal-backdrop{position:fixed;inset:0;z-index:1500;background:rgba(15,23,42,.55);display:grid;place-items:center;padding:18px;animation:zu-fade .18s ease}
  .zu-modal{width:min(560px,100%);max-height:88vh;background:#fff;border-radius:10px;box-shadow:0 20px 50px rgba(16,24,40,.25);display:flex;flex-direction:column;overflow:hidden;animation:zu-modal-in .2s ease}
  @keyframes zu-modal-in{from{transform:translateY(8px) scale(.98);opacity:0}to{transform:translateY(0) scale(1);opacity:1}}
  .zu-modal-wide{width:min(920px,100%)}
  .zu-modal-head{display:flex;justify-content:space-between;align-items:center;padding:16px 20px;border-bottom:1px solid var(--zu-line)}
  .zu-modal-title{font-size:14px;font-weight:700;color:#24364b}
  .zu-modal-body{padding:18px 20px;overflow-y:auto;flex:1}
  .zu-modal-foot{padding:14px 20px;border-top:1px solid var(--zu-line);display:flex;justify-content:flex-end;gap:8px;background:#fafbfc}
  .zu-pdf-modal{width:min(900px,100%);height:90vh;background:#fff;border-radius:10px;display:flex;flex-direction:column;overflow:hidden}
  .zu-pdf-head{display:flex;justify-content:space-between;align-items:center;padding:14px 20px;border-bottom:1px solid var(--zu-line);background:#f8fafc}
  .zu-pdf-body{flex:1;background:#525659;display:flex;flex-direction:column;align-items:center;overflow-y:auto;padding:20px;gap:20px}
  .zu-pdf-loading{display:flex;flex-direction:column;align-items:center;gap:12px;color:#fff;padding:60px}

  /* ===== Mobile: bottom sheet + horizontal tabs ===== */
  @media (max-width:900px){
    .zu-users-page{padding:20px}
    .zu-stats{grid-template-columns:repeat(2,minmax(0,1fr))}
    .zu-filter-panel{grid-template-columns:repeat(2,minmax(0,1fr))}
  }
  @media (max-width:600px){
    .zu-users-page{padding:15px}
    .zu-users-heading{display:block}
    .zu-users-head-actions{margin-top:16px}
    .zu-users-head-actions .zu-btn{flex:1}
    .zu-stats{gap:8px}
    .zu-stat{padding:13px;min-height:85px}
    .zu-stat-value{font-size:22px}
    .zu-toolbar{align-items:stretch}
    .zu-search{flex-basis:100%}
    .zu-toolbar>.zu-select{flex:1;min-width:0}
    .zu-filter-panel{grid-template-columns:1fr 1fr}
    .zu-pagination{align-items:flex-start;flex-direction:column}
    .zu-pagination-right{width:100%;justify-content:space-between}
    .zu-detail-grid{grid-template-columns:1fr}
    .zu-form-row{grid-template-columns:1fr}
    .zu-export-menu{right:auto;left:0;width:190px;max-width:calc(100vw - 30px)}
    .zu-report-preview{height:300px}

    /* Drawer → bottom sheet */
    .zu-overlay{align-items:flex-end;justify-content:center}
    .zu-drawer{width:100%;height:auto;max-height:92vh;border-radius:16px 16px 0 0;animation:zu-sheet .24s ease;padding-bottom:env(safe-area-inset-bottom,0)}
    @keyframes zu-sheet{from{transform:translateY(100%)}to{transform:translateY(0)}}
    .zu-drawer-head{padding:14px 14px 12px;border-radius:16px 16px 0 0}
    .zu-drawer-head::before{content:"";position:absolute;top:6px;left:50%;transform:translateX(-50%);width:38px;height:4px;border-radius:99px;background:#d9dfe7}
    .zu-drawer-head .zu-icon-btn{width:40px;height:40px}
    .zu-drawer-layout{flex-direction:column}
    .zu-drawer-tabs,.zu-drawer-tabs.collapsed{width:100%;height:auto;flex-direction:row;flex-wrap:nowrap;gap:4px;padding:8px 12px;border-right:0;border-bottom:1px solid var(--zu-line);overflow-x:auto;overflow-y:hidden;scrollbar-width:none}
    .zu-drawer-tabs::-webkit-scrollbar{display:none}
    .zu-drawer-tabs-toggle{display:none}
    .zu-drawer-tab{width:auto;flex:0 0 auto;min-height:38px;padding:8px 14px;border-radius:99px;background:#f5f7fa;font-size:12px}
    .zu-drawer-tab:hover{background:#eef1f5}
    .zu-drawer-tab.active{background:#123665;color:#fff}
    .zu-drawer-tab.active::before{display:none}
    .zu-drawer-tab-label{opacity:1 !important;width:auto !important;margin:0 !important}
    .zu-drawer-tabs.collapsed .zu-drawer-tab{padding:8px 14px;justify-content:flex-start}
    .zu-drawer-body{padding:16px 14px 24px}
    .zu-section + .zu-section{margin-top:18px;padding-top:14px}
  }
  @media(max-width:390px){.zu-filter-panel{grid-template-columns:1fr}.zu-stat-note{font-size:10px}.zu-detail-grid{grid-template-columns:1fr}}
`;

/* =========================================================
   HELPERS
   ========================================================= */
function formatDate(value) {
  if (!value) return "Not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";
  return date.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
}
function formatDateTime(value) {
  if (!value) return "Not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";
  return date.toLocaleString();
}
function escapeHtml(value) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
}
function getInitials(name = "") {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "U";
}
function getRoleLabel(role) { if (!role) return "Unassigned"; return role.charAt(0).toUpperCase() + role.slice(1); }
function getAttendanceColor(rate) { if (rate >= 80) return "#3b6b55"; if (rate >= 50) return "#b45309"; return "#b42318"; }
function getAttendanceLabel(rate) { if (rate >= 80) return "Excellent"; if (rate >= 60) return "Good"; if (rate >= 40) return "Fair"; return "Needs Improvement"; }
const unwrap = (response) => response?.data ?? response ?? {};
const getArray = (value, keys = []) => {
  if (Array.isArray(value)) return value;
  for (const key of keys) { if (Array.isArray(value?.[key])) return value[key]; }
  return [];
};

/* =========================================================
   SKELETONS
   ========================================================= */
function PageSkeleton() {
  return (
    <div className="zu-users-page">
      <style>{PAGE_CSS}</style>
      <div className="zu-skel-wrap">
        <div className="zu-skel-header">
          <div>
            <div className="zu-skel zu-skel-line" style={{ width: 120, height: 11 }} />
            <div className="zu-skel zu-skel-line" style={{ width: 260, height: 26, marginTop: 10 }} />
            <div className="zu-skel zu-skel-line" style={{ width: 340, height: 13, marginTop: 10 }} />
          </div>
          <div style={{ display: "flex", gap: 9 }}>
            <div className="zu-skel zu-skel-btn" />
            <div className="zu-skel zu-skel-btn" />
          </div>
        </div>
        <div className="zu-skel-stats">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="zu-skel zu-skel-stat">
              <div className="zu-skel zu-skel-line" style={{ width: "55%", height: 12 }} />
              <div className="zu-skel zu-skel-line" style={{ width: "35%", height: 24, marginTop: 12 }} />
              <div className="zu-skel zu-skel-line" style={{ width: "70%", height: 10, marginTop: 8 }} />
            </div>
          ))}
        </div>
        <div className="zu-skel zu-skel-panel">
          <div className="zu-skel zu-skel-line" style={{ width: 160, height: 16, marginBottom: 16 }} />
          <div className="zu-skel zu-skel-line" style={{ width: "100%", height: 38, marginBottom: 16 }} />
          {[...Array(6)].map((_, i) => (
            <div key={i} className="zu-skel-row">
              <div className="zu-skel zu-skel-avatar" />
              <div style={{ flex: 1 }}>
                <div className="zu-skel zu-skel-line" style={{ width: "30%", height: 13 }} />
                <div className="zu-skel zu-skel-line" style={{ width: "50%", height: 11, marginTop: 6 }} />
              </div>
              <div className="zu-skel zu-skel-pill" />
              <div className="zu-skel zu-skel-pill" />
              <div className="zu-skel zu-skel-btn-sm" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function DrawerSkeleton() {
  return (
    <div style={{ padding: 4 }}>
      <div style={{ display: "flex", gap: 14, alignItems: "center", marginBottom: 20 }}>
        <div className="zu-skel zu-skel-avatar-lg" />
        <div style={{ flex: 1 }}>
          <div className="zu-skel zu-skel-line" style={{ width: "55%", height: 18 }} />
          <div className="zu-skel zu-skel-line" style={{ width: "70%", height: 12, marginTop: 8 }} />
        </div>
      </div>
      <div className="zu-skel zu-skel-line" style={{ width: "100%", height: 1, marginBottom: 20 }} />
      {[...Array(4)].map((_, i) => (
        <div key={i} style={{ marginBottom: 14 }}>
          <div className="zu-skel zu-skel-line" style={{ width: "30%", height: 10, marginBottom: 6 }} />
          <div className="zu-skel zu-skel-line" style={{ width: "75%", height: 14 }} />
        </div>
      ))}
    </div>
  );
}

/* =========================================================
   ID CARD
   ========================================================= */
function MemberIDCardPreview({ user, profileImage }) {
  const styles = {
card: { position: "relative", width: "100%", maxWidth: 380, aspectRatio: "1.58 / 1", borderRadius: "clamp(8px, 2.6vw, 16px)", backgroundImage: `url('${CARD_BG_URL}')`, backgroundSize: "100% 100%", backgroundPosition: "center", backgroundRepeat: "no-repeat", boxShadow: "0 14px 30px rgba(20,44,76,0.18)", boxSizing: "border-box", overflow: "hidden", fontFamily: "'Inter', sans-serif", containerType: "inline-size" },
    cardAvatar: { position: "absolute", top: "25%", right: "6%", width: "29%", height: "58%", borderRadius: "clamp(4px, 1.3cqw, 8px)", overflow: "hidden", background: "#f1f5f9", border: "clamp(1px, 0.33cqw, 2px) solid #19385f", boxShadow: "0 20px 30px rgb(1,1,53)", display: "flex", alignItems: "center", justifyContent: "center" },
    cardAvatarImg: { width: "100%", height: "100%", objectFit: "cover" },
    cardPersonInfo2: { position: "absolute", top: "15.6%", left: "9%", width: "60%", display: "flex", flexDirection: "column", gap: "2px" },
    cardTitle: { margin: 0, fontSize: "clamp(8px, 2.5cqw, 15px)", marginTop: "-2.83cqw", color: "#010153", fontWeight: 900, whiteSpace: "nowrap" },
    cardTitleRule: { width: "170%", marginLeft: "-23%", border: "none", borderTop: "clamp(1px, 0.33cqw, 2px) solid #010153", margin: "2px 0 0 -23%" },
    cardPersonInfo: { position: "absolute", top: "19%", left: "4%", width: "60%", display: "flex", flexDirection: "column", gap: "2px" },
    cardName: { margin: 0, fontSize: "clamp(12px, 4.67cqw, 28px)", fontWeight: 900, color: "#0f172a", lineHeight: 1.1, textTransform: "uppercase", letterSpacing: "-0.5px", overflowWrap: "break-word", wordBreak: "break-word" },
    cardDetailsBox: { position: "absolute", bottom: "19%", left: "5%", width: "55%", display: "flex", flexDirection: "column", gap: "clamp(3px, 1.67cqw, 10px)" },
    cardDetailRow: { display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "clamp(7px, 2.67cqw, 16px)", fontWeight: 700, color: "#000000", borderBottom: "1px solid rgba(25, 56, 95, 0.15)", paddingBottom: "clamp(1px, 0.5cqw, 3px)", gap: "4px", minWidth: 0 },
    cardDetailLabel: { color: "#050016", textTransform: "uppercase", fontSize: "clamp(6.5px, 2.5cqw, 15px)", letterSpacing: "0.05em", whiteSpace: "nowrap", flexShrink: 0 },
    cardDetailValue: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textAlign: "right" },
  };
  return (
    <div style={styles.card}>
      <div style={styles.cardAvatar}>
        {profileImage ? <img src={profileImage} alt={user?.fullName} style={styles.cardAvatarImg} /> : (
          <div style={{ fontSize: 24, fontWeight: 800, color: "#19385f" }}>{getInitials(user?.fullName)}</div>
        )}
      </div>
      <div style={styles.cardPersonInfo2}>
        <h4 style={styles.cardTitle}>ZUCA MEMBER IDENTIFICATION CARD</h4>
        <hr style={styles.cardTitleRule} />
      </div>
      <div style={styles.cardPersonInfo}>
        <h3 style={styles.cardName}>{user?.fullName || "Member Name"}</h3>
      </div>
      <div style={styles.cardDetailsBox}>
        <div style={styles.cardDetailRow}><span style={styles.cardDetailLabel}>Membership :</span><span style={styles.cardDetailValue}>{user?.membership_number || "—"}</span></div>
        <div style={styles.cardDetailRow}><span style={styles.cardDetailLabel}>Reg. No :</span><span style={styles.cardDetailValue}>{user?.admissionNumber || "N/A"}</span></div>
        <div style={styles.cardDetailRow}><span style={styles.cardDetailLabel}>Jumuia :</span><span style={styles.cardDetailValue}>{user?.homeJumuia?.name || "Not assigned"}</span></div>
        <div style={styles.cardDetailRow}><span style={styles.cardDetailLabel}>Role :</span><span style={{ ...styles.cardDetailValue, textTransform: "uppercase" }}>{user?.role || "Member"}</span></div>
        <div style={styles.cardDetailRow}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", gap: "4px" }}>
            <span style={{ ...styles.cardDetailLabel, whiteSpace: "nowrap", flexShrink: 0 }}>Email :</span>
            <span style={{ ...styles.cardDetailValue, whiteSpace: "nowrap", overflow: "visible", textOverflow: "clip", textAlign: "right", marginLeft: "auto", fontSize: user?.email ? `${Math.min(11, Math.max(6.5, 220 / user.email.length))}px` : "11px" }}>{user?.email || "N/A"}</span>
          </div>
        </div>
        <div style={styles.cardDetailRow}><span style={styles.cardDetailLabel}>Phone :</span><span style={styles.cardDetailValue}>{user?.phone || "N/A"}</span></div>
      </div>
    </div>
  );
}

/* =========================================================
   MAIN
   ========================================================= */
export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [filters, setFilters] = useState(initialFilters);
  const [showFilters, setShowFilters] = useState(false);
  const [sortConfig, setSortConfig] = useState({ key: "fullName", direction: "asc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [activeUser, setActiveUser] = useState(null);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [updatingUserId, setUpdatingUserId] = useState(null);
  const [notification, setNotification] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [copiedValue, setCopiedValue] = useState("");
  const menuRef = useRef(null);
  const exportRef = useRef(null);
  const notificationTimer = useRef(null);
  const tableWrapRef = useRef(null);
  const scrollCleanupRef = useRef(null);
  const token = localStorage.getItem("token");

  const [jumuiaList, setJumuiaList] = useState([]);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [drawerData, setDrawerData] = useState({ attendance: null, feedback: [], birthday: null, email: null, executive: [], emailLogs: [], executivePositions: [], tickers: [] });
  const [drawerSection, setDrawerSection] = useState("overview");
  const [drawerTabsCollapsed, setDrawerTabsCollapsed] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [saving, setSaving] = useState(false);
    const [downloadingReportId, setDownloadingReportId] = useState(null);
  const [semesters, setSemesters] = useState([]);
  const [selectedSemester, setSelectedSemester] = useState("");
  const [reportPreviewUser, setReportPreviewUser] = useState(null);
  const [reportPreviewUrl, setReportPreviewUrl] = useState(null);
  const [reportPreviewLoading, setReportPreviewLoading] = useState(false);

  const [reportPreviewError, setReportPreviewError] = useState("");
  const [sharingUser, setSharingUser] = useState(null);
  const [shareLoading, setShareLoading] = useState(false);
  const [shareCaption, setShareCaption] = useState("");
  const [reportNumPages, setReportNumPages] = useState(null);
  const [birthdayEditMode, setBirthdayEditMode] = useState(false);
  const [birthdayForm, setBirthdayForm] = useState({ birthDate: "", birthdayOptIn: true, birthdayMessage: "" });
  const [birthdayPhotoPreview, setBirthdayPhotoPreview] = useState(null);
  const [birthdayPhotoFile, setBirthdayPhotoFile] = useState(null);
  const [emailPreviewLog, setEmailPreviewLog] = useState(null);
  const [executiveAssignModal, setExecutiveAssignModal] = useState(null);
  const [tickerModal, setTickerModal] = useState(null);
  const [tickerForm, setTickerForm] = useState({
    text: "",
    title: "",
    style: "rotate",
    color: "purple",
    customBg: "#7c3aed",
    customText: "",
    linkUrl: "",
    linkText: "",
    priority: 5,
    dismissible: true,
    requireAck: false,
    sendPushNotification: false,
    startAt: "",
    endAt: "",
    active: true,
  });
  const [tickerSaving, setTickerSaving] = useState(false);
  const [editingTicker, setEditingTicker] = useState(null);
  const [savingTicker, setSavingTicker] = useState(false);

  const notify = useCallback((message, type = "success") => {
    setNotification({ message, type });
    if (notificationTimer.current) clearTimeout(notificationTimer.current);
    notificationTimer.current = setTimeout(() => setNotification(null), 3500);
  }, []);

  const authConfig = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

  const avatarUrl = (user) => {
    if (!user?.profileImage) return "";
    return user.profileImage.startsWith("http") ? user.profileImage : `${BASE_URL}/${user.profileImage.replace(/^\/+/, "")}`;
  };
  const imageUrl = (path) => {
    if (!path) return null;
    if (path.startsWith("http") || path.startsWith("data:")) return path;
    return `${BASE_URL}/${path.replace(/^\/+/, "")}`;
  };

  const fetchUsers = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true); else setLoading(true);
    setError("");
    try {
      const response = await axios.get(`${BASE_URL}/api/users`, authConfig);
      const data = Array.isArray(response.data) ? response.data : Array.isArray(response.data?.users) ? response.data.users : [];
      setUsers(data);
    } catch (err) {
      console.error("Fetch Users Error:", err);
      setError(err.response?.data?.error || "Unable to load users. Please try again.");
      if (!silent) notify("Unable to load users", "error");
    } finally { setLoading(false); setRefreshing(false); }
  }, [authConfig, notify]);

  const fetchJumuia = useCallback(async () => {
    try { const response = await axios.get(`${BASE_URL}/api/jumuia`, authConfig); setJumuiaList(getArray(unwrap(response), ["jumuia", "jumuiaList", "data"])); }
    catch (err) { console.error("Fetch Jumuia Error:", err); }
  }, [authConfig]);

  const fetchSemesters = useCallback(async () => {
    try {
      const response = await axios.get(`${BASE_URL}/api/semesters/all`, authConfig);
      const data = unwrap(response);
      setSemesters(getArray(data, ["semesters", "data"]));
      if (data.currentSemesterId) setSelectedSemester(data.currentSemesterId);
    } catch (err) { console.error("Fetch Semesters Error:", err); }
  }, [authConfig]);

  useEffect(() => {
    fetchUsers(); fetchJumuia(); fetchSemesters();
    return () => { if (notificationTimer.current) clearTimeout(notificationTimer.current); };
  }, [fetchUsers, fetchJumuia, fetchSemesters]);

  /* Lock background scroll while drawer is open */
  useEffect(() => {
    if (!activeUser) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [activeUser]);

  useEffect(() => {
    const closeMenus = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setOpenMenuId(null);
      if (exportRef.current && !exportRef.current.contains(event.target)) setExportOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setActiveUser(null); setOpenMenuId(null); setExportOpen(false);
        setConfirmAction(null); setEditMode(false); setBirthdayEditMode(false);
        setEmailPreviewLog(null); setReportPreviewUser(null); setExecutiveAssignModal(null);
        setTickerModal(null);
        if (reportPreviewUrl) { window.URL.revokeObjectURL(reportPreviewUrl); setReportPreviewUrl(null); }
      }
    };
    document.addEventListener("mousedown", closeMenus);
    document.addEventListener("keydown", closeOnEscape);
    return () => { document.removeEventListener("mousedown", closeMenus); document.removeEventListener("keydown", closeOnEscape); };
  }, [reportPreviewUrl]);

  const setTableWrapRef = useCallback((node) => {
    if (scrollCleanupRef.current) {
      scrollCleanupRef.current();
      scrollCleanupRef.current = null;
    }
    tableWrapRef.current = node;
    if (!node) return;

    let rafId = null;
    let scrolling = false;
    let userInteracting = false;
    let interactionTimer = null;

    const markInteraction = () => {
      userInteracting = true;
      if (interactionTimer) clearTimeout(interactionTimer);
      interactionTimer = setTimeout(() => { userInteracting = false; }, 800);
    };

    const handleMove = (e) => {
      if (userInteracting) return;
      const rect = node.getBoundingClientRect();
      const nearRightEdge = e.clientX > rect.right - 60 && e.clientX < rect.right + 20;
      if (nearRightEdge && node.scrollLeft + node.clientWidth < node.scrollWidth - 2) {
        if (!scrolling) {
          scrolling = true;
          const tick = () => {
            if (!scrolling || userInteracting) return;
            node.scrollLeft += 4;
            if (node.scrollLeft + node.clientWidth >= node.scrollWidth - 1) {
              scrolling = false;
              return;
            }
            rafId = requestAnimationFrame(tick);
          };
          tick();
        }
      } else if (scrolling) {
        scrolling = false;
        if (rafId) cancelAnimationFrame(rafId);
      }
    };

    const handleLeave = () => {
      scrolling = false;
      if (rafId) cancelAnimationFrame(rafId);
    };

    const handleWheel = () => markInteraction();
    const handleTouchStart = () => markInteraction();
    const handleTouchMove = () => markInteraction();

    node.addEventListener("mousemove", handleMove);
    node.addEventListener("mouseleave", handleLeave);
    node.addEventListener("wheel", handleWheel, { passive: true });
    node.addEventListener("touchstart", handleTouchStart, { passive: true });
    node.addEventListener("touchmove", handleTouchMove, { passive: true });

    scrollCleanupRef.current = () => {
      scrolling = false;
      if (rafId) cancelAnimationFrame(rafId);
      if (interactionTimer) clearTimeout(interactionTimer);
      node.removeEventListener("mousemove", handleMove);
      node.removeEventListener("mouseleave", handleLeave);
      node.removeEventListener("wheel", handleWheel);
      node.removeEventListener("touchstart", handleTouchStart);
      node.removeEventListener("touchmove", handleTouchMove);
    };
  }, []);

  const loadDrawerData = useCallback(async (user, semesterIdOverride) => {
    if (!user?.id) return;
    setDrawerLoading(true);
    const semId = semesterIdOverride !== undefined ? semesterIdOverride : selectedSemester;
    const attParams = new URLSearchParams({
      search: user.fullName || "",
      limit: "10000000",
    });
    if (semId) attParams.set("semesterId", semId);

    const results = await Promise.allSettled([
      axios.get(`${BASE_URL}/api/attendance/admin/all-members-attendance?${attParams.toString()}`, authConfig),
      axios.get(`${BASE_URL}/api/feedback/admin?search=${encodeURIComponent(user.email || "")}`, authConfig),
      axios.get(`${BASE_URL}/api/birthday/admin/all`, authConfig),
      axios.get(`${BASE_URL}/api/email/users/status`, authConfig),
      axios.get(`${BASE_URL}/api/executive/assignments`, authConfig),
      axios.get(`${BASE_URL}/api/email/history/${user.id}?limit=50`, authConfig),
      axios.get(`${BASE_URL}/api/executive/positions`, authConfig),
      axios.get(`${BASE_URL}/api/ticker/admin`, authConfig),
    ]);
    const attendanceList = results[0].status === "fulfilled" ? getArray(unwrap(results[0].value), ["users", "data"]) : [];
    const attendance = attendanceList.find((u) => String(u.id) === String(user.id)) || null;
    const feedbackList = results[1].status === "fulfilled" ? getArray(unwrap(results[1].value), ["feedbacks", "data"]) : [];
    const feedback = feedbackList.filter((f) => {
      if (f.isAnonymous) return false;
      return String(f.user?.id) === String(user.id) || f.email === user.email;
    });
    const birthdayList = results[2].status === "fulfilled" ? getArray(unwrap(results[2].value), ["users", "data"]) : [];
    const birthday = birthdayList.find((u) => String(u.id) === String(user.id)) || null;
    const emailList = results[3].status === "fulfilled" ? getArray(unwrap(results[3].value), ["users", "data"]) : [];
    const email = emailList.find((u) => String(u.id) === String(user.id)) || null;
    const executiveList = results[4].status === "fulfilled" ? getArray(unwrap(results[4].value), ["assignments", "data"]) : [];
    const executive = executiveList.filter((a) => String(a.userId || a.user?.id) === String(user.id));
    const emailLogs = results[5].status === "fulfilled" ? getArray(unwrap(results[5].value), ["logs", "data"]) : [];
    const executivePositions = results[6].status === "fulfilled" ? getArray(unwrap(results[6].value), ["positions", "data"]) : [];
    const allTickers = results[7].status === "fulfilled" ? getArray(unwrap(results[7].value), ["tickers", "data"]) : [];
    const tickers = allTickers.filter((t) =>
      t.target === "user" && Array.isArray(t.targetUserIds) && t.targetUserIds.some((id) => String(id) === String(user.id))
    );
    setDrawerData({ attendance, feedback, birthday, email, executive, emailLogs, executivePositions, tickers });
    setDrawerLoading(false);
  }, [authConfig, selectedSemester]);

  const openDetails = (user) => {
    setActiveUser(user); setOpenMenuId(null); setDrawerSection("overview");
    setEditMode(false); setBirthdayEditMode(false); setBirthdayPhotoPreview(null); setBirthdayPhotoFile(null);
    setEditForm({ fullName: user.fullName || "", email: user.email || "", phone: user.phone || "", membership_number: user.membership_number || "", role: user.role || "member", specialRole: user.specialRole || "", homeJumuiaId: user.homeJumuia?.id || user.homeJumuiaId || "", admissionNumber: user.admissionNumber || "" });
    loadDrawerData(user);
  };

  const jumuiaOptions = useMemo(() => {
    const names = new Set();
    users.forEach((user) => { if (user.homeJumuia?.name) names.add(user.homeJumuia.name); if (user.leadingJumuia?.name) names.add(user.leadingJumuia.name); });
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [users]);

  const filteredUsers = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    const result = users.filter((user) => {
      const searchable = [user.fullName, user.email, user.phone, user.membership_number, user.id, user.homeJumuia?.name, user.leadingJumuia?.name, SPECIAL_ROLES[user.specialRole] || user.specialRole].filter(Boolean).join(" ").toLowerCase();
      const matchesSearch = !query || searchable.includes(query);
      const matchesRole = filters.role === "all" || user.role === filters.role;
      const matchesStatus = filters.status === "all" || (filters.status === "online" && Boolean(user.online)) || (filters.status === "offline" && !user.online);
      const matchesSpecial = filters.specialRole === "all" || user.specialRole === filters.specialRole;
      const matchesJumuia = filters.jumuia === "all" || user.homeJumuia?.name === filters.jumuia || user.leadingJumuia?.name === filters.jumuia;
      return matchesSearch && matchesRole && matchesStatus && matchesSpecial && matchesJumuia;
    });
    const { key, direction } = sortConfig;
    return [...result].sort((a, b) => {
      let first = a[key] ?? ""; let second = b[key] ?? "";
      if (key === "homeJumuia") { first = a.homeJumuia?.name || ""; second = b.homeJumuia?.name || ""; }
      if (key === "createdAt") { first = first ? new Date(first).getTime() : 0; second = second ? new Date(second).getTime() : 0; }
      if (typeof first === "string") { first = first.toLowerCase(); second = String(second).toLowerCase(); }
      if (first < second) return direction === "asc" ? -1 : 1;
      if (first > second) return direction === "asc" ? 1 : -1;
      return 0;
    });
  }, [users, searchTerm, filters, sortConfig]);

  const stats = useMemo(() => ({
    total: users.length, online: users.filter((user) => user.online).length,
    admins: users.filter((user) => user.role === "admin").length,
    members: users.filter((user) => user.role === "member").length,
  }), [users]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedUsers = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredUsers.slice(start, start + pageSize);
  }, [filteredUsers, currentPage, pageSize]);

  const selectedOnPage = paginatedUsers.length > 0 && paginatedUsers.every((user) => selectedUsers.includes(user.id));

  useEffect(() => { setPage(1); }, [searchTerm, filters, pageSize]);

  const updateFilter = (key, value) => setFilters((current) => ({ ...current, [key]: value }));
  const clearFilters = () => { setSearchTerm(""); setFilters(initialFilters); setSelectedUsers([]); setPage(1); };
  const toggleUser = (id) => setSelectedUsers((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  const togglePageSelection = () => {
    if (selectedOnPage) {
      const pageIds = new Set(paginatedUsers.map((user) => user.id));
      setSelectedUsers((current) => current.filter((id) => !pageIds.has(id)));
    } else { setSelectedUsers((current) => [...new Set([...current, ...paginatedUsers.map((user) => user.id)])]); }
  };
  const requestSort = (key) => setSortConfig((current) => ({ key, direction: current.key === key && current.direction === "asc" ? "desc" : "asc" }));
  const copyValue = async (value, label = "Value") => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(String(value));
      setCopiedValue(String(value)); notify(`${label} copied`);
      setTimeout(() => setCopiedValue(""), 1800);
    } catch { notify("Unable to copy to clipboard", "error"); }
  };

  const changeRole = async (user, newRole, specialRole, assignedJumuiaId) => {
    if (!user?.id) return;
    setUpdatingUserId(user.id);
    try {
      await axios.put(`${BASE_URL}/api/users/${user.id}/role`, { role: newRole, specialRole: specialRole || null, assignedJumuiaId: specialRole === "jumuia_leader" ? (assignedJumuiaId || null) : null }, authConfig);
      const updated = { ...user, role: newRole, specialRole: specialRole || null };
      setUsers((current) => current.map((item) => item.id === user.id ? updated : item));
      setActiveUser((current) => current?.id === user.id ? updated : current);
      notify(`${user.fullName} updated`);
    } catch (err) { notify(err.response?.data?.error || "Role update failed", "error"); }
    finally { setUpdatingUserId(null); setOpenMenuId(null); }
  };

  const saveUserEdits = async () => {
    if (!activeUser?.id) return;
    setSaving(true);
    try {
      let profileImage = activeUser.profileImage;
      if (editForm.profileImageFile) {
        const fd = new FormData();
        fd.append("profileImage", editForm.profileImageFile);
        try {
          const uploadRes = await axios.post(`${BASE_URL}/api/users/${activeUser.id}/profile-image`, fd, { headers: { Authorization: `Bearer ${token}`, "Content-Type": "multipart/form-data" } });
          profileImage = uploadRes.data?.profileImage || uploadRes.data?.photoUrl || profileImage;
        } catch {
          const uploadRes = await axios.post(`${BASE_URL}/api/upload/profile-image`, fd, { headers: { Authorization: `Bearer ${token}`, "Content-Type": "multipart/form-data" } });
          profileImage = uploadRes.data?.profileImage || uploadRes.data?.url || profileImage;
        }
      }
      await axios.put(`${BASE_URL}/api/users/${activeUser.id}`, { fullName: editForm.fullName, email: editForm.email, phone: editForm.phone, membership_number: editForm.membership_number, role: editForm.role, specialRole: editForm.specialRole || null, homeJumuiaId: editForm.homeJumuiaId || null, admissionNumber: editForm.admissionNumber || "", profileImage }, authConfig);
      const updated = { ...activeUser, fullName: editForm.fullName, email: editForm.email, phone: editForm.phone, membership_number: editForm.membership_number, role: editForm.role, specialRole: editForm.specialRole || null, profileImage, admissionNumber: editForm.admissionNumber || "" };
      setUsers((current) => current.map((item) => item.id === activeUser.id ? updated : item));
      setActiveUser(updated); setEditMode(false); notify("User updated successfully");
    } catch (err) { notify(err.response?.data?.error || "Unable to save changes", "error"); }
    finally { setSaving(false); }
  };

  const saveBirthday = async () => {
    if (!activeUser?.id) return;
    if (!birthdayForm.birthDate) return notify("Birth date is required", "error");
    setSaving(true);
    try {
      let photoUrl = drawerData.birthday?.birthdayPhoto || null;
      if (birthdayPhotoFile) {
        const fd = new FormData();
        fd.append("photo", birthdayPhotoFile, birthdayPhotoFile.name || "birthday.jpg");
        const uploadRes = await axios.post(`${BASE_URL}/api/birthday/admin/upload-photo/${activeUser.id}`, fd, { headers: { Authorization: `Bearer ${token}`, "Content-Type": "multipart/form-data" } });
        photoUrl = uploadRes.data?.photoUrl || photoUrl;
      }
      await axios.post(`${BASE_URL}/api/birthday/admin/user/${activeUser.id}`, { birthdayOptIn: birthdayForm.birthdayOptIn, birthDate: birthdayForm.birthDate, birthdayMessage: birthdayForm.birthdayMessage || "", birthdayPhoto: photoUrl }, authConfig);
      notify("Birthday updated"); setBirthdayEditMode(false); setBirthdayPhotoFile(null); setBirthdayPhotoPreview(null);
      loadDrawerData(activeUser);
    } catch (err) { notify(err.response?.data?.error || "Unable to save birthday", "error"); }
    finally { setSaving(false); }
  };

  const deleteUser = async (user) => {
    if (!user?.id) return;
    setUpdatingUserId(user.id);
    try {
      await axios.delete(`${BASE_URL}/api/users/${user.id}`, authConfig);
      setUsers((current) => current.filter((item) => item.id !== user.id));
      setSelectedUsers((current) => current.filter((id) => id !== user.id));
      setActiveUser(null); notify(`${user.fullName || "User"} was deleted`);
    } catch (err) { notify(err.response?.data?.error || "Unable to delete user", "error"); }
    finally { setUpdatingUserId(null); setConfirmAction(null); setOpenMenuId(null); }
  };

  const bulkDelete = async () => {
    if (!selectedUsers.length) return;
    const ids = [...selectedUsers];
    setUpdatingUserId("bulk");
    const results = await Promise.allSettled(ids.map((id) => axios.delete(`${BASE_URL}/api/users/${id}`, authConfig)));
    const deletedIds = ids.filter((id, index) => results[index].status === "fulfilled");
    setUsers((current) => current.filter((user) => !deletedIds.includes(user.id)));
    setSelectedUsers([]); setUpdatingUserId(null); setConfirmAction(null);
    if (deletedIds.length === ids.length) notify(`${deletedIds.length} users deleted`);
    else notify(`${deletedIds.length} deleted; ${ids.length - deletedIds.length} could not be deleted`, "error");
  };

  const toggleOptIn = async (userId, currentOptIn) => {
    try {
      await axios.patch(`${BASE_URL}/api/birthday/admin/user/${userId}/toggle-optin`, { birthdayOptIn: !currentOptIn }, authConfig);
      notify(`Birthday opt-in ${!currentOptIn ? "enabled" : "disabled"}`);
      if (activeUser?.id === userId) loadDrawerData(activeUser);
    } catch { notify("Failed to toggle opt-in", "error"); }
  };

  const resubscribeEmail = async (userId) => {
    try {
      await axios.post(`${BASE_URL}/api/email/resubscribe/${userId}`, {}, authConfig);
      notify("User re-subscribed to emails");
      if (activeUser?.id === userId) loadDrawerData(activeUser);
    } catch { notify("Failed to re-subscribe", "error"); }
  };

  const processBirthday = async (userId) => {
    try {
      await axios.post(`${BASE_URL}/api/birthday/admin/process/${userId}`, {}, authConfig);
      notify("Birthday processed");
      if (activeUser?.id === userId) loadDrawerData(activeUser);
    } catch { notify("Failed to process birthday", "error"); }
  };

  const assignExecutivePosition = async (positionId, positionTitle) => {
    if (!activeUser?.id) return;
    setSaving(true);
    try {
      await axios.post(`${BASE_URL}/api/executive/assignments/bulk`, { items: [{ userId: activeUser.id, positionId }] }, authConfig);
      notify(`Appointed as ${positionTitle}`);
      setExecutiveAssignModal(null); loadDrawerData(activeUser);
    } catch (err) { notify(err.response?.data?.message || "Unable to assign position", "error"); }
    finally { setSaving(false); }
  };

  const removeExecutiveAppointment = async (assignment) => {
    try {
      await axios.delete(`${BASE_URL}/api/executive/assignments/${assignment.id}`, authConfig);
      notify("Appointment removed"); loadDrawerData(activeUser);
    } catch (err) { notify(err.response?.data?.message || "Unable to remove appointment", "error"); }
  };

  const sendTickerToUser = async () => {
    if (!tickerForm.text.trim()) return notify("Ticker message is required", "error");
    if (!tickerModal?.id) return;
    setTickerSaving(true);
    try {
      await axios.post(
        `${BASE_URL}/api/ticker/admin`,
        {
          text: tickerForm.text,
          title: tickerForm.title || null,
          style: tickerForm.style,
          color: tickerForm.color,
          customBg: tickerForm.color === "custom" ? tickerForm.customBg : null,
          customText: tickerForm.color === "custom" ? "#ffffff" : null,
          linkUrl: tickerForm.linkUrl || null,
          linkText: tickerForm.linkText || null,
          target: "user",
          targetUserIds: [tickerModal.id],
          priority: Number(tickerForm.priority) || 5,
          dismissible: tickerForm.dismissible,
          requireAck: tickerForm.requireAck,
          sendPushNotification: tickerForm.sendPushNotification,
          startAt: tickerForm.startAt ? new Date(tickerForm.startAt).toISOString() : new Date().toISOString(),
          endAt: tickerForm.endAt ? new Date(tickerForm.endAt).toISOString() : null,
          active: tickerForm.active,
        },
        authConfig
      );
      notify(`Ticker sent to ${tickerModal.fullName}`);
      setTickerModal(null);
      setTickerForm({
        text: "",
        title: "",
        style: "rotate",
        color: "purple",
        customBg: "#7c3aed",
        customText: "",
        linkUrl: "",
        linkText: "",
        priority: 5,
        dismissible: true,
        requireAck: false,
        sendPushNotification: false,
        startAt: "",
        endAt: "",
        active: true,
      });
    } catch (err) {
      notify(err.response?.data?.error || "Failed to send ticker", "error");
    } finally {
      setTickerSaving(false);
    }
  };

  const toggleTickerActive = async (tickerId) => {
    try {
      await axios.patch(`${BASE_URL}/api/ticker/admin/${tickerId}/toggle`, {}, authConfig);
      notify("Ticker updated");
      if (activeUser) loadDrawerData(activeUser);
    } catch (err) {
      notify(err.response?.data?.error || "Failed to toggle ticker", "error");
    }
  };

  const deleteTicker = async (tickerId) => {
    if (!window.confirm("Delete this ticker?")) return;
    try {
      await axios.delete(`${BASE_URL}/api/ticker/admin/${tickerId}`, authConfig);
      notify("Ticker deleted");
      if (activeUser) loadDrawerData(activeUser);
    } catch (err) {
      notify(err.response?.data?.error || "Failed to delete ticker", "error");
    }
  };

  const updateTicker = async (tickerId, updates) => {
    try {
      await axios.put(`${BASE_URL}/api/ticker/admin/${tickerId}`, updates, authConfig);
      notify("Ticker updated");
      if (activeUser) loadDrawerData(activeUser);
    } catch (err) {
      notify(err.response?.data?.error || "Failed to update ticker", "error");
    }
  };

  const openReportPreview = async () => {
    if (!activeUser?.id || !selectedSemester) return notify("Select a semester first", "error");
    setReportPreviewUser(activeUser);
    setReportPreviewLoading(true);
    setReportPreviewError("");
    setReportNumPages(null);
    if (reportPreviewUrl) { window.URL.revokeObjectURL(reportPreviewUrl); setReportPreviewUrl(null); }
    try {
      const response = await axios.get(
        `${BASE_URL}/api/semesters/${selectedSemester}/report/${activeUser.id}/download`,
        { ...authConfig, responseType: "blob" }
      );
      const blob = new Blob([response.data], { type: "application/pdf" });
      setReportPreviewUrl(window.URL.createObjectURL(blob));
    } catch (err) {
      console.error("Report preview error:", err);
      setReportPreviewError(err?.response?.data?.error || "Failed to generate report preview");
    } finally {
      setReportPreviewLoading(false);
    }
  };

  const closeReportPreview = () => {
    if (reportPreviewUrl) { window.URL.revokeObjectURL(reportPreviewUrl); setReportPreviewUrl(null); }
    setReportPreviewUser(null); setReportNumPages(null);
  };

  const downloadReport = async (targetUser) => {
    const user = targetUser || activeUser;
    if (!user?.id || !selectedSemester) return notify("Select a semester first", "error");
    setDownloadingReportId(user.id);
    try {
      const response = await axios.get(
        `${BASE_URL}/api/semesters/${selectedSemester}/report/${user.id}/download`,
        { ...authConfig, responseType: "blob" }
      );
      const safeName = (user.fullName || "Member").trim().replace(/[^a-zA-Z0-9\s]/g, "").replace(/\s+/g, " ");
      const safeSemester = (semesters.find((s) => s.id === selectedSemester)?.title || "Semester").trim().replace(/[^a-zA-Z0-9\s]/g, "").replace(/-/g, "").replace(/\s+/g, " ");
      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${safeName} ${safeSemester} Report.pdf`;
      document.body.appendChild(link); link.click(); link.remove();
      window.URL.revokeObjectURL(url);
      notify("Report downloaded");
    } catch (err) {
      console.error("Report download error:", err);
      notify("Failed to download report", "error");
    } finally {
      setDownloadingReportId(null);
    }
  };

  const openShareModal = async (user) => {
    if (!selectedSemester) return notify("Select a semester first", "error");
    setSharingUser(user);
    setShareLoading(true);
    setShareCaption("Generating message...");
    try {
      const res = await axios.get(`${BASE_URL}/api/semesters/${selectedSemester}/report/${user.id}`, authConfig);
      const reportData = res.data.report;
      const stats = reportData.stats;
      const meetings = reportData.meetings || [];
      const firstName = (user.fullName || "Member").split(" ")[0];
      const semesterTitle = semesters.find((s) => s.id === selectedSemester)?.title || "Semester";

      let greeting = `Hello *${firstName}*, `;
      if (stats.attendanceRate >= 80) greeting += `you have done an excellent job this semester.\n\n`;
      else if (stats.attendanceRate >= 60) greeting += `great effort this semester. Keep it up.\n\n`;
      else greeting += `we hope you are doing well. Here is your update.\n\n`;

      let text = greeting;
      text += `Your attendance record for *${semesterTitle}* is ready.\n\n`;
      text += `You attended *${stats.attendedMeetings}* out of *${stats.totalMeetings}* meetings, giving you an overall rate of *${stats.attendanceRate}%*.\n\n`;

      const attendedMeetings = meetings.filter((m) => m.status === "Attended");
      if (attendedMeetings.length > 0) {
        text += `Here are your last 5 check-ins:\n`;
        attendedMeetings.slice(0, 5).forEach((entry) => {
          const dateStr = entry.date ? new Date(entry.date).toLocaleDateString("en-KE", { day: "numeric", month: "short" }) : "N/A";
          text += `- ${dateStr}: ${entry.title}\n`;
        });
        if (attendedMeetings.length > 5) text += `\n...and ${attendedMeetings.length - 5} more in the attached report.\n`;
      } else {
        text += `You do not have any attendance recorded for this semester yet.\n`;
      }
      setShareCaption(text);
    } catch (err) {
      setShareCaption("Failed to load user stats.");
    } finally {
      setShareLoading(false);
    }
  };

  const executeShare = (platform) => {
    if (!sharingUser) return;
    const encodedText = encodeURIComponent(shareCaption);
    const phone = sharingUser.phone ? sharingUser.phone.replace(/\D/g, "") : "";

    if (platform === "whatsapp") {
      window.open(phone ? `https://wa.me/${phone}?text=${encodedText}` : `https://wa.me/?text=${encodedText}`, "_blank");
    } else if (platform === "copy") {
      navigator.clipboard.writeText(shareCaption);
      notify("Caption copied to clipboard");
    }
    setSharingUser(null);
  };

  const exportRows = () => {
    const source = selectedUsers.length ? users.filter((user) => selectedUsers.includes(user.id)) : filteredUsers;
    return source.map((user, index) => ({
      "#": index + 1,
      Name: user.fullName || "",
      Membership: user.membership_number || "",
      Email: user.email || "",
      Phone: user.phone || "",
      "Home Jumuia": user.homeJumuia?.name || "",
    }));
  };

  const exportExcel = () => {
    const rows = exportRows();
    if (!rows.length) return notify("Nothing to export", "error");
    const sheet = XLSX.utils.json_to_sheet(rows);
    sheet["!cols"] = [
      { wch: 6 }, { wch: 28 }, { wch: 18 }, { wch: 32 }, { wch: 16 }, { wch: 24 },
    ];
    const range = XLSX.utils.decode_range(sheet["!ref"]);
    for (let r = 1; r <= range.e.r; r++) {
      const cell = sheet[XLSX.utils.encode_cell({ r, c: 0 })];
      if (cell) cell.s = { alignment: { horizontal: "center" } };
    }
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "ZUCA Users");
    XLSX.writeFile(workbook, `zuca_users_${new Date().toISOString().slice(0, 10)}.xlsx`);
    setExportOpen(false); notify(`${rows.length} records exported`);
  };

  const exportCSV = () => {
    const rows = exportRows();
    if (!rows.length) return notify("Nothing to export", "error");
    const headers = Object.keys(rows[0]);
    const escapeCSV = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = [headers.map(escapeCSV).join(","), ...rows.map((r) => headers.map((h) => escapeCSV(r[h])).join(","))].join("\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = `zuca_users_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link); link.click(); link.remove(); window.URL.revokeObjectURL(url);
    setExportOpen(false); notify(`${rows.length} records exported`);
  };

  const exportWord = () => {
    const rows = exportRows();
    if (!rows.length) return notify("Nothing to export", "error");
    const headers = Object.keys(rows[0]);
    const tableHead = headers.map((header, i) =>
      `<th style="${i === 0 ? "width:32pt;text-align:center;" : ""}">${escapeHtml(header)}</th>`
    ).join("");
    const tableBody = rows.map((row) =>
      `<tr>${headers.map((header, i) =>
        `<td style="${i === 0 ? "text-align:center;" : ""}">${escapeHtml(row[header])}</td>`
      ).join("")}</tr>`
    ).join("");
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>ZUCA Users</title>
      <style>
        @page{size:A4;margin:18mm 14mm;}
        body{font-family:Arial,Helvetica,sans-serif;color:#202938;font-size:11pt;margin:0;line-height:1.45;}
        h1{font-size:15pt;margin:0 0 4pt;color:#123665;font-weight:700;}
        p.sub{font-size:9.5pt;color:#667085;margin:0 0 14pt;}
        table{width:100%;border-collapse:collapse;font-size:10pt;table-layout:fixed;}
        th{background:#123665;color:#fff;text-align:left;padding:8pt 8pt;font-weight:700;border:1px solid #123665;font-size:9.5pt;}
        td{border:1px solid #cbd5e1;padding:7pt 8pt;vertical-align:middle;word-wrap:break-word;}
        tr:nth-child(even) td{background:#f5f7fa;}
        th:nth-child(1),td:nth-child(1){width:6%;}
        th:nth-child(2),td:nth-child(2){width:26%;}
        th:nth-child(3),td:nth-child(3){width:16%;}
        th:nth-child(4),td:nth-child(4){width:24%;}
        th:nth-child(5),td:nth-child(5){width:13%;}
        th:nth-child(6),td:nth-child(6){width:15%;}
      </style></head><body>
      <h1>Zetech University Catholic Action</h1>
      <p class="sub">User directory · ${escapeHtml(new Date().toLocaleString())} · ${rows.length} records</p>
      <table><thead><tr>${tableHead}</tr></thead><tbody>${tableBody}</tbody></table>
      </body></html>`;
    saveAs(new Blob(["\ufeff", html], { type: "application/msword" }), `zuca_users_${new Date().toISOString().slice(0, 10)}.doc`);
    setExportOpen(false); notify(`${rows.length} records exported`);
  };

  const exportPDF = () => {
    const rows = exportRows();
    if (!rows.length) return notify("Nothing to export", "error");

    const doc = new jsPDF("portrait", "mm", "a4");
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const marginX = 10;
    const tableWidth = pageWidth - marginX * 2;

    const HEADER_HEIGHT = 11;
    const ROW_HEIGHT = 10;
    const TABLE_START_Y = 38;
    const CELL_PAD_X = 2.5;
    const CELL_PAD_Y = 3;
    const BOTTOM_LIMIT = pageHeight - 14;

    const headers = ["#", "Name", "Membership", "Email", "Phone"];
    const colWidths = [14, 60, 30, 72, 28];
    const totalColW = colWidths.reduce((a, b) => a + b, 0);
    const scale = tableWidth / totalColW;
    const widths = colWidths.map((w) => w * scale);

    const drawTitle = (pageNum, totalPages) => {
      doc.setFontSize(17);
      doc.setTextColor(18, 54, 101);
      doc.setFont("helvetica", "bold");
      doc.text("ZUCA PORTAL MEMBERS", pageWidth / 2, 22, { align: "center" });
      doc.setFontSize(10);
      doc.setTextColor(110);
      doc.setFont("helvetica", "normal");
      doc.text(
        `Generated: ${new Date().toLocaleString()} · ${rows.length} records`,
        pageWidth / 2, 30, { align: "center" }
      );
      doc.setFontSize(8);
      doc.setTextColor(150);
      doc.text(`Page ${pageNum} of ${totalPages}`, pageWidth - marginX, 22, { align: "right" });
    };

    const drawHeader = (y) => {
      doc.setFillColor(18, 54, 101);
      doc.rect(marginX, y, tableWidth, HEADER_HEIGHT, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(9.5);
      doc.setFont("helvetica", "bold");
      let x = marginX;
      headers.forEach((h, i) => {
        const baseline = y + HEADER_HEIGHT / 2 + 1.4;
        if (i === 0) doc.text(h, x + widths[i] / 2, baseline, { align: "center" });
        else doc.text(h, x + CELL_PAD_X, baseline);
        x += widths[i];
      });
    };

    const measureRow = (row) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      let maxLines = 1;
      headers.forEach((h, i) => {
        if (i === 0) return;
        const lines = doc.splitTextToSize(String(row[h] ?? ""), widths[i] - CELL_PAD_X * 2);
        if (lines.length > maxLines) maxLines = lines.length;
      });
      return Math.max(ROW_HEIGHT, maxLines * 5 + CELL_PAD_Y * 2 - 2);
    };

    const drawRow = (row, y, idx, height) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      const wrapped = headers.map((h, i) => {
        if (i === 0) return [String(row[h] ?? "")];
        const text = String(row[h] ?? "");
        return doc.splitTextToSize(text, widths[i] - CELL_PAD_X * 2);
      });

      if (idx % 2 === 0) {
        doc.setFillColor(245, 247, 250);
        doc.rect(marginX, y, tableWidth, height, "F");
      }
      doc.setDrawColor(220, 226, 234);
      doc.setLineWidth(0.2);
      doc.line(marginX, y + height, marginX + tableWidth, y + height);

      doc.setTextColor(30, 41, 59);
      let x = marginX;
      wrapped.forEach((lines, i) => {
        const startY = y + CELL_PAD_Y + 3;
        lines.forEach((line, li) => {
          const baseY = startY + li * 5;
          if (i === 0) doc.text(line, x + widths[i] / 2, baseY, { align: "center" });
          else doc.text(line, x + CELL_PAD_X, baseY);
        });
        x += widths[i];
      });
    };

    const rowHeights = rows.map(measureRow);

    const pages = [];
    let currentPageRows = [];
    let usedHeight = 0;
    const usableHeight = BOTTOM_LIMIT - TABLE_START_Y - HEADER_HEIGHT;

    rows.forEach((row, i) => {
      const h = rowHeights[i];
      if (usedHeight + h > usableHeight && currentPageRows.length > 0) {
        pages.push(currentPageRows);
        currentPageRows = [];
        usedHeight = 0;
      }
      currentPageRows.push({ row, height: h });
      usedHeight += h;
    });
    if (currentPageRows.length) pages.push(currentPageRows);

    const totalPages = pages.length;

    pages.forEach((pageRows, pageIdx) => {
      if (pageIdx > 0) doc.addPage();

      drawTitle(pageIdx + 1, totalPages);

      let y = TABLE_START_Y;
      drawHeader(y);
      y += HEADER_HEIGHT;

      pageRows.forEach(({ row, height }, i) => {
        drawRow(row, y, pageIdx * 1000 + i, height);
        y += height;
      });

      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.3);
      doc.rect(marginX, TABLE_START_Y, tableWidth, y - TABLE_START_Y);

      doc.setFontSize(8);
      doc.setTextColor(150);
      doc.text(
        `ZUCA Portal · ${new Date().getFullYear()} · ${rows.length} records total`,
        pageWidth / 2,
        pageHeight - 8,
        { align: "center" }
      );
    });

    doc.save(`ZUCA MEMBERS${new Date().toISOString().slice(0, 10)}.pdf`);
    setExportOpen(false);
    notify(`${rows.length} records exported`);
  };

  const confirmDelete = (user) => setConfirmAction({
    type: "single", user,
    title: "Delete user account?",
    message: `This will permanently delete ${user.fullName || "this user"} from the portal. This action cannot be undone.`,
  });

  if (loading) return <PageSkeleton />;

  const drawerTabs = [
    { id: "overview", label: "Overview", icon: FiUserCheck },
    { id: "attendance", label: "Attendance", icon: FiCalendar },
    { id: "feedback", label: "Feedback", icon: FiMessageSquare },
    { 
  id: "birthday", 
  label: (
    <span>
      <span style={{ fontSize: '0.55rem' }}>{activeUser?.fullName?.split(' ')[1] || ""}</span>'s Birthday
    </span>
  ), 
  icon: FaBirthdayCake 
},

    { id: "email", label: "Email", icon: FiMail },
    { id: "executive", label: "Executive", icon: FiBriefcase },
    { id: "tickers", label: "Tickers", icon: FiSend },
    { id: "reports", label: "Reports", icon: FiFileText },
  ];

  return (
    <main className="zu-users-page">
      <style>{PAGE_CSS}</style>

      {notification && (
        <div className={`zu-notice ${notification.type}`} role="status">
          {notification.type === "error" ? <FiAlertCircle /> : <FiCheckCircle />}
          <span>{notification.message}</span>
          <button className="zu-icon-btn" onClick={() => setNotification(null)} aria-label="Dismiss"><FiX /></button>
        </div>
      )}

      <header className="zu-users-heading">
        <div>
          <div className="zu-users-eyebrow">Administration / Directory</div>
          <h1 className="zu-users-title">User Management</h1>
          <p className="zu-users-subtitle">Manage portal accounts, membership records and access roles.</p>
        </div>
        <div className="zu-users-head-actions">
          <div className="zu-export-wrap" ref={exportRef}>
            <button className="zu-btn" onClick={() => setExportOpen((value) => !value)}>
              <FiDownload size={14} /> Export <FiChevronDown size={13} />
            </button>
            {exportOpen && (
              <div className="zu-export-menu">
                <button onClick={exportExcel}><FiFile size={14} /> Export to Excel</button>
                <button onClick={exportWord}><FiFileText size={14} /> Export to Word</button>
                <button onClick={exportPDF}><FiFileText size={14} /> Export to PDF</button>
                <button onClick={exportCSV}><FiFile size={14} /> Export to CSV</button>
              </div>
            )}
          </div>
          <button className="zu-btn" onClick={() => fetchUsers(true)} disabled={refreshing}>
            <FiRefreshCw className={refreshing ? "zu-spinning" : ""} size={14} />
            {refreshing ? "Refreshing" : "Refresh"}
          </button>
        </div>
      </header>

      {error && (
        <div style={{ marginBottom: 16, padding: 13, border: "1px solid #e5c9c6", borderRadius: 6, background: "#fff", color: "#8f2922", fontSize: 12, display: "flex", justifyContent: "space-between", gap: 10 }}>
          <span>{error}</span>
          <button className="zu-btn" onClick={() => fetchUsers()}>Try again</button>
        </div>
      )}

      <section className="zu-stats" aria-label="User statistics">
        <div className="zu-stat">
          <div className="zu-stat-top"><span>Total accounts</span><span className="zu-stat-icon"><FiUsers size={15} /></span></div>
          <div className="zu-stat-value">{stats.total.toLocaleString()}</div>
          <div className="zu-stat-note">All registered portal accounts</div>
        </div>
        <div className="zu-stat">
          <div className="zu-stat-top"><span>Members</span><span className="zu-stat-icon"><FiUserCheck size={15} /></span></div>
          <div className="zu-stat-value">{stats.members.toLocaleString()}</div>
          <div className="zu-stat-note">Standard member accounts</div>
        </div>
        <div className="zu-stat">
          <div className="zu-stat-top"><span>Administrators</span><span className="zu-stat-icon"><FiShield size={15} /></span></div>
          <div className="zu-stat-value">{stats.admins.toLocaleString()}</div>
          <div className="zu-stat-note">Accounts with admin role</div>
        </div>
        <div className="zu-stat">
          <div className="zu-stat-top"><span>Online now</span><span className="zu-stat-icon"><FiActivity size={15} /></span></div>
          <div className="zu-stat-value">{stats.online.toLocaleString()}</div>
          <div className="zu-stat-note">Currently reported online</div>
        </div>
      </section>

      <section className="zu-directory">
        <div className="zu-directory-top">
          <div className="zu-directory-title-row">
            <h2 className="zu-directory-title">User directory</h2>
            <span className="zu-record-count">{filteredUsers.length.toLocaleString()} {filteredUsers.length === 1 ? "record" : "records"}</span>
          </div>
          <div className="zu-toolbar">
            <div className="zu-search">
              <FiSearch size={15} />
              <input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Search name, email, phone or membership number" aria-label="Search users" />
            </div>
            <select className="zu-select" value={filters.role} onChange={(event) => updateFilter("role", event.target.value)} aria-label="Filter by role">
              <option value="all">All roles</option>
              <option value="admin">Administrators</option>
              <option value="member">Members</option>
            </select>
            <select className="zu-select" value={filters.status} onChange={(event) => updateFilter("status", event.target.value)} aria-label="Filter by status">
              <option value="all">All statuses</option>
              <option value="online">Online</option>
              <option value="offline">Offline</option>
            </select>
            <button className={`zu-btn zu-filter-toggle ${showFilters ? "zu-btn-primary" : ""}`} onClick={() => setShowFilters((value) => !value)}>
              <FiFilter size={14} /> More filters
            </button>
          </div>
          {showFilters && (
            <div className="zu-filter-panel">
              <div className="zu-filter-field">
                <label>Special role</label>
                <select className="zu-select" value={filters.specialRole} onChange={(event) => updateFilter("specialRole", event.target.value)}>
                  <option value="all">All special roles</option>
                  {Object.entries(SPECIAL_ROLES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              <div className="zu-filter-field">
                <label>Jumuia</label>
                <select className="zu-select" value={filters.jumuia} onChange={(event) => updateFilter("jumuia", event.target.value)}>
                  <option value="all">All Jumuia</option>
                  {jumuiaOptions.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </div>
              <div className="zu-filter-field">
                <label>Sort directory</label>
                <select className="zu-select" value={`${sortConfig.key}:${sortConfig.direction}`} onChange={(event) => {
                  const [key, direction] = event.target.value.split(":");
                  setSortConfig({ key, direction });
                }}>
                  <option value="fullName:asc">Name A–Z</option>
                  <option value="fullName:desc">Name Z–A</option>
                  <option value="createdAt:desc">Recently added</option>
                  <option value="createdAt:asc">Oldest accounts</option>
                  <option value="role:asc">Role</option>
                  <option value="homeJumuia:asc">Home Jumuia</option>
                </select>
              </div>
              <div className="zu-filter-field" style={{ justifyContent: "flex-end" }}>
                <label>&nbsp;</label>
                <button className="zu-btn" onClick={clearFilters}>Clear all filters</button>
              </div>
            </div>
          )}
        </div>

        {selectedUsers.length > 0 && (
          <div className="zu-selection-bar">
            <span><strong>{selectedUsers.length}</strong> selected</span>
            <div className="zu-selection-actions">
              <button className="zu-btn" onClick={() => setSelectedUsers([])}>Clear selection</button>
              <button className="zu-btn zu-btn-danger" onClick={() => setConfirmAction({
                type: "bulk", title: "Delete selected accounts?",
                message: `You are about to permanently delete ${selectedUsers.length} selected accounts. This action cannot be undone.`,
              })} disabled={updatingUserId === "bulk"}>
                <FiTrash2 size={13} /> Delete selected
              </button>
            </div>
          </div>
        )}

        {filteredUsers.length === 0 ? (
          <div className="zu-empty">
            <div className="zu-empty-icon"><FiUsers size={20} /></div>
            <strong>{users.length ? "No matching users" : "No user records found"}</strong>
            <p>{users.length ? "Try changing your search or filters." : "There are currently no users to display."}</p>
            {users.length > 0 && <button className="zu-btn" onClick={clearFilters}>Clear search and filters</button>}
          </div>
        ) : (
          <>
            <div className="zu-table-wrap" ref={setTableWrapRef}>
              <table className="zu-table">
                <thead>
                  <tr>
                    <th style={{ width: 42 }}>
                      <input className="zu-check" type="checkbox" checked={selectedOnPage} onChange={togglePageSelection} aria-label="Select current page" />
                    </th>
                    <th><button className="zu-sort" onClick={() => requestSort("fullName")}>User <FiArrowDown size={11} /></button></th>
                    <th>Membership no.</th>
                    <th>Role</th>
                    <th>Special role</th>
                    <th>Home Jumuia</th>
                    <th>Status</th>
                    <th><button className="zu-sort" onClick={() => requestSort("createdAt")}>Member since <FiArrowDown size={11} /></button></th>
                    <th style={{ width: 90 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedUsers.map((user) => (
                    <tr key={user.id}>
                      <td><input className="zu-check" type="checkbox" checked={selectedUsers.includes(user.id)} onChange={() => toggleUser(user.id)} aria-label={`Select ${user.fullName}`} /></td>
                      <td>
                        <div className="zu-user-cell">
                          <div className="zu-avatar">
                            {avatarUrl(user) ? <img src={avatarUrl(user)} alt="" onError={(event) => { event.currentTarget.style.display = "none"; }} /> : getInitials(user.fullName)}
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div className="zu-user-name">{user.fullName || "Unnamed user"}</div>
                            <div className="zu-user-email">{user.email || "No email address"}</div>
                          </div>
                        </div>
                      </td>
                      <td><span className="zu-mono">{user.membership_number || "—"}</span></td>
                      <td><span className={`zu-role ${user.role === "admin" ? "zu-role-admin" : ""}`}>{getRoleLabel(user.role)}</span></td>
                      <td><span className="zu-special">{SPECIAL_ROLES[user.specialRole] || user.specialRole || "—"}</span></td>
                      <td>{user.homeJumuia?.name || <span className="zu-muted">Not assigned</span>}</td>
                      <td>
                        <span className="zu-presence">
                          <span className={`zu-presence-dot ${user.online ? "online" : ""}`} />
                          {user.online ? "Online" : "Offline"}
                        </span>
                      </td>
                      <td>{formatDate(user.createdAt)}</td>
                      <td>
                        <div className="zu-row-actions" ref={openMenuId === user.id ? menuRef : null}>
                          <button className="zu-icon-btn" onClick={() => openDetails(user)} title="View user details" aria-label="View user details"><FiEye size={15} /></button>
                          <div className="zu-menu-wrap">
                            <button className="zu-icon-btn" onClick={() => setOpenMenuId((current) => current === user.id ? null : user.id)} title="More actions" aria-label="More actions"><FiMoreHorizontal size={17} /></button>
                            {openMenuId === user.id && (
                              <div className="zu-menu">
                                <button onClick={() => openDetails(user)}><FiEye size={13} /> View details</button>
                                <button onClick={() => changeRole(user, user.role === "admin" ? "member" : "admin", user.specialRole, user.assignedJumuiaId)} disabled={updatingUserId === user.id}>
                                  <FiShield size={13} /> {user.role === "admin" ? "Make member" : "Make administrator"}
                                </button>
                                <button onClick={() => copyValue(user.membership_number, "Membership number")} disabled={!user.membership_number}><FiCopy size={13} /> Copy membership no.</button>
                                <button onClick={() => setTickerModal(user)}><FiSend size={13} /> Send ticker</button>
                                <button className="zu-menu-danger" onClick={() => confirmDelete(user)}><FiTrash2 size={13} /> Delete account</button>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="zu-pagination">
              <div className="zu-pagination-left">
                <span>Rows per page</span>
                <select value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))}>
                  {PAGE_SIZE_OPTIONS.map((size) => <option key={size} value={size}>{size}</option>)}
                </select>
              </div>
              <div className="zu-pagination-right">
                <span>{filteredUsers.length ? `${(currentPage - 1) * pageSize + 1}–${Math.min(currentPage * pageSize, filteredUsers.length)} of ${filteredUsers.length}` : "0 records"}</span>
                <button className="zu-page-btn" onClick={() => setPage(1)} disabled={currentPage === 1} aria-label="First page"><FiChevronsLeft size={14} /></button>
                <button className="zu-page-btn" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={currentPage === 1} aria-label="Previous page"><FiChevronLeft size={14} /></button>
                <span className="zu-page-number">{currentPage}</span>
                <span>of {totalPages}</span>
                <button className="zu-page-btn" onClick={() => setPage((value) => Math.min(totalPages, value + 1))} disabled={currentPage === totalPages} aria-label="Next page"><FiChevronRight size={14} /></button>
                <button className="zu-page-btn" onClick={() => setPage(totalPages)} disabled={currentPage === totalPages} aria-label="Last page"><FiChevronsRight size={14} /></button>
              </div>
            </div>
          </>
        )}
      </section>

      {typeof document !== "undefined" && createPortal(
        activeUser && (
        <div className="zu-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setActiveUser(null); }}>
          <aside className="zu-drawer" role="dialog" aria-modal="true" aria-label="User details">
            <div className="zu-drawer-head">
              <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                <div className="zu-avatar" style={{ width: 36, height: 36, fontSize: 12, flexBasis: 36 }}>
                  {avatarUrl(activeUser) ? (
                    <img src={avatarUrl(activeUser)} alt="" />
                  ) : getInitials(activeUser.fullName)}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className="zu-drawer-heading" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {activeUser.fullName || "User account details"}
                  </div>
                  <div style={{ fontSize: 11, color: "#8792a2", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {activeUser.email || "No email"}
                  </div>
                </div>
              </div>
              <button className="zu-icon-btn" onClick={() => setActiveUser(null)} aria-label="Close details"><FiX size={18} /></button>
            </div>

            <div className="zu-drawer-layout">
              <div className={`zu-drawer-tabs ${drawerTabsCollapsed ? "collapsed" : ""}`}>
                <button
                  type="button"
                  className="zu-drawer-tabs-toggle"
                  onClick={() => setDrawerTabsCollapsed((v) => !v)}
                  title={drawerTabsCollapsed ? "Expand tabs" : "Collapse tabs"}
                >
                  <FiChevronsLeft size={14} />
                </button>
                {drawerTabs.map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      className={`zu-drawer-tab ${drawerSection === tab.id ? "active" : ""}`}
                      onClick={() => setDrawerSection(tab.id)}
                      title={drawerTabsCollapsed ? tab.label : undefined}
                    >
                      <Icon size={14} />
                      <span className="zu-drawer-tab-label">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="zu-drawer-body">
                {drawerSection === "overview" && editMode ? (
                  <div className="zu-section">
                    <div className="zu-section-label">Edit user profile</div>
                    <div style={{ display: "flex", gap: 14, alignItems: "center", marginBottom: 16 }}>
                      <label className="zu-avatar-edit">
                        <div className="zu-avatar" style={{ width: 62, height: 62, fontSize: 18 }}>
                          {editForm.profileImagePreview || avatarUrl(activeUser) ? (
                            <img src={editForm.profileImagePreview || avatarUrl(activeUser)} alt="" />
                          ) : getInitials(editForm.fullName || activeUser.fullName)}
                        </div>
                        <div className="zu-avatar-overlay"><FiCamera size={16} /></div>
                        <input type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setEditForm({ ...editForm, profileImageFile: file, profileImagePreview: URL.createObjectURL(file) });
                        }} />
                      </label>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: "#24364b" }}>{editForm.fullName || "Unnamed user"}</div>
                        <div style={{ fontSize: 11, color: "#8792a2" }}>Click photo to change</div>
                      </div>
                    </div>

                    <div className="zu-form-row">
                      <div className="zu-field"><label>Full name</label><input value={editForm.fullName} onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })} /></div>
                      <div className="zu-field"><label>Email</label><input value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} /></div>
                      <div className="zu-field"><label>Phone</label><input value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} /></div>
                      <div className="zu-field"><label>Membership no.</label><input value={editForm.membership_number} onChange={(e) => setEditForm({ ...editForm, membership_number: e.target.value })} /></div>
                      <div className="zu-field"><label>Admission / Reg. no.</label><input value={editForm.admissionNumber} onChange={(e) => setEditForm({ ...editForm, admissionNumber: e.target.value })} /></div>
                      <div className="zu-field"><label>Account role</label>
                        <select value={editForm.role} onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}>
                          <option value="member">Member</option><option value="admin">Administrator</option>
                        </select>
                      </div>
                      <div className="zu-field"><label>Special role</label>
                        <select value={editForm.specialRole} onChange={(e) => setEditForm({ ...editForm, specialRole: e.target.value })}>
                          <option value="">None</option>
                          {Object.entries(SPECIAL_ROLES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                      </div>
                      <div className="zu-field" style={{ gridColumn: "1 / -1" }}><label>Home Jumuia</label>
                        <select value={editForm.homeJumuiaId} onChange={(e) => setEditForm({ ...editForm, homeJumuiaId: e.target.value })}>
                          <option value="">Not assigned</option>
                          {jumuiaList.map((j) => <option key={j.id} value={j.id}>{j.name}</option>)}
                        </select>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                      <button className="zu-btn zu-btn-primary" onClick={saveUserEdits} disabled={saving}>
                        {saving ? "Saving…" : <><FiSave size={13} /> Save changes</>}
                      </button>
                      <button className="zu-btn" onClick={() => setEditMode(false)} disabled={saving}>Cancel</button>
                    </div>
                  </div>
                ) : drawerSection === "overview" ? (
                  <div className="zu-section">
                    <div className="zu-profile">
                      <div className="zu-avatar">
                        {avatarUrl(activeUser) ? <img src={avatarUrl(activeUser)} alt="" /> : getInitials(activeUser.fullName)}
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <h2 className="zu-profile-name">{activeUser.fullName || "Unnamed user"}</h2>
                        <div className="zu-profile-email">{activeUser.email || "No email address"}</div>
                        <div className="zu-profile-meta">
                          <span className={`zu-role ${activeUser.role === "admin" ? "zu-role-admin" : ""}`}>{getRoleLabel(activeUser.role)}</span>
                          {activeUser.specialRole && <span className="zu-pill zu-pill-info">{SPECIAL_ROLES[activeUser.specialRole] || activeUser.specialRole}</span>}
                          <span className="zu-presence"><span className={`zu-presence-dot ${activeUser.online ? "online" : ""}`} />{activeUser.online ? "Online" : "Offline"}</span>
                        </div>
                      </div>
                      <button className="zu-btn zu-btn-sm zu-btn-primary" onClick={() => setEditMode(true)} title="Edit user"><FiEdit2 size={12} /> Edit</button>
                    </div>

                    <div className="zu-section-label">{activeUser?.fullName?.split(' ')[1] || "Member"}'s Membership ID card</div>
                    <div className="zu-idcard-wrap">
                      <MemberIDCardPreview user={activeUser} profileImage={avatarUrl(activeUser)} />
                    </div>

                    <div className="zu-section-label">Account information</div>
                    <div className="zu-detail-grid">
                      <div className="zu-detail">
                        <div className="zu-detail-label">Membership number</div>
                        <div className="zu-detail-value with-copy">
                          <span>{activeUser.membership_number || "Not assigned"}</span>
                          {activeUser.membership_number && <button className="zu-icon-btn" onClick={() => copyValue(activeUser.membership_number, "Membership number")} aria-label="Copy membership number"><FiCopy size={12} /></button>}
                        </div>
                      </div>
                      <div className="zu-detail">
                        <div className="zu-detail-label">Account ID</div>
                        <div className="zu-detail-value with-copy">
                          <span className="zu-mono">{activeUser.id || "—"}</span>
                          {activeUser.id && <button className="zu-icon-btn" onClick={() => copyValue(activeUser.id, "Account ID")} aria-label="Copy account ID"><FiCopy size={12} /></button>}
                        </div>
                      </div>
                      <div className="zu-detail"><div className="zu-detail-label">Account role</div><div className="zu-detail-value">{getRoleLabel(activeUser.role)}</div></div>
                      <div className="zu-detail"><div className="zu-detail-label">Special role</div><div className="zu-detail-value">{SPECIAL_ROLES[activeUser.specialRole] || activeUser.specialRole || "None"}</div></div>
                      <div className="zu-detail"><div className="zu-detail-label">Member since</div><div className="zu-detail-value">{formatDate(activeUser.createdAt)}</div></div>
                      <div className="zu-detail"><div className="zu-detail-label">Account created</div><div className="zu-detail-value">{formatDateTime(activeUser.createdAt)}</div></div>
                    </div>

                    <div className="zu-section-label">Contact information</div>
                    <div className="zu-detail-grid">
                      <div className="zu-detail">
                        <div className="zu-detail-label"><FiMail size={11} style={{ verticalAlign: "middle", marginRight: 5 }} />Email address</div>
                        <div className="zu-detail-value with-copy">
                          <span>{activeUser.email || "Not provided"}</span>
                          {activeUser.email && <button className="zu-icon-btn" onClick={() => copyValue(activeUser.email, "Email")} aria-label="Copy email"><FiCopy size={12} /></button>}
                        </div>
                      </div>
                      <div className="zu-detail">
                        <div className="zu-detail-label"><FiPhone size={11} style={{ verticalAlign: "middle", marginRight: 5 }} />Phone number</div>
                        <div className="zu-detail-value with-copy">
                          <span>{activeUser.phone || "Not provided"}</span>
                          {activeUser.phone && <button className="zu-icon-btn" onClick={() => copyValue(activeUser.phone, "Phone number")} aria-label="Copy phone"><FiCopy size={12} /></button>}
                        </div>
                      </div>
                    </div>

                    <div className="zu-section-label">Jumuia assignment</div>
                    <div className="zu-detail-grid">
                      <div className="zu-detail"><div className="zu-detail-label"><FiMapPin size={11} style={{ verticalAlign: "middle", marginRight: 5 }} />Home Jumuia</div><div className="zu-detail-value">{activeUser.homeJumuia?.name || "Not assigned"}</div></div>
                      <div className="zu-detail"><div className="zu-detail-label">Leading Jumuia</div><div className="zu-detail-value">{activeUser.leadingJumuia?.name || "Not applicable"}</div></div>
                    </div>
                  </div>
                ) : null}

                {drawerSection === "attendance" && (
                  <div className="zu-section">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, gap: 10, flexWrap: "wrap" }}>
                      <div className="zu-section-label" style={{ margin: 0 }}>Attendance summary</div>
                      <div className="zu-field" style={{ minWidth: 180 }}>
                        <select
                          value={selectedSemester}
                          onChange={(e) => {
                            setSelectedSemester(e.target.value);
                            if (activeUser) loadDrawerData(activeUser, e.target.value);
                          }}
                          disabled={drawerLoading}
                        >
                          <option value="">All time</option>
                          {semesters.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.title}{s.isCurrent ? " (Current)" : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    {drawerLoading ? <DrawerSkeleton /> : drawerData.attendance ? (
                      <>
                        <div className="zu-mini-stats">
                          <div className="zu-mini-stat"><div className="zu-mini-stat-value">{drawerData.attendance.attendedMeetings || 0}</div><div className="zu-mini-stat-label">Attended</div></div>
                          <div className="zu-mini-stat"><div className="zu-mini-stat-value">{drawerData.attendance.totalMeetings || 0}</div><div className="zu-mini-stat-label">Total</div></div>
                          <div className="zu-mini-stat"><div className="zu-mini-stat-value" style={{ color: getAttendanceColor(drawerData.attendance.attendanceRate || 0) }}>{drawerData.attendance.attendanceRate || 0}%</div><div className="zu-mini-stat-label">Rate</div></div>
                        </div>
                        <div style={{ marginBottom: 8, display: "flex", justifyContent: "space-between", fontSize: 11, color: "#667085" }}>
                          <span>{getAttendanceLabel(drawerData.attendance.attendanceRate || 0)}</span>
                          <span>{drawerData.attendance.missedMeetings || 0} missed</span>
                        </div>
                        <div className="zu-bar-track">
                          <div className="zu-bar-fill" style={{ width: `${Math.min(drawerData.attendance.attendanceRate || 0, 100)}%`, background: getAttendanceColor(drawerData.attendance.attendanceRate || 0) }} />
                        </div>
                        {drawerData.attendance.recentAttendances?.length > 0 && (
                          <>
                            <div className="zu-section-label">
                              <span style={{ fontSize: '0.65rem' }}>{activeUser?.fullName?.split(' ')[1] || "Member"}</span> only attended ({drawerData.attendance.recentAttendances.length}) meetings
                            </div>
                            {drawerData.attendance.recentAttendances.map((att, idx) => (
                              <div key={idx} className="zu-card">
                                <div className="zu-card-head">
                                  <span className="zu-card-title">{att.title}</span>
                                  <span className="zu-pill zu-pill-info">{att.method}</span>
                                </div>
                                <div className="zu-card-meta">
                                  <FiCalendar size={10} style={{ verticalAlign: "middle", marginRight: 4 }} />
                                  {formatDate(att.date)}
                                </div>
                              </div>
                            ))}
                          </>
                        )}
                      </>
                    ) : <div className="zu-empty-inline">No attendance records found</div>}
                  </div>
                )}

                {drawerSection === "feedback" && (
                  <div className="zu-section">
                    <div className="zu-section-label">Feedback submissions</div>
                    <div style={{ fontSize: 11, color: "#8792a2", marginBottom: 10, lineHeight: 1.5 }}>
                      Anonymous submissions are not shown here to protect member privacy.
                    </div>
                    {drawerLoading ? <DrawerSkeleton /> : drawerData.feedback.length > 0 ? (
                      drawerData.feedback.map((fb) => (
                        <div key={fb.id} className="zu-card">
                          <div className="zu-card-head">
                            <span className="zu-card-title">{fb.subject}</span>
                            <span className={`zu-pill ${
                              fb.status === "RESOLVED" ? "zu-pill-ok" :
                              fb.status === "PENDING" ? "zu-pill-warn" :
                              fb.status === "REJECTED" ? "zu-pill-danger" : "zu-pill-neutral"
                            }`}>{fb.status}</span>
                          </div>
                          <div className="zu-card-meta" style={{ marginBottom: 6 }}>{fb.message}</div>
                          <div className="zu-card-meta">{formatDateTime(fb.createdAt)}</div>
                        </div>
                      ))
                    ) : <div className="zu-empty-inline">No feedback submissions</div>}
                  </div>
                )}

                {drawerSection === "birthday" && (
                  <div className="zu-section">
                    <div className="zu-section-label">Birthday information</div>
                    {drawerLoading ? <DrawerSkeleton /> : (
                      <>
                                                <div className="zu-card">
                          <div className="zu-card-head">
                            <span className="zu-card-title">Birthday record</span>
                            {!drawerData.birthday ? (
                              <span className="zu-pill zu-pill-neutral">No record</span>
                            ) : drawerData.birthday.birthDate ? (
                              <span className="zu-pill zu-pill-ok">Has birthday</span>
                            ) : (
                              <span className="zu-pill zu-pill-warn">No date set</span>
                            )}
                          </div>
                          <div className="zu-card-meta">
                            {drawerData.birthday?.birthDate ? formatDate(drawerData.birthday.birthDate) : "No birth date recorded"}
                          </div>
                          {drawerData.birthday?.birthdayMessage && (
                            <div style={{ fontSize: 11, color: "#475467", marginTop: 8 }}>{drawerData.birthday.birthdayMessage}</div>
                          )}
                        </div>
                        <div className="zu-report-actions">
                          <button className="zu-btn zu-btn-sm" onClick={() => processBirthday(activeUser.id)}>Process birthday</button>
                        </div>

                        <div className="zu-section-label">Birthday photo</div>
                        <div className="zu-birthday-photo">
                          {birthdayPhotoPreview || drawerData.birthday?.birthdayPhoto ? (
                            <img
                              src={birthdayPhotoPreview || imageUrl(drawerData.birthday.birthdayPhoto)}
                              alt="Birthday"
                            />
                          ) : (
                            <div className="zu-birthday-photo-empty">No birthday photo</div>
                          )}
                        </div>
                        <div style={{ marginBottom: 12 }}>
                          <label className="zu-upload-btn">
                            <FiUpload size={12} /> Upload photo
                            <input
                              type="file"
                              accept="image/*"
                              style={{ display: "none" }}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                setBirthdayPhotoFile(file);
                                setBirthdayPhotoPreview(URL.createObjectURL(file));
                              }}
                            />
                          </label>
                          {birthdayPhotoPreview && (
                            <button
                              className="zu-btn zu-btn-sm"
                              onClick={() => { setBirthdayPhotoFile(null); setBirthdayPhotoPreview(null); }}
                            >
                              Remove
                            </button>
                          )}
                        </div>

                        <div className="zu-section-label">Edit birthday</div>
                        <div className="zu-form-row">
                          <div className="zu-field">
                            <label>Birth date</label>
                            <input
                              type="date"
                              value={birthdayForm.birthDate || (drawerData.birthday?.birthDate ? drawerData.birthday.birthDate.slice(0, 10) : "")}
                              onChange={(e) => setBirthdayForm({ ...birthdayForm, birthDate: e.target.value })}
                            />
                          </div>
                          <div className="zu-field">
                            <label>Opt-in</label>
                            <select value={birthdayForm.birthdayOptIn ? "yes" : "no"} onChange={(e) => setBirthdayForm({ ...birthdayForm, birthdayOptIn: e.target.value === "yes" })}>
                              <option value="yes">Enabled</option>
                              <option value="no">Disabled</option>
                            </select>
                          </div>
                          <div className="zu-field" style={{ gridColumn: "1 / -1" }}>
                            <label>Birthday message</label>
                            <textarea
                              value={birthdayForm.birthdayMessage}
                              onChange={(e) => setBirthdayForm({ ...birthdayForm, birthdayMessage: e.target.value })}
                              placeholder="Optional birthday message"
                            />
                          </div>
                        </div>
                        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                          <button className="zu-btn zu-btn-primary" onClick={saveBirthday} disabled={saving}>
                            {saving ? "Saving…" : "Save birthday"}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {drawerSection === "email" && (
                  <div className="zu-section">
                    <div className="zu-section-label">Email activity</div>
                    {drawerLoading ? <DrawerSkeleton /> : (
                      <>
                        <div className="zu-card">
                          <div className="zu-card-head">
                            <span className="zu-card-title">Subscription status</span>
                            <span className={`zu-pill ${drawerData.email?.subscribed !== false ? "zu-pill-ok" : "zu-pill-danger"}`}>
                              {drawerData.email?.subscribed !== false ? "Subscribed" : "Unsubscribed"}
                            </span>
                          </div>
                          <div className="zu-card-meta">{activeUser.email || "No email on file"}</div>
                        </div>
                        {drawerData.emailLogs.length > 0 ? drawerData.emailLogs.map((log) => (
                          <div key={log.id} className="zu-email-row" onClick={() => setEmailPreviewLog(log)}>
                            <div className="zu-email-body">
                              <div className="zu-email-subject">{log.subject || "No subject"}</div>
                            </div>
                            <span className="zu-email-time">{formatDate(log.sentAt || log.createdAt)}</span>
                          </div>
                        )) : <div className="zu-empty-inline">No email history</div>}
                        <div className="zu-report-actions">
                          <button className="zu-btn zu-btn-sm" onClick={() => resubscribeEmail(activeUser.id)}>Re-subscribe user</button>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {drawerSection === "executive" && (
                  <div className="zu-section">
                    <div className="zu-section-label">{activeUser?.fullName?.split(' ')[1] || "Member"} has been assigned executive positions as shown below</div>
                    {drawerLoading ? <DrawerSkeleton /> : drawerData.executive.length > 0 ? (
                      drawerData.executive.map((a) => (
                        <div key={a.id} className="zu-exec-card">
                          <div className="zu-exec-head">
                            <span className="zu-exec-title">{a.position?.title || a.positionTitle || "Position"}</span>
                            <button className="zu-icon-btn" onClick={() => removeExecutiveAppointment(a)} title="Remove" aria-label="Remove appointment"><FiUserMinus size={14} /></button>
                          </div>
                          <div className="zu-exec-meta">Assigned {formatDate(a.createdAt || a.assignedAt)}</div>
                        </div>
                      ))
                    ) : <div className="zu-empty-inline">No executive positions assigned</div>}
                    <div className="zu-report-actions">
                      <button className="zu-btn zu-btn-sm" onClick={() => setExecutiveAssignModal(activeUser)}>
                        <FiPlus size={13} /> Assign position
                      </button>
                    </div>
                  </div>
                )}

                {drawerSection === "tickers" && (
                  <div className="zu-section">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                      <div className="zu-section-label" style={{ margin: 0 }}>Tickers sent to this user</div>
                      <button  className="zu-btn" onClick={() => setTickerModal(activeUser)}>
                        <FiSend size={12} /> Send ticker
                      </button>
                    </div>
                    {drawerLoading ? <DrawerSkeleton /> : drawerData.tickers.length > 0 ? (
                      drawerData.tickers.map((t) => {
                        const colors = {
                          purple: "#7c3aed", red: "#dc2626", amber: "#f59e0b",
                          green: "#16a34a", blue: "#2563eb", slate: "#1e293b",
                        };
                        const bg = t.color === "custom" ? (t.customBg || "#7c3aed") : (colors[t.color] || "#7c3aed");
                        return (
                          <div key={t.id} className="zu-card" style={{ borderLeft: `4px solid ${bg}` }}>
                            <div className="zu-card-head">
                              <span className="zu-card-title">{t.title || t.text}</span>
                              <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                                <span className={`zu-pill ${t.active ? "zu-pill-ok" : "zu-pill-neutral"}`}>
                                  {t.active ? "Active" : "Paused"}
                                </span>
                                {t.requireAck && (
                                  <span className="zu-pill zu-pill-warn">
                                    {t.ackCount ? `${t.ackCount} ack` : "Needs ack"}
                                  </span>
                                )}
                                {t.sendPushNotification && (
                                  <span className="zu-pill zu-pill-info">Push</span>
                                )}
                              </div>
                            </div>
                            {t.title && (
                              <div style={{ fontSize: 12, color: "#24364b", marginBottom: 6, wordBreak: "break-word" }}>
                                {t.text}
                              </div>
                            )}
                            <div className="zu-card-meta">
                              {t.style} · priority {t.priority}
                              {t._count?.dismissals ? ` · ${t._count.dismissals} dismissed` : ""}
                            </div>
                            {t.linkUrl && t.linkText && (
                              <div style={{ fontSize: 11, color: "#123665", marginTop: 6 }}>
                                <FiLink size={10} style={{ verticalAlign: "middle", marginRight: 4 }} />
                                {t.linkText}
                              </div>
                            )}
                            <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
                              <button
                                className="zu-btn zu-btn-sm"
                                onClick={() => toggleTickerActive(t.id)}
                                title={t.active ? "Pause ticker" : "Resume ticker"}
                              >
                                {t.active ? <FiEyeOff size={12} /> : <FiEye size={12} />}
                                {t.active ? "Pause" : "Resume"}
                              </button>
                              <button
                                className="zu-btn zu-btn-sm"
                                onClick={() => setEditingTicker(t)}
                                title="Edit ticker"
                              >
                                <FiEdit2 size={12} /> Edit
                              </button>
                              <button
                                className="zu-btn zu-btn-sm zu-btn-danger"
                                onClick={() => deleteTicker(t.id)}
                                title="Delete ticker"
                              >
                                <FiTrash2 size={12} /> Delete
                              </button>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="zu-empty-inline">
                        No tickers sent to this user yet.
                        <div style={{ marginTop: 12 }}>
                          <button  className="zu-btn" onClick={() => setTickerModal(activeUser)}>
                            <FiSend size={12} /> Send first ticker
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Edit modal */}
                    {editingTicker && (
                      <div className="zu-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setEditingTicker(null); }}>
                        <div className="zu-modal" role="dialog" aria-modal="true">
                          <div className="zu-modal-head">
                            <span className="zu-modal-title">Edit ticker</span>
                            <button className="zu-icon-btn" onClick={() => setEditingTicker(null)} aria-label="Close"><FiX size={16} /></button>
                          </div>
                          <div className="zu-modal-body">
                            <div className="zu-field" style={{ marginBottom: 10 }}>
                              <label>Message *</label>
                              <textarea
                                value={editingTicker.text || ""}
                                onChange={(e) => setEditingTicker({ ...editingTicker, text: e.target.value })}
                                style={{ minHeight: 70 }}
                              />
                            </div>
                            <div className="zu-form-row">
                              <div className="zu-field">
                                <label>Title</label>
                                <input
                                  value={editingTicker.title || ""}
                                  onChange={(e) => setEditingTicker({ ...editingTicker, title: e.target.value })}
                                />
                              </div>
                              <div className="zu-field">
                                <label>Style</label>
                                <select
                                  value={editingTicker.style || "rotate"}
                                  onChange={(e) => setEditingTicker({ ...editingTicker, style: e.target.value })}
                                >
                                  <option value="rotate">Rotate</option>
                                  <option value="scroll">Scroll</option>
                                  <option value="static">Static</option>
                                </select>
                              </div>
                            </div>
                            <div className="zu-field" style={{ marginBottom: 10 }}>
                              <label>Color</label>
                              <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap", padding: 14, background: "#fafafa", border: "1px solid #f0f0f0", borderRadius: 12 }}>
                                <div style={{ display: "flex", gap: 8 }}>
                                  {[
                                    { key: "purple", bg: "#7c3aed" },
                                    { key: "red", bg: "#dc2626" },
                                    { key: "amber", bg: "#f59e0b" },
                                    { key: "green", bg: "#16a34a" },
                                    { key: "blue", bg: "#2563eb" },
                                    { key: "slate", bg: "#1e293b" },
                                  ].map((c) => (
                                    <button
                                      key={c.key}
                                      type="button"
                                      onClick={() => setEditingTicker({ ...editingTicker, color: c.key })}
                                      style={{
                                        width: 34, height: 34, borderRadius: "50%",
                                        border: editingTicker.color === c.key ? "3px solid #0f0f0f" : "3px solid transparent",
                                        background: c.bg, cursor: "pointer", padding: 0,
                                        boxShadow: "0 0 0 1px rgba(0,0,0,.06)",
                                      }}
                                      title={c.key}
                                    />
                                  ))}
                                </div>
                                <label style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "6px 14px 6px 6px", background: "#fff", border: "1px solid #e5e5e5", borderRadius: 999, cursor: "pointer", position: "relative" }}>
                                  <input
                                    type="color"
                                    value={editingTicker.color === "custom" ? editingTicker.customBg || "#7c3aed" : "#7c3aed"}
                                    onChange={(e) => setEditingTicker({ ...editingTicker, color: "custom", customBg: e.target.value })}
                                    style={{ position: "absolute", opacity: 0, width: "100%", height: "100%", left: 0, top: 0, cursor: "pointer" }}
                                  />
                                  <span style={{ width: 26, height: 26, borderRadius: "50%", background: editingTicker.color === "custom" ? editingTicker.customBg || "#7c3aed" : "#7c3aed" }} />
                                  <span style={{ fontSize: 12, fontWeight: 600, color: "#525252", fontFamily: "monospace" }}>
                                    {editingTicker.color === "custom" ? (editingTicker.customBg || "#7c3aed").toUpperCase() : "Any color"}
                                  </span>
                                </label>
                              </div>
                            </div>
                            <div className="zu-form-row">
                              <div className="zu-field">
                                <label>Priority (1-10)</label>
                                <input
                                  type="number"
                                  min={1}
                                  max={10}
                                  value={editingTicker.priority || 5}
                                  onChange={(e) => setEditingTicker({ ...editingTicker, priority: Number(e.target.value) })}
                                />
                              </div>
                            </div>
                            <div className="zu-form-row">
                              <div className="zu-field">
                                <label>Link URL</label>
                                <input
                                  value={editingTicker.linkUrl || ""}
                                  onChange={(e) => setEditingTicker({ ...editingTicker, linkUrl: e.target.value })}
                                />
                              </div>
                              <div className="zu-field">
                                <label>Link text</label>
                                <input
                                  value={editingTicker.linkText || ""}
                                  onChange={(e) => setEditingTicker({ ...editingTicker, linkText: e.target.value })}
                                />
                              </div>
                            </div>
                            <div style={{ display: "flex", gap: 14, flexWrap: "wrap", paddingTop: 4 }}>
                              <label style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 12 }}>
                                <input
                                  type="checkbox"
                                  checked={editingTicker.dismissible ?? true}
                                  onChange={(e) => setEditingTicker({ ...editingTicker, dismissible: e.target.checked })}
                                />
                                Dismissible
                              </label>
                              <label style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 12 }}>
                                <input
                                  type="checkbox"
                                  checked={editingTicker.requireAck ?? false}
                                  onChange={(e) => setEditingTicker({ ...editingTicker, requireAck: e.target.checked })}
                                />
                                Require ack
                              </label>
                              <label style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 12 }}>
                                <input
                                  type="checkbox"
                                  checked={editingTicker.sendPushNotification ?? false}
                                  onChange={(e) => setEditingTicker({ ...editingTicker, sendPushNotification: e.target.checked })}
                                />
                                Push
                              </label>
                              <label style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 12 }}>
                                <input
                                  type="checkbox"
                                  checked={editingTicker.active ?? true}
                                  onChange={(e) => setEditingTicker({ ...editingTicker, active: e.target.checked })}
                                />
                                Active
                              </label>
                            </div>
                          </div>
                          <div className="zu-modal-foot">
                            <button className="zu-btn" onClick={() => setEditingTicker(null)}>Cancel</button>
                            <button
                              className="zu-btn zu-btn-primary"
                              disabled={savingTicker}
                              onClick={async () => {
                                setSavingTicker(true);
                                try {
                                  await updateTicker(editingTicker.id, {
                                    text: editingTicker.text,
                                    title: editingTicker.title || null,
                                    style: editingTicker.style,
                                    color: editingTicker.color,
                                    customBg: editingTicker.color === "custom" ? editingTicker.customBg : null,
                                    linkUrl: editingTicker.linkUrl || null,
                                    linkText: editingTicker.linkText || null,
                                    priority: Number(editingTicker.priority) || 5,
                                    dismissible: editingTicker.dismissible,
                                    requireAck: editingTicker.requireAck,
                                    sendPushNotification: editingTicker.sendPushNotification,
                                    active: editingTicker.active,
                                  });
                                  setEditingTicker(null);
                                } finally {
                                  setSavingTicker(false);
                                }
                              }}
                            >
                              {savingTicker ? (
                                <>
                                  <FiRefreshCw size={13} className="zu-spinning" /> Saving…
                                </>
                              ) : (
                                <>
                                  <FiSave size={13} /> Save changes
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                                {drawerSection === "reports" && (
                  <div className="zu-section">
                    <div className="zu-section-label">Semester report</div>
                    <div className="zu-field" style={{ marginBottom: 12 }}>
                      <label>Select semester</label>
                      <select value={selectedSemester} onChange={(e) => setSelectedSemester(e.target.value)}>
                        <option value="">-- Select semester --</option>
                        {semesters.map((s) => (
                          <option key={s.id} value={s.id}>{s.title}{s.isCurrent ? " (Current)" : ""}</option>
                        ))}
                      </select>
                    </div>
                    <div className="zu-report-actions">
                      <button
                        className="zu-btn"
                        onClick={openReportPreview}
                        disabled={reportPreviewLoading}
                      >
                        <FiEye size={13} />{reportPreviewLoading ? "Loading…" : "Preview"}
                      </button>
                      <button className="zu-btn" onClick={() => openShareModal(activeUser)} disabled={!selectedSemester}>
                        <FiSend size={13} /> Share
                      </button>
                      <button
                        className="zu-btn"
                        onClick={() => downloadReport(activeUser)}
                        disabled={!selectedSemester || downloadingReportId === activeUser?.id}
                      >
                        {downloadingReportId === activeUser?.id ? (
                          <>
                            <FiRefreshCw size={13} className="zu-spinning" /> Downloading…
                          </>
                        ) : (
                          <>
                            <FiDownload size={13} /> PDF
                          </>
                        )}
                      </button>
                    </div>
                    <p style={{ fontSize: 11, color: "#8792a2", marginTop: 10, lineHeight: 1.5 }}>
                      Preview, download, or share the official semester attendance certificate.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
        ),
        document.body
      )}

      {typeof document !== "undefined" && createPortal(
        <>
      {confirmAction && (
        <div className="zu-confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setConfirmAction(null); }}>
          <div className="zu-confirm" role="dialog" aria-modal="true">
            <h3>{confirmAction.title}</h3>
            <p>{confirmAction.message}</p>
            <div className="zu-confirm-actions">
              <button className="zu-btn" onClick={() => setConfirmAction(null)}>Cancel</button>
              <button
                className="zu-btn zu-btn-danger"
                onClick={() => confirmAction.type === "single" ? deleteUser(confirmAction.user) : bulkDelete()}
                disabled={updatingUserId === "bulk"}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {tickerModal && (
        <div className="zu-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setTickerModal(null); }}>
          <div className="zu-modal" role="dialog" aria-modal="true">
            <div className="zu-modal-head">
              <div className="zu-modal-title">Send ticker to {tickerModal.fullName}</div>
              <button className="zu-icon-btn" onClick={() => setTickerModal(null)} aria-label="Close"><FiX size={16} /></button>
            </div>
            <div className="zu-modal-body">
              <div className="zu-field" style={{ marginBottom: 10 }}>
                <label>Message text *</label>
                <textarea value={tickerForm.text} onChange={(e) => setTickerForm({ ...tickerForm, text: e.target.value })} placeholder="e.g. Your account will be deleted in 7 days" style={{ minHeight: 70 }} />
              </div>
              <div className="zu-form-row">
                <div className="zu-field"><label>Title (for push)</label><input value={tickerForm.title} onChange={(e) => setTickerForm({ ...tickerForm, title: e.target.value })} placeholder="Optional" /></div>
                <div className="zu-field"><label>Style</label>
                  <select value={tickerForm.style} onChange={(e) => setTickerForm({ ...tickerForm, style: e.target.value })}>
                    <option value="rotate">Rotate (recommended)</option>
                    <option value="scroll">Scroll</option>
                    <option value="static">Static (fixed bar)</option>
                  </select>
                </div>
              </div>
              <div className="zu-field" style={{ marginBottom: 10 }}>
                <label>Color</label>
                <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap", padding: 14, background: "#fafafa", border: "1px solid #f0f0f0", borderRadius: 12 }}>
                  <div style={{ display: "flex", gap: 8 }}>
                    {[{ key: "purple", bg: "#7c3aed" }, { key: "red", bg: "#dc2626" }, { key: "amber", bg: "#f59e0b" }, { key: "green", bg: "#16a34a" }, { key: "blue", bg: "#2563eb" }, { key: "slate", bg: "#1e293b" }].map((c) => (
                      <button key={c.key} type="button" onClick={() => setTickerForm({ ...tickerForm, color: c.key })}
                        style={{ width: 34, height: 34, borderRadius: "50%", border: tickerForm.color === c.key ? "3px solid #0f0f0f" : "3px solid transparent", background: c.bg, cursor: "pointer", padding: 0, boxShadow: "0 0 0 1px rgba(0,0,0,.06)", transform: tickerForm.color === c.key ? "scale(1.05)" : "scale(1)" }}
                        title={c.key} />
                    ))}
                  </div>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "6px 14px 6px 6px", background: "#fff", border: "1px solid #e5e5e5", borderRadius: 999, cursor: "pointer", position: "relative" }}>
                    <input type="color" value={tickerForm.color === "custom" ? tickerForm.customBg : "#7c3aed"}
                      onChange={(e) => setTickerForm({ ...tickerForm, color: "custom", customBg: e.target.value })}
                      style={{ position: "absolute", opacity: 0, width: "100%", height: "100%", left: 0, top: 0, cursor: "pointer" }} />
                    <span style={{ width: 26, height: 26, borderRadius: "50%", background: tickerForm.color === "custom" ? tickerForm.customBg : "#7c3aed", boxShadow: tickerForm.color === "custom" ? "0 0 0 2px #0f0f0f, 0 0 0 4px #fff inset" : "0 0 0 1px rgba(0,0,0,.08)" }} />
                    <span style={{ fontSize: 12, fontWeight: 600, color: "#525252", fontFamily: "monospace" }}>
                      {tickerForm.color === "custom" ? tickerForm.customBg.toUpperCase() : "Any color"}
                    </span>
                  </label>
                </div>
              </div>
              <div className="zu-form-row">
                <div className="zu-field"><label>Link URL (optional)</label><input value={tickerForm.linkUrl} onChange={(e) => setTickerForm({ ...tickerForm, linkUrl: e.target.value })} placeholder="/some-page or https://..." /></div>
                <div className="zu-field"><label>Link text</label><input value={tickerForm.linkText} onChange={(e) => setTickerForm({ ...tickerForm, linkText: e.target.value })} placeholder="Give now" /></div>
              </div>
              <div className="zu-form-row">
                <div className="zu-field"><label>Start at</label><input type="datetime-local" value={tickerForm.startAt} onChange={(e) => setTickerForm({ ...tickerForm, startAt: e.target.value })} /></div>
                <div className="zu-field"><label>End at (optional)</label><input type="datetime-local" value={tickerForm.endAt} onChange={(e) => setTickerForm({ ...tickerForm, endAt: e.target.value })} /></div>
              </div>
              <div className="zu-form-row">
                <div className="zu-field"><label>Priority (1-10)</label><input type="number" min="1" max="10" value={tickerForm.priority} onChange={(e) => setTickerForm({ ...tickerForm, priority: Number(e.target.value) })} /></div>
              </div>
              <div style={{ display: "flex", gap: 14, flexWrap: "wrap", padding: "12px 0", borderTop: "1px solid #f5f5f5", marginTop: 8 }}>
                <label style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 12 }}>
                  <input type="checkbox" checked={tickerForm.dismissible} onChange={(e) => setTickerForm({ ...tickerForm, dismissible: e.target.checked })} /> Dismissible
                </label>
                <label style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 12 }}>
                  <input type="checkbox" checked={tickerForm.requireAck} onChange={(e) => setTickerForm({ ...tickerForm, requireAck: e.target.checked })} /> Require &quot;I understand&quot;
                </label>
                <label style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 12 }}>
                  <input type="checkbox" checked={tickerForm.sendPushNotification} onChange={(e) => setTickerForm({ ...tickerForm, sendPushNotification: e.target.checked })} /> Push notification
                </label>
                <label style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 12 }}>
                  <input type="checkbox" checked={tickerForm.active} onChange={(e) => setTickerForm({ ...tickerForm, active: e.target.checked })} /> Active
                </label>
              </div>
              <div className="zu-section-label" style={{ marginTop: 12 }}>Live preview</div>
              <div style={{ background: tickerForm.color === "custom" ? tickerForm.customBg : ({ purple: "#7c3aed", red: "#dc2626", amber: "#f59e0b", green: "#16a34a", blue: "#2563eb", slate: "#1e293b" }[tickerForm.color] || "#7c3aed"), color: "#fff", padding: "12px 18px", borderRadius: 10, fontSize: 13.5, fontWeight: 600, lineHeight: 1.5, display: "flex", alignItems: "center", gap: 12 }}>
                <span style={{ flex: 1 }}>
                  {tickerForm.text || "Your ticker message will appear here"}
                  {tickerForm.linkUrl && tickerForm.linkText && (<span style={{ textDecoration: "underline", marginLeft: 8 }}>{tickerForm.linkText}</span>)}
                </span>
                {tickerForm.requireAck && (<span style={{ border: "1px solid #fff", borderRadius: 999, padding: "4px 12px", fontSize: 11.5, fontWeight: 700, whiteSpace: "nowrap" }}>I understand</span>)}
              </div>
            </div>
            <div className="zu-modal-foot">
              <button className="zu-btn" onClick={() => setTickerModal(null)} disabled={tickerSaving}>Cancel</button>
              <button  className="zu-btn" onClick={sendTickerToUser} disabled={tickerSaving}>
                {tickerSaving ? "Sending…" : <><FiSend size={13} /> Send ticker</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {executiveAssignModal && (
        <div className="zu-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setExecutiveAssignModal(null); }}>
          <div className="zu-modal" role="dialog" aria-modal="true">
            <div className="zu-modal-head">
              <div className="zu-modal-title">Assign executive position</div>
              <button className="zu-icon-btn" onClick={() => setExecutiveAssignModal(null)} aria-label="Close"><FiX size={16} /></button>
            </div>
            <div className="zu-modal-body">
              {drawerData.executivePositions.length > 0 ? drawerData.executivePositions.map((pos) => (
                <button
                  key={pos.id}
                  className="zu-btn"
                  style={{ width: "100%", justifyContent: "space-between", marginBottom: 6 }}
                  onClick={() => assignExecutivePosition(pos.id, pos.title)}
                  disabled={saving}
                >
                  {pos.title}
                </button>
              )) : <div className="zu-empty-inline">No positions available</div>}
            </div>
          </div>
        </div>
      )}

           {reportPreviewUser && (
        <div className="zu-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeReportPreview(); }}>
          <div className="zu-pdf-modal" role="dialog" aria-modal="true">
            <div className="zu-pdf-head">
              <div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#24364b" }}>{reportPreviewUser.fullName}</div>
                <div style={{ fontSize: 11, color: "#8792a2" }}>{semesters.find((s) => s.id === selectedSemester)?.title || "Semester"} Report</div>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <button className="zu-btn" onClick={() => downloadReport(reportPreviewUser)}
                  disabled={downloadingReportId === reportPreviewUser?.id}
                >
                  {downloadingReportId === reportPreviewUser?.id ? (
                    <>
                      <FiRefreshCw size={12} className="zu-spinning" /> Downloading…
                    </>
                  ) : (
                    <>
                      <FiDownload size={12} /> Download
                    </>
                  )}
                </button>
                <button className="zu-icon-btn" onClick={closeReportPreview} aria-label="Close preview"><FiX size={16} /></button>
              </div>
            </div>
            <div className="zu-pdf-body">
              {reportPreviewLoading ? (
                <div className="zu-pdf-loading">
                  <FiRefreshCw size={28} className="zu-spinning" />
                  <p>Generating PDF…</p>
                </div>
              ) : reportPreviewUrl ? (
                <Document
                  file={reportPreviewUrl}
                  onLoadSuccess={({ numPages }) => setReportNumPages(numPages)}
                  loading={<div className="zu-pdf-loading"><FiRefreshCw size={28} className="zu-spinning" /><p>Loading PDF…</p></div>}
                  error={<div className="zu-pdf-loading"><p>Could not load PDF. Please try again.</p></div>}
                >
                  {Array.from({ length: reportNumPages || 1 }, (_, i) => (
                    <Page
                      key={i + 1}
                      pageNumber={i + 1}
                      width={Math.min(window.innerWidth - 80, 800)}
                      renderTextLayer={false}
                      renderAnnotationLayer={false}
                    />
                  ))}
                </Document>
              ) : (
                <div className="zu-pdf-loading"><p>{reportPreviewError || "Could not load PDF."}</p></div>
              )}
            </div>
          </div>
        </div>
      )}

      {sharingUser && (
        <div className="zu-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setSharingUser(null); }}>
          <div className="zu-modal" role="dialog" aria-modal="true">
            <div className="zu-modal-head">
              <div className="zu-modal-title">Share report — {sharingUser.fullName}</div>
              <button className="zu-icon-btn" onClick={() => setSharingUser(null)} aria-label="Close"><FiX size={16} /></button>
            </div>
            <div className="zu-modal-body">
              {shareLoading ? (
                <div className="zu-empty-inline">Generating message...</div>
              ) : (
                <>
                  <div className="zu-section-label" style={{ marginTop: 0 }}>Message preview</div>
                  <textarea
                    value={shareCaption}
                    onChange={(e) => setShareCaption(e.target.value)}
                    rows={10}
                    style={{
                      width: "100%",
                      padding: 12,
                      border: "1px solid #cbd5e1",
                      borderRadius: 8,
                      fontSize: 12,
                      lineHeight: 1.6,
                      fontFamily: "inherit",
                      resize: "vertical",
                      background: "#f8fafc",
                      color: "#0f172a",
                      boxSizing: "border-box",
                    }}
                  />
                  <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                    <button
                      className="zu-btn zu-btn-primary"
                      style={{ flex: 1, background: "#25D366", borderColor: "#25D366" }}
                      onClick={() => executeShare("whatsapp")}
                    >
                      <FiSend size={13} /> WhatsApp
                    </button>
                    <button className="zu-btn" style={{ flex: 1 }} onClick={() => executeShare("copy")}>
                      <FiCopy size={13} /> Copy text
                    </button>
                  </div>
                  <p style={{ fontSize: 11, color: "#94a3b8", marginTop: 12, lineHeight: 1.5, textAlign: "center" }}>
                    WhatsApp opens with the message pre-filled. Attach the downloaded PDF manually.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {emailPreviewLog && (
        <div className="zu-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setEmailPreviewLog(null); }}>
          <div className="zu-modal" role="dialog" aria-modal="true">
            <div className="zu-modal-head">
              <div className="zu-modal-title">{emailPreviewLog.subject || "Email"}</div>
              <button className="zu-icon-btn" onClick={() => setEmailPreviewLog(null)} aria-label="Close"><FiX size={16} /></button>
            </div>
            <div className="zu-modal-body">
              <div style={{ fontSize: 11, color: "#8792a2", marginBottom: 10 }}>{formatDateTime(emailPreviewLog.sentAt || emailPreviewLog.createdAt)}</div>
              <div style={{ fontSize: 12, color: "#344054", whiteSpace: "pre-wrap" }}>{emailPreviewLog.body || emailPreviewLog.html || "No content"}</div>
            </div>
          </div>
        </div>
      )}

        </>,
        document.body
      )}
    </main>
  );
}
// frontend/src/components/AdminAIAssistant.jsx
import { useState, useRef, useEffect } from "react";
import axios from "axios";
import BASE_URL from "../api";
import logoImg from "../assets/zuca-logo.png";
import { FiSend, FiX, FiMaximize2, FiMinimize2, FiTrash2, FiDownload,
  FiMic, FiMicOff, FiCopy, FiCheck, FiPaperclip, FiUsers, FiCalendar,
  FiBarChart2, FiLayers, FiMessageSquare, FiShield, FiFileText, FiMenu, FiUser, FiChevronRight, FiPlus, FiInfo } from "react-icons/fi";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const actions = [
  ["Users", "List all users", FiUsers],
  ["Executives", "Show the executive team", FiShield],
  ["Campaigns", "List campaigns", FiBarChart2],
  ["Announcements", "List announcements", FiMessageSquare],
  ["Schedules", "List schedules", FiCalendar],
  ["Jumuia groups", "Show me all jumuia groups", FiLayers],
  ["Platform overview", "Show platform overview", FiBarChart2],
  ["System health", "Check system health", FiShield],
  ["Gallery", "List media", FiFileText],
  ["YouTube", "YouTube stats", FiBarChart2]
];
const welcome = () => ({ id: Date.now(), role: "assistant", timestamp: new Date().toISOString(),
  content: "Welcome to the **ZUCA Administration Assistant**.\n\nSelect a management area or enter a request below. I can help you review platform information and prepare administrative requests." });
const headers = () => {
  const token = localStorage.getItem("token");
  return token ? { Authorization: `Bearer ${token}` } : {};
};
const safePath = (path) => typeof path === "string" && path.startsWith("/") &&
  !path.startsWith("//") && !path.includes("\\") && !/[\r\n]/.test(path);

export default function AdminAIAssistant({ user, onClose, isOpen = true, isFullPage = false, onBack, navigate: propNavigate }) {
  const storageKey = `zuca_admin_ai_v2_${user?.id || user?.email || "session"}`;
  const [messages, setMessages] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
      return Array.isArray(saved?.messages) && saved.messages.length ? saved.messages : [welcome()];
    } catch { return [welcome()]; }
  });
  const [conversationId, setConversationId] = useState(() => {
    try { return JSON.parse(localStorage.getItem(storageKey) || "{}").conversationId || null; }
    catch { return null; }
  });
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [full, setFull] = useState(false);
  const [attachments, setAttachments] = useState([]);
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(null);
  const [showActions, setShowActions] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const avatar = user?.profileImage || user?.avatar || user?.profilePicture;
  const [confirmClear, setConfirmClear] = useState(false);
  const end = useRef(null), fileRef = useRef(null), inputRef = useRef(null);
  const recognition = useRef(null), busy = useRef(false), copyTimer = useRef(null);
  const expanded = isFullPage || full;
  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify({ messages: messages.slice(-100), conversationId })); }
    catch { /* Storage may be unavailable. */ }
  }, [messages, conversationId, storageKey]);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [messages, loading]);
  useEffect(() => () => { recognition.current?.abort(); clearTimeout(copyTimer.current); }, []);
  const add = (content, role = "assistant") => setMessages(prev => [...prev, {
    id: `${Date.now()}-${Math.random()}`, role, content, timestamp: new Date().toISOString()
  }]);
  const send = async () => {
    if (busy.current || (!input.trim() && !attachments.length)) return;
    const text = input.trim();
    const combined = [text, ...attachments.map(a => `Attached file: ${a.name}\n${a.content}`)].filter(Boolean).join("\n\n");
    busy.current = true; setLoading(true); setNotice(""); setConfirmClear(false);
    add(combined, "user"); setInput(""); setAttachments([]);
    try {
      const res = await axios.post(`${BASE_URL}/api/deepseek/chat`, {
        message: combined, conversationId
      }, { headers: headers(), timeout: 60000 });
      if (res.data.conversationId) setConversationId(res.data.conversationId);
      const action = res.data.action;
      const reply = res.data.reply || action?.message || "Request processed.";
      add(action?.message && action.message !== reply ? `${reply}\n\n${action.message}` : reply);
      if (action?.action === "navigate" && safePath(action.path)) {
        if (propNavigate) propNavigate(action.path);
        else window.location.assign(action.path);
      }
    } catch {
      add("The request could not be completed. Check your connection and session, then try again.");
    } finally { busy.current = false; setLoading(false); }
  };
  const clearChat = async () => {
    if (busy.current) return;
    if (!confirmClear) { setConfirmClear(true); return; }
    busy.current = true; setLoading(true); setConfirmClear(false);
    try {
      await axios.post(`${BASE_URL}/api/deepseek/clear-conversation`, {}, { headers: headers(), timeout: 15000 });
      setConversationId(null); setMessages([welcome()]); setInput(""); setAttachments([]); setNotice("Conversation cleared.");
    } catch { setNotice("Could not clear the server conversation. Please try again."); }
    finally { busy.current = false; setLoading(false); }
  };
  const exportChat = () => {
    const text = messages.map(m => `[${new Date(m.timestamp).toLocaleString()}] ${m.role === "user" ? "Admin" : "Assistant"}\n${m.content}`).join("\n\n---\n\n");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = document.createElement("a"); a.href = url; a.download = "zuca-admin-conversation.txt"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const copy = async (m) => {
    try { await navigator.clipboard.writeText(m.content); setCopied(m.id);
      clearTimeout(copyTimer.current); copyTimer.current = setTimeout(() => setCopied(null), 2000);
    } catch { setNotice("Copy is unavailable in this browser."); }
  };
  const attach = async (e) => {
    const files = Array.from(e.target.files || []); e.target.value = "";
    setNotice("");
    for (const file of files) {
      if (!/\.(txt|csv|md|json)$/i.test(file.name) || file.size > 100000) {
        setNotice("Only TXT, CSV, Markdown and JSON files up to 100 KB are supported.");
        continue;
      }
      try {
        const content = await file.text();
        setAttachments(prev => [...prev, { id: `${Date.now()}-${Math.random()}`, name: file.name, content }]);
      } catch { setNotice(`Could not read ${file.name}.`); }
    }
  };
  const voice = () => {
    if (listening) { recognition.current?.stop(); return; }
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Speech) { setNotice("Voice input is unavailable in this browser."); return; }
    const r = new Speech(); recognition.current = r; r.lang = "en-US"; r.interimResults = false;
    r.onresult = e => { const t = e.results[0][0].transcript; setInput(prev => `${prev}${prev ? " " : ""}${t}`); };
    r.onerror = () => { setListening(false); setNotice("Voice input failed. Check microphone permission."); };
    r.onend = () => setListening(false);
    try { r.start(); setListening(true); setNotice(""); } catch { setNotice("Could not start voice input."); }
  };
  const back = () => { setFull(false); if (isFullPage && onBack) onBack(); };
  if (!isOpen) return null;
  return <section className={`zaai ${expanded ? "zaai-full" : "zaai-widget"}`} aria-label="ZUCA administration assistant">
    <style>{`
      .zaai{--ink:#17263b;--muted:#58677b;--line:#dce3ec;--accent:#762b36;--surface:#fff;box-sizing:border-box;display:flex;flex-direction:column;background:#f5f7fa;color:var(--ink);font:14px/1.5 system-ui,-apple-system,Segoe UI,sans-serif;overflow:hidden;z-index:10000;text-align:left}
      .zaai *{box-sizing:border-box}.zaai-widget{position:fixed;right:16px;bottom:16px;width:min(420px,calc(100vw - 32px));height:min(650px,calc(100dvh - 32px));border:1px solid var(--line);border-radius:16px;box-shadow:0 16px 50px #17263b30}
      .zaai-full{position:fixed;inset:0;z-index:10001}
      .zaai header{display:flex;align-items:center;gap:10px;padding:14px 16px;background:#17263b;color:white;flex-wrap:wrap;flex-shrink:0}
      .zaai .brand{width:40px;height:40px;object-fit:contain;background:white;border-radius:8px;padding:4px}
      .zaai .heading{flex:1;min-width:100px}.zaai h2{font-size:16px;line-height:1.3;margin:0;color:white;font-weight:650}.zaai .sub{font-size:11px;color:#d0d9e6}
      .zaai button{font:inherit;cursor:pointer;color:inherit;display:inline-flex;align-items:center;justify-content:center;gap:7px;border:1px solid var(--line);background:white;border-radius:8px;padding:8px;line-height:1.2}
      .zaai button:disabled{opacity:.45;cursor:not-allowed}.zaai button:focus-visible,.zaai textarea:focus-visible{outline:2px solid #8c4560;outline-offset:2px}
      .zaai header button{background:#ffffff12;border-color:#ffffff35;color:white;min-width:32px;min-height:32px}
      .zaai .tools{display:flex;gap:5px;flex-wrap:wrap}.zaai .body{flex:1;min-height:0;overflow:auto;padding:18px 14px;overscroll-behavior:contain}
      .zaai-full .body{padding:24px max(20px,calc((100vw - 920px)/2))}.zaai .msg{display:flex;gap:10px;margin:0 0 16px;align-items:flex-start}
      .zaai .msg.user{flex-direction:row-reverse}.zaai .avatar{width:30px;height:30px;flex-shrink:0;display:grid;place-items:center;background:#e4eaf2;border-radius:8px;font-size:12px;font-weight:700;overflow:hidden}
      .zaai .avatar img{width:100%;height:100%;object-fit:contain;padding:3px}.zaai .bubble{min-width:0;max-width:calc(100% - 40px);background:white;border:1px solid var(--line);padding:12px 14px;border-radius:12px;overflow-wrap:anywhere}
      .zaai .user .bubble{background:#e8edf5}.zaai .bubble p{margin:0 0 8px}.zaai .bubble p:last-child{margin-bottom:0}.zaai .bubble h1,.zaai .bubble h2,.zaai .bubble h3{color:var(--ink);font-size:16px;margin:12px 0 6px}
      .zaai .bubble table{display:block;overflow:auto;border-collapse:collapse;max-width:100%}.zaai .bubble th,.zaai .bubble td{border:1px solid var(--line);padding:6px;text-align:left}
      .zaai .bubble pre{overflow:auto;background:#eef1f5;padding:10px;border-radius:6px}.zaai .bubble a{color:#234d84}.zaai .meta{display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:10px;color:var(--muted);margin-top:7px}.zaai .meta button{border:0;background:transparent;padding:2px}
      .zaai footer{background:white;border-top:1px solid var(--line);padding:12px 14px;flex-shrink:0}
      .zaai .composer{display:flex;gap:6px;align-items:flex-end}.zaai textarea{font:inherit;color:var(--ink);background:#f8fafc;border:1px solid var(--line);border-radius:9px;resize:vertical;min-height:40px;max-height:130px;flex:1;min-width:0;padding:9px}
      .zaai .send{background:var(--accent);color:white;border-color:var(--accent);min-height:40px}.zaai .actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:9px;max-height:110px;overflow:auto}
      .zaai .actions button{font-size:12px;padding:6px 9px;color:var(--ink);background:#f5f7fa}.zaai .notice{font-size:12px;color:var(--muted);margin:6px 0}.zaai .chip{display:inline-flex;align-items:center;gap:4px;font-size:12px;background:#eef2f7;padding:4px 8px;border-radius:6px;margin:3px}
      .zaai .chip button{border:0;background:transparent;padding:2px}.zaai .muted{color:var(--muted);font-size:12px}.zaai .confirm{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px}
      @media(max-width:480px){.zaai header{padding:10px;gap:6px}.zaai .brand{width:32px;height:32px}.zaai .body{padding:12px 8px}.zaai footer{padding:9px}.zaai .tools{gap:3px}.zaai .bubble{padding:9px}.zaai .sub{font-size:10px}}
      .zaai .workspace{display:flex;flex:1;min-height:0;position:relative;overflow:hidden}
      .zaai .chatpane{display:flex;flex-direction:column;flex:1;min-width:0;min-height:0}
      .zaai .suggestions{width:238px;flex-shrink:0;overflow:auto;background:#fff;border-right:1px solid var(--line);padding:18px 12px}
      .zaai .sidehead{display:flex;align-items:center;justify-content:space-between;font-size:16px}
      .zaai .sidehint{font-size:12px;color:var(--muted);margin:5px 0 14px}
      .zaai .sideitems{display:flex;flex-direction:column;gap:4px;margin:12px 0}
      .zaai .sideitems button{justify-content:flex-start;border:0;background:transparent;text-align:left;padding:10px 8px}
      .zaai .sideitems button span{flex:1}.zaai .sideitems button:hover{background:#edf1f6}
      .zaai .newchat{width:100%;color:var(--accent);font-weight:600;border-color:#c7b2b7}
      .zaai .toggle-suggestions{font-size:12px;color:var(--muted);width:100%}
      .zaai .side-toggle,.zaai .mobile-close{display:none}
      .zaai .avatar{border-radius:50%;width:36px;height:36px;color:#52657b}
      .zaai .avatar img.userphoto{object-fit:cover;padding:0}
      .zaai .typing{display:flex;align-items:center;gap:5px;background:white;border:1px solid var(--line);border-radius:14px;padding:13px 16px;height:38px}
      .zaai .typing i{width:7px;height:7px;background:#64748b;border-radius:50%;animation:zaai-bounce 1.2s infinite ease-in-out}
      .zaai .typing i:nth-child(2){animation-delay:.16s}.zaai .typing i:nth-child(3){animation-delay:.32s}
      @keyframes zaai-bounce{0%,60%,100%{transform:translateY(0);opacity:.45}30%{transform:translateY(-4px);opacity:1}}
      @media(prefers-reduced-motion:reduce){.zaai .typing i{animation:none}}
      .zaai-widget .suggestions{display:none;position:absolute;inset:0 auto 0 0;z-index:3;box-shadow:8px 0 24px #17263b22}
      .zaai-widget .suggestions-open{display:block}.zaai-widget .side-toggle,.zaai-widget .mobile-close{display:inline-flex}
      @media(max-width:760px){.zaai-full .suggestions{display:none;position:absolute;inset:0 auto 0 0;z-index:3;box-shadow:8px 0 24px #17263b22}.zaai-full .suggestions-open{display:block}.zaai-full .side-toggle,.zaai-full .mobile-close{display:inline-flex}.zaai-full .body{padding:14px 10px}}
    `}</style>
    <header>
      <img className="brand" src={logoImg} alt="ZUCA" />
      <div className="heading"><h2>Administration Assistant</h2><div className="sub">ZUCA · Administrative workspace</div></div>
      <div className="tools">
        <button className="side-toggle" title="Suggestions" aria-label="Toggle suggestions" onClick={() => setSidebarOpen(v => !v)}><FiMenu/></button>
        <button title={expanded ? "Return to widget" : "Expand"} aria-label={expanded ? "Return to widget" : "Expand"} onClick={expanded ? back : () => setFull(true)} disabled={isFullPage && !onBack}>{expanded ? <FiMinimize2/> : <FiMaximize2/>}</button>
        <button title="Export conversation" aria-label="Export conversation" onClick={exportChat}><FiDownload/></button>
        <button title="Clear conversation" aria-label="Clear conversation" onClick={clearChat} disabled={loading}><FiTrash2/></button>
        {onClose && <button title="Close" aria-label="Close" onClick={onClose}><FiX/></button>}
      </div>
    </header>
    <div className="workspace">
    <aside className={`suggestions ${sidebarOpen ? "suggestions-open" : ""}`} aria-label="Suggested requests">
      <div className="sidehead"><strong>Quick actions</strong><button className="mobile-close" onClick={() => setSidebarOpen(false)} aria-label="Close suggestions"><FiX/></button></div>
      <p className="sidehint">Select a request to edit before sending.</p>
      <button className="newchat" disabled={loading} onClick={() => {setConfirmClear(true); setSidebarOpen(false);}}><FiPlus/> New conversation</button>
      {showActions && <div className="sideitems">{actions.map(([label, prompt, Icon]) => <button key={label} disabled={loading} onClick={() => {setInput(prompt); setSidebarOpen(false); inputRef.current?.focus();}}><Icon size={17}/><span>{label}</span><FiChevronRight size={13}/></button>)}</div>}
      <button className="toggle-suggestions" onClick={() => setShowActions(v => !v)}>{showActions ? "Hide suggestions" : "Show suggestions"}</button>
    </aside>
    <div className="chatpane">
    <div className="body" role="log" aria-live="polite">
      {messages.map(m => <div className={`msg ${m.role === "user" ? "user" : ""}`} key={m.id}>
        <div className="avatar">{m.role === "user" ? (avatar && !avatarFailed ? <img className="userphoto" src={avatar} alt="Administrator profile" onError={() => setAvatarFailed(true)}/> : <FiUser aria-label="Administrator"/>) : <img src={logoImg} alt="ZUCA assistant"/>}</div>
        <div className="bubble">
          {m.role === "user" ? <div style={{whiteSpace:"pre-wrap"}}>{m.content}</div> :
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>}
          <div className="meta"><span>{new Date(m.timestamp).toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"})}</span>
          <button aria-label="Copy message" title="Copy message" onClick={() => copy(m)}>{copied === m.id ? <FiCheck/> : <FiCopy/>}</button></div>
        </div>
      </div>)}
      {loading && <div className="msg" role="status" aria-label="Assistant is typing"><div className="avatar"><img src={logoImg} alt=""/></div><div className="typing" aria-hidden="true"><i/><i/><i/></div></div>}
      <div ref={end}/>
    </div>
    <footer>
      {notice && <div className="notice" role="status">{notice}</div>}
      {confirmClear && <div className="confirm"><span>Clear this conversation?</span><button onClick={clearChat}>Confirm</button><button onClick={() => setConfirmClear(false)}>Cancel</button></div>}
      {attachments.map(a => <span className="chip" key={a.id}><FiFileText/> {a.name}<button aria-label={`Remove ${a.name}`} onClick={() => setAttachments(prev => prev.filter(x => x.id !== a.id))}><FiX/></button></span>)}
      <div className="composer">
        <input ref={fileRef} type="file" accept=".txt,.csv,.md,.json" multiple hidden onChange={attach}/>
        <button title="Attach text file" aria-label="Attach text file" onClick={() => fileRef.current?.click()} disabled={loading}><FiPaperclip/></button>
        <button title={listening ? "Stop dictation" : "Dictate"} aria-label={listening ? "Stop dictation" : "Dictate"} onClick={voice} disabled={loading}>{listening ? <FiMicOff/> : <FiMic/>}</button>
        <textarea ref={inputRef} value={input} onChange={e => setInput(e.target.value)} placeholder="Enter an administrative request…" rows={1}
          onKeyDown={e => { if(e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}/>
        <button className="send" title="Send request" aria-label="Send request" disabled={loading || (!input.trim() && !attachments.length)} onClick={send}><FiSend/></button>
      </div>
      <div className="muted">Review requests before sending. Enter to send · Shift+Enter for a new line.</div>
    </footer>
    </div></div>
  </section>;
}

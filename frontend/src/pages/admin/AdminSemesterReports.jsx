import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import BASE_URL from '../../api';
import { Search, Download, Calendar, RefreshCw, ArrowLeft, Share2, X, MessageCircle, Eye } from 'lucide-react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

export default function AdminSemesterReports() {
  const navigate = useNavigate();
  const [semesters, setSemesters] = useState([]);
  const [selectedSemester, setSelectedSemester] = useState('');
  const [users, setUsers] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  
  const [downloadingId, setDownloadingId] = useState(null);
  const [sharingUser, setSharingUser] = useState(null);
  const [shareLoading, setShareLoading] = useState(false);
  const [shareCaption, setShareCaption] = useState('');

  const [previewUser, setPreviewUser] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [numPages, setNumPages] = useState(null);

  const getHeaders = () => {
    let token = localStorage.getItem('token');
    if (!token) {
      try { token = JSON.parse(localStorage.getItem('user') || '{}')?.token; } catch { token = null; }
    }
    return { Authorization: `Bearer ${token}` };
  };

  useEffect(() => {
    const fetchSemesters = async () => {
      try {
        const res = await axios.get(`${BASE_URL}/api/semesters/all`, { headers: getHeaders() });
        setSemesters(res.data.semesters || []);
        if (res.data.currentSemesterId) setSelectedSemester(res.data.currentSemesterId);
      } catch (err) { console.error(err); }
    };
    fetchSemesters();
  }, []);

  useEffect(() => {
    const fetchUsers = async () => {
      setLoading(true);
      try {
        const res = await axios.get(`${BASE_URL}/api/users`, { headers: getHeaders() });
        setUsers(Array.isArray(res.data) ? res.data : (res.data.users || []));
      } catch (err) { console.error(err); } 
      finally { setLoading(false); }
    };
    fetchUsers();
  }, []);

  const handleDownload = async (user) => {
    if (!selectedSemester) return alert("Please select a semester first.");
    setDownloadingId(user.id);
    try {
      const response = await axios.get(
        `${BASE_URL}/api/semesters/${selectedSemester}/report/${user.id}/download`,
        { headers: getHeaders(), responseType: 'blob' }
      );
      const safeName = (user.fullName || 'Member').trim().replace(/[^a-zA-Z0-9\s]/g, '').replace(/\s+/g, ' ');
      const safeSemester = (semesters.find(s => s.id === selectedSemester)?.title || 'Semester').trim().replace(/[^a-zA-Z0-9\s]/g, '').replace(/-/g, '').replace(/\s+/g, ' ');
      
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${safeName} ${safeSemester} Report.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert("Failed to download report.");
    } finally { setDownloadingId(null); }
  };

  const openPreview = async (user) => {
    if (!selectedSemester) return alert("Please select a semester first.");
    setPreviewUser(user);
    setPreviewLoading(true);
    setPreviewUrl(null);
    setNumPages(null);
    
    try {
      const response = await axios.get(
        `${BASE_URL}/api/semesters/${selectedSemester}/report/${user.id}/download`,
        { headers: getHeaders(), responseType: 'blob' }
      );
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      setPreviewUrl(url);
    } catch (err) {
      console.error("Preview error:", err);
      alert("Failed to load PDF preview.");
      setPreviewUser(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const closePreview = () => {
    if (previewUrl) window.URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPreviewUser(null);
    setNumPages(null);
  };

  const openShareModal = async (user) => {
    if (!selectedSemester) return alert("Please select a semester first.");
    setSharingUser(user);
    setShareLoading(true);
    setShareCaption('Generating message...');
    try {
      const res = await axios.get(`${BASE_URL}/api/semesters/${selectedSemester}/report/${user.id}`, { headers: getHeaders() });
      const reportData = res.data.report;
      const stats = reportData.stats;
      const meetings = reportData.meetings || [];
      const firstName = (user.fullName || 'Member').split(' ')[0];
      const semesterTitle = semesters.find(s => s.id === selectedSemester)?.title || 'Semester';

      let greeting = `Hello *${firstName}*, `;
      if (stats.attendanceRate >= 80) greeting += `you have done an excellent job this semester.\n\n`;
      else if (stats.attendanceRate >= 60) greeting += `great effort this semester. Keep it up.\n\n`;
      else greeting += `we hope you are doing well. Here is your update.\n\n`;

      let text = greeting;
      text += `Your attendance record for *${semesterTitle}* is ready.\n\n`;
      text += `You attended *${stats.attendedMeetings}* out of *${stats.totalMeetings}* meetings, giving you an overall rate of *${stats.attendanceRate}%*.\n\n`;

      const attendedMeetings = meetings.filter(m => m.status === 'Attended');
      if (attendedMeetings.length > 0) {
        text += `Here are your last 5 check-ins:\n`;
        attendedMeetings.slice(0, 5).forEach(entry => {
          const dateStr = entry.date ? new Date(entry.date).toLocaleDateString('en-KE', { day: 'numeric', month: 'short' }) : 'N/A';
          text += `- ${dateStr}: ${entry.title}\n`;
        });
        if (attendedMeetings.length > 5) text += `\n...and ${attendedMeetings.length - 5} more in the attached report.\n`;
      } else {
        text += `You do not have any attendance recorded for this semester yet.\n`;
      }
      setShareCaption(text);
    } catch (err) {
      setShareCaption("Failed to load user stats.");
    } finally { setShareLoading(false); }
  };

  const executeShare = (platform) => {
    if (!sharingUser) return;
    const encodedText = encodeURIComponent(shareCaption);
    const phone = sharingUser.phone ? sharingUser.phone.replace(/\D/g, '') : '';
    
    if (platform === 'whatsapp') {
      window.open(phone ? `https://wa.me/${phone}?text=${encodedText}` : `https://wa.me/?text=${encodedText}`, '_blank');
    } else if (platform === 'copy') {
      navigator.clipboard.writeText(shareCaption);
      alert("Caption copied to clipboard!");
    }
    setSharingUser(null);
  };

  const filteredUsers = users.filter(u => 
    (u.fullName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (u.membership_number || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (u.phone || '').includes(searchTerm)
  );

  return (
    <div className="admin-reports-page">
      
      <div className="page-header">
        <button className="back-btn" onClick={() => navigate(-1)}>
          <ArrowLeft size={18} /> Back
        </button>
        <div className="header-text">
          <h1>Semester Reports</h1>
          <p>Preview, download, and share official attendance certificates with members.</p>
        </div>
      </div>

      <div className="filter-card">
        <div className="filter-group">
          <label>Academic Semester</label>
          <div className="input-wrapper">
            <Calendar className="input-icon" size={18} />
            <select value={selectedSemester} onChange={(e) => setSelectedSemester(e.target.value)}>
              <option value="">-- Select Semester --</option>
              {semesters.map(s => (
                <option key={s.id} value={s.id}>{s.title} {s.isCurrent ? '(Current)' : ''}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="filter-group">
          <label>Find Member</label>
          <div className="input-wrapper">
            <Search className="input-icon" size={18} />
            <input 
              type="text" 
              placeholder="Search by name, phone, or membership no..." 
              value={searchTerm} 
              onChange={(e) => setSearchTerm(e.target.value)} 
            />
          </div>
        </div>
      </div>

      <div className="table-card">
        {loading ? (
          <div className="state-message">Loading members...</div>
        ) : filteredUsers.length === 0 ? (
          <div className="state-message">No members found matching your search.</div>
        ) : (
          <div className="table-responsive">
            <table className="official-table">
              <thead>
                <tr>
                  <th className="col-num">#</th>
                  <th>Member</th>
                  <th>Phone</th>
                  <th>Membership No.</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((user, index) => (
                  <tr key={user.id}>
                    <td className="col-num">{index + 1}</td>
                    <td>
                      <div className="member-profile">
                        <div className="avatar">
                          {user.profileImage ? (
                            <img src={user.profileImage.startsWith("http") ? user.profileImage : `${BASE_URL}/${user.profileImage}`} alt="avatar" />
                          ) : (
                            (user.fullName || 'M').charAt(0).toUpperCase()
                          )}
                        </div>
                        <div className="member-details">
                          <span className="name">{user.fullName}</span>
                          <span className="email">{user.email || 'No email provided'}</span>
                        </div>
                      </div>
                    </td>
                    <td className="text-muted">{user.phone || 'N/A'}</td>
                    <td><span className="badge-id">{user.membership_number || 'N/A'}</span></td>
                    <td className="text-right">
                      <div className="action-buttons">
                        <button className="btn-preview" onClick={() => openPreview(user)} title="Preview PDF">
                          <Eye size={16} /> <span>Preview</span>
                        </button>
                        <button className="btn-share" onClick={() => openShareModal(user)} title="Share via WhatsApp">
                          <Share2 size={16} /> <span>Share</span>
                        </button>
                        <button className="btn-download" onClick={() => handleDownload(user)} disabled={downloadingId === user.id || !selectedSemester}>
                          {downloadingId === user.id ? <RefreshCw size={16} className="spin" /> : <Download size={16} />}
                          <span>{downloadingId === user.id ? 'Wait...' : 'PDF'}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {previewUser && (
        <div className="pdf-modal-overlay" onClick={closePreview}>
          <div className="pdf-modal-content" onClick={e => e.stopPropagation()}>
            <div className="pdf-modal-header">
              <div>
                <h3>{previewUser.fullName}</h3>
                <p>{semesters.find(s => s.id === selectedSemester)?.title || 'Semester'} Report</p>
              </div>
              <div className="pdf-modal-actions">
                <button 
                  className="pdf-btn-download" 
                  onClick={() => { handleDownload(previewUser); }}
                >
                  <Download size={16} /> Download
                </button>
                <button className="pdf-btn-close" onClick={closePreview}>
                  <X size={20} />
                </button>
              </div>
            </div>
            <div className="pdf-modal-body">
              {previewLoading ? (
                <div className="pdf-loading">
                  <RefreshCw size={32} className="spin" />
                  <p>Generating PDF...</p>
                </div>
              ) : previewUrl ? (
                <div className="pdf-canvas-container">
                  <Document 
                    file={previewUrl} 
                    onLoadSuccess={({ numPages }) => setNumPages(numPages)}
                    loading={<div className="pdf-loading"><RefreshCw size={32} className="spin" /><p>Loading PDF...</p></div>}
                  >
                    {Array.from(new Array(numPages || 1), (el, index) => (
                      <Page 
                        key={`page_${index + 1}`} 
                        pageNumber={index + 1} 
                        width={Math.min(window.innerWidth - 80, 800)} 
                        renderTextLayer={false}
                        renderAnnotationLayer={false}
                      />
                    ))}
                  </Document>
                </div>
              ) : (
                <div className="pdf-loading">
                  <p>Could not load PDF.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {sharingUser && (
        <div className="modal-overlay" onClick={() => setSharingUser(null)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <div className="modal-head">
              <h3>Share Report</h3>
              <button className="btn-close" onClick={() => setSharingUser(null)}><X size={20} /></button>
            </div>
            <div className="modal-content">
              {shareLoading ? (
                <div className="loading-state">Generating message...</div>
              ) : (
                <>
                  <label className="preview-label">Message Preview</label>
                  <textarea className="preview-textarea" value={shareCaption} onChange={(e) => setShareCaption(e.target.value)} rows={8} />
                  <div className="share-buttons">
                    <button className="btn-wa" onClick={() => executeShare('whatsapp')}><MessageCircle size={18} /> WhatsApp</button>
                    <button className="btn-copy" onClick={() => executeShare('copy')}>Copy Text</button>
                  </div>
                  <p className="modal-note">Note: WhatsApp will open with the message pre-filled. Please attach the downloaded PDF manually.</p>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <style>{`
        .admin-reports-page {
          padding: 24px;
          background: #f8fafc;
          min-height: 100vh;
          margin-bottom: 70px;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          color: #1e293b;
        }

        .page-header {
          display: flex;
          align-items: flex-start;
          gap: 16px;
          margin-bottom: 24px;
        }
        .back-btn {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 8px 14px;
          background: white;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          font-size: 13px;
          font-weight: 600;
          color: #475569;
          cursor: pointer;
          transition: 0.2s;
          margin-top: 4px;
          box-shadow: 0 1px 2px rgba(0,0,0,0.05);
        }
        .back-btn:hover { background: #f8fafc; color: #0f172a; }
        .header-text h1 { font-size: 24px; font-weight: 700; margin: 0 0 6px 0; color: #0f172a; }
        .header-text p { font-size: 14px; color: #64748b; margin: 0; }

        .filter-card {
          display: flex;
          gap: 16px;
          background: white;
          padding: 16px;
          border-radius: 12px;
          border: 1px solid #e2e8f0;
          margin-bottom: 24px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.02);
        }
        .filter-group { flex: 1; min-width: 240px; }
        .filter-group label { display: block; font-size: 12px; font-weight: 600; color: #64748b; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.5px; }
        .input-wrapper { position: relative; display: flex; align-items: center; }
        .input-icon { position: absolute; left: 12px; color: #94a3b8; pointer-events: none; }
        .input-wrapper select, .input-wrapper input {
          width: 100%;
          padding: 10px 12px 10px 38px;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          font-size: 14px;
          color: #0f172a;
          background: #f8fafc;
          outline: none;
          transition: 0.2s;
          box-sizing: border-box;
        }
        .input-wrapper select:focus, .input-wrapper input:focus {
          background: white;
          border-color: #3b82f6;
          box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
        }

        .table-card {
          background: white;
          border-radius: 12px;
          border: 1px solid #e2e8f0;
          overflow: hidden;
          box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05), 0 2px 4px -1px rgba(0,0,0,0.03);
        }
        .state-message { padding: 40px; text-align: center; color: #64748b; font-size: 14px; }
        .table-responsive { width: 100%; overflow-x: auto; }

        .official-table {
          width: 100%;
          border-collapse: collapse;
          min-width: 750px;
          border: 1px solid #cbd5e1;
        }
        .official-table th {
          background: #f1f5f9;
          padding: 14px 16px;
          text-align: left;
          font-size: 11px;
          font-weight: 700;
          color: #475569;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          border: 1px solid #cbd5e1;
          white-space: nowrap;
        }
        .official-table td {
          padding: 16px;
          border: 1px solid #cbd5e1;
          font-size: 14px;
          vertical-align: middle;
          white-space: nowrap;
        }
        .official-table tr:hover { background: #f8fafc; }
        .official-table tr:last-child td { border-bottom: 1px solid #cbd5e1; }

        .col-num { font-weight: 600; color: #94a3b8; width: 50px; text-align: center; }

        .member-profile { display: flex; align-items: center; gap: 12px; }
        .avatar {
          width: 38px; height: 38px; border-radius: 50%;
          background: #e0f2fe; color: #0284c7;
          display: flex; align-items: center; justify-content: center;
          font-weight: 700; font-size: 14px;
          overflow: hidden; flex-shrink: 0;
          border: 2px solid #f8fafc;
          box-shadow: 0 0 0 1px #e2e8f0;
        }
        .avatar img { width: 100%; height: 100%; object-fit: cover; }
        .member-details { display: flex; flex-direction: column; gap: 2px; }
        .member-details .name { font-weight: 600; color: #0f172a; font-size: 14px; }
        .member-details .email { font-size: 12px; color: #64748b; }

        .text-muted { color: #64748b; font-family: monospace; font-size: 13px; }
        .badge-id {
          display: inline-block; padding: 4px 8px;
          background: #f1f5f9; color: #334155;
          border-radius: 6px; font-size: 12px; font-weight: 600;
          font-family: monospace;
        }

        .action-buttons { display: flex; justify-content: flex-end; gap: 8px; }
        .text-right { text-align: right; }

        .btn-preview, .btn-share, .btn-download {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 8px 12px; border-radius: 8px;
          font-size: 13px; font-weight: 600;
          cursor: pointer; transition: 0.2s; border: 1px solid transparent;
        }
        .btn-preview {
          background: white; color: #475569; border-color: #e2e8f0;
        }
        .btn-preview:hover { background: #f8fafc; color: #0f172a; border-color: #cbd5e1; }
        .btn-share {
          background: white; color: #059669; border-color: #a7f3d0;
        }
        .btn-share:hover { background: #ecfdf5; border-color: #059669; }
        .btn-download {
          background: #2563eb; color: white;
        }
        .btn-download:hover:not(:disabled) { background: #1d4ed8; }
        .btn-download:disabled { opacity: 0.6; cursor: not-allowed; }

        .spin { animation: spin 1s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }

        .pdf-modal-overlay {
          position: fixed; inset: 0; background: rgba(15, 23, 42, 0.85);
          backdrop-filter: blur(6px); display: flex; align-items: center; justify-content: center;
          z-index: 1000; padding: 20px;
        }
        .pdf-modal-content {
          background: white; border-radius: 16px; width: 100%; max-width: 900px; height: 90vh;
          display: flex; flex-direction: column; overflow: hidden;
          box-shadow: 0 25px 50px -12px rgba(0,0,0,0.4);
        }
        .pdf-modal-header {
          display: flex; justify-content: space-between; align-items: center;
          padding: 16px 24px; border-bottom: 1px solid #e2e8f0; background: #f8fafc;
        }
        .pdf-modal-header h3 { margin: 0 0 2px 0; font-size: 16px; font-weight: 700; color: #0f172a; }
        .pdf-modal-header p { margin: 0; font-size: 13px; color: #64748b; }
        .pdf-modal-actions { display: flex; align-items: center; gap: 12px; }
        .pdf-btn-download {
          display: flex; align-items: center; gap: 6px;
          padding: 8px 16px; background: #2563eb; color: white; border: none;
          border-radius: 8px; font-size: 13px; font-weight: 600; cursor: pointer; transition: 0.2s;
        }
        .pdf-btn-download:hover { background: #1d4ed8; }
        .pdf-btn-close {
          background: none; border: none; cursor: pointer; color: #64748b; transition: 0.2s;
          display: flex; align-items: center; justify-content: center;
        }
        .pdf-btn-close:hover { color: #ef4444; }
        
        .pdf-modal-body {
          flex: 1; background: #525659; display: flex; align-items: flex-start; justify-content: center; overflow: hidden;
        }
        
        .pdf-canvas-container {
          width: 100%;
          height: 100%;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 20px;
          gap: 20px;
        }

        .react-pdf__Page {
          box-shadow: 0 4px 12px rgba(0,0,0,0.3);
          background: white;
          max-width: 100%;
        }

        .pdf-loading {
          display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px;
          color: white; font-size: 14px; width: 100%; height: 100%;
        }

        .modal-overlay {
          position: fixed; inset: 0; background: rgba(15, 23, 42, 0.6);
          backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center;
          z-index: 1000; padding: 16px;
        }
        .modal-box {
          background: white; border-radius: 16px; width: 100%; max-width: 520px;
          overflow: hidden; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1);
        }
        .modal-head {
          display: flex; justify-content: space-between; align-items: center;
          padding: 20px 24px; border-bottom: 1px solid #e2e8f0;
        }
        .modal-head h3 { margin: 0; font-size: 16px; font-weight: 700; color: #0f172a; }
        .btn-close { background: none; border: none; cursor: pointer; color: #94a3b8; transition: 0.2s; }
        .btn-close:hover { color: #ef4444; }
        .modal-content { padding: 24px; max-height: 80vh; overflow-y: auto; }
        
        .preview-label { display: block; font-size: 12px; font-weight: 600; color: #64748b; margin-bottom: 8px; }
        .preview-textarea {
          width: 100%; padding: 12px; border: 1px solid #cbd5e1; border-radius: 8px;
          font-size: 13px; line-height: 1.6; font-family: inherit; resize: vertical;
          background: #f8fafc; color: #0f172a; box-sizing: border-box; outline: none;
        }
        .preview-textarea:focus { background: white; border-color: #3b82f6; }
        .share-buttons { display: flex; gap: 10px; margin-top: 16px; }
        .btn-wa {
          flex: 1; display: flex; align-items: center; justify-content: center; gap: 8px;
          padding: 12px; background: #25D366; color: white; border: none;
          border-radius: 8px; font-weight: 600; cursor: pointer; transition: 0.2s;
        }
        .btn-wa:hover { background: #1da851; }
        .btn-copy {
          flex: 1; padding: 12px; background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1;
          border-radius: 8px; font-weight: 600; cursor: pointer; transition: 0.2s;
        }
        .btn-copy:hover { background: #e2e8f0; color: #0f172a; }
        .modal-note { margin-top: 16px; font-size: 11px; color: #94a3b8; line-height: 1.5; text-align: center; }
        .loading-state { padding: 30px; text-align: center; color: #64748b; font-size: 14px; }

        @media (max-width: 768px) {
          .admin-reports-page { padding: 16px; }
          .page-header { flex-direction: column; gap: 12px; }
          .filter-card { flex-direction: column; gap: 12px; padding: 12px; }
          .filter-group { min-width: 100%; }
          .btn-preview span, .btn-share span, .btn-download span { display: none; }
          .btn-preview, .btn-share, .btn-download { padding: 10px; }
          
          .pdf-modal-content { height: 95vh; border-radius: 12px; }
          .pdf-modal-header { flex-direction: column; align-items: flex-start; gap: 12px; }
          .pdf-modal-actions { width: 100%; justify-content: space-between; }
        }
      `}</style>
    </div>
  );
}
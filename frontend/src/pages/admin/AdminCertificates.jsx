import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import BASE_URL from '../../api';
import { Search, Download, RefreshCw, ArrowLeft, Share2, X, MessageCircle, Eye, Users, Award, CheckSquare, Square } from 'lucide-react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

export default function AdminCertificates() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('executives'); 
  const [users, setUsers] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  
  // Selection state
  const [selectedUsers, setSelectedUsers] = useState([]);
  
  // Custom roles and years state
  const [customRoles, setCustomRoles] = useState({});
  const [customYears, setCustomYears] = useState({}); 

  // Loading state
  const [downloadingId, setDownloadingId] = useState(null);
  const [zipCount, setZipCount] = useState(0);
  const timerRef = useRef(null);

  // Modals state
  const [previewUser, setPreviewUser] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [numPages, setNumPages] = useState(null);

  const [sharingUser, setSharingUser] = useState(null);
  const [shareCaption, setShareCaption] = useState('');

  const currentYear = new Date().getFullYear().toString(); 

  const getHeaders = () => {
    let token = localStorage.getItem('token');
    if (!token) {
      try { token = JSON.parse(localStorage.getItem('user') || '{}')?.token; } catch { token = null; }
    }
    return { Authorization: `Bearer ${token}` };
  };

  useEffect(() => {
    const fetchUsers = async () => {
      setLoading(true);
      setSelectedUsers([]);
      try {
        if (activeTab === 'executives') {
          const res = await axios.get(`${BASE_URL}/api/executive/assignments`, { headers: getHeaders() });
          const execs = res.data.assignments.map(a => ({
            id: a.user.id,
            fullName: a.user.fullName,
            email: a.user.email,
            phone: a.user.phone,
            role: a.position.title
          }));
          setUsers(execs);
        } else {
          const res = await axios.get(`${BASE_URL}/api/users`, { headers: getHeaders() });
          const allUsers = Array.isArray(res.data) ? res.data : (res.data.users || []);
          setUsers(allUsers.map(u => ({ ...u, role: '' })));
        }
      } catch (err) { 
        console.error(err); 
      } finally { 
        setLoading(false); 
      }
    };
    fetchUsers();
  }, [activeTab]);

  const handleSelectAll = () => {
    if (selectedUsers.length === filteredUsers.length) {
      setSelectedUsers([]);
    } else {
      setSelectedUsers(filteredUsers.map(u => u.id));
    }
  };

  const toggleSelect = (userId) => {
    setSelectedUsers(prev => 
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  const handleRoleChange = (userId, role) => {
    setCustomRoles(prev => ({ ...prev, [userId]: role }));
  };

  const handleYearChange = (userId, year) => {
    setCustomYears(prev => ({ ...prev, [userId]: year }));
  };

  // --- PREVIEW ---
  const openPreview = async (user) => {
    setPreviewUser(user);
    setPreviewLoading(true);
    setPreviewUrl(null);
    setNumPages(null);
    
    const roleToUse = customRoles[user.id] !== undefined ? customRoles[user.id] : user.role;
    const yearToUse = customYears[user.id] !== undefined ? customYears[user.id] : currentYear;

    try {
      const response = await axios.get(
        `${BASE_URL}/api/certificates/generate/${user.id}?customPosition=${encodeURIComponent(roleToUse)}&customYear=${encodeURIComponent(yearToUse)}`,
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

  // --- SINGLE DOWNLOAD ---
  const downloadSingle = async (user) => {
    setDownloadingId(user.id);
    const roleToUse = customRoles[user.id] !== undefined ? customRoles[user.id] : user.role;
    const yearToUse = customYears[user.id] !== undefined ? customYears[user.id] : currentYear;
    
    try {
      const response = await axios.get(
        `${BASE_URL}/api/certificates/generate/${user.id}?customPosition=${encodeURIComponent(roleToUse)}&customYear=${encodeURIComponent(yearToUse)}`,
        { headers: getHeaders(), responseType: 'blob' }
      );
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${user.fullName.replace(/\s+/g, '_')}_Certificate.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      alert("Failed to download certificate.");
    } finally {
      setDownloadingId(null);
    }
  };

  // --- BULK DOWNLOAD (ZIP) ---
  const downloadBulk = async () => {
    if (selectedUsers.length === 0) return alert("Please select at least one user.");
    
    setDownloadingId('bulk');
    setZipCount(selectedUsers.length);

    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setZipCount(prev => (prev > 1 ? prev - 1 : 1));
    }, 1000);

    const payload = selectedUsers.map(id => {
      const user = users.find(u => u.id === id);
      return {
        id,
        role: customRoles[id] !== undefined ? customRoles[id] : user?.role,
        year: customYears[id] !== undefined ? customYears[id] : currentYear
      };
    });

    try {
      const token = getHeaders().Authorization;
      
      const response = await fetch(`${BASE_URL}/api/certificates/bulk-generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token
        },
        body: JSON.stringify({ users: payload })
      });

      if (!response.ok) {
        throw new Error(`Server responded with ${response.status}`);
      }

      const blob = await response.blob();
      
      if (blob.size < 100) {
        throw new Error("Received an empty file from the server.");
      }

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      
      const disposition = response.headers.get('content-disposition');
      let filename = 'ZUCA LEADERSHIP CERTIFICATES.zip';
      
      if (disposition && disposition.includes('filename=')) {
        filename = disposition.split('filename=')[1].replace(/"/g, '').trim();
      }
      
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      
      setTimeout(() => window.URL.revokeObjectURL(url), 1000);
      
    } catch (err) {
      console.error("Bulk download error:", err);
      alert("Failed to download ZIP: " + err.message);
    } finally {
      if (timerRef.current) clearInterval(timerRef.current);
      setDownloadingId(null);
      setZipCount(0);
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  // --- SHARE ---
  const openShareModal = (user) => {
    setSharingUser(user);
    const roleToUse = customRoles[user.id] !== undefined ? customRoles[user.id] : user.role;
    const firstName = (user.fullName || 'Leader').split(' ')[0];
    
    let text = `Hello *${firstName}*,\n\n`;
    text += `On behalf of Zetech University Catholic Action, we present you with this Certificate of Appreciation for your dedicated service as *${roleToUse}*.\n\n`;
    text += `Thank you for your contribution to the growth, unity and spiritual development of ZUCA. We sincerely appreciate your leadership.\n\n`;
    text += `_Please find your attached certificate._`;
    
    setShareCaption(text);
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
    (u.email || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="admin-certs-page">
      <div className="page-header">
        <button className="back-btn" onClick={() => navigate(-1)}>
          <ArrowLeft size={18} /> Back
        </button>
        <div className="header-text">
          <h1>Leadership Certificates</h1>
          <p>Generate, preview, and share Certificates of Appreciation for executives and members.</p>
        </div>
      </div>

      <div className="tabs-container">
        <button className={`tab-btn ${activeTab === 'executives' ? 'active' : ''}`} onClick={() => setActiveTab('executives')}>
          <Award size={18} /> Active Executives
        </button>
        <button className={`tab-btn ${activeTab === 'members' ? 'active' : ''}`} onClick={() => setActiveTab('members')}>
          <Users size={18} /> All Members (Manual Roles)
        </button>
      </div>

      <div className="filter-card">
        <div className="filter-group" style={{ flex: 2 }}>
          <label>Find User</label>
          <div className="input-wrapper">
            <Search className="input-icon" size={18} />
            <input 
              type="text" 
              placeholder="Search by name or email..." 
              value={searchTerm} 
              onChange={(e) => setSearchTerm(e.target.value)} 
            />
          </div>
        </div>
        <div className="filter-group" style={{ flex: 1, display: 'flex', alignItems: 'flex-end' }}>
          <button className="btn-bulk" onClick={downloadBulk} disabled={selectedUsers.length === 0 || downloadingId === 'bulk'}>
            {downloadingId === 'bulk' ? (
              <><RefreshCw size={18} className="spin" /> Zipping {zipCount} Files...</>
            ) : (
              <><Download size={18} /> Download Selected ({selectedUsers.length})</>
            )}
          </button>
        </div>
      </div>

      <div className="table-card">
        {loading ? (
          <div className="state-message">Loading users...</div>
        ) : filteredUsers.length === 0 ? (
          <div className="state-message">No users found.</div>
        ) : (
          <div className="table-responsive">
            <table className="official-table">
              <thead>
                <tr>
                  <th className="col-check" onClick={handleSelectAll} style={{ cursor: 'pointer' }}>
                    {selectedUsers.length > 0 && selectedUsers.length === filteredUsers.length ? <CheckSquare size={18} /> : <Square size={18} />}
                  </th>
                  <th>Member Details</th>
                  <th>Role / Position</th>
                  <th>Year</th> {/* <-- NEW COLUMN */}
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((user, index) => (
                  <tr key={`${user.id}-${index}`} className={selectedUsers.includes(user.id) ? 'selected-row' : ''}>
                    <td className="col-check" onClick={() => toggleSelect(user.id)} style={{ cursor: 'pointer' }}>
                      {selectedUsers.includes(user.id) ? <CheckSquare size={18} color="#285b91" /> : <Square size={18} color="#cbd5e1" />}
                    </td>
                    <td>
                      <div className="member-profile">
                        <div className="avatar">
                          {(user.fullName || 'M').charAt(0).toUpperCase()}
                        </div>
                        <div className="member-details">
                          <span className="name">{user.fullName}</span>
                          <span className="email">{user.phone || user.email || 'No contact'}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <input 
                        type="text" 
                        className="role-input"
                        placeholder="Enter role (e.g. Chairperson)"
                        value={customRoles[user.id] !== undefined ? customRoles[user.id] : user.role}
                        onChange={(e) => handleRoleChange(user.id, e.target.value)}
                      />
                    </td>
                    <td> {/* <-- NEW YEAR INPUT */}
                      <input 
                        type="text" 
                        className="role-input"
                        style={{ width: '90px' }}
                        placeholder="Year"
                        value={customYears[user.id] !== undefined ? customYears[user.id] : currentYear}
                        onChange={(e) => handleYearChange(user.id, e.target.value)}
                      />
                    </td>
                    <td className="text-right">
                      <div className="action-buttons">
                        <button className="btn-preview" onClick={() => openPreview(user)} title="Preview">
                          <Eye size={16} />
                        </button>
                        <button className="btn-share" onClick={() => openShareModal(user)} title="Share">
                          <Share2 size={16} />
                        </button>
                        <button 
                          className="btn-download" 
                          onClick={() => downloadSingle(user)} 
                          title="Download"
                          disabled={downloadingId === user.id}
                        >
                          {downloadingId === user.id ? <RefreshCw size={16} className="spin" /> : <Download size={16} />}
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

      {/* --- PREVIEW MODAL --- */}
      {previewUser && (
        <div className="pdf-modal-overlay" onClick={closePreview}>
          <div className="pdf-modal-content" onClick={e => e.stopPropagation()}>
            <div className="pdf-modal-header">
              <div>
                <h3>{previewUser.fullName}</h3>
                <p>Certificate Preview</p>
              </div>
              <div className="pdf-modal-actions">
                <button 
                  className="pdf-btn-download" 
                  onClick={() => downloadSingle(previewUser)}
                  disabled={downloadingId === previewUser.id}
                >
                  {downloadingId === previewUser.id ? (
                    <><RefreshCw size={16} className="spin" /> Generating...</>
                  ) : (
                    <><Download size={16} /> Download</>
                  )}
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
                  <p>Generating Certificate...</p>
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
                        width={Math.min(window.innerWidth - 80, 700)} // <-- FIXED ZOOM
                        renderTextLayer={false}
                        renderAnnotationLayer={false}
                      />
                    ))}
                  </Document>
                </div>
              ) : (
                <div className="pdf-loading"><p>Could not load PDF.</p></div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* --- SHARE MODAL --- */}
      {sharingUser && (
        <div className="modal-overlay" onClick={() => setSharingUser(null)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <div className="modal-head">
              <h3>Share Certificate</h3>
              <button className="btn-close" onClick={() => setSharingUser(null)}><X size={20} /></button>
            </div>
            <div className="modal-content">
              <label className="preview-label">Message Preview</label>
              <textarea className="preview-textarea" value={shareCaption} onChange={(e) => setShareCaption(e.target.value)} rows={7} />
              <div className="share-buttons">
                <button className="btn-wa" onClick={() => executeShare('whatsapp')}><MessageCircle size={18} /> WhatsApp</button>
                <button className="btn-copy" onClick={() => executeShare('copy')}>Copy Text</button>
              </div>
              <p className="modal-note">Note: WhatsApp will open with the message pre-filled. Please attach the downloaded PDF manually.</p>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .admin-certs-page { padding: 24px; background: #f8fafc; min-height: 100vh; margin-bottom: 70px; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1e293b; }
        
        .page-header { display: flex; align-items: flex-start; gap: 16px; margin-bottom: 24px; }
        .back-btn { display: flex; align-items: center; gap: 6px; padding: 8px 14px; background: white; border: 1px solid #e2e8f0; border-radius: 8px; font-size: 13px; font-weight: 600; color: #475569; cursor: pointer; transition: 0.2s; margin-top: 4px; box-shadow: 0 1px 2px rgba(0,0,0,0.05); }
        .back-btn:hover { background: #f8fafc; color: #0f172a; }
        .header-text h1 { font-size: 24px; font-weight: 700; margin: 0 0 6px 0; color: #0f172a; }
        .header-text p { font-size: 14px; color: #64748b; margin: 0; }

        .tabs-container { display: flex; gap: 12px; margin-bottom: 20px; }
        .tab-btn { display: flex; align-items: center; gap: 8px; padding: 10px 20px; background: white; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 14px; font-weight: 600; color: #475569; cursor: pointer; transition: 0.2s; }
        .tab-btn:hover { background: #f8fafc; }
        .tab-btn.active { background: #285b91; color: white; border-color: #285b91; }

        .filter-card { display: flex; gap: 16px; background: white; padding: 16px; border-radius: 12px; border: 1px solid #e2e8f0; margin-bottom: 24px; box-shadow: 0 1px 3px rgba(0,0,0,0.02); }
        .filter-group { min-width: 240px; flex: 1; }
        .filter-group label { display: block; font-size: 12px; font-weight: 600; color: #64748b; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.5px; }
        .input-wrapper { position: relative; display: flex; align-items: center; }
        .input-icon { position: absolute; left: 12px; color: #94a3b8; pointer-events: none; }
        .input-wrapper input { width: 100%; padding: 10px 12px 10px 38px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 14px; color: #0f172a; background: #f8fafc; outline: none; transition: 0.2s; box-sizing: border-box; }
        .input-wrapper input:focus { background: white; border-color: #285b91; box-shadow: 0 0 0 3px rgba(40, 91, 145, 0.1); }

        .btn-bulk { width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 11px; background: #285b91; color: white; border: none; border-radius: 8px; font-size: 14px; font-weight: 600; cursor: pointer; transition: 0.2s; }
        .btn-bulk:hover:not(:disabled) { background: #1e4670; }
        .btn-bulk:disabled { opacity: 0.5; cursor: not-allowed; }

        .table-card { background: white; border-radius: 12px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05), 0 2px 4px -1px rgba(0,0,0,0.03); }
        .state-message { padding: 40px; text-align: center; color: #64748b; font-size: 14px; }
        .table-responsive { width: 100%; overflow-x: auto; }

        .official-table { width: 100%; border-collapse: collapse; min-width: 750px; }
        .official-table th { background: #f1f5f9; padding: 14px 16px; text-align: left; font-size: 11px; font-weight: 700; color: #475569; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid #cbd5e1; white-space: nowrap; }
        .official-table td { padding: 12px 16px; border-bottom: 1px solid #e2e8f0; font-size: 14px; vertical-align: middle; white-space: nowrap; }
        .official-table tr:hover { background: #f8fafc; }
        .selected-row { background: #f0f4f8 !important; }
        
        .col-check { width: 50px; text-align: center; }
        .role-input { padding: 8px 12px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 13px; font-weight: 600; color: #1e293b; background: #f8fafc; width: 220px; outline: none; transition: 0.2s; }
        .role-input:focus { border-color: #285b91; background: white; box-shadow: 0 0 0 2px rgba(40, 91, 145, 0.1); }
        
        .member-profile { display: flex; align-items: center; gap: 12px; }
        .avatar { width: 38px; height: 38px; border-radius: 50%; background: #edf2f7; color: #244d75; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 14px; overflow: hidden; flex-shrink: 0; border: 2px solid #f8fafc; box-shadow: 0 0 0 1px #e2e8f0; }
        .member-details { display: flex; flex-direction: column; gap: 2px; }
        .member-details .name { font-weight: 600; color: #0f172a; font-size: 14px; }
        .member-details .email { font-size: 12px; color: #64748b; }

        .action-buttons { display: flex; justify-content: flex-end; gap: 6px; }
        .text-right { text-align: right; }
        .btn-preview, .btn-share, .btn-download { display: inline-flex; align-items: center; justify-content: center; padding: 8px; border-radius: 6px; cursor: pointer; transition: 0.2s; border: 1px solid transparent; }
        .btn-preview { background: white; color: #475569; border-color: #e2e8f0; }
        .btn-preview:hover { background: #f8fafc; color: #0f172a; border-color: #cbd5e1; }
        .btn-share { background: white; color: #059669; border-color: #a7f3d0; }
        .btn-share:hover { background: #ecfdf5; border-color: #059669; }
        .btn-download { background: #285b91; color: white; }
        .btn-download:hover:not(:disabled) { background: #1e4670; }
        .btn-download:disabled { opacity: 0.7; cursor: not-allowed; }

        .spin { animation: spin 1s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }

        .pdf-modal-overlay { position: fixed; inset: 0; background: rgba(15, 23, 42, 0.85); backdrop-filter: blur(6px); display: flex; align-items: center; justify-content: center; z-index: 1000; padding: 20px; }
        .pdf-modal-content { background: white; border-radius: 16px; width: 100%; max-width: 1000px; height: 90vh; display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 25px 50px -12px rgba(0,0,0,0.4); }
        .pdf-modal-header { display: flex; justify-content: space-between; align-items: center; padding: 16px 24px; border-bottom: 1px solid #e2e8f0; background: #f8fafc; }
        .pdf-modal-header h3 { margin: 0 0 2px 0; font-size: 16px; font-weight: 700; color: #0f172a; }
        .pdf-modal-header p { margin: 0; font-size: 13px; color: #64748b; }
        .pdf-modal-actions { display: flex; align-items: center; gap: 12px; }
        .pdf-btn-download { display: flex; align-items: center; gap: 6px; padding: 8px 16px; background: #285b91; color: white; border: none; border-radius: 8px; font-size: 13px; font-weight: 600; cursor: pointer; transition: 0.2s; }
        .pdf-btn-download:hover:not(:disabled) { background: #1e4670; }
        .pdf-btn-download:disabled { opacity: 0.7; cursor: not-allowed; }
        .pdf-btn-close { background: none; border: none; cursor: pointer; color: #64748b; transition: 0.2s; }
        .pdf-btn-close:hover { color: #ef4444; }
        .pdf-modal-body { flex: 1; background: #525659; display: flex; align-items: flex-start; justify-content: center; overflow: hidden; }
        .pdf-canvas-container { width: 100%; height: 100%; overflow-y: auto; display: flex; flex-direction: column; align-items: center; padding: 20px; gap: 20px; }
        .react-pdf__Page { box-shadow: 0 4px 12px rgba(0,0,0,0.3); background: white; max-width: 100%; }
        .pdf-loading { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; color: white; font-size: 14px; width: 100%; height: 100%; }

        .modal-overlay { position: fixed; inset: 0; background: rgba(15, 23, 42, 0.6); backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; z-index: 1000; padding: 16px; }
        .modal-box { background: white; border-radius: 16px; width: 100%; max-width: 520px; overflow: hidden; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1); }
        .modal-head { display: flex; justify-content: space-between; align-items: center; padding: 20px 24px; border-bottom: 1px solid #e2e8f0; }
        .modal-head h3 { margin: 0; font-size: 16px; font-weight: 700; color: #0f172a; }
        .btn-close { background: none; border: none; cursor: pointer; color: #94a3b8; transition: 0.2s; }
        .btn-close:hover { color: #ef4444; }
        .modal-content { padding: 24px; max-height: 80vh; overflow-y: auto; }
        .preview-label { display: block; font-size: 12px; font-weight: 600; color: #64748b; margin-bottom: 8px; }
        .preview-textarea { width: 100%; padding: 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 13px; line-height: 1.6; font-family: inherit; resize: vertical; background: #f8fafc; color: #0f172a; box-sizing: border-box; outline: none; }
        .preview-textarea:focus { background: white; border-color: #285b91; }
        .share-buttons { display: flex; gap: 10px; margin-top: 16px; }
        .btn-wa { flex: 1; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 12px; background: #25D366; color: white; border: none; border-radius: 8px; font-weight: 600; cursor: pointer; transition: 0.2s; }
        .btn-wa:hover { background: #1da851; }
        .btn-copy { flex: 1; padding: 12px; background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1; border-radius: 8px; font-weight: 600; cursor: pointer; transition: 0.2s; }
        .btn-copy:hover { background: #e2e8f0; color: #0f172a; }
        .modal-note { margin-top: 16px; font-size: 11px; color: #94a3b8; line-height: 1.5; text-align: center; }

        @media (max-width: 768px) {
          .admin-certs-page { padding: 16px; }
          .page-header { flex-direction: column; gap: 12px; }
          .filter-card { flex-direction: column; gap: 12px; padding: 12px; }
          .filter-group { min-width: 100%; width: 100%; }
          .tabs-container { flex-direction: column; gap: 8px; }
          .tab-btn { justify-content: center; width: 100%; }
          .action-buttons { gap: 4px; }
        }
      `}</style>
    </div>
  );
}
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import BASE_URL from '../../api';
import { Search, Download, Calendar, RefreshCw } from 'lucide-react';

export default function AdminSemesterReports() {
  const [semesters, setSemesters] = useState([]);
  const [selectedSemester, setSelectedSemester] = useState('');
  const [users, setUsers] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);

  const getHeaders = () => {
    let token = localStorage.getItem('token');
    if (!token) {
      try { token = JSON.parse(localStorage.getItem('user') || '{}')?.token; } catch { token = null; }
    }
    return { Authorization: `Bearer ${token}` };
  };

  // Load Semesters
  useEffect(() => {
    const fetchSemesters = async () => {
      try {
        const res = await axios.get(`${BASE_URL}/api/semesters/all`, { headers: getHeaders() });
        setSemesters(res.data.semesters || []);
        if (res.data.currentSemesterId) {
          setSelectedSemester(res.data.currentSemesterId);
        }
      } catch (err) {
        console.error("Error fetching semesters:", err);
      }
    };
    fetchSemesters();
  }, []);

  // Load Users (Using the endpoint from UsersPage.jsx)
  useEffect(() => {
    const fetchUsers = async () => {
      setLoading(true);
      try {
        // This is the exact same endpoint used in UsersPage.jsx
        const res = await axios.get(`${BASE_URL}/api/users`, { headers: getHeaders() });
        // UsersPage expects the response to be an array directly
        setUsers(Array.isArray(res.data) ? res.data : (res.data.users || []));
      } catch (err) {
        console.error("Error fetching users:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchUsers();
  }, []);

  const handleDownload = async (user) => {
    if (!selectedSemester) return alert("Please select a semester first.");
    setDownloadingId(user.id);

    try {
      const response = await axios.get(
        `${BASE_URL}/api/semesters/${selectedSemester}/report/${user.id}/download`,
        {
          headers: getHeaders(),
          responseType: 'blob',
        }
      );

      // Construct the exact filename manually (By-Passes any backend weirdness)
      const safeName = (user.fullName || 'Member').trim().replace(/[^a-zA-Z0-9\s]/g, '').replace(/\s+/g, ' ');
      const safeSemester = (semesters.find(s => s.id === selectedSemester)?.title || 'Semester').trim().replace(/[^a-zA-Z0-9\s]/g, '').replace(/-/g, '').replace(/\s+/g, ' ');
      const fileName = `${safeName} ${safeSemester} Report.pdf`;

      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

    } catch (err) {
      console.error("Download failed:", err);
      alert("Failed to download report. Make sure the user has attendance data for this semester.");
    } finally {
      setDownloadingId(null);
    }
  };

  // Filter users by search
  const filteredUsers = users.filter(u => 
    (u.fullName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (u.membership_number || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (u.phone || '').includes(searchTerm)
  );

  return (
    <div className="admin-semester-reports">
      <div className="reports-header">
        <h1>Semester Reports</h1>
        <p>Download personalized attendance certificates for any member.</p>
      </div>

      {/* Filter Bar */}
      <div className="reports-filters">
        <div className="filter-group">
          <label>Select Semester</label>
          <div className="input-with-icon">
            <Calendar className="input-icon" size={18} />
            <select 
              value={selectedSemester} 
              onChange={(e) => setSelectedSemester(e.target.value)}
            >
              <option value="">-- Choose Semester --</option>
              {semesters.map(s => (
                <option key={s.id} value={s.id}>{s.title} {s.isCurrent ? '(Current)' : ''}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="filter-group">
          <label>Search Member</label>
          <div className="input-with-icon">
            <Search className="input-icon" size={18} />
            <input 
              type="text" 
              placeholder="Search by name, phone, or membership number..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="reports-table-container">
        {loading ? (
          <div className="reports-loading">Loading members...</div>
        ) : filteredUsers.length === 0 ? (
          <div className="reports-empty">No members found.</div>
        ) : (
          <table className="reports-table">
            <thead>
              <tr>
                <th>Member</th>
                <th>Phone</th>
                <th>Membership No.</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map(user => (
                <tr key={user.id}>
                  <td>
                    <div className="member-cell">
                      <div className="member-avatar">
                        {user.profileImage ? (
                          <img 
                            src={user.profileImage.startsWith("http") ? user.profileImage : `${BASE_URL}/${user.profileImage}`} 
                            alt="avatar" 
                          />
                        ) : (
                          (user.fullName || 'M').charAt(0).toUpperCase()
                        )}
                      </div>
                      <span className="member-name">{user.fullName}</span>
                    </div>
                  </td>
                  <td>{user.phone || 'N/A'}</td>
                  <td>{user.membership_number || 'N/A'}</td>
                  <td className="text-right">
                    <button
                      onClick={() => handleDownload(user)}
                      disabled={downloadingId === user.id || !selectedSemester}
                      className="download-btn"
                    >
                      {downloadingId === user.id ? (
                        <RefreshCw size={16} className="spinning" />
                      ) : (
                        <Download size={16} />
                      )}
                      {downloadingId === user.id ? 'Downloading...' : 'Download PDF'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <style>{`
        .admin-semester-reports {
          padding: 24px;
          background: #f5f5f5;
          min-height: 100vh;
          font-family: inherit;
        }

        .reports-header {
          margin-bottom: 24px;
        }

        .reports-header h1 {
          font-size: 24px;
          font-weight: 700;
          color: #1a1a1a;
          margin: 0 0 8px 0;
        }

        .reports-header p {
          color: #666;
          font-size: 14px;
          margin: 0;
        }

        /* Filters */
        .reports-filters {
          display: flex;
          gap: 16px;
          margin-bottom: 24px;
          background: white;
          padding: 16px;
          border-radius: 12px;
          border: 1px solid #e0e0e0;
          flex-wrap: wrap;
        }

        .filter-group {
          flex: 1;
          min-width: 250px;
        }

        .filter-group label {
          display: block;
          font-size: 12px;
          font-weight: 600;
          color: #666;
          margin-bottom: 6px;
        }

        .input-with-icon {
          position: relative;
          display: flex;
          align-items: center;
        }

        .input-icon {
          position: absolute;
          left: 12px;
          color: #9ca3af;
          pointer-events: none;
        }

        .input-with-icon select,
        .input-with-icon input {
          width: 100%;
          padding: 10px 12px 10px 40px;
          border: 1px solid #d1d5db;
          border-radius: 8px;
          font-size: 14px;
          color: #1a1a1a;
          background: white;
          outline: none;
          transition: border-color 0.2s;
        }

        .input-with-icon select:focus,
        .input-with-icon input:focus {
          border-color: #1a1a1a;
        }

        /* Table */
        .reports-table-container {
          background: white;
          border-radius: 12px;
          border: 1px solid #e0e0e0;
          overflow: hidden;
          box-shadow: 0 1px 3px rgba(0,0,0,0.05);
        }

        .reports-loading,
        .reports-empty {
          padding: 40px;
          text-align: center;
          color: #666;
          font-size: 14px;
        }

        .reports-table {
          width: 100%;
          border-collapse: collapse;
        }

        .reports-table th {
          background: #f9fafb;
          padding: 16px;
          text-align: left;
          font-size: 12px;
          font-weight: 600;
          color: #6b7280;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          border-bottom: 1px solid #e5e7eb;
        }

        .reports-table td {
          padding: 16px;
          border-bottom: 1px solid #f3f4f6;
          color: #374151;
          font-size: 14px;
        }

        .reports-table tr:hover {
          background: #f9fafb;
        }

        .member-cell {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .member-avatar {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          background: #e0f2fe;
          color: #0284c7;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 700;
          font-size: 14px;
          overflow: hidden;
        }

        .member-avatar img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .member-name {
          font-weight: 600;
          color: #1f2937;
        }

        .text-right {
          text-align: right;
        }

        .download-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 16px;
          background: #eff6ff;
          color: #2563eb;
          border: none;
          border-radius: 8px;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
        }

        .download-btn:hover:not(:disabled) {
          background: #dbeafe;
        }

        .download-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .spinning {
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        @media (max-width: 768px) {
          .reports-filters {
            flex-direction: column;
          }
          .filter-group {
            min-width: 100%;
          }
          .reports-table th:nth-child(2),
          .reports-table td:nth-child(2) {
            display: none; /* Hide phone on mobile */
          }
        }
      `}</style>
    </div>
  );
}
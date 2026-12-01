
import React, {
  useState,
  useEffect,
  useMemo,
  useCallback
} from 'react';

import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import logo from '../assets/zuca-logo.png';
import {
  Users,
  Phone,
  Mail,
  CalendarDays,
  Shield,
  ArrowLeft,
  Home,
  Briefcase,
  PhoneCall,
  Clock,
  CheckCircle,
  X,
  ZoomIn,
  History,
  ChevronRight,
  Building2,
  Network,
  Search,
  RefreshCw,
  UserRound,
  GitBranch,
  MessageCircle,
  Info,
  AlertCircle,
  Layers3
} from 'lucide-react';
import { FaEnvelope, FaArrowLeft, FaSpinner, FaCheckCircle, FaTimesCircle, FaWhatsapp } from "react-icons/fa";
import { format, formatDistance } from 'date-fns';

const WhatsAppIcon = ({ size = 17 }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9l-5.05 1.9z" />
    <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1z" />
    <path d="M14 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1z" />
    <path d="M12 15a4 4 0 0 0-4-4" />
  </svg>
);

const CATEGORY_STYLES = {
  leadership: {
    label: 'Executive Leadership',
    color: '#244d75',
    light: '#edf2f7'
  },
  choir: {
    label: 'Choir',
    color: '#536c87',
    light: '#edf1f5'
  },
  jumuia: {
    label: 'Jumuias',
    color: '#426b62',
    light: '#edf3f0'
  },
  media: {
    label: 'Media',
    color: '#806b4b',
    light: '#f5f1e9'
  },
  voice: {
    label: 'Voice Representatives',
    color: '#655e78',
    light: '#f0eef4'
  },
  default: {
    label: 'Other Departments',
    color: '#526477',
    light: '#edf1f5'
  }
};

const getCategoryStyle = (category) => {
  return CATEGORY_STYLES[String(category || '').toLowerCase()]
    || CATEGORY_STYLES.default;
};

const safeDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const formatDate = (value) => {
  const date = safeDate(value);
  return date ? format(date, 'MMMM d, yyyy') : 'Not available';
};

const getInitials = (name = '') => {
  return String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0].toUpperCase())
    .join('') || 'ZU';
};

const normalizePosition = (position) => {
  const assignment = position.assignment || null;

  const user =
    assignment?.user ||
    position.user ||
    position.member ||
    null;

  const legacyName =
    position.name ||
    position.fullName ||
    '';

  const member = user || legacyName
    ? {
        id: user?.id || position.userId || assignment?.userId || null,
        name: user?.fullName || user?.name || legacyName,
        profileImage: user?.profileImage || position.profileImage || null,
        phone:
          assignment?.customPhone ||
          user?.phone ||
          position.phone ||
          null,
        email:
          assignment?.customEmail ||
          user?.email ||
          position.email ||
          null,
        assignedAt: assignment?.assignedAt || position.assignedAt || null,
        assignmentId: assignment?.id || null
      }
    : null;

  const children = Array.isArray(position.children)
    ? position.children
    : [];

  return {
    id: position.id || `${position.title || position.role}-${position.sortOrder || 0}`,
    title: position.title || position.role || position.name || 'Untitled Position',
    category: position.category || 'other',
    level: position.level ?? null,
    description: position.description || '',
    parentId: position.parentId || null,
    sortOrder: position.sortOrder ?? 0,
    assignment,
    member,
    children: children
      .map(normalizePosition)
      .sort((a, b) => a.sortOrder - b.sortOrder)
  };
};

const getTreeFromResponse = (data) => {
  if (Array.isArray(data)) return data;

  return (
    data?.tree ||
    data?.positions ||
    data?.executives ||
    data?.data?.tree ||
    data?.data?.positions ||
    []
  );
};

const flattenTree = (nodes = []) => {
  return nodes.reduce((result, node) => {
    result.push(node);

    if (node.children?.length) {
      result.push(...flattenTree(node.children));
    }

    return result;
  }, []);
};

const normalizePhone = (phone) => {
  let number = String(phone || '').replace(/\D/g, '');

  if (number.startsWith('0')) {
    number = `254${number.substring(1)}`;
  }

  return number;
};

export default function ExecutivePage() {
  const navigate = useNavigate();

  const [positions, setPositions] = useState([]);
  const [executiveHistory, setExecutiveHistory] = useState([]);

  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [error, setError] = useState('');
  const [historyError, setHistoryError] = useState('');

  const [selectedMember, setSelectedMember] = useState(null);
  const [showFullImage, setShowFullImage] = useState(false);

  const [activeTab, setActiveTab] = useState('current');
  const [searchTerm, setSearchTerm] = useState('');

  const allPositions = useMemo(
    () => flattenTree(positions),
    [positions]
  );

  const occupiedPositions = useMemo(
    () => allPositions.filter(position => position.member),
    [allPositions]
  );

  const vacantPositions = useMemo(
    () => allPositions.filter(position => !position.member),
    [allPositions]
  );

  const departmentCount = useMemo(() => (
    new Set(
      allPositions.map(position =>
        String(position.category || 'other').toLowerCase()
      )
    ).size
  ), [allPositions]);

  const filteredPositions = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    if (!query) return positions;

    const filterNode = (node) => {
      const matches =
        node.title.toLowerCase().includes(query) ||
        node.member?.name?.toLowerCase().includes(query) ||
        node.category?.toLowerCase().includes(query);

      const filteredChildren = node.children
        .map(filterNode)
        .filter(Boolean);

      if (matches || filteredChildren.length) {
        return { ...node, children: filteredChildren };
      }

      return null;
    };

    return positions.map(filterNode).filter(Boolean);
  }, [positions, searchTerm]);

  const fetchExecutiveTeam = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      let response;

      try {
        response = await api.get('/api/executive/tree');
      } catch {
        response = await api.get('/api/executive/team');
      }

      const rawTree = getTreeFromResponse(response.data);

      if (!Array.isArray(rawTree)) {
        throw new Error('The executive structure returned an invalid response.');
      }

      setPositions(
        rawTree
          .map(normalizePosition)
          .sort((a, b) => a.sortOrder - b.sortOrder)
      );
    } catch (err) {
      console.error('Error fetching executive structure:', err);
      setError(
        err.response?.data?.message ||
        err.message ||
        'Unable to load the executive structure.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchExecutiveHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError('');

    try {
      const response = await api.get('/api/executive/history');

      const records =
        response.data?.history ||
        response.data?.data?.history ||
        [];

      setExecutiveHistory(Array.isArray(records) ? records : []);
    } catch (err) {
      console.error('Error fetching executive history:', err);
      setHistoryError(
        err.response?.data?.message ||
        'Unable to load leadership history.'
      );
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchExecutiveTeam();
  }, [fetchExecutiveTeam]);

  useEffect(() => {
    if (activeTab === 'history') {
      fetchExecutiveHistory();
    }
  }, [activeTab, fetchExecutiveHistory]);

  useEffect(() => {
    if (!selectedMember && !showFullImage) return;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (showFullImage) {
          setShowFullImage(false);
        } else {
          setSelectedMember(null);
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [selectedMember, showFullImage]);

  useEffect(() => {
    if (!selectedMember && !showFullImage) return;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [selectedMember, showFullImage]);

  const handleWhatsApp = (phone) => {
    const number = normalizePhone(phone);
    if (!number) return;

    window.open(
      `https://wa.me/${number}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const handleCall = (phone) => {
    if (phone) window.location.href = `tel:${phone}`;
  };

  const handleEmail = (email) => {
    if (email) window.location.href = `mailto:${email}`;
  };

  const openProfile = (position) => {
    if (!position.member) return;

    setSelectedMember({
      ...position.member,
      role: position.title,
      category: position.category,
      level: position.level,
      description: position.description,
      positionId: position.id,
      positionTitle: position.title,
      parentId: position.parentId,
      children: position.children
    });
  };

  const renderPosition = (position, depth = 0) => {
    const categoryStyle = getCategoryStyle(position.category);
    const member = position.member;
    const hasChildren = position.children?.length > 0;

    return (
      <div
        className={`org-position ${depth === 0 ? 'org-root' : ''}`}
        key={position.id}
      >
        <div
          className={`position-card ${member ? 'occupied' : 'vacant'}`}
          style={{
            '--position-color': categoryStyle.color,
            '--position-light': categoryStyle.light
          }}
          onClick={() => openProfile(position)}
          role={member ? 'button' : undefined}
          tabIndex={member ? 0 : undefined}
          onKeyDown={(event) => {
            if (member && (event.key === 'Enter' || event.key === ' ')) {
              event.preventDefault();
              openProfile(position);
            }
          }}
        >
          <div className="position-card-top">
            <span className="position-category">
              {categoryStyle.label}
            </span>

            {member ? (
              <span className="position-status active">
                <span className="status-dot" />
                Appointed
              </span>
            ) : (
              <span className="position-status vacant-status">
                Vacant
              </span>
            )}
          </div>

          <div className="position-person">
            <div className="position-avatar">
              {member?.profileImage ? (
                <img
                  src={member.profileImage}
                  alt={member.name}
                  loading="lazy"
                />
              ) : (
                <div className={`position-avatar-placeholder ${!member ? 'empty' : ''}`}>
                  {member ? getInitials(member.name) : <UserRound size={23} />}
                </div>
              )}
            </div>

            <div className="position-person-info">
              <h3>{position.title}</h3>

              <p className="position-person-name">
                {member?.name || 'Position currently unoccupied'}
              </p>

              {position.level !== null && (
                <span className="position-level">
                  Leadership level {position.level}
                </span>
              )}
            </div>
          </div>

          {position.description && (
            <p className="position-description">
              {position.description}
            </p>
          )}

          {member && (
            <div className="position-contact-actions">
              {member.phone && (
                <>
                  <button
                    type="button"
                    className="contact-action whatsapp"
                    title="WhatsApp"
                    aria-label={`WhatsApp ${member.name}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      handleWhatsApp(member.phone);
                    }}
                  >
                    <FaWhatsapp size={15} />
                  </button>

                  <button
                    type="button"
                    className="contact-action"
                    title="Call"
                    aria-label={`Call ${member.name}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      handleCall(member.phone);
                    }}
                  >
                    <Phone size={15} />
                  </button>
                </>
              )}

              {member.email && (
                <button
                  type="button"
                  className="contact-action"
                  title="Email"
                  aria-label={`Email ${member.name}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    handleEmail(member.email);
                  }}
                >
                  <Mail size={15} />
                </button>
              )}

              <span className="view-profile">
                View profile <ChevronRight size={14} />
              </span>
            </div>
          )}

          {!member && (
            <div className="vacant-description">
              <Shield size={14} />
              Awaiting appointment
            </div>
          )}
        </div>

        {hasChildren && (
          <div className="position-children">
            <div className="tree-connector-down" />

            <div className="position-children-grid">
              {position.children.map(child => (
                <div className="position-child-wrapper" key={child.id}>
                  <div className="tree-connector-up" />
                  {renderPosition(child, depth + 1)}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderHistoryCard = (record) => {
    const name = record.name || record.fullName || 'Former Leader';
    const role = record.role || record.positionTitle || 'Executive Position';
    const categoryStyle = getCategoryStyle(record.category);

    return (
      <article className="history-record" key={record.id}>
        <div className="history-record-avatar">
          {record.profileImage ? (
            <img src={record.profileImage} alt={name} loading="lazy" />
          ) : (
            <div className="history-initials">{getInitials(name)}</div>
          )}
        </div>

        <div className="history-record-content">
          <div className="history-record-heading">
            <h3>{name}</h3>

            <span
              className="history-category"
              style={{
                color: categoryStyle.color,
                background: categoryStyle.light
              }}
            >
              {categoryStyle.label}
            </span>
          </div>

          <p>{role}</p>

          <div className="history-record-dates">
            <span>
              <CalendarDays size={13} />
              Appointed: {formatDate(record.assignedAt)}
            </span>

            {record.removedAt && (
              <span>
                <Clock size={13} />
                Ended: {formatDate(record.removedAt)}
              </span>
            )}
          </div>
        </div>
      </article>
    );
  };

  if (loading) {
    return (
      <div className="executive-loading">
        <div className="loading-brand">
          <img src={logo} alt="ZUCA" />
        </div>
        <div className="loading-spinner" />
        <h2>Loading Executive Structure</h2>
        <p>Retrieving the official ZUCA leadership directory</p>
        <style>{styles}</style>
      </div>
    );
  }

  return (
    <div className="executive-page">

      {/* Compact institutional navigation */}
      <header className="executive-topbar">
        <div className="topbar-inner">
          <div className="institution-brand">
            <div className="brand-logo">
              <img src={logo} alt="ZUCA Logo" />
            </div>

            <div className="brand-copy">
              <strong>ZETECH UNIVERSITY</strong>
              <span>CATHOLIC ACTION</span>
            </div>
          </div>

          <div className="header-navigation">
            <button className="header-nav-button" onClick={() => navigate(-1)}>
              <ArrowLeft size={16} />
              <span>Back</span>
            </button>

            <button
              className="header-nav-button dashboard"
              onClick={() => navigate('/dashboard')}
            >
              <Home size={16} />
              <span>Dashboard</span>
            </button>
          </div>
        </div>
      </header>

      <main className="executive-main">

        {/* Page title */}
        <section className="directory-introduction">
          <div className="introduction-copy">
            <div className="section-eyebrow">
              <span />
              ZUCA GOVERNANCE
            </div>

            <h1>Executive Leadership</h1>

            <p>
              Explore the organisational hierarchy and connect with
              the individuals serving across Zetech University Catholic Action.
            </p>
          </div>

          <button
            className="refresh-button"
            onClick={fetchExecutiveTeam}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Refresh directory
          </button>
        </section>

        {/* Overview statistics */}
        <section className="overview-statistics">
          <div className="overview-stat">
            <div className="overview-stat-icon">
              <Users size={18} />
            </div>
            <div>
              <strong>{occupiedPositions.length}</strong>
              <span>Appointed leaders</span>
            </div>
          </div>

          <div className="overview-stat">
            <div className="overview-stat-icon">
              <Briefcase size={18} />
            </div>
            <div>
              <strong>{allPositions.length}</strong>
              <span>Executive offices</span>
            </div>
          </div>

          <div className="overview-stat">
            <div className="overview-stat-icon">
              <Building2 size={18} />
            </div>
            <div>
              <strong>{departmentCount}</strong>
              <span>Departments</span>
            </div>
          </div>

          <div className="overview-stat">
            <div className="overview-stat-icon vacant-icon">
              <Shield size={18} />
            </div>
            <div>
              <strong>{vacantPositions.length}</strong>
              <span>Vacant positions</span>
            </div>
          </div>
        </section>

        {/* Tabs */}
        <div className="directory-tabs">
          <button
            className={`directory-tab ${activeTab === 'current' ? 'active' : ''}`}
            onClick={() => setActiveTab('current')}
          >
            <Network size={17} />
            <span>Current Leadership</span>
            <span className="tab-count">{occupiedPositions.length}</span>
          </button>

          <button
            className={`directory-tab ${activeTab === 'history' ? 'active' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            <History size={17} />
            <span>Leadership History</span>
          </button>
        </div>

        {activeTab === 'current' && (
          <>
            {error ? (
              <div className="directory-message error-message">
                <AlertCircle size={25} />
                <h3>Unable to load the leadership directory</h3>
                <p>{error}</p>
                <button onClick={fetchExecutiveTeam}>
                  <RefreshCw size={15} />
                  Try again
                </button>
              </div>
            ) : positions.length === 0 ? (
              <div className="directory-message">
                <Network size={38} />
                <h3>No executive positions available</h3>
                <p>
                  The organisational structure has not been configured yet.
                </p>
              </div>
            ) : (
              <>
                <section className="structure-toolbar">
                  <div className="structure-toolbar-info">
                    <div className="structure-toolbar-icon">
                      <GitBranch size={19} />
                    </div>

                    <div>
                      <strong>Leadership hierarchy</strong>
                      <span>All positions and reporting relationships</span>
                    </div>
                  </div>

                  <div className="structure-search">
                    <Search size={17} />
                    <input
                      type="search"
                      placeholder="Search leaders or positions..."
                      value={searchTerm}
                      onChange={(event) => setSearchTerm(event.target.value)}
                    />

                    {searchTerm && (
                      <button
                        onClick={() => setSearchTerm('')}
                        aria-label="Clear search"
                      >
                        <X size={15} />
                      </button>
                    )}
                  </div>
                </section>

                <div className="structure-summary">
                  <div className="summary-item">
                    <span className="summary-indicator appointed" />
                    Appointed: <strong>{occupiedPositions.length}</strong>
                  </div>

                  <div className="summary-item">
                    <span className="summary-indicator vacant-indicator" />
                    Vacant: <strong>{vacantPositions.length}</strong>
                  </div>

                  <div className="summary-item">
                    <Layers3 size={14} />
                    Total offices: <strong>{allPositions.length}</strong>
                  </div>
                </div>

                <section className="organisation-canvas">
                  <div className="organisation-canvas-heading">
                    <div>
                      <span>OFFICIAL LEADERSHIP HIERARCHY</span>
                      <h2>Executive Organisation Chart</h2>
                    </div>

                    <div className="chart-reference">
                      <Shield size={16} />
                      ZUCA Executive Council
                    </div>
                  </div>

                  <div className="organisation-tree">
                    {filteredPositions.length > 0 ? (
                      <div className="organisation-roots">
                        {filteredPositions.map(position =>
                          renderPosition(position)
                        )}
                      </div>
                    ) : (
                      <div className="no-search-results">
                        <Search size={30} />
                        <h3>No matching positions found</h3>
                        <p>Try a different name, office or department.</p>
                      </div>
                    )}
                  </div>

                  <div className="chart-footer">
                    <div className="chart-footer-brand">
                      <img src={logo} alt="ZUCA" />
                      <div>
                        <strong>Zetech University Catholic Action</strong>
                        <span>Official Executive Structure</span>
                      </div>
                    </div>

                    <span>{allPositions.length} registered offices</span>
                  </div>
                </section>

                <section className="department-legend">
                  <div className="legend-heading">
                    <Building2 size={17} />
                    <strong>Department classification</strong>
                  </div>

                  <div className="legend-list">
                    {[...new Set(
                      allPositions.map(position =>
                        String(position.category || 'other').toLowerCase()
                      )
                    )].map(category => {
                      const style = getCategoryStyle(category);

                      return (
                        <div className="legend-entry" key={category}>
                          <span
                            className="legend-marker"
                            style={{ background: style.color }}
                          />
                          {style.label}
                        </div>
                      );
                    })}
                  </div>
                </section>
              </>
            )}
          </>
        )}

        {activeTab === 'history' && (
          <section className="history-section">
            <div className="history-section-heading">
              <div>
                <div className="section-eyebrow">
                  <span />
                  INSTITUTIONAL RECORDS
                </div>

                <h2>Leadership History</h2>

                <p>
                  A record of individuals who have previously served
                  in executive positions within ZUCA.
                </p>
              </div>

              <div className="history-total">
                <History size={19} />
                <strong>{executiveHistory.length}</strong>
                <span>Records</span>
              </div>
            </div>

            {historyLoading ? (
              <div className="history-state">
                <div className="loading-spinner-small" />
                <p>Retrieving leadership records...</p>
              </div>
            ) : historyError ? (
              <div className="directory-message error-message">
                <AlertCircle size={25} />
                <h3>Unable to retrieve history</h3>
                <p>{historyError}</p>
                <button onClick={fetchExecutiveHistory}>
                  <RefreshCw size={15} />
                  Try again
                </button>
              </div>
            ) : executiveHistory.length === 0 ? (
              <div className="history-state">
                <History size={40} strokeWidth={1.4} />
                <h3>No historical records available</h3>
                <p>Previous executive appointments will appear here.</p>
              </div>
            ) : (
              <div className="history-records">
                {executiveHistory.map(renderHistoryCard)}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Leader profile - rendered above the application side rail */}
      {selectedMember && createPortal(
        <div
          className="profile-overlay"
          onClick={() => setSelectedMember(null)}
          role="presentation"
        >
          <div
            className="leader-profile"
            role="dialog"
            aria-modal="true"
            aria-labelledby="leader-profile-name"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="profile-close"
              onClick={() => setSelectedMember(null)}
              aria-label="Close profile"
            >
              <X size={20} />
            </button>

            <div className="profile-cover">
              <div className="profile-cover-brand">
                <img src={logo} alt="ZUCA" />
                <span>OFFICIAL EXECUTIVE PROFILE</span>
              </div>

              <div className="profile-identity">
                <div
                  className="profile-photo"
                  onClick={() => {
                    if (selectedMember.profileImage) setShowFullImage(true);
                  }}
                  role={selectedMember.profileImage ? 'button' : undefined}
                  tabIndex={selectedMember.profileImage ? 0 : undefined}
                  onKeyDown={(event) => {
                    if (
                      selectedMember.profileImage &&
                      (event.key === 'Enter' || event.key === ' ')
                    ) {
                      event.preventDefault();
                      setShowFullImage(true);
                    }
                  }}
                >
                  {selectedMember.profileImage ? (
                    <img
                      src={selectedMember.profileImage}
                      alt={selectedMember.name}
                    />
                  ) : (
                    <div className="profile-photo-placeholder">
                      {getInitials(selectedMember.name)}
                    </div>
                  )}

                  {selectedMember.profileImage && (
                    <span className="profile-photo-zoom">
                      <ZoomIn size={16} />
                    </span>
                  )}
                </div>

                <div className="profile-name-block">
                  <span className="profile-role-label">
                    {getCategoryStyle(selectedMember.category).label}
                  </span>

                  <h2 id="leader-profile-name">{selectedMember.name}</h2>
                  <p>{selectedMember.role}</p>

                  <div className="profile-active-label">
                    <span />
                    Currently serving
                  </div>
                </div>
              </div>
            </div>

            <div className="profile-content">
              <section className="profile-information">
                <div className="profile-section-heading">
                  <div className="profile-section-icon">
                    <UserRound size={17} />
                  </div>

                  <div>
                    <h3>Executive information</h3>
                    <p>Official appointment details</p>
                  </div>
                </div>

                <div className="profile-information-grid">
                  <div className="profile-information-item">
                    <span>Official position</span>
                    <strong>{selectedMember.role}</strong>
                  </div>

                  <div className="profile-information-item">
                    <span>Department</span>
                    <strong>{getCategoryStyle(selectedMember.category).label}</strong>
                  </div>

                  <div className="profile-information-item">
                    <span>Leadership level</span>
                    <strong>
                      {selectedMember.level !== null &&
                      selectedMember.level !== undefined
                        ? `Level ${selectedMember.level}`
                        : 'Not specified'}
                    </strong>
                  </div>

                  <div className="profile-information-item">
                    <span>Appointment status</span>
                    <strong className="profile-status">
                      <CheckCircle size={14} />
                      Active
                    </strong>
                  </div>

                  <div className="profile-information-item">
                    <span>Appointment date</span>
                    <strong>{formatDate(selectedMember.assignedAt)}</strong>
                  </div>

                  <div className="profile-information-item">
                    <span>Time in office</span>
                    <strong>
                      {safeDate(selectedMember.assignedAt)
                        ? formatDistance(
                            safeDate(selectedMember.assignedAt),
                            new Date(),
                            { addSuffix: false }
                          )
                        : 'Not available'}
                    </strong>
                  </div>
                </div>

                {selectedMember.description && (
                  <div className="profile-description">
                    <span>Position description</span>
                    <p>{selectedMember.description}</p>
                  </div>
                )}
              </section>

              <section className="profile-information">
                <div className="profile-section-heading">
                  <div className="profile-section-icon">
                    <PhoneCall size={17} />
                  </div>

                  <div>
                    <h3>Contact information</h3>
                    <p>Official communication channels</p>
                  </div>
                </div>

                <div className="profile-contact-list">
                  {selectedMember.phone && (
                    <div className="profile-contact-item">
                      <div className="profile-contact-icon">
                        <Phone size={18} />
                      </div>

                      <div className="profile-contact-detail">
                        <span>Phone number</span>
                        <strong>{selectedMember.phone}</strong>
                      </div>

                      <div className="profile-contact-buttons">
                        <button onClick={() => handleCall(selectedMember.phone)}>
                          <Phone size={15} />
                          Call
                        </button>

                        <button
                          className="whatsapp-profile-button"
                          onClick={() => handleWhatsApp(selectedMember.phone)}
                        >
                          <FaWhatsapp size={15} />
                          WhatsApp
                        </button>
                      </div>
                    </div>
                  )}

                  {selectedMember.email && (
                    <div className="profile-contact-item">
                      <div className="profile-contact-icon">
                        <Mail size={18} />
                      </div>

                      <div className="profile-contact-detail">
                        <span>Email address</span>
                        <strong>{selectedMember.email}</strong>
                      </div>

                      <button
                        className="email-profile-button"
                        onClick={() => handleEmail(selectedMember.email)}
                      >
                        <Mail size={15} />
                        Email
                      </button>
                    </div>
                  )}

                  {!selectedMember.phone && !selectedMember.email && (
                    <div className="profile-no-contact">
                      <Info size={18} />
                      No contact information has been provided for this leader.
                    </div>
                  )}
                </div>
              </section>

              <section className="profile-information">
                <div className="profile-section-heading">
                  <div className="profile-section-icon">
                    <GitBranch size={17} />
                  </div>

                  <div>
                    <h3>Organisational role</h3>
                    <p>Position within the leadership structure</p>
                  </div>
                </div>

                <div className="reporting-position">
                  <div className="reporting-position-icon">
                    <Briefcase size={18} />
                  </div>

                  <div>
                    <span>Current office</span>
                    <strong>{selectedMember.role}</strong>
                  </div>

                  <CheckCircle size={17} className="reporting-check" />
                </div>

                {selectedMember.children?.length > 0 && (
                  <div className="profile-subordinates">
                    <span>Positions under this office</span>

                    {selectedMember.children.map(child => (
                      <div key={child.id} className="subordinate-item">
                        <GitBranch size={14} />
                        {child.title}
                        {!child.member && (
                          <span className="subordinate-vacant">Vacant</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="profile-quick-actions">
                <h3>Contact this leader</h3>

                <div className="profile-quick-action-buttons">
                  {selectedMember.phone && (
                    <button
                      className="profile-quick-call"
                      onClick={() => handleCall(selectedMember.phone)}
                    >
                      <Phone size={17} />
                      Call leader
                    </button>
                  )}

                  {selectedMember.phone && (
                    <button
                      className="profile-quick-whatsapp"
                      onClick={() => handleWhatsApp(selectedMember.phone)}
                    >
                      <FaWhatsapp size={18} />
                      WhatsApp
                    </button>
                  )}

                  {selectedMember.email && (
                    <button
                      className="profile-quick-email"
                      onClick={() => handleEmail(selectedMember.email)}
                    >
                      <Mail size={17} />
                      Send email
                    </button>
                  )}
                </div>
              </section>

              <div className="profile-footer">
                <img src={logo} alt="ZUCA" />
                <div>
                  <strong>Zetech University Catholic Action</strong>
                  <span>Official Executive Leadership Directory</span>
                </div>
              </div>
            </div>
                  </div>
        </div>,
        document.body
      )}

      {/* Full-size leader photograph - rendered above the profile and side rail */}
      {showFullImage && selectedMember?.profileImage && createPortal(
        <div
          className="image-viewer-overlay"
          onClick={() => setShowFullImage(false)}
          role="presentation"
        >
          <button
            className="image-viewer-close"
            onClick={() => setShowFullImage(false)}
            aria-label="Close image"
          >
            <X size={24} />
          </button>

          <div
            className="image-viewer-content"
            onClick={(event) => event.stopPropagation()}
          >
            <img
              src={selectedMember.profileImage}
              alt={selectedMember.name}
            />

            <div>
              <strong>{selectedMember.name}</strong>
              <span>{selectedMember.role}</span>
            </div>
          </div>
        </div>,
        document.body
      )}

      <footer className="executive-footer">
        <div className="footer-brand">
          <img src={logo} alt="ZUCA" />
          <div>
            <strong>ZETECH UNIVERSITY CATHOLIC ACTION</strong>
            <span>Leadership • Service • Community</span>
          </div>
        </div>

        <span>
          © {new Date().getFullYear()} ZUCA Portal. All rights reserved.
        </span>
      </footer>

      <style>{styles}</style>
    </div>
  );
}

const styles = `
  .executive-page,
  .executive-loading {
    --navy: #142f50;
    --deep: #0e223b;
    --blue: #254e78;
    --text: #263d55;
    --muted: #7a8999;
    --border: #e2e8ef;
    --surface: #ffffff;
    --page: #f4f6f9;

    font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI",
      Roboto, sans-serif;
    color: var(--text);
  }

  .executive-page *,
  .executive-loading * {
    box-sizing: border-box;
  }

  .executive-page {
    min-height: 100vh;
    background: var(--page);
    overflow-x: clip;
  }

  .executive-page button,
  .executive-loading button {
    font-family: inherit;
  }

  button:focus-visible,
  input:focus-visible,
  [role="button"]:focus-visible {
    outline: 3px solid rgba(45, 85, 125, .25);
    outline-offset: 3px;
  }

  /* Compact institutional header */

  .executive-topbar {
    background: #fff;
    border-bottom: 1px solid #e2e8ef;
    position: relative;
    z-index: 2;
  }

  .topbar-inner {
    width: 100%;
    max-width: 1580px;
    min-height: 76px;
    padding: 10px 5.5%;
    margin: 0 auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
  }

  .institution-brand {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .brand-logo {
    width: 43px;
    height: 49px;
    padding: 3px;
    background: #fff;
    border: 1px solid #e7ebf0;
    border-radius: 5px;
    flex-shrink: 0;
  }

  .brand-logo img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .brand-copy {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .brand-copy strong {
    font-size: 12px;
    letter-spacing: 1px;
    color: #1b3856;
    font-weight: 800;
  }

  .brand-copy span {
    color: #7d8da0;
    font-size: 9px;
    letter-spacing: 2px;
    font-weight: 650;
  }

  .header-navigation {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .header-nav-button {
    border: 1px solid #dce4ec;
    color: #405a74;
    background: #fff;
    border-radius: 5px;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 9px 13px;
    font-size: 11px;
    font-weight: 650;
    cursor: pointer;
    transition: background .2s, border-color .2s;
  }

  .header-nav-button:hover {
    background: #f3f6f9;
    border-color: #b9c8d6;
  }

  .header-nav-button.dashboard {
    color: #fff;
    background: var(--navy);
    border-color: var(--navy);
  }

  .header-nav-button.dashboard:hover {
    background: #244d75;
  }

  /* Main content */

  .executive-main {
    width: 100%;
    max-width: 1580px;
    margin: 0 auto;
    padding: 35px 5.5% 60px;
    min-width: 0;
  }

  .directory-introduction {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 20px;
    margin-bottom: 24px;
  }

  .introduction-copy {
    min-width: 0;
  }

  .section-eyebrow {
    display: flex;
    align-items: center;
    gap: 8px;
    color: #738397;
    font-size: 9px;
    font-weight: 800;
    letter-spacing: 1.8px;
    margin-bottom: 9px;
  }

  .section-eyebrow > span {
    width: 18px;
    height: 2px;
    background: #526d89;
  }

  .directory-introduction h1,
  .history-section-heading h2 {
    font-family: Georgia, "Times New Roman", serif;
    color: #172f4b;
    font-weight: 600;
    font-size: clamp(25px, 3vw, 31px);
    margin: 0 0 8px;
  }

  .directory-introduction p,
  .history-section-heading p {
    font-size: 12px;
    color: #778598;
    line-height: 1.7;
    margin: 0;
    max-width: 650px;
  }

  .refresh-button {
    flex-shrink: 0;
    border: 1px solid #d8e0e9;
    background: #fff;
    color: #334d69;
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 10px 14px;
    border-radius: 5px;
    font-size: 11px;
    font-weight: 650;
    cursor: pointer;
    white-space: nowrap;
    transition: .2s;
  }

  .refresh-button:hover {
    border-color: #9caec1;
    background: #f8fafc;
  }

  .refresh-button:disabled {
    opacity: .6;
    cursor: wait;
  }

  /* Overview statistics */

  .overview-statistics {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    background: #fff;
    border: 1px solid var(--border);
    border-radius: 6px;
    margin-bottom: 27px;
  }

  .overview-stat {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
    padding: 16px 19px;
  }

  .overview-stat + .overview-stat {
    border-left: 1px solid #e9edf1;
  }

  .overview-stat-icon {
    width: 38px;
    height: 38px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #365b7e;
    background: #edf2f7;
    border-radius: 5px;
  }

  .overview-stat-icon.vacant-icon {
    color: #8a7555;
    background: #f5f1e9;
  }

  .overview-stat > div:last-child {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .overview-stat strong {
    color: #243e59;
    font-size: 19px;
    line-height: 1;
  }

  .overview-stat span {
    color: #8794a2;
    font-size: 10px;
    overflow-wrap: anywhere;
  }

  /* Tabs */

  .directory-tabs {
    display: flex;
    align-items: center;
    gap: 26px;
    border-bottom: 1px solid #dfe5ec;
    margin-bottom: 23px;
  }

  .directory-tab {
    display: flex;
    align-items: center;
    gap: 9px;
    background: transparent;
    border: 0;
    border-bottom: 2px solid transparent;
    padding: 13px 3px;
    margin-bottom: -1px;
    color: #7b8999;
    font-size: 12px;
    font-weight: 650;
    cursor: pointer;
    white-space: nowrap;
    transition: .2s;
  }

  .directory-tab:hover {
    color: #24466b;
  }

  .directory-tab.active {
    color: #183c62;
    border-bottom-color: #244e77;
  }

  .tab-count {
    min-width: 21px;
    height: 21px;
    display: inline-flex;
    justify-content: center;
    align-items: center;
    background: #eaf0f6;
    color: #385674;
    border-radius: 3px;
    font-size: 10px;
  }

  /* Search toolbar */

  .structure-toolbar {
    background: #fff;
    border: 1px solid #e1e7ee;
    border-radius: 7px;
    min-height: 72px;
    padding: 13px 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
    margin-bottom: 13px;
  }

  .structure-toolbar-info {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .structure-toolbar-icon {
    width: 39px;
    height: 39px;
    flex-shrink: 0;
    background: #edf2f7;
    color: #284d71;
    border-radius: 5px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .structure-toolbar-info > div:last-child {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }

  .structure-toolbar-info strong {
    font-size: 12px;
    color: #263e58;
  }

  .structure-toolbar-info span {
    color: #8a97a6;
    font-size: 10px;
  }

  .structure-search {
    display: flex;
    align-items: center;
    gap: 9px;
    width: min(100%, 310px);
    min-width: 0;
    border: 1px solid #e0e6ed;
    border-radius: 5px;
    padding: 0 11px;
    height: 39px;
    color: #8a97a6;
    background: #fbfcfd;
  }

  .structure-search:focus-within {
    border-color: #7690aa;
    box-shadow: 0 0 0 3px rgba(44,79,113,.08);
  }

  .structure-search input {
    flex: 1;
    min-width: 0;
    outline: 0;
    border: 0;
    background: transparent;
    color: #263e58;
    font-size: 11px;
  }

  .structure-search input::placeholder {
    color: #a1acb9;
  }

  .structure-search button {
    display: flex;
    border: 0;
    background: transparent;
    color: #8492a2;
    cursor: pointer;
  }

  .structure-summary {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 20px;
    margin: 15px 2px 18px;
  }

  .summary-item {
    display: flex;
    align-items: center;
    gap: 6px;
    color: #778699;
    font-size: 10px;
  }

  .summary-item strong {
    color: #354b63;
    font-weight: 750;
  }

  .summary-indicator {
    width: 7px;
    height: 7px;
    border-radius: 50%;
  }

  .summary-indicator.appointed {
    background: #527c6b;
  }

  .summary-indicator.vacant-indicator {
    background: #c4a66e;
  }

  /* Organisation chart */

  .organisation-canvas {
    background: #fff;
    border: 1px solid #e0e6ed;
    border-radius: 8px;
    overflow: hidden;
    box-shadow: 0 3px 13px rgba(20,45,70,.035);
    min-width: 0;
  }

  .organisation-canvas-heading {
    min-height: 78px;
    padding: 17px 22px;
    border-bottom: 1px solid #e7ebf0;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 15px;
  }

  .organisation-canvas-heading > div:first-child > span {
    font-size: 9px;
    letter-spacing: 1.7px;
    color: #8291a2;
    font-weight: 800;
  }

  .organisation-canvas-heading h2 {
    color: #1e3c5b;
    font-size: 17px;
    margin: 7px 0 0;
    font-weight: 700;
  }

  .chart-reference {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 9px 12px;
    border: 1px solid #e0e7ee;
    border-radius: 4px;
    color: #5b7086;
    font-size: 10px;
    font-weight: 650;
    white-space: nowrap;
  }

  /*
    Responsive tree:
    - No max-content sizing.
    - No fixed-width root container.
    - Branches use a fluid grid.
    - Nested levels inherit the available width.
  */

  .organisation-tree {
    width: 100%;
    min-width: 0;
    padding: 35px 22px 42px;
    background-color: #fff;
    background-image: radial-gradient(#e8edf2 .8px, transparent .8px);
    background-size: 20px 20px;
  }

  .organisation-roots {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    width: 100%;
    min-width: 0;
    gap: 38px;
  }

  .org-position {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
    min-width: 0;
    position: relative;
  }

  .position-card {
    position: relative;
    width: 100%;
    max-width: 350px;
    min-width: 0;
    min-height: 150px;
    background: #fff;
    border: 1px solid #dfe6ed;
    border-top: 3px solid var(--position-color, #526477);
    border-radius: 5px;
    padding: 12px;
    box-shadow: 0 3px 10px rgba(24,49,75,.055);
    transition: border-color .2s, box-shadow .2s, transform .2s;
    cursor: default;
  }

  .position-card.occupied {
    cursor: pointer;
  }

  .position-card.occupied:hover {
    transform: translateY(-2px);
    border-color: #aebdcb;
    box-shadow: 0 8px 19px rgba(24,49,75,.10);
  }

  .position-card.occupied:focus-visible {
    outline: 3px solid rgba(47,85,123,.25);
    outline-offset: 3px;
  }

  .position-card.vacant {
    border-style: dashed;
    border-top-style: solid;
    background: #fafbfc;
  }

  .position-card-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 6px;
    margin-bottom: 12px;
    min-width: 0;
  }

  .position-category {
    color: var(--position-color);
    font-size: 8px;
    text-transform: uppercase;
    letter-spacing: .65px;
    font-weight: 800;
    overflow-wrap: anywhere;
  }

  .position-status {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 8px;
    font-weight: 700;
    white-space: nowrap;
    flex-shrink: 0;
  }

  .position-status.active {
    color: #4f7564;
  }

  .status-dot {
    width: 6px;
    height: 6px;
    background: #608674;
    border-radius: 50%;
  }

  .vacant-status {
    color: #9a8054;
    background: #f6f0e4;
    border-radius: 3px;
    padding: 4px 6px;
  }

  .position-person {
    display: flex;
    align-items: center;
    gap: 11px;
    min-width: 0;
  }

  .position-avatar {
    width: 49px;
    height: 49px;
    flex-shrink: 0;
  }

  .position-avatar img,
  .position-avatar-placeholder {
    width: 100%;
    height: 100%;
    border-radius: 4px;
    object-fit: cover;
  }

  .position-avatar-placeholder {
    background: var(--position-light, #edf1f5);
    color: var(--position-color, #526477);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 15px;
    font-weight: 750;
  }

  .position-avatar-placeholder.empty {
    background: #f1f3f6;
    color: #a5afb9;
  }

  .position-person-info {
    min-width: 0;
    flex: 1;
  }

  .position-person-info h3 {
    color: #2c4158;
    font-size: 12px;
    line-height: 1.4;
    font-weight: 750;
    margin: 0 0 5px;
    overflow-wrap: anywhere;
  }

  .position-person-name {
    color: #52667c;
    font-size: 10px;
    line-height: 1.5;
    margin: 0;
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  .position-level {
    display: inline-block;
    margin-top: 5px;
    font-size: 8px;
    color: #94a0ad;
  }

  .position-description {
    font-size: 9px;
    line-height: 1.55;
    color: #8290a0;
    border-top: 1px solid #edf0f3;
    padding-top: 9px;
    margin: 10px 0 0;
    overflow-wrap: anywhere;
  }

  .position-contact-actions {
    display: flex;
    align-items: center;
    gap: 6px;
    border-top: 1px solid #edf0f3;
    margin-top: 11px;
    padding-top: 9px;
    min-width: 0;
  }

  .contact-action {
    width: 29px;
    height: 29px;
    flex-shrink: 0;
    border: 1px solid #e3e8ee;
    background: #fff;
    color: #587087;
    border-radius: 4px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: .2s;
  }

  .contact-action:hover {
    background: #edf2f7;
    color: #173f68;
  }

  .contact-action.whatsapp {
    color: #547b69;
  }

  .contact-action.whatsapp:hover {
    background: #edf4ef;
    color: #3f6c55;
  }

  .view-profile {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 2px;
    color: #667c92;
    font-size: 8px;
    font-weight: 700;
    white-space: nowrap;
  }

  .vacant-description {
    border-top: 1px solid #edf0f3;
    padding-top: 9px;
    margin-top: 12px;
    color: #9b8868;
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 9px;
  }

  /* Branch relationships */

  .position-children {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
    min-width: 0;
  }

  .tree-connector-down {
    width: 1px;
    height: 26px;
    background: #aab8c6;
    flex-shrink: 0;
  }

  .position-children-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(230px, 100%), 1fr));
    align-items: start;
    justify-items: center;
    width: 100%;
    min-width: 0;
    gap: 28px 18px;
    position: relative;
    padding-top: 22px;
  }

  .position-children-grid::before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 1px;
    background: #aab8c6;
  }

  .position-child-wrapper {
    display: flex;
    flex-direction: column;
    align-items: center;
    position: relative;
    width: 100%;
    min-width: 0;
  }

  .tree-connector-up {
    width: 1px;
    height: 22px;
    background: #aab8c6;
    position: absolute;
    top: -22px;
  }

  /* Chart footer */

  .chart-footer {
    min-height: 65px;
    border-top: 1px solid #e6ebf0;
    padding: 12px 20px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    background: #fbfcfd;
  }

  .chart-footer-brand {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .chart-footer-brand img {
    width: 28px;
    height: 33px;
    object-fit: contain;
    flex-shrink: 0;
  }

  .chart-footer-brand div {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }

  .chart-footer-brand strong {
    color: #3b5067;
    font-size: 10px;
  }

  .chart-footer-brand span,
  .chart-footer > span {
    color: #8b98a6;
    font-size: 9px;
  }

  .no-search-results {
    padding: 45px 15px;
    text-align: center;
    color: #8090a0;
  }

  .no-search-results h3 {
    font-size: 14px;
    color: #3e536a;
    margin: 13px 0 5px;
  }

  .no-search-results p {
    font-size: 11px;
  }

  /* Department legend */

  .department-legend {
    margin-top: 18px;
    background: #fff;
    border: 1px solid #e1e7ed;
    padding: 16px 19px;
    border-radius: 6px;
  }

  .legend-heading {
    display: flex;
    align-items: center;
    gap: 9px;
    color: #455c73;
    font-size: 11px;
    margin-bottom: 14px;
  }

  .legend-list {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 24px;
  }

  .legend-entry {
    display: flex;
    align-items: center;
    gap: 8px;
    color: #718093;
    font-size: 10px;
  }

  .legend-marker {
    width: 8px;
    height: 8px;
    border-radius: 2px;
    flex-shrink: 0;
  }

  /* History */

  .history-section {
    max-width: 1050px;
    margin: 0 auto;
  }

  .history-section-heading {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 20px;
    margin: 28px 0 23px;
  }

  .history-total {
    min-width: 100px;
    padding: 12px;
    border: 1px solid #e1e7ed;
    border-radius: 5px;
    display: flex;
    align-items: center;
    gap: 7px;
    background: #fff;
    color: #526d87;
  }

  .history-total strong {
    font-size: 18px;
    color: #294763;
  }

  .history-total span {
    font-size: 9px;
    color: #8290a0;
  }

  .history-records {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  .history-record {
    background: #fff;
    border: 1px solid #e2e8ef;
    border-radius: 6px;
    display: flex;
    align-items: flex-start;
    gap: 14px;
    padding: 16px;
    min-width: 0;
    transition: .2s;
  }

  .history-record:hover {
    border-color: #c4d0dc;
    box-shadow: 0 4px 13px rgba(20,45,70,.05);
  }

  .history-record-avatar {
    width: 50px;
    height: 50px;
    flex-shrink: 0;
  }

  .history-record-avatar img,
  .history-initials {
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 5px;
  }

  .history-initials {
    display: flex;
    align-items: center;
    justify-content: center;
    color: #385674;
    background: #eaf0f6;
    font-weight: 750;
    font-size: 17px;
  }

  .history-record-content {
    flex: 1;
    min-width: 0;
  }

  .history-record-heading {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 9px;
    flex-wrap: wrap;
  }

  .history-record-heading h3 {
    font-size: 12px;
    color: #2d435b;
    margin: 0;
    overflow-wrap: anywhere;
  }

  .history-record-content > p {
    font-size: 11px;
    color: #718195;
    margin: 6px 0 9px;
    overflow-wrap: anywhere;
  }

  .history-category {
    padding: 5px 8px;
    border-radius: 3px;
    font-size: 8px;
    font-weight: 750;
  }

  .history-record-dates {
    display: flex;
    flex-wrap: wrap;
    gap: 9px 13px;
  }

  .history-record-dates span {
    display: flex;
    align-items: center;
    gap: 5px;
    color: #8a97a5;
    font-size: 9px;
  }

  .history-state {
    background: #fff;
    border: 1px solid #e2e8ef;
    padding: 65px 20px;
    text-align: center;
    color: #8290a0;
    border-radius: 6px;
  }

  .history-state h3 {
    color: #3d536b;
    font-size: 14px;
    margin: 14px 0 6px;
  }

  .history-state p {
    font-size: 11px;
  }

  /* General states */

  .directory-message {
    background: #fff;
    border: 1px solid #e1e7ed;
    border-radius: 7px;
    text-align: center;
    padding: 55px 20px;
    color: #8593a2;
  }

  .directory-message h3 {
    color: #3b5068;
    font-size: 15px;
    margin: 15px 0 7px;
  }

  .directory-message p {
    font-size: 11px;
    line-height: 1.7;
    overflow-wrap: anywhere;
  }

  .directory-message button {
    margin-top: 18px;
    background: #193e63;
    color: #fff;
    border: 0;
    border-radius: 4px;
    padding: 10px 15px;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 11px;
    font-weight: 650;
    cursor: pointer;
  }

  .error-message {
    border-color: #eadbda;
    color: #a16e6a;
  }

  .error-message h3 {
    color: #80514e;
  }

  /* Profile modal */

  .profile-overlay {
    position: fixed;
    inset: 0;
    z-index: 2147483000;
    isolation: isolate;
    width: 100vw;
    height: 100dvh;
    background: rgba(8,20,34,.76);
    backdrop-filter: blur(5px);
    -webkit-backdrop-filter: blur(5px);
    display: flex;
    justify-content: center;
    align-items: center;
    padding: 20px;
    overflow-y: auto;
    animation: profileFade .2s ease;
  }
    background: rgba(8,20,34,.76);
    backdrop-filter: blur(5px);
    display: flex;
    justify-content: center;
    align-items: center;
    padding: 20px;
    animation: profileFade .2s ease;
  }

  @keyframes profileFade {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  .leader-profile {
    width: 100%;
    max-width: 680px;
    max-height: 92vh;
    overflow-y: auto;
    overscroll-behavior: contain;
    position: relative;
    background: #f6f8fa;
    border-radius: 7px;
    box-shadow: 0 24px 80px rgba(0,0,0,.3);
    animation: profileSlide .25s ease;
  }

  @keyframes profileSlide {
    from {
      opacity: 0;
      transform: translateY(15px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  .profile-close {
    position: absolute;
    right: 17px;
    top: 16px;
    z-index: 4;
    width: 35px;
    height: 35px;
    border: 1px solid rgba(255,255,255,.25);
    background: rgba(255,255,255,.12);
    color: #fff;
    border-radius: 4px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }

  .profile-close:hover {
    background: rgba(255,255,255,.23);
  }

  .profile-cover {
    min-height: 245px;
    background: linear-gradient(115deg, #112a45, #234a70);
    padding: 19px 30px 27px;
    color: #fff;
    position: relative;
    overflow: hidden;
  }

  .profile-cover::after {
    content: "";
    position: absolute;
    width: 230px;
    height: 230px;
    border: 1px solid rgba(255,255,255,.08);
    border-radius: 50%;
    right: -70px;
    bottom: -120px;
  }

  .profile-cover-brand {
    display: flex;
    align-items: center;
    gap: 9px;
    color: #c4d2df;
    font-size: 9px;
    letter-spacing: 1.4px;
    font-weight: 750;
  }

  .profile-cover-brand img {
    width: 28px;
    height: 32px;
    object-fit: contain;
    background: white;
    border-radius: 3px;
    padding: 2px;
  }

  .profile-identity {
    display: flex;
    align-items: center;
    gap: 19px;
    margin-top: 26px;
    position: relative;
    z-index: 2;
    min-width: 0;
  }

  .profile-photo {
    width: 100px;
    height: 100px;
    flex-shrink: 0;
    position: relative;
    cursor: pointer;
  }

  .profile-photo img,
  .profile-photo-placeholder {
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 5px;
    border: 3px solid rgba(255,255,255,.65);
  }

  .profile-photo-placeholder {
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    background: rgba(255,255,255,.15);
    font-size: 29px;
    font-weight: 700;
  }

  .profile-photo-zoom {
    position: absolute;
    right: 6px;
    bottom: 6px;
    background: rgba(0,0,0,.6);
    color: #fff;
    width: 25px;
    height: 25px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 3px;
  }

  .profile-name-block {
    min-width: 0;
  }

  .profile-role-label {
    display: block;
    color: #bdcddd;
    font-size: 9px;
    text-transform: uppercase;
    letter-spacing: 1.4px;
    margin-bottom: 7px;
  }

  .profile-name-block h2 {
    color: #fff;
    font-family: Georgia, "Times New Roman", serif;
    font-size: 25px;
    font-weight: 600;
    margin: 0 0 6px;
    overflow-wrap: anywhere;
  }

  .profile-name-block > p {
    color: #c4d3e1;
    font-size: 12px;
    margin: 0 0 11px;
    overflow-wrap: anywhere;
  }

  .profile-active-label {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    color: #d4e5dc;
    font-size: 9px;
    font-weight: 650;
    border: 1px solid rgba(255,255,255,.19);
    border-radius: 3px;
    padding: 5px 8px;
  }

  .profile-active-label > span {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #9bc1a9;
  }

  .profile-content {
    padding: 20px;
  }

  .profile-information {
    background: #fff;
    border: 1px solid #e3e8ed;
    border-radius: 5px;
    padding: 17px;
    margin-bottom: 13px;
    min-width: 0;
  }

  .profile-section-heading {
    display: flex;
    align-items: center;
    gap: 11px;
    margin-bottom: 16px;
  }

  .profile-section-icon {
    width: 34px;
    height: 34px;
    flex-shrink: 0;
    background: #edf2f7;
    color: #365b7e;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 4px;
  }

  .profile-section-heading h3 {
    color: #344a61;
    font-size: 12px;
    margin: 0 0 4px;
  }

  .profile-section-heading p {
    color: #98a3af;
    font-size: 9px;
    margin: 0;
  }

  .profile-information-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .profile-information-item {
    background: #f7f9fb;
    border: 1px solid #edf0f3;
    padding: 11px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .profile-information-item > span,
  .profile-description > span {
    color: #8a98a8;
    font-size: 8px;
    text-transform: uppercase;
    letter-spacing: .7px;
    font-weight: 700;
  }

  .profile-information-item strong {
    color: #344b63;
    font-size: 11px;
    overflow-wrap: anywhere;
  }

  .profile-information-item strong.profile-status {
    display: flex;
    align-items: center;
    gap: 6px;
    color: #4c7862;
  }

  .profile-description {
    border-top: 1px solid #e9edf1;
    margin-top: 15px;
    padding-top: 13px;
  }

  .profile-description p {
    font-size: 11px;
    line-height: 1.7;
    color: #64758a;
    margin: 7px 0 0;
    overflow-wrap: anywhere;
  }

  /* Contact details */

  .profile-contact-list {
    display: flex;
    flex-direction: column;
    gap: 9px;
  }

  .profile-contact-item {
    display: flex;
    align-items: center;
    gap: 11px;
    padding: 11px;
    background: #f8fafc;
    border: 1px solid #edf0f3;
    min-width: 0;
  }

  .profile-contact-icon {
    width: 34px;
    height: 34px;
    background: #eaf0f6;
    color: #365a7d;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    border-radius: 4px;
  }

  .profile-contact-detail {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .profile-contact-detail span {
    color: #8997a6;
    font-size: 8px;
    text-transform: uppercase;
    letter-spacing: .6px;
  }

  .profile-contact-detail strong {
    font-size: 11px;
    color: #354b62;
    overflow-wrap: anywhere;
  }

  .profile-contact-buttons {
    display: flex;
    gap: 6px;
    flex-shrink: 0;
  }

  .profile-contact-item button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 8px 10px;
    border: 1px solid #dce4eb;
    background: #fff;
    color: #48617a;
    font-size: 9px;
    font-weight: 650;
    cursor: pointer;
    border-radius: 3px;
    white-space: nowrap;
  }

  .profile-contact-item button:hover {
    background: #edf2f7;
  }

  .profile-contact-item button.whatsapp-profile-button {
    color: #527965;
    border-color: #d7e5db;
  }

  .profile-contact-item button.email-profile-button {
    color: #496785;
    flex-shrink: 0;
  }

  .profile-no-contact {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 13px;
    background: #f7f9fb;
    color: #8492a1;
    font-size: 10px;
    line-height: 1.5;
  }

  /* Reporting structure */

  .reporting-position {
    display: flex;
    align-items: center;
    gap: 11px;
    border: 1px solid #e6ebf0;
    background: #f8fafc;
    padding: 12px;
    min-width: 0;
  }

  .reporting-position-icon {
    width: 34px;
    height: 34px;
    background: #eaf0f6;
    color: #365a7d;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .reporting-position > div:nth-child(2) {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .reporting-position span {
    color: #8795a5;
    font-size: 8px;
    text-transform: uppercase;
  }

  .reporting-position strong {
    color: #3b526a;
    font-size: 11px;
    overflow-wrap: anywhere;
  }

  .reporting-check {
    color: #5e856e;
    flex-shrink: 0;
  }

  .profile-subordinates {
    margin-top: 15px;
    display: flex;
    flex-direction: column;
    gap: 7px;
  }

  .profile-subordinates > span {
    color: #7e8d9d;
    font-size: 9px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: .6px;
    margin-bottom: 3px;
  }

  .subordinate-item {
    display: flex;
    align-items: center;
    gap: 8px;
    background: #f8fafc;
    padding: 9px 11px;
    color: #5c7085;
    font-size: 10px;
    min-width: 0;
  }

  .subordinate-item > svg {
    flex-shrink: 0;
  }

  .subordinate-vacant {
    margin-left: auto;
    color: #9b8056;
    font-size: 8px;
    font-weight: 700;
  }

  /* Quick actions */

  .profile-quick-actions {
    padding: 17px;
    background: #fff;
    border: 1px solid #e3e8ed;
    border-radius: 5px;
  }

  .profile-quick-actions h3 {
    font-size: 11px;
    color: #3b5067;
    margin: 0 0 12px;
  }

  .profile-quick-action-buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .profile-quick-action-buttons button {
    flex: 1 1 130px;
    min-width: 0;
    border: 1px solid #dfe6ec;
    border-radius: 4px;
    padding: 11px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    font-size: 10px;
    font-weight: 650;
    cursor: pointer;
    background: #f8fafc;
    color: #49627b;
    transition: .2s;
  }

  .profile-quick-action-buttons button:hover {
    background: #edf2f7;
  }

  .profile-quick-action-buttons button.profile-quick-whatsapp {
    color: #4e7861;
    background: #f3f7f4;
    border-color: #e0e9e2;
  }

  .profile-footer {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    padding: 18px 0 3px;
  }

  .profile-footer img {
    width: 25px;
    height: 29px;
    object-fit: contain;
  }

  .profile-footer div {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .profile-footer strong {
    font-size: 9px;
    color: #52677d;
  }

  .profile-footer span {
    font-size: 8px;
    color: #99a4b0;
  }

  /* Image viewer */

  .image-viewer-overlay {
    position: fixed;
    inset: 0;
    z-index: 2147483001;
    isolation: isolate;
    width: 100vw;
    height: 100dvh;
    background: rgba(3,10,18,.95);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 25px;
  }

  .image-viewer-close {
    position: absolute;
    right: 22px;
    top: 22px;
    width: 42px;
    height: 42px;
    border: 1px solid rgba(255,255,255,.2);
    background: rgba(255,255,255,.1);
    color: #fff;
    border-radius: 4px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }

  .image-viewer-content {
    max-width: 90vw;
    max-height: 88vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 15px;
  }

  .image-viewer-content img {
    max-width: 100%;
    max-height: 76vh;
    object-fit: contain;
    border-radius: 4px;
  }

  .image-viewer-content > div {
    display: flex;
    flex-direction: column;
    gap: 5px;
    text-align: center;
  }

  .image-viewer-content strong {
    color: #fff;
    font-size: 15px;
  }

  .image-viewer-content span {
    color: #b7c4d1;
    font-size: 11px;
  }

  /* Footer */

  .executive-footer {
    min-height: 78px;
    padding: 15px 5.5%;
    border-top: 1px solid #e0e6ed;
    background: #fff;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 15px;
  }

  .footer-brand {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .footer-brand img {
    width: 31px;
    height: 36px;
    object-fit: contain;
  }

  .footer-brand div {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .footer-brand strong {
    font-size: 9px;
    letter-spacing: .5px;
    color: #435a71;
  }

  .footer-brand span {
    color: #98a3af;
    font-size: 9px;
  }

  .executive-footer > span {
    color: #9aa5b1;
    font-size: 9px;
  }

  /* Loading */

  .executive-loading {
    min-height: 100vh;
    background: #f4f6f9;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 25px;
  }

  .loading-brand {
    width: 65px;
    height: 70px;
    background: #fff;
    border: 1px solid #e0e6ed;
    border-radius: 5px;
    padding: 7px;
    margin-bottom: 23px;
  }

  .loading-brand img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .loading-spinner,
  .loading-spinner-small {
    border: 3px solid #dce4ec;
    border-top-color: #254d74;
    border-radius: 50%;
    animation: executiveSpin .8s linear infinite;
  }

  .loading-spinner {
    width: 33px;
    height: 33px;
    margin-bottom: 20px;
  }

  .loading-spinner-small {
    width: 30px;
    height: 30px;
    margin: 0 auto 13px;
  }

  @keyframes executiveSpin {
    to { transform: rotate(360deg); }
  }

  .executive-loading h2 {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 21px;
    color: #24435f;
    font-weight: 600;
    margin: 0 0 7px;
  }

  .executive-loading p {
    font-size: 11px;
    color: #8492a1;
  }

  /* Large laptop and tablet */

  @media (max-width: 1100px) {
    .topbar-inner,
    .executive-main {
      padding-left: 3.5%;
      padding-right: 3.5%;
    }

    .overview-stat {
      padding: 14px 12px;
      gap: 9px;
    }

    .organisation-tree {
      padding-left: 17px;
      padding-right: 17px;
    }

    .position-children-grid {
      gap: 25px 12px;
    }
  }

  @media (max-width: 800px) {
    .executive-main {
      padding-top: 27px;
    }

    .overview-statistics {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .overview-stat:nth-child(3) {
      border-left: 0;
      border-top: 1px solid #e9edf1;
    }

    .overview-stat:nth-child(4) {
      border-top: 1px solid #e9edf1;
    }

    .history-records {
      grid-template-columns: 1fr;
    }

    .position-children-grid {
      grid-template-columns: repeat(auto-fit, minmax(min(210px, 100%), 1fr));
    }
  }

  /* Mobile */

  @media (max-width: 600px) {
    .topbar-inner {
      min-height: 67px;
      padding: 9px 14px;
      gap: 9px;
    }

    .brand-logo {
      width: 37px;
      height: 42px;
    }

    .brand-copy strong {
      font-size: 9px;
      letter-spacing: .55px;
    }

    .brand-copy span {
      font-size: 8px;
      letter-spacing: 1.25px;
    }

    .header-navigation {
      gap: 5px;
    }

    .header-nav-button {
      padding: 8px 9px;
      font-size: 10px;
      gap: 5px;
    }

    .header-nav-button svg {
      width: 14px;
      height: 14px;
    }

    .executive-main {
      padding: 24px 13px 40px;
    }

    .directory-introduction {
      align-items: flex-start;
      flex-direction: column;
      gap: 13px;
      margin-bottom: 20px;
    }

    .directory-introduction h1 {
      font-size: 26px;
    }

    .directory-introduction p {
      font-size: 11px;
    }

    .refresh-button {
      padding: 9px 12px;
    }

    .overview-statistics {
      margin-bottom: 22px;
    }

    .overview-stat {
      padding: 12px 10px;
    }

    .overview-stat-icon {
      width: 33px;
      height: 33px;
    }

    .overview-stat-icon svg {
      width: 16px;
      height: 16px;
    }

    .overview-stat strong {
      font-size: 17px;
    }

    .overview-stat span {
      font-size: 9px;
    }

    .directory-tabs {
      gap: 15px;
      overflow-x: auto;
      scrollbar-width: none;
      margin-bottom: 19px;
    }

    .directory-tabs::-webkit-scrollbar {
      display: none;
    }

    .directory-tab {
      font-size: 10px;
      padding: 12px 2px;
    }

    .structure-toolbar {
      flex-direction: column;
      align-items: stretch;
      gap: 12px;
      padding: 13px;
    }

    .structure-search {
      width: 100%;
    }

    .structure-summary {
      gap: 11px 15px;
      margin: 13px 1px 16px;
    }

    .summary-item {
      font-size: 9px;
    }

    .organisation-canvas-heading {
      align-items: flex-start;
      flex-direction: column;
      padding: 15px;
      gap: 11px;
    }

    .organisation-canvas-heading h2 {
      font-size: 15px;
    }

    .chart-reference {
      font-size: 9px;
      padding: 7px 9px;
    }

    .organisation-tree {
      padding: 24px 11px 30px;
      background-size: 17px 17px;
    }

    .organisation-roots {
      gap: 30px;
    }

    .position-card {
      max-width: 100%;
      min-height: 0;
      padding: 11px;
    }

    .position-card-top {
      margin-bottom: 10px;
    }

    .position-category {
      font-size: 7px;
    }

    .position-person-info h3 {
      font-size: 12px;
    }

    .position-person-name {
      font-size: 10px;
    }

    /*
      Mobile hierarchy:
      each child becomes a full-width vertical branch.
      The left-side line visually preserves the reporting relationship.
    */

    .position-children {
      align-items: stretch;
      padding-left: 13px;
      border-left: 1px solid #b5c1cd;
      margin-left: 0;
      width: 100%;
    }

    .tree-connector-down {
      height: 18px;
      align-self: center;
    }

    .position-children-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 13px;
      padding-top: 0;
      width: 100%;
    }

    .position-children-grid::before {
      display: none;
    }

    .position-child-wrapper {
      width: 100%;
      align-items: stretch;
      padding-left: 12px;
      min-width: 0;
    }

    .position-child-wrapper::before {
      content: "";
      position: absolute;
      left: -13px;
      top: 24px;
      width: 25px;
      height: 1px;
      background: #b5c1cd;
    }

    .tree-connector-up {
      display: none;
    }

    .position-child-wrapper > .org-position {
      width: 100%;
    }

    .chart-footer {
      align-items: flex-start;
      flex-direction: column;
      padding: 12px 13px;
    }

    .chart-footer-brand strong {
      font-size: 9px;
    }

    .department-legend {
      padding: 14px;
    }

    .legend-list {
      gap: 10px 15px;
    }

    .history-section-heading {
      align-items: flex-start;
      flex-direction: column;
      gap: 13px;
      margin-top: 23px;
    }

    .history-section-heading h2 {
      font-size: 24px;
    }

    .history-total {
      min-width: 100px;
    }

    .history-record {
      padding: 12px;
      gap: 11px;
    }

    .history-record-avatar {
      width: 43px;
      height: 43px;
    }

    .history-record-heading {
      flex-direction: column;
      gap: 7px;
    }

    .history-record-dates {
      flex-direction: column;
      gap: 6px;
    }

    /* Mobile profile */

    .profile-overlay {
      padding: 0;
      align-items: stretch;
    }

    .leader-profile {
      width: 100%;
      max-width: none;
      height: 100%;
      max-height: 100%;
      border-radius: 0;
      overflow-y: auto;
    }

    .profile-cover {
      min-height: 215px;
      padding: 15px 16px 22px;
    }

    .profile-close {
      right: 13px;
      top: 13px;
      width: 33px;
      height: 33px;
    }

    .profile-identity {
      gap: 12px;
      margin-top: 23px;
      align-items: center;
    }

    .profile-photo {
      width: 76px;
      height: 76px;
    }

    .profile-name-block {
      flex: 1;
    }

    .profile-name-block h2 {
      font-size: 20px;
    }

    .profile-name-block > p {
      font-size: 10px;
    }

    .profile-content {
      padding: 12px;
    }

    .profile-information {
      padding: 13px;
    }

    .profile-information-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 7px;
    }

    .profile-information-item {
      padding: 9px;
    }

    .profile-contact-item {
      flex-wrap: wrap;
      gap: 9px;
    }

    .profile-contact-detail {
      flex: 1;
      min-width: calc(100% - 55px);
    }

    .profile-contact-buttons {
      width: 100%;
      margin-left: 43px;
    }

    .profile-contact-buttons button {
      flex: 1;
    }

    .profile-contact-item > button.email-profile-button {
      margin-left: 43px;
    }

    .profile-quick-action-buttons {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .profile-quick-action-buttons button {
      min-width: 0;
      padding: 10px 6px;
    }

    .executive-footer {
      flex-direction: column;
      align-items: flex-start;
      padding: 16px 14px;
    }
  }

  /* Narrow phones */

  @media (max-width: 380px) {
    .topbar-inner {
      padding-left: 10px;
      padding-right: 10px;
    }

    .brand-copy strong {
      font-size: 8px;
    }

    .brand-copy span {
      font-size: 7px;
      letter-spacing: 1px;
    }

    .header-nav-button span {
      display: none;
    }

    .header-nav-button {
      width: 34px;
      height: 34px;
      justify-content: center;
      padding: 0;
    }

    .executive-main {
      padding-left: 10px;
      padding-right: 10px;
    }

    .overview-stat {
      gap: 7px;
      padding: 10px 7px;
    }

    .overview-stat-icon {
      width: 29px;
      height: 29px;
    }

    .overview-stat span {
      font-size: 8px;
    }

    .position-children {
      padding-left: 9px;
    }

    .position-child-wrapper {
      padding-left: 8px;
    }

    .position-child-wrapper::before {
      left: -9px;
      width: 17px;
    }

    .profile-information-grid {
      grid-template-columns: 1fr;
    }

    .profile-photo {
      width: 65px;
      height: 65px;
    }

    .profile-name-block h2 {
      font-size: 17px;
    }

    .profile-role-label {
      font-size: 8px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .executive-page *,
    .executive-page *::before,
    .executive-page *::after,
    .executive-loading * {
      animation-duration: .01ms !important;
      transition-duration: .01ms !important;
    }import { FaWhatsapp } from 'react-icons/fa';

  }
`;

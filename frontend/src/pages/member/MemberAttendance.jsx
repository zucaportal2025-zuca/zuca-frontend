
import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import BASE_URL from '../../api';

import {
  Calendar,
  MapPin,
  Clock,
  Users,
  CheckCircle,
  ArrowLeft,
  RefreshCw,
  ChevronRight,
  Zap,
  Lock,
  QrCode,
  ChevronDown,
  ChevronUp,
  FileText,
  Wifi,
  Coffee,
  History,
  Radio,
  CloudOff,
  CloudUpload,
  CalendarDays
} from 'lucide-react';

import logo from '../../assets/zuca-logo.png';
import QRScanner from '../../components/member/attendance/QRScanner';
import CategoryPickerModal from './CategoryPickerModal';
import CelebrationOverlay from '../../components/CelebrationOverlay';

import {
  getDeviceId,
  getDeviceName
} from '../../utils/deviceId';

import {
  saveOfflineCheckin,
  getPendingCount,
  getPendingCheckins,
  syncOfflineCheckins
} from '../../utils/offlineStorage';
import { FaBroadcastTower, FaRadiation, FaSignal } from 'react-icons/fa';

export default function MemberAttendance() {
  const navigate = useNavigate();

  const [cover, setCover] = useState(() => {
    try {
      const user = JSON.parse(localStorage.getItem("user") || "null");
      const image = user?.coverImage;
      return image
        ? (image.startsWith("http") ? image : `${BASE_URL}/${image}`)
        : null;
    } catch {
      return null;
    }
  });



  const [activeSheets, setActiveSheets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checkingIn, setCheckingIn] = useState(null);

  const [toast, setToast] = useState({
    show: false,
    message: '',
    type: 'success'
  });

  const [greeting, setGreeting] = useState('');
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('user')) || {};
    } catch {
      return {};
    }
  });

  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  const [showCelebration, setShowCelebration] = useState(false);
  const [expandedDescriptions, setExpandedDescriptions] = useState({});

  const [showQRScanner, setShowQRScanner] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [pickerSheet, setPickerSheet] = useState(null);

  const getHeaders = () => {
    const token = localStorage.getItem('token');
    return { Authorization: `Bearer ${token}` };
  };

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });

    setTimeout(() => {
      setToast({
        show: false,
        message: '',
        type: 'success'
      });
    }, 3500);
  };

  const toggleDescription = (sheetId) => {
    setExpandedDescriptions(prev => ({
      ...prev,
      [sheetId]: !prev[sheetId]
    }));
  };

  const fetchActiveSheets = useCallback(async () => {
    try {
      setLoading(true);

      const response = await axios.get(
        `${BASE_URL}/api/attendance/active`,
        { headers: getHeaders() }
      );

      setActiveSheets(response.data.sheets || []);
    } catch (error) {
      console.error('Error fetching active sheets:', error);
      showToast('Failed to load active meetings. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleCheckin = async (sheetId, categoryValue = null) => {
    const sheet = activeSheets.find(s => s.id === sheetId);
    if (!sheet) return;

    if (
      categoryValue === null &&
      sheet.categoryName &&
      Array.isArray(sheet.categoryOptions) &&
      sheet.categoryOptions.length > 0 &&
      sheet.categoryRequired === true
    ) {
      setPickerSheet(sheet);
      setShowPicker(true);
      return;
    }

    setCheckingIn(sheetId);

    if (!isOnline) {
      try {
        const pending = await getPendingCheckins();
        const alreadyPending = pending.some(p => p.sheetId === sheetId);

        if (alreadyPending) {
          showToast(
            'You already have a pending check-in for this meeting.',
            'info'
          );
          setCheckingIn(null);
          return;
        }

        const saved = await saveOfflineCheckin(
          sheetId,
          getDeviceId(),
          getDeviceName()
        );

        if (saved) {
          const newCount = await getPendingCount();
          setPendingCount(newCount);

          showToast(
            'Offline check-in saved. It will sync when you are online.',
            'info'
          );
        } else {
          showToast('Failed to save offline check-in.', 'error');
        }
      } catch (error) {
        console.error('Offline check-in error:', error);
        showToast('Failed to save offline check-in.', 'error');
      } finally {
        setCheckingIn(null);
      }

      return;
    }

    try {
      const payload = {
        sheetId,
        deviceId: getDeviceId(),
        deviceName: getDeviceName()
      };

      if (categoryValue) {
        payload.categoryValue = categoryValue;
      }

      await axios.post(
        `${BASE_URL}/api/attendance/self-checkin`,
        payload,
        { headers: getHeaders() }
      );

      setShowCelebration(true);

      if (navigator.vibrate) {
        navigator.vibrate([200, 100, 200]);
      }

      setTimeout(() => {
        setShowCelebration(false);
      }, 3500);

      showToast('Checked in successfully!', 'success');
      fetchActiveSheets();

    } catch (error) {
      const errorMsg = error.response?.data;
      const status = error.response?.status;

      if (errorMsg?.error === 'Invalid Wi-Fi network for this meeting') {
        showToast(
          `Wrong Wi-Fi network. Please connect to "${sheet.wifiSSID}"`,
          'error'
        );
      } else if (errorMsg?.error === 'ALREADY_CHECKED_IN') {
        showToast(`Already checked in for "${sheet.title}"`, 'error');
      } else if (errorMsg?.error === 'DEVICE_ALREADY_USED') {
        showToast(
          'This device has already been used to check someone into this meeting.',
          'error'
        );
      } else if (status === 403) {
        showToast(
          'Self check-in is not enabled for this meeting.',
          'error'
        );
      } else if (status === 404) {
        showToast(
          'This attendance sheet may have been closed.',
          'error'
        );
      } else {
        showToast(
          errorMsg?.message || 'Check-in failed. Please try again.',
          'error'
        );
      }
    } finally {
      setCheckingIn(null);
    }
  };





  const handleWifiCheckin = async (sheetId, wifiSSID) => {
    const sheet = activeSheets.find(s => s.id === sheetId);
    if (!sheet) return;

    const confirmed = window.confirm(
      `Wi-Fi Check-in\n\nMake sure you are connected to:\n"${wifiSSID}"\n\nClick OK to continue.`
    );

    if (!confirmed) return;

    setCheckingIn(sheetId);

    try {
      await axios.post(
        `${BASE_URL}/api/attendance/wifi-checkin`,
        {
          sheetId,
          ssid: wifiSSID,
          deviceId: getDeviceId(),
          deviceName: getDeviceName()
        },
        { headers: getHeaders() }
      );

      showToast('Wi-Fi check-in successful!', 'success');
      fetchActiveSheets();

    } catch (error) {
      const errorMsg = error.response?.data;

      if (errorMsg?.error === 'Invalid Wi-Fi network for this meeting') {
        showToast(`Wrong Wi-Fi network. Connect to "${wifiSSID}"`, 'error');
      } else if (errorMsg?.error === 'ALREADY_CHECKED_IN') {
        showToast('You have already checked in for this meeting.', 'error');
      } else if (errorMsg?.error === 'DEVICE_ALREADY_USED') {
        showToast('This device has already been used to check someone in.', 'error');
      } else {
        showToast(errorMsg?.message || 'Wi-Fi check-in failed.', 'error');
      }
    } finally {
      setCheckingIn(null);
    }
  };

  useEffect(() => {
    const hour = new Date().getHours();

    if (hour < 12) setGreeting('Good morning');
    else if (hour < 17) setGreeting('Good afternoon');
    else setGreeting('Good evening');

    fetchActiveSheets();
  }, [fetchActiveSheets]);

  useEffect(() => {
    if (!isOnline) return;

    const checkPending = async () => {
      try {
        const count = await getPendingCount();
        setPendingCount(count);
      } catch (error) {
        console.error('Pending check-ins error:', error);
      }
    };

    const interval = setInterval(checkPending, 5000);

    return () => clearInterval(interval);
  }, [isOnline]);

  useEffect(() => {
    const registerBackgroundSync = async () => {
      if ('serviceWorker' in navigator && 'SyncManager' in window) {
        try {
          const registration = await navigator.serviceWorker.ready;
          await registration.sync.register('sync-checkins');
        } catch (error) {
          console.error('Background sync registration failed:', error);
        }
      }
    };

    registerBackgroundSync();
  }, []);

  useEffect(() => {
    const backgroundSync = async () => {
      if (!navigator.onLine) return;

      try {
        const pending = await getPendingCount();

        if (pending > 0) {
          setSyncing(true);

          const result = await syncOfflineCheckins();

          if (result.synced > 0) {
            showToast(
              `${result.synced} offline check-in(s) synced successfully!`,
              'success'
            );

            fetchActiveSheets();
          }

          setPendingCount(await getPendingCount());
        }
      } catch (error) {
        console.error('Background sync error:', error);
      } finally {
        setSyncing(false);
      }
    };

    const interval = setInterval(backgroundSync, 30000);

    return () => clearInterval(interval);
  }, [fetchActiveSheets]);

  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      setSyncing(true);

      try {
        const result = await syncOfflineCheckins();

        if (result.synced > 0) {
          showToast(
            `${result.synced} offline check-in(s) synced successfully!`,
            'success'
          );

          fetchActiveSheets();
        }

        setPendingCount(await getPendingCount());
      } catch (error) {
        console.error('Online sync error:', error);
      } finally {
        setSyncing(false);
      }
    };

    const handleOffline = async () => {
      setIsOnline(false);

      showToast(
        'You are offline. Check-ins will be saved and synced when online.',
        'info'
      );

      try {
        setPendingCount(await getPendingCount());
      } catch (error) {
        console.error(error);
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    getPendingCount()
      .then(setPendingCount)
      .catch(console.error);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [fetchActiveSheets]);

  const totalMeetings = activeSheets.length;
  const totalCheckedIn = activeSheets.reduce(
    (sum, sheet) => sum + (sheet._count?.entries || 0),
    0
  );

  const memberName =
    user.fullName?.split(' ')[0] ||
    user.firstName ||
    user.name ||
    'Member';

  const formatDate = (date) => {
    if (!date) return 'Date unavailable';

    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) return 'Date unavailable';

    return parsed.toLocaleDateString('en-KE', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  };

  if (loading) {
    return (
      <div className="member-attendance-new">
        <div className="attendance-loading">
          <div className="loading-brand">
            <img src={logo} alt="ZUCA" />
          </div>
          <div className="loading-line loading-title" />
          <div className="loading-line loading-subtitle" />

          <div className="loading-card">
            <div className="loading-line" />
            <div className="loading-line short" />
            <div className="loading-grid">
              <div />
              <div />
              <div />
            </div>
            <div className="loading-line button-line" />
          </div>

          <div className="loading-card">
            <div className="loading-line" />
            <div className="loading-line short" />
            <div className="loading-grid">
              <div />
              <div />
              <div />
            </div>
            <div className="loading-line button-line" />
          </div>
        </div>

        <style>{styles}</style>
      </div>
    );
  }

  return (
    <div className="member-attendance-new">

      <CelebrationOverlay
        show={showCelebration}
        onComplete={() => setShowCelebration(false)}
      />

      {toast.show && (
        <div className={`attendance-toast ${toast.type}`}>
          <span className="toast-indicator" />
          <span>{toast.message}</span>
        </div>
      )}
        {/* SUMMARY */}

      {/* PAGE HEADER */}
      <header className="attendance-header">
        {cover && (
          <img
            className="attendance-cover"
            src={cover}
            alt="Dashboard cover"
          />
        )}

        <div className="attendance-cover-shade" />

        <div className="attendance-header-inner">

          <div className="header-top-row">
            <button
              className="attendance-back"
              onClick={() => navigate('/dashboard')}
            >
              <ArrowLeft size={17} />
              <span>Dashboard</span>
            </button>

            <button
              className="attendance-refresh"
              onClick={fetchActiveSheets}
              disabled={loading}
              title="Refresh meetings"
            >
              <RefreshCw size={17} />
            </button>
          </div>

          <div className="header-main">
            <div className="header-eyebrow">
              <CalendarDays size={15} />
              MEMBER ATTENDANCE
            </div>

            <h1>Attendance</h1>

            <p>
              {greeting}, {memberName.toLowerCase()}. Here are the meetings
              currently active and available for check-in.
            </p>
          </div>

          <div className="header-bottom">
            <div className="header-member">
              <div className="member-avatar">
                {memberName.charAt(0).toUpperCase()}
              </div>

              <div>
                <span className="member-label">YOU ARESIGNED IN AS</span>
                <strong>{user.fullName || memberName}</strong>
              </div>
            </div>

            <div className="header-meeting-count">
              <span><Radio color="white" size = {18} /> {totalMeetings}</span>
              <small>Active {totalMeetings === 1 ? 'meeting' : 'meetings'}</small>
            </div>
          </div>

        </div>
      </header>

      <main className="attendance-main">

        {/* CONNECTION STATUS */}
        {(!isOnline || pendingCount > 0) && (
          <div className={`connection-banner ${isOnline ? 'connected' : 'disconnected'}`}>
            <div className="connection-icon">
              {isOnline ? <CloudUpload size={19} /> : <CloudOff size={19} />}
            </div>

            <div className="connection-copy">
              <strong>
                {!isOnline
                  ? 'You are currently offline'
                  : syncing
                    ? 'Synchronising check-ins'
                    : 'Pending check-ins'}
              </strong>

              <span>
                {!isOnline
                  ? 'Your check-ins will be saved and synced when connected.'
                  : `${pendingCount} check-in(s) waiting to sync.`}
              </span>
            </div>

            {pendingCount > 0 && (
              <span className="connection-count">{pendingCount}</span>
            )}

            {syncing && (
              <RefreshCw className="connection-spinner" size={17} />
            )}
          </div>
        )}


        {/* MEETINGS */}
        <section className="meetings-section">

          <div className="meetings-section-heading">
            <div>
              <span className="section-kicker">AVAILABLE NOW</span>
              <h2>Attendance meetings</h2>
              <p>Select a meeting to record your attendance.</p>
            </div>

            <span className="meetings-total">
              {totalMeetings}
            </span>
          </div>

          {activeSheets.length === 0 ? (
            <div className="attendance-empty">
              <div className="empty-icon">
                <CalendarDays size={30} />
              </div>

              <h3>No active meetings</h3>

              <p>
                There are currently no active attendance sheets.
                Please check again later.
              </p>

              <button
                className="empty-refresh"
                onClick={fetchActiveSheets}
              >
                <RefreshCw size={16} />
                Refresh meetings
              </button>
            </div>
          ) : (
            <div className="meetings-list-new">
              {activeSheets.map((sheet, index) => {
                const attendanceCount = sheet._count?.entries || 0;

                const progress = sheet.totalMembers
                  ? Math.min(
                      100,
                      Math.round((attendanceCount / sheet.totalMembers) * 100)
                    )
                  : 0;

                return (
                  <article
                    key={sheet.id}
                    className="meeting-card-new"
                    style={{ animationDelay: `${index * 70}ms` }}
                  >

                    <div className="meeting-card-top">
                      <div className="meeting-status-group">

                        {sheet.isActive ? (
                          <span className="meeting-status active">
                            <span  />
                          <Radio color="red" size={18}/>  LIVE NOW
                          </span>
                        ) : (
                          <span className="meeting-status closed">
                            <Lock size={12} />
                            CLOSED
                          </span>
                        )}

                        {sheet.enableQrCheckin && (
                          <span className="meeting-qr-label">
                            <QrCode size={13} />
                            QR AVAILABLE
                          </span>
                        )}
                      </div>

                      <div className="meeting-time">
                        <Clock size={14} />
                        {sheet.eventTime || 'Time not specified'}
                      </div>
                    </div>

                    <div className="meeting-heading">
                      <span className="meeting-number">
                        MEETING {String(index + 1).padStart(2, '0')}
                      </span>

                      <h3>{sheet.title}</h3>
                    </div>

                    {sheet.description && (
                      <div className="meeting-description-new">
                        <div className="description-heading">
                          <FileText size={15} />
                          <span>MEETING DETAILS</span>
                        </div>

                        <p>
                          {expandedDescriptions[sheet.id]
                            ? sheet.description
                            : sheet.description.length > 150
                              ? `${sheet.description.substring(0, 150)}...`
                              : sheet.description}
                        </p>

                        {sheet.description.length > 150 && (
                          <button
                            className="description-toggle"
                            onClick={() => toggleDescription(sheet.id)}
                          >
                            {expandedDescriptions[sheet.id] ? (
                              <>
                                Show less <ChevronUp size={15} />
                              </>
                            ) : (
                              <>
                                Read more <ChevronDown size={15} />
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    )}

                    <div className="meeting-details-new">

                      <div className="meeting-detail">
                        <div className="detail-icon">
                          <Calendar size={17}  />
                        </div>
                        <div>
                          <span>DATE</span>
                          <strong>{formatDate(sheet.eventDate)}</strong>
                        </div>
                      </div>

                      <div className="meeting-detail">
                        <div className="detail-icon">
                          <MapPin size={17} />
                        </div>
                        <div>
                          <span>LOCATION</span>
                          <strong>{sheet.location || 'ZUCA'}</strong>
                        </div>
                      </div>

                      <div className="meeting-detail">
                        <div className="detail-icon">
                          <Users size={17} />
                        </div>
                        <div>
                          <span>ATTENDANCE</span>
                          <strong>
                            {attendanceCount} checked in
                          </strong>
                        </div>
                      </div>

                      {sheet.enableWifiCheckin && sheet.wifiSSID && (
                        <div className="meeting-detail">
                          <div className="detail-icon">
                            <Wifi size={17} />
                          </div>
                          <div>
                            <span>WI-FI CHECK-IN</span>
                            <strong>Network verification enabled</strong>
                          </div>
                        </div>
                      )}
                    </div>

                    {sheet.totalMembers > 0 && (
                      <div className="meeting-progress">
                        <div className="progress-heading">
                          <span>Attendance progress</span>
                          <strong>{progress}%</strong>
                        </div>

                        <div className="progress-track">
                          <div
                            className="progress-value"
                            style={{ width: `${progress}%` }}
                          />
                        </div>

                        <span className="progress-caption">
                          {attendanceCount} of {sheet.totalMembers} members
                        </span>
                      </div>
                    )}

                    <div className="meeting-actions">

                      {sheet.enableWifiCheckin && (
                        <button
                          className="qr-checkin-button"
                          onClick={() => setShowQRScanner(true)}
                          disabled={checkingIn === sheet.id}
                        >
                          <QrCode size={18} color="#ca028e" />
                          <span>Scan QR</span>
                        </button>
                      )}

                      <button
                        className="self-checkin-button"
                        onClick={() => handleCheckin(sheet.id)}
                        disabled={checkingIn === sheet.id}
                      >
                        {checkingIn === sheet.id ? (
                          <>
                            <span className="button-spinner" />
                            Checking in...
                          </>
                        ) : (
                          <>
                            <CheckCircle size={19} />
                            Self Check-in
                            <ChevronRight size={18} />
                          </>
                        )}
                      </button>

                    </div>

                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* HISTORY */}
        <section className="attendance-history-card">
          <div className="history-brand">
            <img src={logo} alt="ZUCA logo" />
          </div>

          <div className="history-description">
            <span className="section-kicker">YOUR RECORDS</span>
            <h3>Attendance history</h3>
            <p>
              Review your previous meetings, attendance records
              and participation statistics.
            </p>
          </div>

          <button
            className="history-action"
            onClick={() => navigate('/member/attendance-history')}
          >
            View history
            <ChevronRight size={17} />
          </button>
        </section>

        <footer className="attendance-footer">
          <span>ZETECH UNIVERSITY CATHOLIC ACTION</span>
          <span>MEMBER ATTENDANCE PORTAL</span>
        </footer>

      </main>

      {showQRScanner && (
        <QRScanner
          onClose={() => setShowQRScanner(false)}
          onSuccess={() => {
            showToast('Checked in successfully via QR code!', 'success');
            fetchActiveSheets();
          }}
        />
      )}

      {showPicker && pickerSheet && (
        <CategoryPickerModal
          categoryName={pickerSheet.categoryName}
          options={pickerSheet.categoryOptions}
          required={pickerSheet.categoryRequired}
          onSelect={(value) => {
            setShowPicker(false);
            const id = pickerSheet.id;
            setPickerSheet(null);
            handleCheckin(id, value);
          }}
          onClose={() => {
            setShowPicker(false);
            setPickerSheet(null);
          }}
        />
      )}

      <style>{styles}</style>
    </div>
  );
}

const styles = `
.member-attendance-new {
  --att-ink: #202b38;
  --att-muted: #718096;
  --att-border: #e5e9ee;
  --att-surface: #ffffff;
  --att-page: #f5f6f8;
  --att-soft: #f1f3f5;
  --att-neutral: #586474;

  min-height: 100vh;
  margin-bottom: 70px;
  background: var(--att-page);
  color: var(--att-ink);
  font-family: inherit;
}

/* HEADER */

.attendance-header {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  min-height: 270px;
  background: #202b38;
  color: #ffffff;
  padding: 18px 24px 0;
}

.attendance-cover {
  position: absolute;
  inset: 0;
  z-index: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
}

.attendance-cover-shade {
  position: absolute;
  inset: 0;
  z-index: 1;
 background:
    linear-gradient(
      180deg,
      rgba(0,0,0,.35) 0%,
      rgba(0,0,0,.08) 38%,
      rgba(255,255,255,.12) 45%,
      rgba(255,255,255,.78) 78%,
      #fffffff8 98%
    ) !important;

  pointer-events: none;
}
.attendance-cover {
  filter: brightness(45%);
}
.attendance-header-inner {
  position: relative;
  z-index: 2;
  max-width: 1080px;
  margin: 0 auto;
}

.header-top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.attendance-back,
.attendance-refresh {
  border: 1px solid rgba(255,255,255,.18);
  background: rgba(255,255,255,.07);
  color: #fff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  cursor: pointer;
  transition: background .2s ease;
}

.attendance-back {
  border-radius: 9px;
  padding: 9px 13px;
  font-size: 13px;
  font-weight: 600;
}

.attendance-refresh {
  width: 39px;
  height: 39px;
  border-radius: 9px;
}

.attendance-back:hover,
.attendance-refresh:hover {
  background: rgba(255,255,255,.16);
}

.attendance-refresh:disabled {
  opacity: .5;
  cursor: not-allowed;
}

.header-main {
  padding: 35px 0 27px;
}

.header-eyebrow {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #b7c1cc;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1.5px;
  margin-bottom: 12px;
}

.header-main h1 {
  font-size: clamp(29px, 5vw, 42px);
  line-height: 1.15;
  letter-spacing: -1.2px;
  margin: 0 0 10px;
  color: #fff;
  font-weight: 750;
}

.header-main p {
  color: #ffffff;
  font-size: 14px;
  line-height: 1.6;
  max-width: 540px;
  margin: 0;
}

.header-bottom {
  border-top: 1px solid rgba(255,255,255,.12);
  padding: 16px 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
}

.header-member {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
}

.member-avatar {
  width: 39px;
  height: 39px;
  border-radius: 50%;
  background: #e907cb;
  color: #fbfbfc;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 750;
  font-size: 15px;
  flex-shrink: 0;
}

.header-member > div:last-child {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 3px;
}

.member-label {
  font-size: 9px;
  letter-spacing: 1px;
  color:#e907cb;
  font-weight: 700;
}

.header-member strong {
  color: #e907cb;
  font-size: 13px;
  font-weight: 650;
  overflow-wrap: anywhere;
}

.header-meeting-count {
  display: flex;
  align-items: center;
  gap: 9px;
  color: #ffffff;
  padding: 5px 10px;
  background: #e907cb;
  border-radius: 12px;
}

.header-meeting-count span {
  font-size: 24px;
  font-weight: 750;
}

.header-meeting-count small {
  color: #ffffff;
  font-size: 8px;
}

/* MAIN */

.attendance-main {
  max-width: 1080px;
  padding: 26px 24px 20px;
  margin: 0 auto;
}

.section-kicker {
  display: block;
  font-size: 10px;
  font-weight: 750;
  color: #818b97;
  letter-spacing: 1.3px;
  margin-bottom:6px;
  margin-top: -60px;
}

.summary-heading,
.meetings-section-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 15px;
  margin-bottom: 16px;
}

.summary-heading h2,
.meetings-section-heading h2 {
  font-size: 19px;
  font-weight: 750;
  letter-spacing: -.4px;
  color: var(--att-ink);
  margin: 0;
}

.summary-date {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--att-muted);
  white-space: nowrap;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 13px;
}

.summary-card {
  background: #fff;
  border: 1px solid var(--att-border);
  border-radius: 13px;
  padding: 17px;
  display: flex;
  align-items: center;
  gap: 13px;
  min-width: 0;
}

.summary-icon {
  width: 42px;
  height: 42px;
  background: #f0f2f4;
  border-radius: 10px;
  color: #566272;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.summary-card > div:last-child {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 3px;
}

.summary-card strong {
  font-size: 23px;
  line-height: 1.1;
  font-weight: 750;
  color: var(--att-ink);
}

.summary-card span {
  font-size: 11px;
  color: var(--att-muted);
}

/* CONNECTION */

.connection-banner {
  display: flex;
  align-items: center;
  gap: 12px;
  border: 1px solid var(--att-border);
  border-radius: 12px;
  background: #fff;
  padding: 13px 15px;
  margin-bottom: 22px;
}

.connection-icon {
  width: 36px;
  height: 36px;
  background: #f0f2f4;
  border-radius: 9px;
  color: #596574;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.connection-copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1;
  min-width: 0;
}

.connection-copy strong {
  font-size: 12px;
  color: var(--att-ink);
}

.connection-copy span {
  font-size: 11px;
  line-height: 1.5;
  color: var(--att-muted);
}

.connection-count {
  background: #eceff2;
  color: #465363;
  font-size: 12px;
  font-weight: 750;
  border-radius: 20px;
  padding: 5px 9px;
}

.connection-spinner {
  animation: attendance-spin .8s linear infinite;
  color: #687585;
}

@keyframes attendance-spin {
  to { transform: rotate(360deg); }
}

/* MEETINGS */

.meetings-section {
  margin-top: 34px;
}

.meetings-section-heading {
  margin-bottom: 19px;
}

.meetings-section-heading p {
  font-size: 12px;
  color: var(--att-muted);
  margin: 5px 0 0;
  line-height: 1.5;
}

.meetings-total {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 35px;
  height: 35px;
  border: 1px solid var(--att-border);
  background: #fff;
  border-radius: 9px;
  font-size: 13px;
  font-weight: 750;
  color: var(--att-ink);
  flex-shrink: 0;
}

.meetings-list-new {
  display: flex;
  flex-direction: column;
  gap: 17px;
}

.meeting-card-new {
  background: #fff;
  border: 1px solid var(--att-border);
  border-radius: 15px;
  padding: 22px;
  min-width: 0;
  animation: meeting-appear .4s ease both;
  transition: box-shadow .2s ease, border-color .2s ease;
}

@keyframes meeting-appear {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.meeting-card-new:hover {
  border-color: #cbd2da;
  box-shadow: 0 7px 22px rgba(26, 39, 54, .055);
}

.meeting-card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.meeting-status-group {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  align-items: center;
}

.meeting-status,
.meeting-qr-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border-radius: 6px;
  padding: 6px 9px;
  font-size: 9px;
  font-weight: 750;
  letter-spacing: .65px;
}

.meeting-status.active {
  background: #eef1f3;
  color: #394654;
}

.status-dot {
  width: 7px;
  height: 7px;
  background: #5f6c78;
  border-radius: 50%;
}

.meeting-status.closed {
  background: #f0f1f3;
  color: #66717e;
}

.meeting-qr-label {
  background: #f4f5f6;
  color: #596574;
}

.meeting-time {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 11px;
  color: #657181;
  background: #f5f6f7;
  border-radius: 7px;
  padding: 7px 10px;
}

.meeting-heading {
  margin: 19px 0 16px;
}

.meeting-number {
  display: block;
  font-size: 9px;
  color: #8a949f;
  font-weight: 750;
  letter-spacing: 1.1px;
  margin-bottom: 6px;
}

.meeting-heading h3 {
  color: var(--att-ink);
  font-size: clamp(18px, 3vw, 22px);
  line-height: 1.35;
  font-weight: 750;
  letter-spacing: -.45px;
  margin: 0;
  overflow-wrap: anywhere;
}

/* DESCRIPTION */

.meeting-description-new {
  background: #f7f8f9;
  border: 1px solid #edf0f2;
  border-radius: 10px;
  padding: 13px 15px;
  margin-bottom: 18px;
}

.description-heading {
  display: flex;
  align-items: center;
  gap: 7px;
  color: #687482;
  font-size: 9px;
  font-weight: 750;
  letter-spacing: .9px;
  margin-bottom: 7px;
}

.meeting-description-new p {
  font-size: 12px;
  color: #596574;
  line-height: 1.7;
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.description-toggle {
  border: 0;
  background: transparent;
  color: #4c5967;
  font-size: 11px;
  font-weight: 700;
  padding: 8px 0 0;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

/* DETAILS */

.meeting-details-new {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 18px;
}

.meeting-detail {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 12px;
  border: 1px solid #edf0f2;
  border-radius: 9px;
  background: #fff;
}

.detail-icon {
  width: 34px;
  height: 34px;
  color: #000000;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  flex-shrink: 0;
}

.meeting-detail > div:last-child {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.meeting-detail span {
  color: #8a949f;
  font-size: 9px;
  font-weight: 750;
  letter-spacing: .65px;
}

.meeting-detail strong {
  color: #e60a15;
  font-size: 11px;
  font-weight: 650;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

/* PROGRESS */

.meeting-progress {
  padding: 13px 0 0;
  border-top: 1px solid #edf0f2;
  margin-bottom: 18px;
}

.progress-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 11px;
  color: #697583;
  margin-bottom: 9px;
}

.progress-heading strong {
  color: #344150;
  font-size: 12px;
}

.progress-track {
  width: 100%;
  height: 6px;
  background: #e9edf0;
  border-radius: 20px;
  overflow: hidden;
}

.progress-value {
  height: 100%;
  background: #697583;
  border-radius: inherit;
  transition: width .4s ease;
}

.progress-caption {
  display: block;
  margin-top: 7px;
  color: #8a949f;
  font-size: 10px;
}

/* ACTIONS */

.meeting-actions {
  display: flex;
  gap: 10px;
  margin-top: 5px;
}

.self-checkin-button,
.qr-checkin-button {
  min-height: 46px;
  border-radius: 9px;
  padding: 11px 15px;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 9px;
  cursor: pointer;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  transition: background .2s ease, transform .2s ease;
}

.self-checkin-button {
  flex: 1;
  background: #d612a5;
  border: 1px solid #263342;
  color: #fff;
}

.self-checkin-button:hover {
  background: #ff0000;
  transform: translateY(-1px);
}

.qr-checkin-button {
  flex: 0 0 auto;
  background: #f0f2f4;
  border: 1px solid #e1e5e9;
  color: #3f4c5a;
}

.qr-checkin-button:hover {
  background: #e5e9ed;
}

.self-checkin-button:disabled,
.qr-checkin-button:disabled {
  opacity: .6;
  cursor: not-allowed;
  transform: none;
}

.button-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255,255,255,.35);
  border-top-color: #fff;
  border-radius: 50%;
  animation: attendance-spin .7s linear infinite;
}

/* EMPTY STATE */

.attendance-empty {
  padding: 48px 22px;
  border: 1px solid var(--att-border);
  border-radius: 14px;
  background: #fff;
  text-align: center;
}

.empty-icon {
  width: 62px;
  height: 62px;
  background: #f0f2f4;
  color: #647180;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 17px;
  border-radius: 14px;
}

.attendance-empty h3 {
  color: var(--att-ink);
  font-size: 18px;
  margin: 0 0 8px;
}

.attendance-empty p {
  color: var(--att-muted);
  font-size: 12px;
  line-height: 1.7;
  max-width: 370px;
  margin: 0 auto 19px;
}

.empty-refresh {
  border: 1px solid #dce1e6;
  background: #f5f6f7;
  color: #465361;
  padding: 10px 15px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}

/* HISTORY */

.attendance-history-card {
  display: flex;
  align-items: center;
  gap: 17px;
  padding: 21px;
  background: #fff;
  border: 1px solid var(--att-border);
  border-radius: 14px;
  margin-top: 30px;
}

.history-brand {
  width: 55px;
  height: 55px;
  background: #f5f6f7;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.history-brand img {
  width: 35px;
  height: 43px;
  object-fit: contain;
}

.history-description {
  flex: 1;
  min-width: 0;
}

.history-description .section-kicker {
  margin-bottom: 5px;
}

.history-description h3 {
  color: var(--att-ink);
  font-size: 15px;
  margin: 0 0 5px;
  font-weight: 750;
}

.history-description p {
  color: var(--att-muted);
  font-size: 11px;
  line-height: 1.6;
  margin: 0;
}

.history-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 11px 14px;
  background: #d612a5;
  border: 1px solid #ee1367;
  color: #fff;
  border-radius: 8px;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: background .2s ease;
}

.history-action:hover {
  background: #3b4856;
}

/* FOOTER */

.attendance-footer {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  border-top: 1px solid #e4e8ec;
  margin-top: 28px;
  padding: 17px 0 5px;
  color: #929ba5;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: .7px;
}

/* TOAST */

.attendance-toast {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 10000;
  width: max-content;
  max-width: calc(100% - 32px);
  min-width: 240px;
  padding: 13px 17px;
  border-radius: 10px;
  background: #263342;
  color: #fff;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  font-size: 12px;
  line-height: 1.55;
  box-shadow: 0 8px 25px rgba(0,0,0,.16);
  animation: toast-appear .25s ease;
}

.toast-indicator {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #d5dce3;
  margin-top: 5px;
  flex-shrink: 0;
}

.attendance-toast.success .toast-indicator {
  background: #a9d5b8;
}

.attendance-toast.error .toast-indicator {
  background: #e7aaaa;
}

.attendance-toast.info .toast-indicator {
  background: #b6c9df;
}

@keyframes toast-appear {
  from {
    opacity: 0;
    transform: translate(-50%, 12px);
  }
  to {
    opacity: 1;
    transform: translate(-50%, 0);
  }
}

/* LOADING */

.attendance-loading {
  max-width: 1080px;
  margin: 0 auto;
  padding: 35px 24px;
}

.loading-brand {
  display: flex;
  justify-content: center;
  margin-bottom: 20px;
}

.loading-brand img {
  width: 48px;
  height: 55px;
  object-fit: contain;
  opacity: .65;
}

.loading-line,
.loading-grid > div {
  background: #e5e8ec;
  border-radius: 6px;
  position: relative;
  overflow: hidden;
}

.loading-line::after,
.loading-grid > div::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent, #f6f7f8, transparent);
  animation: loading-shimmer 1.4s infinite;
}

@keyframes loading-shimmer {
  from { transform: translateX(-100%); }
  to { transform: translateX(100%); }
}

.loading-title {
  width: 220px;
  height: 28px;
  margin: 0 auto 12px;
}

.loading-subtitle {
  width: 300px;
  max-width: 80%;
  height: 13px;
  margin: 0 auto 30px;
}

.loading-card {
  background: #fff;
  border: 1px solid #e5e9ee;
  border-radius: 14px;
  padding: 22px;
  margin-bottom: 17px;
}

.loading-card > .loading-line {
  height: 17px;
  width: 45%;
  margin-bottom: 12px;
}

.loading-card > .loading-line.short {
  width: 25%;
  height: 12px;
}

.loading-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  margin: 20px 0;
}

.loading-grid > div {
  height: 65px;
  background: #f0f2f4;
  border-radius: 8px;
}

.loading-card > .loading-line.button-line {
  width: 100%;
  height: 44px;
  margin-bottom: 0;
}

/* TABLETS */

@media (max-width: 760px) {
  .attendance-header {
    padding-left: 19px;
    padding-right: 19px;
  }

  .attendance-main {
    padding: 23px 19px;
  }

  .summary-card {
    padding: 13px;
    gap: 10px;
  }

  .summary-icon {
    width: 37px;
    height: 37px;
  }

  .meeting-details-new {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* PHONES */

@media (max-width: 540px) {
  .attendance-header {
    padding: 14px 16px 0;
  }

  .header-main {
    padding: 28px 0 22px;
  }

  .header-main h1 {
    font-size: 30px;
  }

  .header-main p {
    font-size: 12px;
  }

  .header-bottom {
    padding: 13px 0;
  }

  .attendance-main {
    padding: 20px 14px;
  }

  .summary-heading h2,
  .meetings-section-heading h2 {
    font-size: 17px;
  }

  .summary-date {
    font-size: 10px;
  }

  .summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 9px;
  }

  .summary-card {
    padding: 12px 10px;
    gap: 9px;
    border-radius: 10px;
  }

  .summary-card:last-child {
    grid-column: 1 / -1;
  }

  .summary-icon {
    width: 34px;
    height: 34px;
  }

  .summary-icon svg {
    width: 17px;
    height: 17px;
  }

  .summary-card strong {
    font-size: 20px;
  }

  .summary-card span {
    font-size: 10px;
  }

  .meetings-section {
    margin-top: 27px;
  }

  .meeting-card-new {
    padding: 16px;
    border-radius: 12px;
  }

  .meeting-heading {
    margin: 16px 0 13px;
  }

  .meeting-heading h3 {
    font-size: 18px;
  }

  .meeting-details-new {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .meeting-detail {
    padding: 10px 8px;
    gap: 8px;
  }

  .detail-icon {
    width: 30px;
    height: 30px;
  }

  .detail-icon svg {
    width: 15px;
    height: 15px;
  }

  .meeting-detail span {
    font-size: 8px;
  }

  .meeting-detail strong {
    font-size: 10px;
  }

  .meeting-actions {
    gap: 8px;
  }

  .self-checkin-button,
  .qr-checkin-button {
    min-height: 45px;
    padding: 10px;
    font-size: 11px;
    gap: 7px;
  }

  .attendance-history-card {
    padding: 15px;
    gap: 12px;
    flex-wrap: wrap;
  }

  .history-brand {
    width: 45px;
    height: 45px;
  }

  .history-brand img {
    width: 29px;
    height: 36px;
  }

  .history-description {
    flex: 1 1 calc(100% - 65px);
  }

  .history-action {
    width: 100%;
    min-height: 42px;
  }

  .attendance-footer {
    flex-direction: column;
    align-items: center;
    text-align: center;
    font-size: 8px;
  }

  .connection-banner {
    padding: 11px;
    gap: 9px;
  }

  .connection-copy span {
    font-size: 10px;
  }

  .attendance-toast {
    bottom: 18px;
    font-size: 11px;
  }
}

@media (max-width: 360px) {
  .attendance-main {
    padding-left: 11px;
    padding-right: 11px;
  }

  .meeting-card-new {
    padding: 13px;
  }

  .meeting-time {
    font-size: 10px;
  }

  .meeting-details-new {
    grid-template-columns: 1fr;
  }

  .meeting-actions {
    flex-direction: column;
  }

  .qr-checkin-button,
  .self-checkin-button {
    width: 100%;
    min-height: 44px;
  }

  .summary-card {
    padding: 10px 8px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .member-attendance-new *,
  .member-attendance-new *::before,
  .member-attendance-new *::after {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .01ms !important;
  }import { color } from 'framer-motion';

}
`;

import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import BASE_URL from '../../api';

import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  CheckCircle2,
  ChevronRight,
  TrendingUp,
  Award,
  Target,
  BarChart3,
  XCircle,
  Download,
  CalendarDays,
  Users,
  Activity,
  RefreshCw,
  FileText,
  Filter,
  GraduationCap,
} from 'lucide-react';

import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  RadialBarChart,
  RadialBar,
} from 'recharts';

export default function MemberAttendanceHistory() {
  const navigate = useNavigate();

  const [userHistory, setUserHistory] = useState([]);
  const [allMeetings, setAllMeetings] = useState([]);
  const [stats, setStats] = useState(null);

  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  const [filter, setFilter] = useState('all');
  const [activeChart, setActiveChart] = useState('trend');

  const [userName, setUserName] = useState('Member');
  const [currentSemester, setCurrentSemester] = useState(null);
  const [semesters, setSemesters] = useState([]);
  const [selectedSemester, setSelectedSemester] = useState('current');

  const getHeaders = () => {
    let token = localStorage.getItem('token');

    if (!token) {
      try {
        token = JSON.parse(localStorage.getItem('user') || '{}')?.token;
      } catch {
        token = null;
      }
    }

    return {
      Authorization: `Bearer ${token}`,
    };
  };

  /* =====================================================
     LOAD SEMESTER INFORMATION
  ===================================================== */

  const fetchCurrentSemester = async () => {
    try {
      const response = await axios.get(
        `${BASE_URL}/api/semesters/current`,
        { headers: getHeaders() }
      );

      if (response.data?.semester) {
        setCurrentSemester(response.data.semester);
      }
    } catch (error) {
      console.error('Error fetching current semester:', error);
    }
  };

  const fetchAllSemesters = async () => {
    try {
      const response = await axios.get(
        `${BASE_URL}/api/semesters/all`,
        { headers: getHeaders() }
      );

      setSemesters(response.data?.semesters || []);
    } catch (error) {
      console.error('Error fetching semesters:', error);
    }
  };

  /* =====================================================
     LOAD ATTENDANCE DATA
  ===================================================== */

  const fetchData = async () => {
    setLoading(true);

    try {
      const [userResponse] = await Promise.all([
        axios.get(`${BASE_URL}/api/me`, {
          headers: getHeaders(),
        }),
        fetchCurrentSemester(),
        fetchAllSemesters(),
      ]);

      const user = userResponse.data?.user || userResponse.data;

      setUserName(user?.fullName || 'Member');

      const response = await axios.get(
        `${BASE_URL}/api/attendance/member/all-meetings`,
        {
          headers: getHeaders(),
          params: { semesterId: 'current' },
        }
      );

      setAllMeetings(response.data?.allMeetings || []);
      setUserHistory(response.data?.userHistory || []);
      setStats(response.data?.stats || null);
    } catch (error) {
      console.error('Error fetching attendance data:', error);

      // Fallback to the older attendance endpoint.
      try {
        const historyResponse = await axios.get(
          `${BASE_URL}/api/attendance/my-history`,
          { headers: getHeaders() }
        );

        setUserHistory(historyResponse.data?.history || []);
        setStats(historyResponse.data?.stats || null);
      } catch (fallbackError) {
        console.error('Fallback attendance error:', fallbackError);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  /* =====================================================
     CHANGE SEMESTER
  ===================================================== */

  const handleSemesterChange = async (semesterId) => {
    setSelectedSemester(semesterId);
    setLoading(true);

    try {
      const params = {};

      if (semesterId !== 'all') {
        params.semesterId = semesterId;
      }

      const response = await axios.get(
        `${BASE_URL}/api/attendance/member/all-meetings`,
        {
          headers: getHeaders(),
          params,
        }
      );

      setAllMeetings(response.data?.allMeetings || []);
      setUserHistory(response.data?.userHistory || []);
      setStats(response.data?.stats || null);
    } catch (error) {
      console.error('Error filtering attendance by semester:', error);
    } finally {
      setLoading(false);
    }
  };

  /* =====================================================
     DOWNLOAD SEMESTER REPORT
  ===================================================== */

   const downloadMyReport = async () => {
    if (downloading) return;

    setDownloading(true);

    try {
      const semesterResponse = await axios.get(
        `${BASE_URL}/api/semesters/current`,
        { headers: getHeaders() }
      );

      const semester = semesterResponse.data?.semester;

      if (!semester) {
        window.alert('No active semester found.');
        return;
      }

      const user = JSON.parse(localStorage.getItem('user') || '{}');

      if (!user.id) {
        window.alert('Your member information could not be found. Please log in again.');
        return;
      }

      const response = await axios.get(
        `${BASE_URL}/api/semesters/${semester.id}/report/${user.id}/download`,
        {
          headers: getHeaders(),
          responseType: 'blob',
        }
      );

      // --- EXTRACT FILENAME FROM BACKEND HEADERS ---
      let fileName = 'Semester_Report.pdf'; // Fallback
      const contentDisposition = response.headers['content-disposition'];
      
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="?([^"]+)"?/);
        if (match && match[1]) {
          fileName = match[1]; // This will be "Tonny Kirimi September December 2026 Report.pdf"
        }
      }

      // --- DOWNLOAD FILE ---
      const blob = new Blob([response.data], {
        type: 'application/pdf',
      });

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.href = url;
      link.download = fileName; // <--- Applied the personalized filename here

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error downloading attendance report:', error);
      window.alert('Failed to download your report. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  /* =====================================================
     DATE HELPERS
  ===================================================== */

  const formatDate = (value) => {
    if (!value) return 'Date unavailable';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return 'Date unavailable';

    return date.toLocaleDateString('en-KE', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const getMonthKey = (date) => {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  };

  const getWeekStart = (date) => {
    const result = new Date(date);
    result.setHours(0, 0, 0, 0);

    const day = result.getDay();
    const difference = day === 0 ? 6 : day - 1;

    result.setDate(result.getDate() - difference);

    return result;
  };

  /* =====================================================
     FILTER MEETINGS
  ===================================================== */

  const filteredMeetings = useMemo(() => {
    const now = new Date();

    return allMeetings.filter((meeting) => {
      if (!meeting.eventDate) return filter === 'all';

      const date = new Date(meeting.eventDate);

      if (Number.isNaN(date.getTime())) return false;

      if (filter === 'thisMonth') {
        return (
          date.getMonth() === now.getMonth() &&
          date.getFullYear() === now.getFullYear()
        );
      }

      if (filter === 'lastMonth') {
        const lastMonth = new Date(
          now.getFullYear(),
          now.getMonth() - 1,
          1
        );

        return (
          date.getMonth() === lastMonth.getMonth() &&
          date.getFullYear() === lastMonth.getFullYear()
        );
      }

      return true;
    });
  }, [allMeetings, filter]);

  /* =====================================================
     MONTHLY ATTENDANCE TREND
  ===================================================== */

  const monthlyData = useMemo(() => {
    const months = {};

    allMeetings.forEach((meeting) => {
      if (!meeting.eventDate) return;

      const date = new Date(meeting.eventDate);

      if (Number.isNaN(date.getTime())) return;

      const key = getMonthKey(date);

      if (!months[key]) {
        months[key] = {
          key,
          month: date.toLocaleDateString('en-KE', {
            month: 'short',
            year: '2-digit',
          }),
          totalMeetings: 0,
          attendedMeetings: 0,
        };
      }

      months[key].totalMeetings += 1;

      if (meeting.userAttended) {
        months[key].attendedMeetings += 1;
      }
    });

    return Object.values(months)
      .sort((a, b) => a.key.localeCompare(b.key))
      .map((month) => ({
        ...month,
        attendanceRate: month.totalMeetings
          ? Math.round(
              (month.attendedMeetings / month.totalMeetings) * 100
            )
          : 0,
      }));
  }, [allMeetings]);

  /* =====================================================
     WEEKLY PERFORMANCE
  ===================================================== */

  const weeklyData = useMemo(() => {
    const weeks = {};
    const eightWeeksAgo = new Date();

    eightWeeksAgo.setDate(eightWeeksAgo.getDate() - 56);
    eightWeeksAgo.setHours(0, 0, 0, 0);

    allMeetings.forEach((meeting) => {
      if (!meeting.eventDate) return;

      const date = new Date(meeting.eventDate);

      if (
        Number.isNaN(date.getTime()) ||
        date < eightWeeksAgo
      ) {
        return;
      }

      const weekStart = getWeekStart(date);
      const key = weekStart.toISOString().slice(0, 10);

      if (!weeks[key]) {
        weeks[key] = {
          key,
          week: weekStart.toLocaleDateString('en-KE', {
            day: 'numeric',
            month: 'short',
          }),
          totalMeetings: 0,
          attendedMeetings: 0,
        };
      }

      weeks[key].totalMeetings += 1;

      if (meeting.userAttended) {
        weeks[key].attendedMeetings += 1;
      }
    });

    return Object.values(weeks)
      .sort((a, b) => a.key.localeCompare(b.key))
      .map((week) => ({
        ...week,
        attendance: week.totalMeetings
          ? Math.round(
              (week.attendedMeetings / week.totalMeetings) * 100
            )
          : 0,
      }));
  }, [allMeetings]);

  /* =====================================================
     PERFORMANCE METRICS
  ===================================================== */

  const totalMeetings = Number(stats?.totalMeetings || 0);
  const attendedMeetings = Number(stats?.attendedMeetings || 0);
  const missedMeetings = Number(stats?.missedMeetings || 0);
  const upcomingMeetings = Number(stats?.upcomingMeetings || 0);

  const attendanceRate = Number(stats?.attendanceRate || 0);

  const metrics = useMemo(() => {
    const attendanceScore = totalMeetings
      ? (attendedMeetings / totalMeetings) * 100
      : 0;

    const consistencyScore = attendanceScore;
    const timelinessScore = 0;

    const overallScore =
      (attendanceScore + consistencyScore) / 2;

    return {
      attendanceScore: Math.round(attendanceScore),
      consistencyScore: Math.round(consistencyScore),
      timelinessScore,
      overallScore: Math.round(overallScore),
    };
  }, [totalMeetings, attendedMeetings]);

  const firstName = userName.trim().split(/\s+/)[0] || 'Member';

  const semesterLabel =
    currentSemester?.period?.display ||
    currentSemester?.title ||
    'Current semester';

  /* =====================================================
     CHART TOOLTIP
  ===================================================== */

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;

    return (
      <div className="attendance-tooltip">
        <p className="attendance-tooltip-title">{label}</p>

        {payload.map((entry, index) => (
          <p
            key={index}
            className="attendance-tooltip-value"
          >
            <span
              className="tooltip-dot"
              style={{ background: entry.color }}
            />
            {entry.name}: {Number(entry.value).toFixed(0)}%
          </p>
        ))}
      </div>
    );
  };

  /* =====================================================
     PAGE
  ===================================================== */

  return (
    <div className="attendance-history-page">
      <div className="attendance-container">

        {/* HEADER */}

        <header className="attendance-page-header">
          <div className="attendance-heading-main">
            <button
              type="button"
              className="attendance-back-button"
              onClick={() => navigate('/dashboard')}
            >
              <ArrowLeft size={17} />
              <span>Dashboard</span>
            </button>

            <div className="attendance-heading-copy">
              <div className="attendance-eyebrow">
                <Activity size={14} />
                MEMBER OVERVIEW
              </div>

              <h1>
                Welcome back, <span>{firstName}</span>
              </h1>

              <p>
                Track your meeting participation and attendance
                performance.
              </p>
            </div>
          </div>

          <div className="attendance-header-actions">
            <div className="attendance-current-semester">
              <CalendarDays size={17} />
              <div>
                <small>Current semester</small>
                <strong>{semesterLabel}</strong>
              </div>
            </div>

            <button
              type="button"
              className="attendance-download-button"
              onClick={downloadMyReport}
              disabled={downloading}
            >
              {downloading ? (
                <RefreshCw size={17} className="attendance-spin" />
              ) : (
                <Download size={17} />
              )}

              {downloading ? 'Preparing...' : 'Download report'}
            </button>
          </div>
        </header>

        {/* SEMESTER FILTER */}

        <section className="attendance-toolbar">
          <div className="attendance-toolbar-label">
            <div className="attendance-toolbar-icon">
              <GraduationCap size={18} />
            </div>

            <div>
              <strong>Attendance period</strong>
              <span>Choose the semester you want to review</span>
            </div>
          </div>

          <div className="attendance-select-wrap">
            <CalendarDays size={17} />

            <select
              id="semester-select"
              value={selectedSemester}
              onChange={(event) =>
                handleSemesterChange(event.target.value)
              }
              className="attendance-semester-select"
            >
              <option value="current">Current Semester</option>
              <option value="all">All Time</option>

              {semesters.map((semester) => (
                <option key={semester.id} value={semester.id}>
                  {semester.period?.display || semester.title}
                  {semester.isCurrent ? ' (Current)' : ''}
                </option>
              ))}
            </select>
          </div>
        </section>

        {loading ? (
          <div className="attendance-loading">
            <div className="attendance-loading-spinner" />
            <strong>Loading your attendance</strong>
            <span>Please wait while we prepare your records.</span>
          </div>
        ) : (
          <>
            {/* PERFORMANCE OVERVIEW */}

            <section className="attendance-overview-card">
              <div className="attendance-overview-left">
                <div className="attendance-section-eyebrow">
                  YOUR PERFORMANCE
                </div>

                <h2>Overall attendance score</h2>

                <p>
                  A summary of your meeting participation for the
                  selected period.
                </p>

                <div className="attendance-score-content">
                  <div className="attendance-score-ring">
                    <svg viewBox="0 0 140 140">
                      <circle
                        className="attendance-ring-track"
                        cx="70"
                        cy="70"
                        r="59"
                      />

                      <circle
                        className="attendance-ring-progress"
                        cx="70"
                        cy="70"
                        r="59"
                        strokeDasharray={2 * Math.PI * 59}
                        strokeDashoffset={
                          2 *
                          Math.PI *
                          59 *
                          (1 - metrics.overallScore / 100)
                        }
                      />
                    </svg>

                    <div className="attendance-ring-label">
                      <strong>{metrics.overallScore}%</strong>
                      <span>Overall score</span>
                    </div>
                  </div>

                  <div className="attendance-performance-note">
                    <div className="attendance-performance-status">
                      <span className="attendance-status-dot" />
                      {metrics.overallScore >= 80
                        ? 'Excellent participation'
                        : metrics.overallScore >= 60
                        ? 'Good progress'
                        : 'Room for improvement'}
                    </div>

                    <p>
                      {attendedMeetings} out of {totalMeetings} meetings
                      attended during this period.
                    </p>
                  </div>
                </div>
              </div>

              <div className="attendance-overview-metrics">
                <div className="attendance-metric">
                  <div className="attendance-metric-icon">
                    <TrendingUp size={19} />
                  </div>

                  <div>
                    <span>Attendance</span>
                    <strong>{metrics.attendanceScore}%</strong>
                  </div>
                </div>

                <div className="attendance-metric">
                  <div className="attendance-metric-icon">
                    <Award size={19} />
                  </div>

                  <div>
                    <span>Consistency</span>
                    <strong>{metrics.consistencyScore}%</strong>
                  </div>
                </div>

                <div className="attendance-metric">
                  <div className="attendance-metric-icon">
                    <Target size={19} />
                  </div>

                  <div>
                    <span>Meetings attended</span>
                    <strong>{attendedMeetings}</strong>
                  </div>
                </div>
              </div>
            </section>

            {/* STATISTICS */}

            <section className="attendance-stats-grid">
              <div className="attendance-stat-card">
                <div className="attendance-stat-top">
                  <div className="attendance-stat-icon">
                    <Calendar size={20} />
                  </div>
                  <span className="attendance-stat-caption">
                    Meetings
                  </span>
                </div>

                <strong className="attendance-stat-number">
                  {totalMeetings}
                </strong>

                <span className="attendance-stat-label">
                  Total meetings
                </span>

                <div className="attendance-stat-bottom">
                  Scheduled during this period
                </div>
              </div>

              <div className="attendance-stat-card">
                <div className="attendance-stat-top">
                  <div className="attendance-stat-icon">
                    <CheckCircle2 size={20} />
                  </div>
                  <span className="attendance-stat-caption">
                    Participation
                  </span>
                </div>

                <strong className="attendance-stat-number">
                  {attendanceRate}%
                </strong>

                <span className="attendance-stat-label">
                  Attendance rate
                </span>

                <div className="attendance-stat-bottom">
                  {attendedMeetings} of {totalMeetings} meetings attended
                </div>
              </div>

              <div className="attendance-stat-card">
                <div className="attendance-stat-top">
                  <div className="attendance-stat-icon">
                    <XCircle size={20} />
                  </div>
                  <span className="attendance-stat-caption">
                    Attendance
                  </span>
                </div>

                <strong className="attendance-stat-number">
                  {missedMeetings}
                </strong>

                <span className="attendance-stat-label">
                  Missed meetings
                </span>

                <div className="attendance-stat-bottom">
                  {upcomingMeetings} upcoming meetings
                </div>
              </div>
            </section>

            {/* CHARTS */}

            <section className="attendance-analytics-section">
              <div className="attendance-section-heading">
                <div>
                  <div className="attendance-section-eyebrow">
                    ANALYTICS
                  </div>
                  <h2>Attendance analysis</h2>
                  <p>Understand how your participation changes over time.</p>
                </div>
              </div>

              <div className="attendance-chart-tabs">
                <button
                  type="button"
                  className={activeChart === 'trend' ? 'active' : ''}
                  onClick={() => setActiveChart('trend')}
                >
                  <BarChart3 size={16} />
                  <span>Monthly trend</span>
                </button>

                <button
                  type="button"
                  className={activeChart === 'weekly' ? 'active' : ''}
                  onClick={() => setActiveChart('weekly')}
                >
                  <TrendingUp size={16} />
                  <span>Weekly progress</span>
                </button>

                <button
                  type="button"
                  className={activeChart === 'radial' ? 'active' : ''}
                  onClick={() => setActiveChart('radial')}
                >
                  <Award size={16} />
                  <span>Performance</span>
                </button>
              </div>

              {activeChart === 'trend' && (
                <div className="attendance-chart-card">
                  <div className="attendance-chart-heading">
                    <div>
                      <h3>Monthly attendance trend</h3>
                      <p>
                        Your attendance rate across each month.
                      </p>
                    </div>

                    <span className="attendance-chart-tag">
                      <Activity size={13} />
                      Monthly
                    </span>
                  </div>

                  {monthlyData.length > 0 ? (
                    <div className="attendance-chart-area">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={monthlyData}
                          margin={{
                            top: 12,
                            right: 12,
                            left: -18,
                            bottom: 4,
                          }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#edf0f4"
                            vertical={false}
                          />

                          <XAxis
                            dataKey="month"
                            tick={{ fill: '#8490a2', fontSize: 11 }}
                            axisLine={false}
                            tickLine={false}
                          />

                          <YAxis
                            domain={[0, 100]}
                            tick={{ fill: '#8490a2', fontSize: 11 }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(value) => `${value}%`}
                          />

                          <Tooltip content={<CustomTooltip />} />

                          <Legend />

                          <Line
                            type="monotone"
                            dataKey="attendanceRate"
                            name="Attendance rate"
                            stroke="#315b89"
                            strokeWidth={3}
                            dot={{
                              fill: '#315b89',
                              strokeWidth: 2,
                              r: 4,
                            }}
                            activeDot={{ r: 7 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="attendance-chart-empty">
                      <BarChart3 size={30} />
                      <strong>No monthly data available</strong>
                      <span>Attendance trends will appear when meetings are recorded.</span>
                    </div>
                  )}

                  <div className="attendance-chart-insight">
                    <TrendingUp size={17} />
                    <span>
                      You attended {attendedMeetings} out of {totalMeetings}{' '}
                      meetings, giving you an attendance rate of{' '}
                      {attendanceRate}%.
                    </span>
                  </div>
                </div>
              )}

              {activeChart === 'weekly' && (
                <div className="attendance-chart-card">
                  <div className="attendance-chart-heading">
                    <div>
                      <h3>Weekly attendance progress</h3>
                      <p>
                        Your attendance rate over the most recent eight weeks.
                      </p>
                    </div>

                    <span className="attendance-chart-tag">
                      <TrendingUp size={13} />
                      Weekly
                    </span>
                  </div>

                  {weeklyData.length > 0 ? (
                    <div className="attendance-chart-area">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={weeklyData}
                          margin={{
                            top: 12,
                            right: 12,
                            left: -18,
                            bottom: 4,
                          }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#edf0f4"
                            vertical={false}
                          />

                          <XAxis
                            dataKey="week"
                            tick={{ fill: '#8490a2', fontSize: 11 }}
                            axisLine={false}
                            tickLine={false}
                          />

                          <YAxis
                            domain={[0, 100]}
                            tick={{ fill: '#8490a2', fontSize: 11 }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(value) => `${value}%`}
                          />

                          <Tooltip content={<CustomTooltip />} />

                          <Legend />

                          <Bar
                            dataKey="attendance"
                            name="Attendance rate"
                            fill="#315b89"
                            radius={[7, 7, 0, 0]}
                            maxBarSize={48}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="attendance-chart-empty">
                      <TrendingUp size={30} />
                      <strong>No weekly data available</strong>
                      <span>Recent weekly performance will appear here.</span>
                    </div>
                  )}

                  <div className="attendance-chart-insight">
                    <Target size={17} />
                    <span>
                      {attendanceRate >= 80
                        ? 'Excellent attendance. Keep maintaining your participation.'
                        : attendanceRate >= 60
                        ? 'Good progress. Try to attend more scheduled meetings.'
                        : 'There is room to improve your attendance in upcoming meetings.'}
                    </span>
                  </div>
                </div>
              )}

              {activeChart === 'radial' && (
                <div className="attendance-radial-grid">
                  {[
                    {
                      title: 'Attendance score',
                      value: metrics.attendanceScore,
                      color: '#27835e',
                      note: `${attendedMeetings} of ${totalMeetings} meetings attended`,
                    },
                    {
                      title: 'Consistency rating',
                      value: metrics.consistencyScore,
                      color: '#315b89',
                      note: 'Based on your attendance rate',
                    },
                    {
                      title: 'Overall performance',
                      value: metrics.overallScore,
                      color: '#8b70bd',
                      note:
                        metrics.overallScore >= 80
                          ? 'Excellent performance'
                          : metrics.overallScore >= 60
                          ? 'Good performance'
                          : 'Needs improvement',
                    },
                  ].map((item) => (
                    <div
                      className="attendance-radial-card"
                      key={item.title}
                    >
                      <h3>{item.title}</h3>

                      <div className="attendance-radial-chart">
                        <ResponsiveContainer width="100%" height="100%">
                          <RadialBarChart
                            cx="50%"
                            cy="50%"
                            innerRadius="72%"
                            outerRadius="100%"
                            barSize={13}
                            data={[
                              {
                                name: 'Score',
                                value: item.value,
                                fill: item.color,
                              },
                            ]}
                            startAngle={90}
                            endAngle={-270}
                          >
                            <RadialBar
                              background={{
                                fill: '#edf0f4',
                              }}
                              dataKey="value"
                              cornerRadius={20}
                            />
                          </RadialBarChart>
                        </ResponsiveContainer>

                        <div className="attendance-radial-value">
                          <strong>{item.value}%</strong>
                        </div>
                      </div>

                      <p>{item.note}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* MEETING HISTORY */}

            <section className="attendance-history-section">
              <div className="attendance-history-heading">
                <div>
                  <div className="attendance-section-eyebrow">
                    YOUR RECORDS
                  </div>
                  <h2>Meeting history</h2>
                  <p>Review your attendance for scheduled meetings.</p>
                </div>

                <div className="attendance-history-total">
                  <FileText size={16} />
                  {filteredMeetings.length} records
                </div>
              </div>

              {/* FILTERS */}

              <div className="attendance-filter-bar">
                <div className="attendance-filter-label">
                  <Filter size={15} />
                  Filter records
                </div>

                <div className="attendance-filter-options">
                  <button
                    type="button"
                    className={filter === 'all' ? 'active' : ''}
                    onClick={() => setFilter('all')}
                  >
                    All time
                  </button>

                  <button
                    type="button"
                    className={filter === 'thisMonth' ? 'active' : ''}
                    onClick={() => setFilter('thisMonth')}
                  >
                    This month
                  </button>

                  <button
                    type="button"
                    className={filter === 'lastMonth' ? 'active' : ''}
                    onClick={() => setFilter('lastMonth')}
                  >
                    Last month
                  </button>
                </div>
              </div>

              {/* MEETING RECORDS */}

              {filteredMeetings.length === 0 ? (
                <div className="attendance-empty-state">
                  <div className="attendance-empty-icon">
                    <CalendarDays size={27} />
                  </div>

                  <h3>No meetings found</h3>

                  <p>
                    There are no meeting records for the selected filter.
                  </p>
                </div>
              ) : (
                <div className="attendance-meeting-list">
                  {filteredMeetings.map((meeting) => (
                    <article
                      key={meeting.id}
                      className={`attendance-meeting-item ${
                        meeting.userAttended ? 'present' : 'absent'
                      }`}
                    >
                      <div
                        className={`attendance-meeting-status-icon ${
                          meeting.userAttended ? 'present' : 'absent'
                        }`}
                      >
                        {meeting.userAttended ? (
                          <CheckCircle2 size={21} />
                        ) : (
                          <XCircle size={21} />
                        )}
                      </div>

                      <div className="attendance-meeting-content">
                        <div className="attendance-meeting-title-row">
                          <h3>{meeting.title || 'Untitled meeting'}</h3>

                          <span
                            className={`attendance-status-badge ${
                              meeting.userAttended ? 'present' : 'absent'
                            }`}
                          >
                            {meeting.userAttended ? 'Present' : 'Absent'}
                          </span>
                        </div>

                        <div className="attendance-meeting-meta">
                          <span>
                            <Calendar size={14} />
                            {formatDate(meeting.eventDate)}
                          </span>

                          <span>
                            <Clock size={14} />
                            {meeting.eventTime || 'Time not specified'}
                          </span>

                          <span>
                            <MapPin size={14} />
                            {meeting.location || 'ZUCA'}
                          </span>
                        </div>

                        <div className="attendance-meeting-footer">
                          {meeting.userAttended &&
                            meeting.userSignMethod && (
                              <span
                                className={`attendance-method-badge ${meeting.userSignMethod.toLowerCase()}`}
                              >
                                Checked in via{' '}
                                {meeting.userSignMethod === 'SELF'
                                  ? 'Self'
                                  : meeting.userSignMethod === 'QR_CODE'
                                  ? 'QR Code'
                                  : 'Manual'}
                              </span>
                            )}

                          {Number(meeting.totalAttendees) > 0 && (
                            <span className="attendance-attendees">
                              <Users size={13} />
                              {meeting.totalAttendees} attended
                            </span>
                          )}
                        </div>
                      </div>

                      <ChevronRight
                        size={19}
                        className="attendance-meeting-chevron"
                      />
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {/* =====================================================
         PAGE STYLES
      ====================================================== */}

      <style>{`
        .attendance-history-page,
        .attendance-history-page * {
          box-sizing: border-box;
        }

        .attendance-history-page {
          --ah-ink: #172438;
          --ah-muted: #718096;
          --ah-line: #e7ebf1;
          --ah-surface: #ffffff;
          --ah-page: #f5f7fa;
          --ah-primary: #294d75;
          --ah-primary-dark: #203e60;
          --ah-green: #27835e;

          width: 100%;
          min-height: 100vh;
          padding: clamp(14px, 2.5vw, 30px);
          background: var(--ah-page);
          color: var(--ah-ink);
          font-family: inherit;
        }

        .attendance-container {
          width: 100%;
          max-width: 1450px;
          margin: 0 auto;
        }

        .attendance-history-page button,
        .attendance-history-page select {
          font: inherit;
        }

        .attendance-history-page button {
          cursor: pointer;
        }

        /* HEADER */

        .attendance-page-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 24px;
          margin-bottom: 24px;
        }

        .attendance-heading-main {
          display: flex;
          align-items: flex-start;
          gap: 18px;
          min-width: 0;
        }

        .attendance-back-button {
          display: inline-flex;
          flex: 0 0 auto;
          align-items: center;
          gap: 8px;
          min-height: 40px;
          padding: 0 13px;
          color: #475569;
          background: #fff;
          border: 1px solid var(--ah-line);
          border-radius: 9px;
          font-size: 12px;
          font-weight: 650;
          transition: .2s ease;
        }

        .attendance-back-button:hover {
          color: var(--ah-primary);
          border-color: #b8c8d9;
          transform: translateX(-2px);
        }

        .attendance-heading-copy {
          min-width: 0;
        }

        .attendance-eyebrow,
        .attendance-section-eyebrow {
          display: flex;
          align-items: center;
          gap: 7px;
          color: #71839a;
          font-size: 10px;
          font-weight: 750;
          letter-spacing: 1.15px;
        }

        .attendance-heading-copy h1 {
          margin: 7px 0 5px;
          color: var(--ah-ink);
          font-size: clamp(22px, 2.5vw, 29px);
          line-height: 1.25;
          font-weight: 750;
          letter-spacing: -.7px;
          overflow-wrap: anywhere;
        }

        .attendance-heading-copy h1 span {
          color: var(--ah-primary);
        }

        .attendance-heading-copy p {
          margin: 0;
          color: var(--ah-muted);
          font-size: 13px;
          line-height: 1.6;
        }

        .attendance-header-actions {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          flex-wrap: wrap;
          gap: 10px;
        }

        .attendance-current-semester {
          display: flex;
          align-items: center;
          gap: 10px;
          min-height: 46px;
          padding: 7px 13px;
          color: var(--ah-primary);
          background: #fff;
          border: 1px solid var(--ah-line);
          border-radius: 10px;
        }

        .attendance-current-semester div {
          display: flex;
          flex-direction: column;
          gap: 2px;
          min-width: 0;
        }

        .attendance-current-semester small {
          color: var(--ah-muted);
          font-size: 10px;
        }

        .attendance-current-semester strong {
          max-width: 190px;
          color: var(--ah-ink);
          font-size: 12px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .attendance-download-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          min-height: 44px;
          padding: 0 15px;
          color: #fff;
          background: var(--ah-primary);
          border: 1px solid var(--ah-primary);
          border-radius: 9px;
          font-size: 12px;
          font-weight: 650;
          transition: .2s ease;
        }

        .attendance-download-button:hover:not(:disabled) {
          background: var(--ah-primary-dark);
          transform: translateY(-1px);
        }

        .attendance-download-button:disabled {
          opacity: .65;
          cursor: not-allowed;
        }

        .attendance-spin {
          animation: ah-spin 1s linear infinite;
        }

        @keyframes ah-spin {
          to { transform: rotate(360deg); }
        }

        /* SEMESTER TOOLBAR */

        .attendance-toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 18px;
          margin-bottom: 20px;
          padding: 15px 18px;
          background: #fff;
          border: 1px solid var(--ah-line);
          border-radius: 12px;
        }

        .attendance-toolbar-label {
          display: flex;
          align-items: center;
          gap: 11px;
          min-width: 0;
        }

        .attendance-toolbar-icon {
          display: flex;
          flex: 0 0 38px;
          width: 38px;
          height: 38px;
          align-items: center;
          justify-content: center;
          color: #475569;
          background: transparent;
        }

        .attendance-toolbar-label div:last-child {
          display: flex;
          flex-direction: column;
          gap: 3px;
        }

        .attendance-toolbar-label strong {
          color: var(--ah-ink);
          font-size: 13px;
        }

        .attendance-toolbar-label span {
          color: var(--ah-muted);
          font-size: 11px;
        }

        .attendance-select-wrap {
          display: flex;
          align-items: center;
          gap: 9px;
          min-width: 0;
          padding: 0 12px;
          color: #475569;
          background: #fff;
          border: 1px solid #dce3eb;
          border-radius: 8px;
        }

        .attendance-semester-select {
          width: 230px;
          max-width: 100%;
          min-height: 40px;
          color: var(--ah-ink);
          background: transparent;
          border: 0;
          outline: none;
          font-size: 12px;
          cursor: pointer;
        }

        /* LOADING */

        .attendance-loading {
          display: flex;
          min-height: 330px;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 9px;
          color: var(--ah-muted);
          background: #fff;
          border: 1px solid var(--ah-line);
          border-radius: 14px;
        }

        .attendance-loading strong {
          margin-top: 8px;
          color: var(--ah-ink);
          font-size: 14px;
        }

        .attendance-loading span {
          font-size: 12px;
        }

        .attendance-loading-spinner {
          width: 35px;
          height: 35px;
          border: 3px solid #e5eaf0;
          border-top-color: var(--ah-primary);
          border-radius: 50%;
          animation: ah-spin .8s linear infinite;
        }

        /* OVERVIEW */

        .attendance-overview-card {
          display: grid;
          grid-template-columns: minmax(0, 1.2fr) minmax(260px, .8fr);
          gap: 30px;
          margin-bottom: 19px;
          padding: clamp(20px, 3vw, 30px);
          background: #fff;
          border: 1px solid var(--ah-line);
          border-radius: 14px;
          box-shadow: 0 3px 12px rgba(25, 42, 65, .025);
        }

        .attendance-overview-left {
          min-width: 0;
        }

        .attendance-overview-left h2 {
          margin: 8px 0 5px;
          color: var(--ah-ink);
          font-size: 19px;
          font-weight: 750;
          letter-spacing: -.3px;
        }

        .attendance-overview-left > p {
          margin: 0;
          color: var(--ah-muted);
          font-size: 12px;
          line-height: 1.6;
        }

        .attendance-score-content {
          display: flex;
          align-items: center;
          gap: 20px;
          margin-top: 22px;
        }

        .attendance-score-ring {
          position: relative;
          flex: 0 0 130px;
          width: 130px;
          height: 130px;
        }

        .attendance-score-ring svg {
          width: 100%;
          height: 100%;
          transform: rotate(-90deg);
        }

        .attendance-ring-track,
        .attendance-ring-progress {
          fill: none;
          stroke-width: 9;
        }

        .attendance-ring-track {
          stroke: #edf0f4;
        }

        .attendance-ring-progress {
          stroke: #315b89;
          stroke-linecap: round;
          transition: stroke-dashoffset .5s ease;
        }

        .attendance-ring-label {
          position: absolute;
          inset: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 3px;
        }

        .attendance-ring-label strong {
          color: var(--ah-ink);
          font-size: 30px;
          line-height: 1;
          font-weight: 800;
        }

        .attendance-ring-label span {
          color: var(--ah-muted);
          font-size: 10px;
        }

        .attendance-performance-note {
          min-width: 0;
        }

        .attendance-performance-status {
          display: flex;
          align-items: center;
          gap: 8px;
          color: var(--ah-ink);
          font-size: 13px;
          font-weight: 700;
        }

        .attendance-status-dot {
          width: 8px;
          height: 8px;
          flex: 0 0 8px;
          background: #27835e;
          border-radius: 50%;
        }

        .attendance-performance-note p {
          max-width: 280px;
          margin: 8px 0 0;
          color: var(--ah-muted);
          font-size: 12px;
          line-height: 1.65;
        }

        .attendance-overview-metrics {
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 17px;
          padding-left: 25px;
          border-left: 1px solid var(--ah-line);
        }

        .attendance-metric {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .attendance-metric-icon {
          display: flex;
          flex: 0 0 39px;
          width: 39px;
          height: 39px;
          align-items: center;
          justify-content: center;
          color: #555555;
          background: transparent;
        }

        .attendance-metric div:last-child {
          display: flex;
          flex-direction: column;
          gap: 3px;
        }

        .attendance-metric span {
          color: var(--ah-muted);
          font-size: 11px;
        }

        .attendance-metric strong {
          color: var(--ah-ink);
          font-size: 18px;
          font-weight: 750;
        }

        /* STATISTICS */

        .attendance-stats-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 16px;
          margin-bottom: 28px;
        }

        .attendance-stat-card {
          min-width: 0;
          padding: 19px;
          background: #fff;
          border: 1px solid var(--ah-line);
          border-radius: 12px;
          transition: transform .2s ease, box-shadow .2s ease;
        }

        .attendance-stat-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 7px 20px rgba(25, 42, 65, .055);
        }

        .attendance-stat-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 15px;
        }

        .attendance-stat-icon {
          display: flex;
          width: 39px;
          height: 39px;
          align-items: center;
          justify-content: center;
          color: #555555;
          background: transparent;
        }

        .attendance-stat-caption {
          color: #9aa4b2;
          font-size: 10px;
          font-weight: 650;
          text-transform: uppercase;
          letter-spacing: .5px;
        }

        .attendance-stat-number {
          display: block;
          color: var(--ah-ink);
          font-size: 29px;
          line-height: 1.1;
          font-weight: 800;
          letter-spacing: -.7px;
          overflow-wrap: anywhere;
        }

        .attendance-stat-label {
          display: block;
          margin-top: 5px;
          color: #475569;
          font-size: 12px;
          font-weight: 650;
        }

        .attendance-stat-bottom {
          margin-top: 13px;
          padding-top: 11px;
          color: var(--ah-muted);
          border-top: 1px solid #f0f2f5;
          font-size: 10px;
          line-height: 1.5;
        }

        /* ANALYTICS */

        .attendance-analytics-section {
          margin-bottom: 30px;
        }

        .attendance-section-heading,
        .attendance-history-heading {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 15px;
          margin-bottom: 16px;
        }

        .attendance-section-heading h2,
        .attendance-history-heading h2 {
          margin: 6px 0 4px;
          color: var(--ah-ink);
          font-size: 19px;
          font-weight: 750;
          letter-spacing: -.3px;
        }

        .attendance-section-heading p,
        .attendance-history-heading p {
          margin: 0;
          color: var(--ah-muted);
          font-size: 12px;
          line-height: 1.5;
        }

        .attendance-chart-tabs {
          display: flex;
          align-items: center;
          gap: 5px;
          width: fit-content;
          max-width: 100%;
          margin-bottom: 14px;
          padding: 5px;
          overflow-x: auto;
          background: #e9edf2;
          border-radius: 10px;
        }

        .attendance-chart-tabs button {
          display: inline-flex;
          flex: 0 0 auto;
          align-items: center;
          justify-content: center;
          gap: 7px;
          min-height: 36px;
          padding: 0 14px;
          color: #64748b;
          background: transparent;
          border: 0;
          border-radius: 7px;
          font-size: 11px;
          font-weight: 650;
          white-space: nowrap;
          transition: .2s ease;
        }

        .attendance-chart-tabs button.active {
          color: #fff;
          background: var(--ah-primary);
          box-shadow: 0 2px 5px rgba(25, 42, 65, .13);
        }

        .attendance-chart-card {
          padding: 22px;
          background: #fff;
          border: 1px solid var(--ah-line);
          border-radius: 13px;
        }

        .attendance-chart-heading {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 15px;
          margin-bottom: 17px;
        }

        .attendance-chart-heading h3 {
          margin: 0 0 5px;
          color: var(--ah-ink);
          font-size: 14px;
          font-weight: 750;
        }

        .attendance-chart-heading p {
          margin: 0;
          color: var(--ah-muted);
          font-size: 11px;
          line-height: 1.5;
        }

        .attendance-chart-tag {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 6px 9px;
          color: var(--ah-primary);
          background: #edf2f8;
          border-radius: 20px;
          font-size: 10px;
          font-weight: 650;
          white-space: nowrap;
        }

        .attendance-chart-area {
          width: 100%;
          height: 310px;
          min-width: 0;
        }

        .attendance-chart-empty {
          display: flex;
          min-height: 250px;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 9px;
          color: #9aa5b4;
          text-align: center;
        }

        .attendance-chart-empty strong {
          color: var(--ah-ink);
          font-size: 13px;
        }

        .attendance-chart-empty span {
          max-width: 280px;
          font-size: 11px;
          line-height: 1.5;
        }

        .attendance-chart-insight {
          display: flex;
          align-items: flex-start;
          gap: 9px;
          margin-top: 14px;
          padding: 12px 13px;
          color: #3e6685;
          background: #f0f5f9;
          border-radius: 8px;
          font-size: 11px;
          line-height: 1.6;
        }

        .attendance-chart-insight svg {
          flex: 0 0 auto;
          margin-top: 1px;
        }

        .attendance-tooltip {
          min-width: 130px;
          padding: 10px 12px;
          background: #fff;
          border: 1px solid var(--ah-line);
          border-radius: 8px;
          box-shadow: 0 5px 18px rgba(25, 42, 65, .10);
        }

        .attendance-tooltip-title {
          margin: 0 0 7px;
          color: var(--ah-ink);
          font-size: 11px;
          font-weight: 750;
        }

        .attendance-tooltip-value {
          display: flex;
          align-items: center;
          gap: 7px;
          margin: 4px 0;
          color: #475569;
          font-size: 11px;
        }

        .tooltip-dot {
          width: 7px;
          height: 7px;
          flex: 0 0 7px;
          border-radius: 50%;
        }

        /* RADIAL CHARTS */

        .attendance-radial-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 15px;
        }

        .attendance-radial-card {
          min-width: 0;
          padding: 18px;
          text-align: center;
          background: #fff;
          border: 1px solid var(--ah-line);
          border-radius: 12px;
        }

        .attendance-radial-card h3 {
          margin: 0;
          color: var(--ah-ink);
          font-size: 13px;
          font-weight: 700;
        }

        .attendance-radial-chart {
          position: relative;
          width: 100%;
          height: 175px;
          margin: 4px auto 0;
        }

        .attendance-radial-value {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          pointer-events: none;
        }

        .attendance-radial-value strong {
          color: var(--ah-ink);
          font-size: 25px;
          font-weight: 800;
        }

        .attendance-radial-card p {
          margin: 0;
          color: var(--ah-muted);
          font-size: 11px;
          line-height: 1.5;
        }

        /* HISTORY */

        .attendance-history-section {
          margin-top: 30px;
        }

        .attendance-history-total {
          display: inline-flex;
          flex: 0 0 auto;
          align-items: center;
          gap: 7px;
          padding: 8px 11px;
          color: #53677e;
          background: #fff;
          border: 1px solid var(--ah-line);
          border-radius: 8px;
          font-size: 11px;
          font-weight: 650;
        }

        .attendance-filter-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          margin-bottom: 13px;
          padding: 11px 13px;
          background: #fff;
          border: 1px solid var(--ah-line);
          border-radius: 10px;
        }

        .attendance-filter-label {
          display: inline-flex;
          flex: 0 0 auto;
          align-items: center;
          gap: 7px;
          color: #64748b;
          font-size: 11px;
          font-weight: 650;
        }

        .attendance-filter-options {
          display: flex;
          align-items: center;
          gap: 5px;
          max-width: 100%;
          overflow-x: auto;
        }

        .attendance-filter-options button {
          min-height: 32px;
          padding: 0 12px;
          color: #64748b;
          background: transparent;
          border: 0;
          border-radius: 7px;
          font-size: 11px;
          font-weight: 600;
          white-space: nowrap;
        }

        .attendance-filter-options button.active {
          color: var(--ah-primary);
          background: #edf2f8;
        }

        /* MEETING ITEMS */

        .attendance-meeting-list {
          display: flex;
          flex-direction: column;
          gap: 9px;
        }

        .attendance-meeting-item {
          display: flex;
          align-items: flex-start;
          gap: 13px;
          min-width: 0;
          padding: 16px;
          background: #fff;
          border: 1px solid var(--ah-line);
          border-left: 3px solid transparent;
          border-radius: 10px;
          transition: box-shadow .2s ease, transform .2s ease;
        }

        .attendance-meeting-item.present {
          border-left-color: #27835e;
        }

        .attendance-meeting-item.absent {
          border-left-color: #c45b5b;
        }

        .attendance-meeting-item:hover {
          transform: translateY(-1px);
          box-shadow: 0 5px 15px rgba(25, 42, 65, .045);
        }

        .attendance-meeting-status-icon {
          display: flex;
          flex: 0 0 37px;
          width: 37px;
          height: 37px;
          align-items: center;
          justify-content: center;
          background: transparent;
        }

        .attendance-meeting-status-icon.present {
          color: #27835e;
        }

        .attendance-meeting-status-icon.absent {
          color: #b94b4b;
        }

        .attendance-meeting-content {
          flex: 1;
          min-width: 0;
        }

        .attendance-meeting-title-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 9px;
        }

        .attendance-meeting-title-row h3 {
          min-width: 0;
          margin: 0;
          color: var(--ah-ink);
          font-size: 13px;
          font-weight: 700;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .attendance-status-badge {
          display: inline-flex;
          flex: 0 0 auto;
          align-items: center;
          padding: 5px 9px;
          border-radius: 20px;
          font-size: 10px;
          font-weight: 700;
        }

        .attendance-status-badge.present {
          color: #24724f;
          background: #eaf5ef;
        }

        .attendance-status-badge.absent {
          color: #a94343;
          background: #fbefef;
        }

        .attendance-meeting-meta {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px 17px;
          color: var(--ah-muted);
          font-size: 11px;
        }

        .attendance-meeting-meta span {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          min-width: 0;
        }

        .attendance-meeting-meta svg {
          flex: 0 0 auto;
          color: #91a0b1;
        }

        .attendance-meeting-footer {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
          margin-top: 10px;
        }

        .attendance-method-badge,
        .attendance-attendees {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 5px 8px;
          border-radius: 6px;
          font-size: 10px;
          font-weight: 600;
        }

        .attendance-method-badge.self {
          color: #315b89;
          background: #edf2f8;
        }

        .attendance-method-badge.qr_code {
          color: #24724f;
          background: #eaf5ef;
        }

        .attendance-method-badge.manual {
          color: #956b22;
          background: #fbf4e7;
        }

        .attendance-attendees {
          color: #68788b;
          background: #f2f4f7;
        }

        .attendance-meeting-chevron {
          flex: 0 0 auto;
          margin-top: 9px;
          color: #a2adba;
        }

        /* EMPTY STATE */

        .attendance-empty-state {
          display: flex;
          min-height: 260px;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 30px 18px;
          text-align: center;
          background: #fff;
          border: 1px solid var(--ah-line);
          border-radius: 12px;
        }

        .attendance-empty-icon {
          display: flex;
          width: 58px;
          height: 58px;
          align-items: center;
          justify-content: center;
          margin-bottom: 13px;
          color: #555555;
          background: transparent;
        }

        .attendance-empty-state h3 {
          margin: 0 0 6px;
          color: var(--ah-ink);
          font-size: 14px;
        }

        .attendance-empty-state p {
          margin: 0;
          color: var(--ah-muted);
          font-size: 12px;
          line-height: 1.6;
        }

        /* TABLET */

        @media (max-width: 1000px) {
          .attendance-page-header {
            align-items: flex-start;
            flex-direction: column;
          }

          .attendance-header-actions {
            width: 100%;
            justify-content: flex-start;
            padding-left: 58px;
          }

          .attendance-overview-card {
            grid-template-columns: minmax(0, 1fr) minmax(220px, .75fr);
            gap: 20px;
          }
        }

        /* MOBILE */

        @media (max-width: 700px) {
          .attendance-history-page {
            padding: 14px;
          }

          .attendance-page-header {
            gap: 15px;
            margin-bottom: 17px;
          }

          .attendance-heading-main {
            gap: 11px;
            width: 100%;
          }

          .attendance-back-button {
            min-height: 36px;
            padding: 0 10px;
            gap: 6px;
            font-size: 11px;
          }

          .attendance-heading-copy h1 {
            font-size: 21px;
          }

          .attendance-heading-copy p {
            font-size: 11px;
          }

          .attendance-header-actions {
            padding-left: 0;
            display: grid;
            grid-template-columns: minmax(0, 1fr) auto;
            gap: 8px;
          }

          .attendance-current-semester {
            min-width: 0;
            padding: 7px 9px;
          }

          .attendance-current-semester strong {
            max-width: 145px;
          }

          .attendance-download-button {
            min-height: 43px;
            padding: 0 10px;
            font-size: 11px;
          }

          .attendance-toolbar {
            align-items: stretch;
            flex-direction: column;
            gap: 12px;
            padding: 13px;
          }

          .attendance-select-wrap {
            width: 100%;
          }

          .attendance-semester-select {
            width: 100%;
          }

          .attendance-overview-card {
            grid-template-columns: minmax(0, 1fr);
            gap: 20px;
            padding: 19px;
          }

          .attendance-overview-metrics {
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 9px;
            padding: 16px 0 0;
            border-top: 1px solid var(--ah-line);
            border-left: 0;
          }

          .attendance-metric {
            align-items: flex-start;
            flex-direction: column;
            gap: 7px;
            min-width: 0;
          }

          .attendance-metric-icon {
            width: 34px;
            height: 34px;
            flex-basis: 34px;
          }

          .attendance-metric strong {
            font-size: 16px;
          }

          .attendance-score-content {
            gap: 14px;
          }

          .attendance-score-ring {
            flex-basis: 112px;
            width: 112px;
            height: 112px;
          }

          .attendance-ring-label strong {
            font-size: 26px;
          }

          .attendance-performance-status {
            font-size: 11px;
          }

          .attendance-performance-note p {
            font-size: 11px;
          }

          .attendance-stats-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 10px;
            margin-bottom: 23px;
          }

          .attendance-stat-card {
            padding: 14px;
          }

          .attendance-stat-card:last-child {
            grid-column: 1 / -1;
          }

          .attendance-stat-number {
            font-size: 25px;
          }

          .attendance-stat-bottom {
            font-size: 10px;
          }

          .attendance-section-heading h2,
          .attendance-history-heading h2 {
            font-size: 17px;
          }

          .attendance-chart-tabs {
            display: flex;
            width: 100%;
          }

          .attendance-chart-tabs button {
            flex: 1 0 auto;
            padding: 0 10px;
            font-size: 10px;
          }

          .attendance-chart-card {
            padding: 15px 12px;
          }

          .attendance-chart-area {
            height: 260px;
          }

          .attendance-chart-heading h3 {
            font-size: 13px;
          }

          .attendance-radial-grid {
            grid-template-columns: minmax(0, 1fr);
          }

          .attendance-radial-card {
            display: grid;
            grid-template-columns: minmax(0, 1fr) 125px;
            align-items: center;
            gap: 8px;
            text-align: left;
          }

          .attendance-radial-card h3 {
            align-self: end;
          }

          .attendance-radial-chart {
            grid-column: 2;
            grid-row: 1 / span 2;
            width: 125px;
            height: 125px;
            margin: 0;
          }

          .attendance-radial-card p {
            align-self: start;
          }

          .attendance-history-heading {
            align-items: flex-start;
          }

          .attendance-history-total {
            padding: 7px 8px;
            font-size: 10px;
          }

          .attendance-filter-bar {
            align-items: flex-start;
            flex-direction: column;
            gap: 9px;
          }

          .attendance-filter-options {
            width: 100%;
          }

          .attendance-filter-options button {
            flex: 1 0 auto;
            padding: 0 10px;
          }

          .attendance-meeting-item {
            gap: 10px;
            padding: 13px 11px;
          }

          .attendance-meeting-status-icon {
            width: 33px;
            height: 33px;
            flex-basis: 33px;
          }

          .attendance-meeting-title-row {
            align-items: flex-start;
            flex-wrap: wrap;
            gap: 7px;
          }

          .attendance-meeting-title-row h3 {
            flex: 1 1 100%;
            font-size: 12px;
          }

          .attendance-meeting-meta {
            gap: 7px 12px;
            font-size: 10px;
          }

          .attendance-meeting-chevron {
            display: none;
          }
        }

        @media (max-width: 390px) {
          .attendance-history-page {
            padding: 11px;
          }

          .attendance-heading-copy h1 {
            font-size: 19px;
          }

          .attendance-back-button {
            padding: 0 8px;
          }

          .attendance-header-actions {
            grid-template-columns: minmax(0, 1fr);
          }

          .attendance-download-button {
            width: 100%;
          }

          .attendance-current-semester strong {
            max-width: 100%;
          }

          .attendance-score-content {
            align-items: flex-start;
            flex-direction: column;
          }

          .attendance-performance-note p {
            max-width: none;
          }

          .attendance-overview-metrics {
            gap: 6px;
          }

          .attendance-metric span {
            font-size: 10px;
          }

          .attendance-metric strong {
            font-size: 15px;
          }

          .attendance-stat-number {
            font-size: 23px;
          }

          .attendance-chart-tabs button {
            gap: 5px;
            padding: 0 8px;
          }

          .attendance-history-heading {
            flex-direction: column;
            align-items: flex-start;
          }
        }
      `}</style>
    </div>
  );
}

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "../../api";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Award,
  BarChart3,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CircleHelp,
  Clock3,
  Eye,
  EyeOff,
  Filter,
  History,
  Layers3,
  Mail,
  MoreHorizontal,
  Network,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
  UserPlus,
  UserMinus,
   Users,
  X,
  GitBranch,
  UserRound,
  MessageCircle,
  Shield,
  Building2,
} from "lucide-react";

/*
 * ZUCA Portal — Executive Management
 * Backend base: /api/executive
 *
 * The backend is the source of truth.
 * Categories, position titles, levels and hierarchy are not hardcoded.
 */

const BASE = "/api/executive";

const EMPTY_POSITION = {
  title: "",
  category: "",
  level: 1,
  description: "",
  parentId: "",
  sortOrder: 0,
  isDefault: false,
  isHidden: false,
};

const cx = (...values) => values.filter(Boolean).join(" ");

const unwrap = (response) => response?.data ?? response ?? {};

const getArray = (value, keys = []) => {
  if (Array.isArray(value)) return value;

  for (const key of keys) {
    if (Array.isArray(value?.[key])) return value[key];
  }

  return [];
};

const getCategoryStyle = (category) => {
  const styles = {
    leadership: { label: "Executive Leadership", color: "#244d75", light: "#edf2f7" },
    choir:      { label: "Choir",               color: "#536c87", light: "#edf1f5" },
    jumuia:     { label: "Jumuia",              color: "#426b62", light: "#edf3f0" },
    media:      { label: "Media",               color: "#806b4b", light: "#f5f1e9" },
    voice:      { label: "Voice Representatives", color: "#655e78", light: "#f0eef4" },
    default:    { label: "Other Departments",   color: "#526477", light: "#edf1f5" },
  };
  return styles[String(category || "").toLowerCase()] || styles.default;
};

const normalizeNode = (position) => {
  const assignment = position.assignment || null;
  const user = assignment?.user || position.user || position.member || null;

  const member = user
    ? {
        id: getId(user) || assignment?.userId || null,
        name: getUserName(user),
        profileImage: user.profileImage || null,
        phone: assignment?.customPhone || user.phone || null,
        email: assignment?.customEmail || user.email || null,
      }
    : null;

  const children = Array.isArray(position.children) ? position.children : [];

  return {
    id: getId(position) || `${position.title}-${position.sortOrder || 0}`,
    title: getPositionTitle(position),
    category: position.category || "other",
    level: position.level ?? null,
    description: position.description || "",
    sortOrder: position.sortOrder ?? 0,
    member,
    children: children
      .map(normalizeNode)
      .sort((a, b) => a.sortOrder - b.sortOrder),
  };
};

const getId = (value) =>
  value?.id ?? value?._id ?? value?.userId ?? value?.positionId ?? "";

const getUserName = (user) =>
  user?.fullName ||
  user?.name ||
  [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
  "Unnamed member";

const getPositionTitle = (position) =>
  position?.title || position?.name || "Untitled position";

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const initials = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || "")
    .join("")
    .toUpperCase() || "—";

const downloadCSV = (filename, rows) => {
  if (!rows.length) return;

  const escapeCSV = (value) =>
    `"${String(value ?? "").replace(/"/g, '""')}"`;

  const headers = Object.keys(rows[0]);
  const content = [
    headers.map(escapeCSV).join(","),
    ...rows.map((row) =>
      headers.map((header) => escapeCSV(row[header])).join(",")
    ),
  ].join("\n");

  const blob = new Blob(["\uFEFF", content], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
};



function Modal({ title, subtitle, onClose, children, wide = false }) {
  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="exec-modal-backdrop" onMouseDown={onClose}>
      <section
        className={cx("exec-modal", wide && "exec-modal-wide")}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="exec-modal-header">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>

          <button
            type="button"
            className="exec-icon-button"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={19} />
          </button>
        </header>

        <div className="exec-modal-content">{children}</div>
      </section>
    </div>,
    document.body
  );
}

function Metric({ label, value, detail, icon: Icon }) {
  return (
    <div className="exec-metric">
      <div className="exec-metric-top">
        <span>{label}</span>
        <span className="exec-metric-icon">
          <Icon size={18} />
        </span>
      </div>
      <strong>{value ?? 0}</strong>
      {detail && <small>{detail}</small>}
    </div>
  );
}

function EmptyState({ title, description, action }) {
  return (
    <div className="exec-empty">
      <div className="exec-empty-icon">
        <Layers3 size={24} />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}

function StatusPill({ children, muted = false }) {
  return (
    <span className={cx("exec-status", muted && "exec-status-muted")}>
      {children}
    </span>
  );
}

export default function AdminExecutivePage() {
  const navigate = useNavigate();
 const [activeTab, setActiveTab] = useState("structure");

  const [positions, setPositions] = useState([]);
  const [tree, setTree] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [stats, setStats] = useState({});
  const [history, setHistory] = useState([]);

  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState("");
  const [userPage, setUserPage] = useState(1);
  const [userPages, setUserPages] = useState(1);
  const [userTotal, setUserTotal] = useState(0);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [positionSearch, setPositionSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [visibilityFilter, setVisibilityFilter] = useState("all");
  const [assignmentSearch, setAssignmentSearch] = useState("");

  const [selectedPositionIds, setSelectedPositionIds] = useState([]);
  const [selectedAssignmentIds, setSelectedAssignmentIds] = useState([]);

  const [positionModal, setPositionModal] = useState(false);
  const [editingPosition, setEditingPosition] = useState(null);
  const [positionForm, setPositionForm] = useState(EMPTY_POSITION);

  const [assignModal, setAssignModal] = useState(false);
  const [assignUser, setAssignUser] = useState(null);
  const [assignPositionIds, setAssignPositionIds] = useState([]);

  const [contactModal, setContactModal] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState(null);
  const [contactForm, setContactForm] = useState({
    customPhone: "",
    customEmail: "",
  });

  const [confirmAction, setConfirmAction] = useState(null);
  const [toast, setToast] = useState(null);

  const notify = useCallback((message, type = "success") => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  const fetchPositions = useCallback(async () => {
    const response = unwrap(await api.get(`${BASE}/positions`));
    const list = getArray(response, ["positions", "data", "results"]);
    setPositions(list);
  }, []);

  const fetchTree = useCallback(async () => {
    const response = unwrap(await api.get(`${BASE}/tree`));
    const list = getArray(response, ["tree", "positions", "data", "results"]);
    setTree(list);
  }, []);

  const fetchAssignments = useCallback(async () => {
    const response = unwrap(await api.get(`${BASE}/assignments`));
    const list = getArray(response, ["assignments", "data", "results"]);
    setAssignments(list);
  }, []);

  const fetchStats = useCallback(async () => {
    const response = unwrap(await api.get(`${BASE}/stats`));
    const data = response?.stats || response?.data || response;
    setStats(data && typeof data === "object" ? data : {});
    setHistory(
      getArray(data, ["recentHistory", "history", "assignmentHistory"])
    );
  }, []);

  const fetchAll = useCallback(
    async (showLoader = true) => {
      if (showLoader) setLoading(true);
      else setRefreshing(true);

      try {
        const results = await Promise.allSettled([
          fetchPositions(),
          fetchTree(),
          fetchAssignments(),
          fetchStats(),
        ]);

        const failed = results.filter(
          (result) => result.status === "rejected"
        );

        if (failed.length) {
          console.error("Executive data loading errors:", failed);
          notify("Some executive information could not be loaded.", "error");
        }
      } catch (error) {
        console.error("Executive loading error:", error);
        notify("Unable to load executive information.", "error");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [fetchPositions, fetchTree, fetchAssignments, fetchStats, notify]
  );

  const fetchUsers = useCallback(
    async (query = userSearch, page = userPage) => {
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set("q", query.trim());
        params.set("page", String(page));
        params.set("limit", "20");

        const response = unwrap(
          await api.get(`${BASE}/users?${params.toString()}`)
        );

        const list = getArray(response, ["users", "data", "results"]);
        setUsers(list);
        setUserTotal(
          response?.total ??
            response?.totalUsers ??
            response?.count ??
            list.length
        );
        setUserPages(
          response?.pages ??
            response?.totalPages ??
            response?.pagination?.pages ??
            1
        );
        setUserPage(
          response?.page ??
            response?.pagination?.page ??
            page
        );
      } catch (error) {
        console.error("Member search error:", error);
        notify("Unable to search members.", "error");
      }
    },
    [userSearch, userPage, notify]
  );

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    if (activeTab !== "members" && !assignModal) return;

    const timer = window.setTimeout(() => {
      fetchUsers(userSearch, userPage);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [activeTab, assignModal, userSearch, userPage, fetchUsers]);

  const categories = useMemo(() => {
    return [
      ...new Set(
        positions
          .map((position) => position.category)
          .filter((category) => category && String(category).trim())
      ),
    ].sort((a, b) => String(a).localeCompare(String(b)));
  }, [positions]);

  const assignmentByPosition = useMemo(() => {
    const map = new Map();

    assignments.forEach((assignment) => {
      const positionId =
        assignment.positionId || assignment.position?.id;

      if (positionId) map.set(String(positionId), assignment);
    });

    return map;
  }, [assignments]);

  const positionById = useMemo(() => {
    return new Map(
      positions.map((position) => [String(getId(position)), position])
    );
  }, [positions]);

  const filteredPositions = useMemo(() => {
    const query = positionSearch.trim().toLowerCase();

    return positions.filter((position) => {
      const matchesSearch =
        !query ||
        [
          position.title,
          position.category,
          position.description,
          position.level,
        ]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(query));

      const matchesCategory =
        categoryFilter === "all" ||
        String(position.category || "") === categoryFilter;

      const matchesVisibility =
        visibilityFilter === "all" ||
        (visibilityFilter === "visible" && !position.isHidden) ||
        (visibilityFilter === "hidden" && position.isHidden);

      return matchesSearch && matchesCategory && matchesVisibility;
    });
  }, [positions, positionSearch, categoryFilter, visibilityFilter]);

  const filteredAssignments = useMemo(() => {
    const query = assignmentSearch.trim().toLowerCase();

    if (!query) return assignments;

    return assignments.filter((assignment) => {
      const user = assignment.user || {};
      const position = assignment.position || {};

      return [
        getUserName(user),
        user.email,
        position.title,
        position.category,
        assignment.customEmail,
        assignment.customPhone,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [assignments, assignmentSearch]);

  const positionStats = useMemo(() => {
    const total = positions.length;
    const hidden = positions.filter((position) => position.isHidden).length;
    const filled = assignments.length;
    const vacant = Math.max(total - filled, 0);

    return {
      total,
      hidden,
      filled,
      vacant,
      completion:
        total > 0
          ? Math.round((Math.min(filled, total) / total) * 100)
          : 0,
    };
  }, [positions, assignments]);

  const hierarchy = useMemo(() => {
    const roots = [];
    const children = new Map();

    positions.forEach((position) => {
      const parentId = position.parentId
        ? String(position.parentId)
        : "";

      if (!children.has(parentId)) children.set(parentId, []);
      children.get(parentId).push(position);
    });

    const sortPositions = (items) =>
      [...items].sort(
        (a, b) =>
          Number(a.sortOrder || 0) - Number(b.sortOrder || 0) ||
          getPositionTitle(a).localeCompare(getPositionTitle(b))
      );

    roots.push(...sortPositions(children.get("") || []));

    return { roots, children, sortPositions };
  }, [positions]);

  const openCreatePosition = () => {
    setEditingPosition(null);
    setPositionForm({ ...EMPTY_POSITION });
    setPositionModal(true);
  };

  const openEditPosition = (position) => {
    setEditingPosition(position);
    setPositionForm({
      title: position.title || "",
      category: position.category || "",
      level: position.level ?? 1,
      description: position.description || "",
      parentId: position.parentId || "",
      sortOrder: position.sortOrder ?? 0,
      isDefault: Boolean(position.isDefault),
      isHidden: Boolean(position.isHidden),
    });
    setPositionModal(true);
  };

  const savePosition = async (event) => {
    event.preventDefault();

    if (!positionForm.title.trim()) {
      notify("Enter a position title.", "error");
      return;
    }

    if (!positionForm.category.trim()) {
      notify("Enter a category for this position.", "error");
      return;
    }

    const payload = {
      ...positionForm,
      title: positionForm.title.trim(),
      category: positionForm.category.trim(),
      level: Number(positionForm.level),
      sortOrder: Number(positionForm.sortOrder || 0),
      parentId: positionForm.parentId || null,
    };

    if (
      editingPosition &&
      String(payload.parentId || "") === String(getId(editingPosition))
    ) {
      notify("A position cannot be its own parent.", "error");
      return;
    }

    setSaving(true);

    try {
      if (editingPosition) {
        await api.put(
          `${BASE}/positions/${getId(editingPosition)}`,
          payload
        );
        notify("Position updated successfully.");
      } else {
        await api.post(`${BASE}/positions`, payload);
        notify("Position created successfully.");
      }

      setPositionModal(false);
      await fetchAll(false);
    } catch (error) {
      console.error("Position save error:", error);
      notify(
        error?.response?.data?.message || "Unable to save this position.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const requestDeletePosition = (position) => {
    const children = positions.filter(
      (item) => String(item.parentId || "") === String(getId(position))
    );

    setConfirmAction({
      title: "Delete position",
      description: children.length
        ? `This position has ${children.length} child position(s). Reassign or remove those child positions before deleting it.`
        : position.isDefault
          ? `“${getPositionTitle(position)}” is a default position. The backend requires force deletion for default positions.`
          : `Are you sure you want to delete “${getPositionTitle(position)}”?`,
      disabled: children.length > 0,
      confirmLabel: position.isDefault ? "Force delete" : "Delete position",
      onConfirm: async () => {
        try {
          const url = `${BASE}/positions/${getId(position)}${
            position.isDefault ? "?force=true" : ""
          }`;

          await api.delete(url);
          notify("Position deleted successfully.");
          setConfirmAction(null);
          setSelectedPositionIds((current) =>
            current.filter((id) => id !== String(getId(position)))
          );
          await fetchAll(false);
        } catch (error) {
          notify(
            error?.response?.data?.message ||
              "Unable to delete this position. Check whether it has active appointments.",
            "error"
          );
        }
      },
    });
  };

  const openAssignModal = (positionIds = []) => {
    setAssignUser(null);
    setAssignPositionIds(positionIds.map(String));
    setUserSearch("");
    setUserPage(1);
    setAssignModal(true);
  };

  const toggleAssignPosition = (positionId) => {
    const id = String(positionId);

    setAssignPositionIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    );
  };

    const reassignMemberSilently = async (positionId, newUser) => {
    const existing = assignmentByPosition.get(String(positionId));

    if (existing) {
      try {
        await api.delete(`${BASE}/assignments/${getId(existing)}`);
      } catch (error) {
        throw new Error(
          error?.response?.data?.message ||
            "Unable to update this position."
        );
      }
    }

    const response = unwrap(
      await api.post(`${BASE}/assignments/bulk`, {
        items: [{ userId: getId(newUser), positionId }],
      })
    );

    const created = Array.isArray(response?.created)
      ? response.created.length
      : Number(response?.created || 0);

    if (created === 0) {
      throw new Error(
        response?.skipped?.[0]?.reason ||
          response?.errors?.[0]?.message ||
          "Unable to update this position."
      );
    }
  };

  const submitAssignment = async () => {
    if (!assignUser) {
      notify("Select a member first.", "error");
      return;
    }

    if (!assignPositionIds.length) {
      notify("Select at least one position.", "error");
      return;
    }

    setSaving(true);

    try {
      const occupied = [];
      const vacant = [];

      assignPositionIds.forEach((positionId) => {
        if (assignmentByPosition.has(String(positionId))) {
          occupied.push(String(positionId));
        } else {
          vacant.push(String(positionId));
        }
      });

      for (const positionId of occupied) {
        await reassignMemberSilently(positionId, assignUser);
      }

      if (vacant.length) {
        const items = vacant.map((positionId) => ({
          userId: getId(assignUser),
          positionId,
        }));

        const response = unwrap(
          await api.post(`${BASE}/assignments/bulk`, { items })
        );

        const created = response?.created;
        const skipped = response?.skipped;
        const errors = response?.errors;

        const createdCount = Array.isArray(created)
          ? created.length
          : Number(created || 0);

        const skippedCount = Array.isArray(skipped)
          ? skipped.length
          : Number(skipped || 0);

        const errorCount = Array.isArray(errors)
          ? errors.length
          : Number(errors || 0);

        if (createdCount === 0 && (skippedCount || errorCount)) {
          notify(
            skipped?.[0]?.reason ||
              errors?.[0]?.message ||
              "Some appointments could not be created.",
            "error"
          );
          setSaving(false);
          return;
        }
      }

      notify(
        occupied.length
          ? "Appointment updated successfully."
          : "Appointment created successfully."
      );

      setAssignModal(false);
      setAssignUser(null);
      setAssignPositionIds([]);
      setSelectedPositionIds([]);
      await fetchAll(false);
    } catch (error) {
      console.error("Assignment error:", error);
      notify(
        error?.response?.data?.message ||
          error?.message ||
          "Unable to complete the appointment.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const openContactEditor = (assignment) => {
    setEditingAssignment(assignment);
    setContactForm({
      customPhone: assignment.customPhone || "",
      customEmail: assignment.customEmail || "",
    });
    setContactModal(true);
  };

  const saveContactDetails = async (event) => {
    event.preventDefault();
    if (!editingAssignment) return;

    setSaving(true);

    try {
      await api.put(
        `${BASE}/assignments/${getId(editingAssignment)}`,
        contactForm
      );

      notify("Appointment contact details updated.");
      setContactModal(false);
      setEditingAssignment(null);
      await fetchAll(false);
    } catch (error) {
      notify(
        error?.response?.data?.message ||
          "Unable to update appointment details.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const removeAssignment = async (assignment) => {
    try {
      await api.delete(`${BASE}/assignments/${getId(assignment)}`);
      notify("Appointment removed and sent to history.");
      await fetchAll(false);
    } catch (error) {
      notify(
        error?.response?.data?.message || "Unable to remove appointment.",
        "error"
      );
    }
  };

  const bulkRemoveAssignments = async () => {
    if (!selectedAssignmentIds.length) return;

    setSaving(true);

    try {
      await api.post(`${BASE}/assignments/bulk-remove`, {
        ids: selectedAssignmentIds,
      });

      notify(`${selectedAssignmentIds.length} appointment(s) removed.`);
      setSelectedAssignmentIds([]);
      setConfirmAction(null);
      await fetchAll(false);
    } catch (error) {
      notify(
        error?.response?.data?.message ||
          "Unable to remove the selected appointments.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const togglePositionSelection = (id) => {
    const key = String(id);

    setSelectedPositionIds((current) =>
      current.includes(key)
        ? current.filter((item) => item !== key)
        : [...current, key]
    );
  };

  const toggleAllVisiblePositions = () => {
    const visibleIds = filteredPositions.map((position) =>
      String(getId(position))
    );

    const allSelected = visibleIds.every((id) =>
      selectedPositionIds.includes(id)
    );

    setSelectedPositionIds((current) =>
      allSelected
        ? current.filter((id) => !visibleIds.includes(id))
        : [...new Set([...current, ...visibleIds])]
    );
  };

  const toggleAssignmentSelection = (id) => {
    const key = String(id);

    setSelectedAssignmentIds((current) =>
      current.includes(key)
        ? current.filter((item) => item !== key)
        : [...current, key]
    );
  };

  const exportPositions = () => {
    downloadCSV(
      "zuca-executive-positions.csv",
      positions.map((position) => ({
        Position: position.title,
        Category: position.category,
        Level: position.level,
        Parent:
          positionById.get(String(position.parentId))?.title || "",
        "Sort Order": position.sortOrder,
        Default: position.isDefault ? "Yes" : "No",
        Hidden: position.isHidden ? "Yes" : "No",
        Description: position.description || "",
        Assigned: assignmentByPosition.has(String(getId(position)))
          ? "Yes"
          : "No",
      }))
    );
  };

  const exportAssignments = () => {
    downloadCSV(
      "zuca-executive-appointments.csv",
      assignments.map((assignment) => ({
        Member: getUserName(assignment.user),
        Email:
          assignment.customEmail ||
          assignment.user?.email ||
          "",
        Phone:
          assignment.customPhone ||
          assignment.user?.phone ||
          "",
        Position: assignment.position?.title || "",
        Category: assignment.position?.category || "",
        "Assigned On": formatDate(
          assignment.createdAt || assignment.assignedAt
        ),
      }))
    );
  };

  const renderPositionTree = (items, depth = 0, visited = new Set()) => {
    return items.map((position) => {
      const id = String(getId(position));
      if (visited.has(id)) return null;

      const nextVisited = new Set(visited);
      nextVisited.add(id);

      const children = hierarchy.children.get(id) || [];
      const assignment = assignmentByPosition.get(id);

      return (
        <React.Fragment key={id}>
          <div
            className="exec-tree-row"
            style={{ "--tree-depth": depth }}
          >
            <div className="exec-tree-main">
              <span className="exec-tree-branch">
                {depth > 0 ? <ChevronRight size={15} /> : <Network size={16} />}
              </span>

              <div className="exec-tree-title">
                <strong>{getPositionTitle(position)}</strong>
                <span>
                  {position.category || "Uncategorised"} · Level{" "}
                  {position.level ?? "—"}
                </span>
              </div>
            </div>

                      <div className="exec-tree-meta">
              {assignment ? (
                <span className="exec-assigned-name">
                  <span className="exec-online-dot" />
                  {getUserName(assignment.user)}
                </span>
              ) : (
                <StatusPill muted>Vacant</StatusPill>
              )}

              {position.isHidden && (
                <span className="exec-mini-label">Hidden</span>
              )}

              {assignment ? (
                <>
                  <button
                    type="button"
                    className="exec-icon-button"
                    title="Change assigned member"
                    onClick={() => openAssignModal([id])}
                  >
                   <UserPlus size={15} color="green" />
                  </button>
                  <button
                    type="button"
                    className="exec-icon-button exec-danger-icon"
                    title="Remove assigned member"
                    onClick={() =>
                      setConfirmAction({
                        title: "Remove appointment",
                        description: `Remove ${getUserName(assignment.user)} from ${getPositionTitle(position)}? The appointment will be moved to executive history.`,
                        confirmLabel: "Remove appointment",
                        onConfirm: async () => {
                          await removeAssignment(assignment);
                          setConfirmAction(null);
                        },
                      })
                    }
                  >
                    <X size={15} />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="exec-icon-button"
                  title="Assign a member"
                  onClick={() => openAssignModal([id])}
                >
                 <UserPlus size={15} color="green" />
                </button>
              )}

              <button
                type="button"
                className="exec-icon-button"
                title="Edit position"
                onClick={() => openEditPosition(position)}
              >
                <Pencil size={15} />
              </button>

              <button
                type="button"
                className="exec-icon-button exec-danger-icon"
                title="Delete position"
                onClick={() => requestDeletePosition(position)}
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>

          {children.length > 0 &&
            renderPositionTree(
              hierarchy.sortPositions(children),
              depth + 1,
              nextVisited
            )}
        </React.Fragment>
      );
    });
  };

  const renderOrgNode = (node, depth = 0) => {
  const categoryStyle = getCategoryStyle(node.category);
  const member = node.member;
  const hasChildren = node.children?.length > 0;

  return (
    <div className={`exec-org-node ${depth === 0 ? "exec-org-root" : ""}`} key={node.id}>
      <div
        className={`exec-org-card ${member ? "occupied" : "vacant"}`}
        style={{
          "--exec-node-color": categoryStyle.color,
          "--exec-node-light": categoryStyle.light,
        }}
      >
        <div className="exec-org-card-top">
          <span className="exec-org-category">{categoryStyle.label}</span>
          {member ? (
            <span className="exec-org-status active"><span />Appointed</span>
          ) : (
            <span className="exec-org-status vacant">Vacant</span>
          )}
        </div>

        <div className="exec-org-person">
          <div className="exec-org-avatar">
            {member?.profileImage ? (
              <img src={member.profileImage} alt={member.name} loading="lazy" />
            ) : member ? (
              <span>{initials(member.name)}</span>
            ) : (
              <UserRound size={22} />
            )}
          </div>
          <div className="exec-org-person-info">
            <h4>{node.title}</h4>
            <p>{member?.name || "Position currently unoccupied"}</p>
            {node.level != null && (
              <span className="exec-org-level">Level {node.level}</span>
            )}
          </div>
        </div>

        {node.description && <p className="exec-org-desc">{node.description}</p>}

        {member ? (
          <div className="exec-org-footer">
            {member.phone && (
              <>
                <a href={`tel:${member.phone}`} className="exec-org-action" title="Call">
                  <Phone size={14} />
                </a>
                <a
                  href={`https://wa.me/${String(member.phone).replace(/\D/g, "").replace(/^0/, "254")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="exec-org-action whatsapp"
                  title="WhatsApp"
                >
                  <MessageCircle size={14} />
                </a>
              </>
            )}
            {member.email && (
              <a href={`mailto:${member.email}`} className="exec-org-action" title="Email">
                <Mail size={14} />
              </a>
            )}
          </div>
        ) : (
          <div className="exec-org-footer vacant-footer">
            <Shield size={13} /> Awaiting appointment
          </div>
        )}
      </div>

      {hasChildren && (
        <div className="exec-org-children">
          <div className="exec-org-line-down" />
          <div className="exec-org-children-grid">
            {node.children.map((child) => (
              <div className="exec-org-child" key={child.id}>
                <div className="exec-org-line-up" />
                {renderOrgNode(child, depth + 1)}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

  const renderOverview = () => {
    const backendTotal =
      stats.totalPositions ?? stats.total ?? positionStats.total;
    const backendFilled =
      stats.filledPositions ?? stats.filled ?? positionStats.filled;
    const backendVacant =
      stats.vacantPositions ?? stats.vacant ?? positionStats.vacant;
    const backendRate =
      stats.completionRate ?? positionStats.completion;

    const byCategory = getArray(stats, ["byCategory", "categories"]);
    const recentAssignments = getArray(stats, ["recentAssignments"]);

    return (
      <>
        <div className="exec-page-heading">
          <div>
            <div className="exec-eyebrow">EXECUTIVE MANAGEMENT</div>
            <h1>Executive overview</h1>
            <p>
              Manage the organisation structure, appointments and executive
              activity from one workspace.
            </p>
          </div>

          <button
            type="button"
            className="exec-button exec-button-primary"
            onClick={openCreatePosition}
          >
            <Plus size={17} />
            Create position
          </button>
        </div>

        <div className="exec-metrics-grid">
          <Metric
            label="Total positions"
            value={backendTotal}
            detail="Configured in the structure"
            icon={BriefcaseBusiness}
          />
          <Metric
            label="Filled positions"
            value={backendFilled}
            detail="Active appointments"
            icon={Users}
          />
          <Metric
            label="Vacant positions"
            value={backendVacant}
            detail="Awaiting appointment"
            icon={AlertCircle}
          />
          <Metric
            label="Completion rate"
            value={`${backendRate || 0}%`}
            detail="Structure appointment coverage"
            icon={Activity}
          />
        </div>

        <div className="exec-overview-grid">
          <section className="exec-panel exec-coverage-panel">
            <div className="exec-panel-heading">
              <div>
                <h2>Appointment coverage</h2>
                <p>Current appointment coverage across all positions.</p>
              </div>
              <BarChart3 size={19} />
            </div>

            <div className="exec-coverage-number">
              <strong>{backendRate || 0}%</strong>
              <span>of positions filled</span>
            </div>

            <div className="exec-progress-track">
              <div
                className="exec-progress-value"
                style={{
                  width: `${Math.min(
                    100,
                    Math.max(0, Number(backendRate) || 0)
                  )}%`,
                }}
              />
            </div>

            <div className="exec-coverage-legend">
              <span>
                <i className="exec-legend-filled" />
                Filled <strong>{backendFilled}</strong>
              </span>
              <span>
                <i className="exec-legend-vacant" />
                Vacant <strong>{backendVacant}</strong>
              </span>
              <span>
                <i className="exec-legend-hidden" />
                Hidden <strong>{positionStats.hidden}</strong>
              </span>
            </div>
          </section>

          <section className="exec-panel">
            <div className="exec-panel-heading">
              <div>
                <h2>Quick actions</h2>
                <p>Common executive administration tasks.</p>
              </div>
              <Settings2 size={19} />
            </div>

            <div className="exec-quick-actions">
              <button
                type="button"
                onClick={openCreatePosition}
                className="exec-quick-action"
              >
                <span><Plus size={18} /></span>
                <div>
                  <strong>Create a position</strong>
                  <small>Add a new role to the structure</small>
                </div>
                <ChevronRight size={17} />
              </button>

              <button
                type="button"
                onClick={() => openAssignModal()}
                className="exec-quick-action"
              >
                <span><UserPlus size={18} /></span>
                <div>
                  <strong>Appoint a member</strong>
                  <small>Assign one member to one or more roles</small>
                </div>
                <ChevronRight size={17} />
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("structure")}
                className="exec-quick-action"
              >
                <span><Network size={18} /></span>
                <div>
                  <strong>Manage structure</strong>
                  <small>Review the position hierarchy</small>
                </div>
                <ChevronRight size={17} />
              </button>
            </div>
          </section>
        </div>

        <div className="exec-overview-grid">
          <section className="exec-panel">
            <div className="exec-panel-heading">
              <div>
                <h2>Positions by category</h2>
                <p>Category information returned by the backend.</p>
              </div>
              <Layers3 size={19} />
            </div>

            {byCategory.length ? (
              <div className="exec-category-list">
                {byCategory.map((item, index) => {
                  const name =
                    item.category || item.name || item.title || "Other";
                  const total =
                    item.total ?? item.count ?? item.positions ?? 0;
                  const filled = item.filled ?? item.assigned ?? 0;
                  const percentage =
                    total > 0
                      ? Math.round((filled / total) * 100)
                      : 0;

                  return (
                    <div className="exec-category-row" key={`${name}-${index}`}>
                      <div className="exec-category-info">
                        <strong>{name}</strong>
                        <span>{filled} of {total} filled</span>
                      </div>
                      <div className="exec-category-bar">
                        <span style={{ width: `${percentage}%` }} />
                      </div>
                      <b>{percentage}%</b>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                title="No category statistics"
                description="Category statistics will appear here when the backend provides them."
              />
            )}
          </section>

          <section className="exec-panel">
            <div className="exec-panel-heading">
              <div>
                <h2>Recent appointments</h2>
                <p>Latest executive appointments.</p>
              </div>
              <Clock3 size={19} />
            </div>

            {recentAssignments.length ? (
              <div className="exec-recent-list">
                {recentAssignments.slice(0, 6).map((item, index) => (
                  <div
                    className="exec-recent-item"
                    key={getId(item) || index}
                  >
                    <div className="exec-avatar">
                      {initials(getUserName(item.user || item))}
                    </div>
                    <div className="exec-recent-copy">
                      <strong>{getUserName(item.user || item)}</strong>
                      <span>
                        {item.position?.title ||
                          item.positionTitle ||
                          "Executive appointment"}
                      </span>
                    </div>
                    <small>
                      {formatDate(item.createdAt || item.assignedAt)}
                    </small>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No recent appointments"
                description="New appointments will be listed here."
              />
            )}
          </section>
        </div>
      </>
    );
  };

  const renderStructure = () => (
    <>
      <div className="exec-page-heading">
        <div>
          <div className="exec-eyebrow">ORGANISATION DESIGN</div>
          <h1>Position structure</h1>
          <p>
            Build and manage a dynamic hierarchy. Categories, titles and
            reporting relationships are configurable.
          </p>
        </div>

        <div className="exec-heading-actions">
          <button
            type="button"
            className="exec-button exec-button-secondary"
            onClick={exportPositions}
          >
            <ArrowDown size={16} />
            Export
          </button>
          <button
            type="button"
            className="exec-button exec-button-primary"
            onClick={openCreatePosition}
          >
            <Plus size={17} />
            New position
          </button>
        </div>
      </div>

      <section className="exec-panel">
        <div className="exec-toolbar">
          <div className="exec-search">
            <Search size={17} />
            <input
              value={positionSearch}
              onChange={(event) => setPositionSearch(event.target.value)}
              placeholder="Search title, category or description..."
            />
          </div>

          <div className="exec-filter">
            <Filter size={16} />
            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
            >
              <option value="all">All categories</option>
              {categories.map((category) => (
                <option value={category} key={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>

          <select
            className="exec-select-inline"
            value={visibilityFilter}
            onChange={(event) => setVisibilityFilter(event.target.value)}
          >
            <option value="all">All visibility</option>
            <option value="visible">Visible</option>
            <option value="hidden">Hidden</option>
          </select>
        </div>

        <div className="exec-structure-summary">
          <span>{filteredPositions.length} positions displayed</span>
          <span>{categories.length} dynamic categories</span>
          <span>{positionStats.hidden} hidden positions</span>
        </div>

        {selectedPositionIds.length > 0 && (
          <div className="exec-selection-bar">
            <span>{selectedPositionIds.length} selected</span>
            <button
              type="button"
              className="exec-button exec-button-primary exec-button-small"
              onClick={() => openAssignModal(selectedPositionIds)}
            >
             <UserPlus size={15} color="green" />
              Assign member to selected
            </button>
            <button
              type="button"
              className="exec-text-button"
              onClick={() => setSelectedPositionIds([])}
            >
              Clear selection
            </button>
          </div>
        )}

        {filteredPositions.length ? (
          <div className="exec-table-wrap">
            <table className="exec-table">
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      checked={
                        filteredPositions.length > 0 &&
                        filteredPositions.every((position) =>
                          selectedPositionIds.includes(
                            String(getId(position))
                          )
                        )
                      }
                      onChange={toggleAllVisiblePositions}
                      aria-label="Select all displayed positions"
                    />
                  </th>
                  <th>Position</th>
                  <th>Category</th>
                  <th>Level</th>
                  <th>Reports to</th>
                  <th>Appointment</th>
                  <th>Visibility</th>
                  <th className="exec-align-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredPositions.map((position) => {
                  const id = String(getId(position));
                  const assignment = assignmentByPosition.get(id);
                  const parent = positionById.get(
                    String(position.parentId || "")
                  );

                  return (
                    <tr key={id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedPositionIds.includes(id)}
                          onChange={() => togglePositionSelection(id)}
                          aria-label={`Select ${position.title}`}
                        />
                      </td>
                      <td>
                        <div className="exec-position-cell">
                          <strong>{getPositionTitle(position)}</strong>
                          <div className="exec-position-tags">
                            {position.isDefault && (
                              <span className="exec-mini-label">Default</span>
                            )}
                            {position.description && (
                              <span title={position.description}>
                                {position.description}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>{position.category || "—"}</td>
                      <td>{position.level ?? "—"}</td>
                      <td>{parent?.title || "Top level"}</td>
                      <td>
                        {assignment ? (
                          <div className="exec-person-inline">
                            <span className="exec-online-dot" />
                            {getUserName(assignment.user)}
                          </div>
                        ) : (
                          <StatusPill muted>Vacant</StatusPill>
                        )}
                      </td>
                      <td>
                        {position.isHidden ? (
                          <span className="exec-visibility hidden">
                            <EyeOff size={14} /> Hidden
                          </span>
                        ) : (
                          <span className="exec-visibility">
                            <Eye size={14} /> Visible
                          </span>
                        )}
                      </td>
                      <td>
                        <div className="exec-row-actions">
                          {assignment ? (
                            <>
                              <button
                                type="button"
                                className="exec-icon-button"
                                title="Change assigned member"
                                onClick={() => openAssignModal([id])}
                              >
                               <UserPlus size={16} color="#f97316" />
                              </button>
                              <button
                                type="button"
                                className="exec-icon-button exec-danger-icon"
                                title="Remove assigned member"
                                onClick={() =>
                                  setConfirmAction({
                                    title: "Remove appointment",
                                    description: `Remove ${getUserName(assignment.user)} from ${getPositionTitle(position)}? The appointment will be moved to executive history.`,
                                    confirmLabel: "Remove appointment",
                                    onConfirm: async () => {
                                      await removeAssignment(assignment);
                                      setConfirmAction(null);
                                    },
                                  })
                                }
                              >
                                                                <UserMinus size={16} color="red" />
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="exec-icon-button"
                              title="Assign a member"
                              onClick={() => openAssignModal([id])}
                            >
                             <UserPlus size={16} color="#f97316" />
                            </button>
                          )}
                          <button
                            type="button"
                            className="exec-icon-button"
                            title="Edit position"
                            onClick={() => openEditPosition(position)}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            className="exec-icon-button exec-danger-icon"
                            title="Delete position"
                            onClick={() => requestDeletePosition(position)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No matching positions"
            description="Try changing your search or filters, or create a new position."
            action={
              <button
                type="button"
                className="exec-button exec-button-primary"
                onClick={openCreatePosition}
              >
                <Plus size={16} /> Create position
              </button>
            }
          />
        )}
      </section>

      <section className="exec-panel exec-tree-panel">
        <div className="exec-panel-heading">
          <div>
            <h2>Hierarchy view</h2>
            <p>
              Position relationships based on parent position assignments.
            </p>
          </div>
          <Network size={19} />
        </div>

        {hierarchy.roots.length ? (
          <div className="exec-tree">
            {renderPositionTree(
              hierarchy.sortPositions(hierarchy.roots)
            )}
          </div>
        ) : (
          <EmptyState
            title="No hierarchy to display"
            description="Create positions and define their parent relationships to build the hierarchy."
          />
        )}
      </section>
    </>
  );

  const renderAppointments = () => (
    <>
      <div className="exec-page-heading">
        <div>
          <div className="exec-eyebrow">PEOPLE AND APPOINTMENTS</div>
          <h1>Executive appointments</h1>
          <p>
            Manage active appointments, update contact details and review
            member assignments.
          </p>
        </div>

        <div className="exec-heading-actions">
          <button
            type="button"
            className="exec-button exec-button-secondary"
            onClick={exportAssignments}
          >
            <ArrowDown size={16} />
            Export
          </button>
          <button
            type="button"
            className="exec-button exec-button-primary"
            onClick={() => openAssignModal()}
          >
            <UserPlus size={17} />
            New appointment
          </button>
        </div>
      </div>

      <section className="exec-panel">
        <div className="exec-toolbar">
          <div className="exec-search">
            <Search size={17} />
            <input
              value={assignmentSearch}
              onChange={(event) => setAssignmentSearch(event.target.value)}
              placeholder="Search member, position, email or phone..."
            />
          </div>
        </div>

        {selectedAssignmentIds.length > 0 && (
          <div className="exec-selection-bar">
            <span>{selectedAssignmentIds.length} appointments selected</span>
            <button
              type="button"
              className="exec-button exec-button-danger exec-button-small"
              onClick={() =>
                setConfirmAction({
                  title: "Remove selected appointments",
                  description:
                    "The selected appointments will be removed from the active executive team and recorded in executive history.",
                  confirmLabel: "Remove appointments",
                  onConfirm: bulkRemoveAssignments,
                })
              }
            >
              <Trash2 size={15} />
              Remove selected
            </button>
            <button
              type="button"
              className="exec-text-button"
              onClick={() => setSelectedAssignmentIds([])}
            >
              Clear selection
            </button>
          </div>
        )}

        {filteredAssignments.length ? (
          <div className="exec-table-wrap">
            <table className="exec-table">
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      checked={
                        filteredAssignments.length > 0 &&
                        filteredAssignments.every((item) =>
                          selectedAssignmentIds.includes(String(getId(item)))
                        )
                      }
                      onChange={() => {
                        const ids = filteredAssignments.map((item) =>
                          String(getId(item))
                        );
                        const allSelected = ids.every((id) =>
                          selectedAssignmentIds.includes(id)
                        );

                        setSelectedAssignmentIds((current) =>
                          allSelected
                            ? current.filter((id) => !ids.includes(id))
                            : [...new Set([...current, ...ids])]
                        );
                      }}
                      aria-label="Select all displayed appointments"
                    />
                  </th>
                  <th>Member</th>
                  <th>Position</th>
                  <th>Category</th>
                  <th>Contact</th>
                  <th>Appointed</th>
                  <th className="exec-align-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAssignments.map((assignment) => {
                  const id = String(getId(assignment));
                  const user = assignment.user || {};

                  return (
                    <tr key={id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedAssignmentIds.includes(id)}
                          onChange={() => toggleAssignmentSelection(id)}
                          aria-label={`Select appointment for ${getUserName(user)}`}
                        />
                      </td>
                      <td>
                        <div className="exec-member-cell">
                          <div className="exec-avatar">
                            {initials(getUserName(user))}
                          </div>
                          <div>
                            <strong>{getUserName(user)}</strong>
                            <span>{user.email || "No email recorded"}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <strong>{assignment.position?.title || "—"}</strong>
                      </td>
                      <td>{assignment.position?.category || "—"}</td>
                      <td>
                        <div className="exec-contact-cell">
                          <span>
                            <Phone size={13} />
                            {assignment.customPhone || user.phone || "—"}
                          </span>
                          <span>
                            <Mail size={13} />
                            {assignment.customEmail || user.email || "—"}
                          </span>
                        </div>
                      </td>
                      <td>
                        {formatDate(
                          assignment.createdAt || assignment.assignedAt
                        )}
                      </td>
                      <td>
                        <div className="exec-row-actions">
                          <button
                            type="button"
                            className="exec-icon-button"
                            title="Edit appointment contacts"
                            onClick={() => openContactEditor(assignment)}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            className="exec-icon-button exec-danger-icon"
                            title="Remove appointment"
                            onClick={() =>
                              setConfirmAction({
                                title: "Remove appointment",
                                description: `Remove ${getUserName(user)} from ${assignment.position?.title || "this position"}? The backend will record the appointment in executive history.`,
                                confirmLabel: "Remove appointment",
                                onConfirm: async () => {
                                  await removeAssignment(assignment);
                                  setConfirmAction(null);
                                },
                              })
                            }
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No active appointments found"
            description="Appointments will appear here once members have been assigned to positions."
            action={
              <button
                type="button"
                className="exec-button exec-button-primary"
                onClick={() => openAssignModal()}
              >
               <UserPlus size={16} color="#f97316" /> Create appointment
              </button>
            }
          />
        )}
      </section>
    </>
  );

  const renderMembers = () => (
    <>
      <div className="exec-page-heading">
        <div>
          <div className="exec-eyebrow">MEMBER DIRECTORY</div>
          <h1>Find and appoint members</h1>
          <p>
            Search the member directory using backend pagination, then select
            a member and assign one or more positions.
          </p>
        </div>
        <div className="exec-heading-actions">
          <span className="exec-result-count">
            {userTotal} members found
          </span>
        </div>
      </div>

      <section className="exec-panel">
        <div className="exec-toolbar">
          <div className="exec-search exec-search-large">
            <Search size={17} />
            <input
              value={userSearch}
              onChange={(event) => {
                setUserSearch(event.target.value);
                setUserPage(1);
              }}
              placeholder="Search members by name or other available details..."
            />
          </div>
          <button
            type="button"
            className="exec-button exec-button-secondary"
            onClick={() => fetchUsers(userSearch, userPage)}
          >
            <RefreshCw size={15} />
            Search
          </button>
        </div>

        {users.length ? (
          <>
            <div className="exec-member-grid">
              {users.map((user) => {
                const assigned = assignments.filter(
                  (item) => String(item.userId || item.user?.id) === String(getId(user))
                );

                return (
                  <article className="exec-member-card" key={getId(user)}>
                    <div className="exec-member-card-top">
                      <div className="exec-avatar exec-avatar-large">
                        {user.profileImage ? (
                          <img src={user.profileImage} alt="" />
                        ) : (
                          initials(getUserName(user))
                        )}
                      </div>
                      <StatusPill muted>
                        {assigned.length
                          ? `${assigned.length} active role${assigned.length === 1 ? "" : "s"}`
                          : "No active role"}
                      </StatusPill>
                    </div>

                    <h3>{getUserName(user)}</h3>
                    <p>{user.email || "No email recorded"}</p>

                    {user.membership_number && (
                      <span className="exec-member-number">
                        {user.membership_number}
                      </span>
                    )}

                    <button
                      type="button"
                      className="exec-button exec-button-secondary exec-full-button"
                      onClick={() => {
                        setAssignUser(user);
                        setAssignPositionIds([]);
                        setAssignModal(true);
                      }}
                    >
                     <UserPlus size={16} color="#f97316" />
                      Assign to position
                    </button>
                  </article>
                );
              })}
            </div>

            <div className="exec-pagination">
              <span>
                Page {userPage} of {Math.max(1, Number(userPages) || 1)}
              </span>
              <div>
                <button
                  type="button"
                  className="exec-button exec-button-secondary exec-button-small"
                  disabled={userPage <= 1}
                  onClick={() => setUserPage((page) => Math.max(1, page - 1))}
                >
                  <ChevronRight className="exec-flip" size={15} />
                  Previous
                </button>
                <button
                  type="button"
                  className="exec-button exec-button-secondary exec-button-small"
                  disabled={userPage >= userPages}
                  onClick={() => setUserPage((page) => page + 1)}
                >
                  Next
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </>
        ) : (
          <EmptyState
            title="No members found"
            description="Try another search term. Member results are loaded from the executive users endpoint."
          />
        )}
      </section>
    </>
  );

  const renderInsights = () => {
    const recentAssignments = getArray(stats, ["recentAssignments"]);
    const recentHistory = getArray(stats, [
      "recentHistory",
      "history",
      "assignmentHistory",
    ]);
    const byCategory = getArray(stats, ["byCategory", "categories"]);

    return (
      <>
        <div className="exec-page-heading">
          <div>
            <div className="exec-eyebrow">REPORTING AND OVERSIGHT</div>
            <h1>Executive insights</h1>
            <p>
              Review position coverage, category distribution, recent
              appointments and historical changes.
            </p>
          </div>
          <button
            type="button"
            className="exec-button exec-button-secondary"
            onClick={() => fetchAll(false)}
          >
            <RefreshCw size={16} />
            Refresh insights
          </button>
        </div>

        <div className="exec-metrics-grid">
          <Metric
            label="Positions"
            value={stats.totalPositions ?? stats.total ?? positions.length}
            icon={BriefcaseBusiness}
          />
          <Metric
            label="Filled"
            value={stats.filledPositions ?? stats.filled ?? assignments.length}
            icon={CheckCircle2}
          />
          <Metric
            label="Vacant"
            value={
              stats.vacantPositions ??
              stats.vacant ??
              positionStats.vacant
            }
            icon={AlertCircle}
          />
          <Metric
            label="Completion"
            value={`${stats.completionRate ?? positionStats.completion}%`}
            icon={Award}
          />
        </div>

        <div className="exec-overview-grid">
          <section className="exec-panel">
            <div className="exec-panel-heading">
              <div>
                <h2>Category distribution</h2>
                <p>Breakdown supplied by the backend statistics endpoint.</p>
              </div>
              <BarChart3 size={19} />
            </div>

            {byCategory.length ? (
              <div className="exec-category-list">
                {byCategory.map((item, index) => {
                  const name =
                    item.category || item.name || item.title || "Other";
                  const total =
                    item.total ?? item.count ?? item.positions ?? 0;
                  const filled = item.filled ?? item.assigned ?? 0;
                  const percentage =
                    total > 0
                      ? Math.round((filled / total) * 100)
                      : 0;

                  return (
                    <div className="exec-category-row" key={`${name}-${index}`}>
                      <div className="exec-category-info">
                        <strong>{name}</strong>
                        <span>{filled} filled / {total} total</span>
                      </div>
                      <div className="exec-category-bar">
                        <span style={{ width: `${percentage}%` }} />
                      </div>
                      <b>{percentage}%</b>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                title="No category data"
                description="No category breakdown was returned by the statistics endpoint."
              />
            )}
          </section>

          <section className="exec-panel">
            <div className="exec-panel-heading">
              <div>
                <h2>Recent appointments</h2>
                <p>Latest appointments reported by the backend.</p>
              </div>
              <Users size={19} />
            </div>

            {recentAssignments.length ? (
              <div className="exec-history-list">
                {recentAssignments.map((item, index) => (
                  <div className="exec-history-item" key={getId(item) || index}>
                    <div className="exec-history-icon">
                     <UserPlus size={16} color="#f97316" />
                    </div>
                    <div>
                      <strong>{getUserName(item.user || item)}</strong>
                      <span>
                        {item.position?.title ||
                          item.positionTitle ||
                          "Position"}
                      </span>
                    </div>
                    <small>
                      {formatDate(item.createdAt || item.assignedAt)}
                    </small>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No recent appointments"
                description="Recent appointments will be shown here."
              />
            )}
          </section>
        </div>

        <section className="exec-panel">
          <div className="exec-panel-heading">
            <div>
              <h2>Executive history</h2>
              <p>
                Recent removals and historical changes returned by the
                statistics endpoint.
              </p>
            </div>
            <History size={19} />
          </div>

          {recentHistory.length ? (
            <div className="exec-table-wrap">
              <table className="exec-table">
                <thead>
                  <tr>
                    <th>Member</th>
                    <th>Position</th>
                    <th>Change date</th>
                    <th>Record</th>
                  </tr>
                </thead>
                <tbody>
                  {recentHistory.map((item, index) => (
                    <tr key={getId(item) || index}>
                      <td>
                        {getUserName(item.user || item)}
                      </td>
                      <td>
                        {item.position?.title ||
                          item.positionTitle ||
                          item.title ||
                          "—"}
                      </td>
                      <td>
                        {formatDate(
                          item.removedAt ||
                            item.endDate ||
                            item.createdAt ||
                            item.updatedAt
                        )}
                      </td>
                      <td>
                        <StatusPill muted>
                          {item.action || item.status || "Historical record"}
                        </StatusPill>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="No history records"
              description="Historical executive changes will appear here after appointments are removed."
            />
          )}
        </section>
      </>
    );
  };

  const renderOrgChart = () => {
  const roots = tree?.length
    ? tree.map(normalizeNode).sort((a, b) => a.sortOrder - b.sortOrder)
    : hierarchy.sortPositions(hierarchy.roots).map(normalizeNode);

  return (
    <>
      <div className="exec-page-heading">
        <div>
          <div className="exec-eyebrow">ORGANISATION CHART</div>
          <h1>Executive hierarchy</h1>
          <p>
            Visual view of the leadership structure, showing reporting
            relationships and appointment status across all positions.
          </p>
        </div>
        <button
          type="button"
          className="exec-button exec-button-secondary"
          onClick={() => fetchAll(false)}
        >
          <RefreshCw size={16} />
          Refresh chart
        </button>
      </div>

      <section className="exec-panel">
        <div className="exec-panel-heading">
          <div>
            <h2>Executive organisation chart</h2>
            <p>{positions.length} positions · {assignments.length} active appointments</p>
          </div>
          <Network size={19} />
        </div>

        {roots.length ? (
          <div className="exec-org-canvas">
            {roots.map((root) => renderOrgNode(root))}
          </div>
        ) : (
          <EmptyState
            title="No structure to display"
            description="Create positions and set parent relationships to build the chart."
          />
        )}
      </section>
    </>
  );
};

 const tabs = [
  { id: "structure", label: "Structure", icon: Network },
  { id: "overview", label: "Overview", icon: BarChart3 },
   { id: "org-chart", label: "Org chart", icon: GitBranch },
  { id: "appointments", label: "Appointments", icon: Users },
  { id: "members", label: "Members", icon: UserPlus },
  { id: "insights", label: "Insights & history", icon: History },
   { id: "certificates", label: "Certificates", icon: Award, isExternal: true },
];
  return (
    <div className="exec-admin">
      <style>{`
        .exec-admin {
          --exec-navy: #142d4e;
          --exec-navy-dark: #0e223d;
          --exec-blue: #285b91;
          --exec-text: #172b43;
          --exec-muted: #718096;
          --exec-border: #e5eaf0;
          --exec-surface: #ffffff;
          --exec-background: #f5f7fa;
          color: var(--exec-text);
          width: 100%;
          min-height: 100%;
          padding: 26px;
          background: var(--exec-background);
          box-sizing: border-box;
          font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        }

        .exec-admin *, .exec-admin *::before, .exec-admin *::after {
          box-sizing: border-box;
        }

        .exec-admin button, .exec-modal-backdrop button {
          font: inherit;
        }

        .exec-topbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 18px;
          margin-bottom: 22px;
        }

        .exec-brandline {
          display: flex;
          align-items: center;
          gap: 10px;
          color: var(--exec-muted);
          font-size: 12px;
          font-weight: 650;
          letter-spacing: .08em;
          text-transform: uppercase;
        }

        .exec-brand-mark {
          width: 34px;
          height: 34px;
          border-radius: 10px;
          display: grid;
          place-items: center;
          color: white;
          background: var(--exec-navy);
        }

        .exec-topbar-right {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .exec-page-heading {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 20px;
          margin: 6px 0 22px;
        }

        .exec-eyebrow {
          color: var(--exec-blue);
          font-size: 10px;
          font-weight: 800;
          letter-spacing: .14em;
          margin-bottom: 8px;
        }

        .exec-page-heading h1 {
          color: var(--exec-navy-dark);
          font-size: clamp(24px, 3vw, 31px);
          line-height: 1.15;
          letter-spacing: -.04em;
          margin: 0;
          font-weight: 760;
        }

        .exec-page-heading p {
          color: var(--exec-muted);
          font-size: 13px;
          margin: 8px 0 0;
          line-height: 1.6;
          max-width: 680px;
        }

        .exec-heading-actions {
          display: flex;
          align-items: center;
          gap: 9px;
          flex-wrap: wrap;
        }

        .exec-button {
          min-height: 39px;
          border: 1px solid transparent;
          border-radius: 8px;
          padding: 0 14px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          cursor: pointer;
          font-size: 12px;
          font-weight: 700;
          transition: background .18s ease, border-color .18s ease, transform .18s ease;
          white-space: nowrap;
        }

        .exec-button:disabled {
          opacity: .45;
          cursor: not-allowed;
        }

        .exec-button:not(:disabled):active {
          transform: translateY(1px);
        }

        .exec-button-primary {
          background: #1d426d;
          color: white;
        }

        .exec-button-primary:hover {
          background: #1d426d;
        }

        .exec-button-secondary {
          background: white;
          border-color: var(--exec-border);
          color: var(--exec-text);
        }

        .exec-button-secondary:hover {
          background: #f7f9fc;
          border-color: #cbd5e1;
        }

        .exec-button-danger {
          background: #a93636;
          color: white;
        }

        .exec-button-danger:hover {
          background: #8f2929;
        }

        .exec-button-small {
          min-height: 32px;
          padding: 0 10px;
          font-size: 11px;
        }

        .exec-full-button {
          width: 100%;
          margin-top: 17px;
        }

        .exec-icon-button {
          width: 33px;
          height: 33px;
          display: inline-grid;
          place-items: center;
          flex: 0 0 auto;
          color: #64748b;
          border: 1px solid transparent;
          border-radius: 7px;
          background: transparent;
          cursor: pointer;
          transition: .16s ease;
        }

        .exec-icon-button:hover {
          color: var(--exec-navy);
          background: #edf2f8;
          border-color: #e1e8f0;
        }

        .exec-danger-icon:hover {
          color: #a93636;
          background: #fff1f1;
          border-color: #f3d1d1;
        }

        .exec-text-button {
          border: 0;
          background: transparent;
          color: var(--exec-blue);
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }

        .exec-tabs {
          display: flex;
          gap: 5px;
          align-items: center;
          overflow-x: auto;
          border-bottom: 1px solid var(--exec-border);
          margin-bottom: 24px;
          scrollbar-width: thin;
        }

        .exec-tab {
          border: 0;
          background: transparent;
          color: #718096;
          padding: 13px 14px;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-size: 12px;
          font-weight: 700;
          white-space: nowrap;
          border-bottom: 2px solid transparent;
          cursor: pointer;
        }

        .exec-tab:hover {
          color: var(--exec-navy);
        }

        .exec-tab.active {
          color: var(--exec-navy);
          border-bottom-color: var(--exec-blue);
        }

        .exec-metrics-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 14px;
          margin-bottom: 17px;
        }

        .exec-metric {
          background: white;
          border: 1px solid var(--exec-border);
          border-radius: 11px;
          padding: 17px 18px;
          min-width: 0;
          box-shadow: 0 2px 7px rgba(20, 45, 78, .025);
        }

        .exec-metric-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          color: var(--exec-muted);
          font-size: 11px;
          font-weight: 650;
        }

        .exec-metric-icon {
          width: 32px;
          height: 32px;
          display: grid;
          place-items: center;
          color: var(--exec-blue);
          background: #edf3f9;
          border-radius: 8px;
        }

        .exec-metric > strong {
          display: block;
          margin-top: 13px;
          color: var(--exec-navy-dark);
          font-size: 28px;
          line-height: 1;
          letter-spacing: -.04em;
        }

        .exec-metric > small {
          display: block;
          color: #8a97a8;
          font-size: 10px;
          margin-top: 8px;
        }

        .exec-overview-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 16px;
          margin-bottom: 16px;
        }

        .exec-panel {
          min-width: 0;
          background: var(--exec-surface);
          border: 1px solid var(--exec-border);
          border-radius: 11px;
          padding: 19px;
          margin-bottom: 16px;
          box-shadow: 0 2px 7px rgba(20, 45, 78, .025);
        }

        .exec-overview-grid .exec-panel {
          margin-bottom: 0;
        }

        .exec-panel-heading {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 17px;
          color: #8290a2;
        }

        .exec-panel-heading h2 {
          color: var(--exec-navy-dark);
          font-size: 14px;
          margin: 0;
          font-weight: 750;
        }

        .exec-panel-heading p {
          color: var(--exec-muted);
          font-size: 11px;
          margin: 5px 0 0;
          line-height: 1.5;
        }

        .exec-coverage-number {
          display: flex;
          align-items: baseline;
          gap: 9px;
          margin: 24px 0 14px;
        }

        .exec-coverage-number strong {
          color: var(--exec-navy);
          font-size: 36px;
          letter-spacing: -.05em;
        }

        .exec-coverage-number span {
          color: var(--exec-muted);
          font-size: 11px;
        }

        .exec-progress-track, .exec-category-bar {
          width: 100%;
          height: 8px;
          background: #edf1f5;
          border-radius: 20px;
          overflow: hidden;
        }

        .exec-progress-value, .exec-category-bar span {
          display: block;
          height: 100%;
          background: var(--exec-blue);
          border-radius: inherit;
          transition: width .3s ease;
        }

        .exec-coverage-legend {
          display: flex;
          flex-wrap: wrap;
          gap: 16px;
          margin-top: 19px;
        }

        .exec-coverage-legend span {
          display: flex;
          align-items: center;
          gap: 6px;
          color: var(--exec-muted);
          font-size: 10px;
        }

        .exec-coverage-legend strong {
          color: var(--exec-text);
        }

        .exec-coverage-legend i {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          display: inline-block;
        }

        .exec-legend-filled { background: #285b91; }
        .exec-legend-vacant { background: #c1cad5; }
        .exec-legend-hidden { background: #9aa8b8; }

        .exec-quick-actions {
          display: flex;
          flex-direction: column;
        }

        .exec-quick-action {
          display: flex;
          align-items: center;
          gap: 12px;
          width: 100%;
          padding: 12px 0;
          border: 0;
          border-bottom: 1px solid #edf0f4;
          background: transparent;
          text-align: left;
          cursor: pointer;
          color: var(--exec-text);
        }

        .exec-quick-action:last-child {
          border-bottom: 0;
        }

        .exec-quick-action > span {
          width: 35px;
          height: 35px;
          border-radius: 8px;
          display: grid;
          place-items: center;
          color: var(--exec-blue);
          background: #edf3f9;
        }

        .exec-quick-action > div {
          flex: 1;
          min-width: 0;
        }

        .exec-quick-action strong, .exec-quick-action small {
          display: block;
        }

        .exec-quick-action strong {
          font-size: 12px;
        }

        .exec-quick-action small {
          color: var(--exec-muted);
          font-size: 10px;
          margin-top: 4px;
        }

        .exec-quick-action > svg {
          color: #a0acba;
        }

        .exec-category-list {
          display: flex;
          flex-direction: column;
          gap: 17px;
        }

        .exec-category-row {
          display: grid;
          grid-template-columns: minmax(100px, 1fr) minmax(60px, 1.2fr) 38px;
          align-items: center;
          gap: 12px;
        }

        .exec-category-info strong, .exec-category-info span {
          display: block;
        }

        .exec-category-info strong {
          font-size: 11px;
          color: var(--exec-text);
        }

        .exec-category-info span {
          font-size: 10px;
          color: var(--exec-muted);
          margin-top: 4px;
        }

        .exec-category-bar {
          height: 6px;
        }

        .exec-category-row > b {
          text-align: right;
          font-size: 10px;
          color: var(--exec-muted);
        }

        .exec-recent-list, .exec-history-list {
          display: flex;
          flex-direction: column;
        }

        .exec-recent-item, .exec-history-item {
          display: flex;
          align-items: center;
          gap: 11px;
          padding: 10px 0;
          border-bottom: 1px solid #edf0f4;
          min-width: 0;
        }

        .exec-recent-item:last-child, .exec-history-item:last-child {
          border-bottom: 0;
        }

        .exec-avatar {
          width: 34px;
          height: 34px;
          flex: 0 0 auto;
          display: grid;
          place-items: center;
          overflow: hidden;
          border-radius: 50%;
          color: var(--exec-navy);
          background: #eaf0f6;
          font-size: 10px;
          font-weight: 800;
        }

        .exec-avatar img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .exec-recent-copy {
          min-width: 0;
          flex: 1;
        }

        .exec-recent-copy strong, .exec-recent-copy span {
          display: block;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .exec-recent-copy strong {
          color: var(--exec-text);
          font-size: 11px;
        }

        .exec-recent-copy span {
          color: var(--exec-muted);
          font-size: 10px;
          margin-top: 4px;
        }

        .exec-recent-item > small, .exec-history-item > small {
          color: var(--exec-muted);
          font-size: 10px;
          white-space: nowrap;
        }

        .exec-toolbar {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
          margin-bottom: 15px;
        }

        .exec-search {
          display: flex;
          align-items: center;
          gap: 9px;
          flex: 1 1 260px;
          min-width: 190px;
          height: 39px;
          padding: 0 11px;
          color: #8391a2;
          border: 1px solid var(--exec-border);
          border-radius: 8px;
          background: white;
        }

        .exec-search:focus-within {
          border-color: #8ba8c7;
          box-shadow: 0 0 0 3px rgba(40, 91, 145, .07);
        }

        .exec-search input {
          width: 100%;
          min-width: 0;
          border: 0;
          outline: 0;
          color: var(--exec-text);
          background: transparent;
          font-size: 11px;
        }

        .exec-search input::placeholder {
          color: #9aa6b5;
        }

        .exec-search-large {
          flex: 1 1 450px;
        }

        .exec-filter {
          display: flex;
          align-items: center;
          gap: 7px;
          height: 39px;
          padding: 0 10px;
          border: 1px solid var(--exec-border);
          border-radius: 8px;
          color: #8391a2;
        }

        .exec-filter select, .exec-select-inline {
          height: 37px;
          border: 0;
          outline: 0;
          background: transparent;
          color: var(--exec-text);
          font-size: 11px;
          min-width: 110px;
        }

        .exec-select-inline {
          border: 1px solid var(--exec-border);
          border-radius: 8px;
          padding: 0 10px;
          background: white;
        }

        .exec-structure-summary {
          display: flex;
          gap: 18px;
          flex-wrap: wrap;
          color: var(--exec-muted);
          font-size: 10px;
          margin: 5px 0 13px;
        }

        .exec-selection-bar {
          display: flex;
          align-items: center;
          gap: 12px;
          flex-wrap: wrap;
          padding: 10px 12px;
          margin-bottom: 12px;
          border: 1px solid #dce6f0;
          border-radius: 8px;
          background: #f5f8fb;
        }

        .exec-selection-bar > span {
          flex: 1;
          color: var(--exec-navy);
          font-size: 11px;
          font-weight: 750;
        }

        .exec-table-wrap {
          width: 100%;
          overflow-x: auto;
          border: 1px solid #edf0f4;
          border-radius: 8px;
        }

        .exec-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
          white-space: nowrap;
        }

        .exec-table th {
          padding: 12px 11px;
          color: #728197;
          background: #f8fafc;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: .06em;
          text-transform: uppercase;
          border-bottom: 1px solid var(--exec-border);
        }

        .exec-table td {
          padding: 12px 11px;
          color: #4a5b70;
          font-size: 10px;
          border-bottom: 1px solid #edf0f4;
          vertical-align: middle;
        }

        .exec-table tbody tr:last-child td {
          border-bottom: 0;
        }

        .exec-table tbody tr:hover {
          background: #fbfcfe;
        }

        .exec-table input[type="checkbox"] {
          accent-color: var(--exec-navy);
          width: 14px;
          height: 14px;
          cursor: pointer;
        }

        .exec-align-right {
          text-align: right !important;
        }

        .exec-position-cell {
          min-width: 145px;
          max-width: 230px;
        }

        .exec-position-cell > strong {
          display: block;
          color: var(--exec-text);
          font-size: 11px;
          white-space: normal;
        }

        .exec-position-tags {
          display: flex;
          gap: 5px;
          align-items: center;
          margin-top: 4px;
          min-width: 0;
        }

        .exec-position-tags > span:last-child {
          color: #8a97a8;
          overflow: hidden;
          text-overflow: ellipsis;
          font-size: 9px;
        }

        .exec-mini-label {
          display: inline-flex;
          align-items: center;
          border-radius: 4px;
          padding: 3px 5px;
          color: #53677e;
          background: #edf1f5;
          font-size: 9px;
          font-weight: 700;
        }

        .exec-row-actions {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 2px;
        }

        .exec-status {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 5px 8px;
          border-radius: 5px;
          color: #285b91;
          background: #edf3f9;
          font-size: 9px;
          font-weight: 750;
        }

        .exec-status-muted {
          color: #718096;
          background: #f0f2f5;
        }

        .exec-visibility {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          color: #53677e;
          font-size: 10px;
        }

        .exec-visibility.hidden {
          color: #8a6570;
        }

        .exec-person-inline, .exec-assigned-name {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          color: var(--exec-text);
          font-size: 10px;
        }

        .exec-online-dot {
          display: inline-block;
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #4e9479;
          flex: 0 0 auto;
        }

        .exec-tree-panel {
          margin-top: 16px;
        }


                /* ===== Org chart tab ===== */

        .exec-org-canvas {
          padding: 34px 16px 40px;
          background-color: #fff;
          background-image: radial-gradient(#e9eef3 0.8px, transparent 0.8px);
          background-size: 20px 20px;
          border-radius: 8px;
          overflow-x: auto;
        }

        .exec-org-node {
          display: flex;
          flex-direction: column;
          align-items: center;
          width: 100%;
          min-width: 0;
        }

        .exec-org-card {
          width: 100%;
          max-width: 320px;
          min-width: 0;
          background: #fff;
          border: 1px solid #dfe6ed;
          border-top: 3px solid var(--exec-node-color, #526477);
          border-radius: 6px;
          padding: 12px;
          box-shadow: 0 3px 10px rgba(24, 49, 75, 0.05);
          transition: box-shadow .2s, transform .2s, border-color .2s;
        }

        .exec-org-card.occupied:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 18px rgba(24, 49, 75, 0.1);
          border-color: #aebdcb;
        }

        .exec-org-card.vacant {
          border-style: dashed;
          border-top-style: solid;
          background: #fafbfc;
        }

        .exec-org-card-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 6px;
          margin-bottom: 11px;
          min-width: 0;
        }

        .exec-org-category {
          color: var(--exec-node-color, #526477);
          font-size: 8px;
          font-weight: 800;
          letter-spacing: .65px;
          text-transform: uppercase;
          overflow-wrap: anywhere;
        }

        .exec-org-status {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-size: 8px;
          font-weight: 700;
          white-space: nowrap;
          flex-shrink: 0;
        }

        .exec-org-status.active { color: #4f7564; }
        .exec-org-status.active > span {
          width: 6px; height: 6px; border-radius: 50%; background: #608674;
        }

        .exec-org-status.vacant {
          color: #9a8054;
          background: #f6f0e4;
          padding: 4px 6px;
          border-radius: 3px;
        }

        .exec-org-person {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
        }

        .exec-org-avatar {
          width: 46px; height: 46px;
          flex: 0 0 auto;
          display: grid;
          place-items: center;
          border-radius: 4px;
          background: var(--exec-node-light, #edf1f5);
          color: var(--exec-node-color, #526477);
          font-size: 14px;
          font-weight: 750;
          overflow: hidden;
        }

        .exec-org-avatar img { width: 100%; height: 100%; object-fit: cover; }

        .exec-org-person-info { min-width: 0; flex: 1; }
        .exec-org-person-info h4 {
          margin: 0 0 4px;
          font-size: 12px;
          font-weight: 750;
          color: #2c4158;
          line-height: 1.35;
          overflow-wrap: anywhere;
        }
        .exec-org-person-info p {
          margin: 0;
          font-size: 10px;
          color: #52667c;
          font-weight: 600;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }
        .exec-org-level {
          display: inline-block;
          margin-top: 5px;
          font-size: 8px;
          color: #94a0ad;
        }

        .exec-org-desc {
          margin: 10px 0 0;
          padding-top: 9px;
          border-top: 1px solid #edf0f3;
          font-size: 9px;
          line-height: 1.55;
          color: #8290a0;
          overflow-wrap: anywhere;
        }

        .exec-org-footer {
          display: flex;
          align-items: center;
          gap: 6px;
          margin-top: 11px;
          padding-top: 9px;
          border-top: 1px solid #edf0f3;
        }
        .exec-org-footer.vacant-footer {
          color: #9b8868;
          font-size: 9px;
        }

        .exec-org-action {
          width: 28px; height: 28px;
          display: inline-grid;
          place-items: center;
          border: 1px solid #e3e8ee;
          background: #fff;
          color: #587087;
          border-radius: 4px;
          text-decoration: none;
        }
        .exec-org-action:hover { background: #edf2f7; color: #173f68; }
        .exec-org-action.whatsapp { color: #547b69; }
        .exec-org-action.whatsapp:hover { background: #edf4ef; color: #3f6c55; }

        /* connectors */
        .exec-org-children {
          display: flex;
          flex-direction: column;
          align-items: center;
          width: 100%;
        }
        .exec-org-line-down {
          width: 1px; height: 24px; background: #aab8c6;
        }
        .exec-org-children-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(min(230px, 100%), 1fr));
          justify-items: center;
          align-items: start;
          gap: 26px 16px;
          width: 100%;
          padding-top: 20px;
          position: relative;
        }
        .exec-org-children-grid::before {
          content: "";
          position: absolute;
          top: 0; left: 12%; right: 12%;
          height: 1px;
          background: #aab8c6;
        }
        .exec-org-child {
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: center;
          width: 100%;
          min-width: 0;
        }
        .exec-org-line-up {
          width: 1px; height: 20px;
          background: #aab8c6;
          position: absolute;
          top: -20px;
        }

        @media (max-width: 600px) {
          .exec-org-children {
            align-items: stretch;
            padding-left: 12px;
            border-left: 1px solid #b5c1cd;
          }
          .exec-org-line-down { align-self: center; height: 16px; }
          .exec-org-children-grid {
            grid-template-columns: minmax(0, 1fr);
            padding-top: 0;
          }
          .exec-org-children-grid::before { display: none; }
          .exec-org-child { padding-left: 12px; align-items: stretch; }
          .exec-org-child::before {
            content: "";
            position: absolute;
            left: -12px; top: 24px;
            width: 24px; height: 1px;
            background: #b5c1cd;
          }
          .exec-org-line-up { display: none; }
        }

        .exec-tree {
          border-top: 1px solid #edf0f4;
        }

        .exec-tree-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          min-height: 55px;
          padding: 8px 10px 8px calc(10px + var(--tree-depth) * 24px);
          border-bottom: 1px solid #edf0f4;
        }

        .exec-tree-main, .exec-tree-meta {
          display: flex;
          align-items: center;
          gap: 9px;
          min-width: 0;
        }

        .exec-tree-branch {
          display: grid;
          place-items: center;
          color: #8a9aad;
          flex: 0 0 auto;
        }

        .exec-tree-title {
          min-width: 0;
        }

        .exec-tree-title strong, .exec-tree-title span {
          display: block;
        }

        .exec-tree-title strong {
          color: var(--exec-text);
          font-size: 11px;
        }

        .exec-tree-title span {
          color: var(--exec-muted);
          font-size: 9px;
          margin-top: 4px;
        }

        .exec-tree-meta {
          justify-content: flex-end;
        }

        .exec-member-cell {
          display: flex;
          align-items: center;
          gap: 9px;
          min-width: 160px;
        }

        .exec-member-cell > div:last-child {
          min-width: 0;
        }

        .exec-member-cell strong, .exec-member-cell span {
          display: block;
          max-width: 180px;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .exec-member-cell strong {
          color: var(--exec-text);
          font-size: 10px;
        }

        .exec-member-cell span {
          color: var(--exec-muted);
          font-size: 9px;
          margin-top: 4px;
        }

        .exec-contact-cell {
          display: flex;
          flex-direction: column;
          gap: 5px;
        }

        .exec-contact-cell span {
          display: flex;
          align-items: center;
          gap: 5px;
          color: #64748b;
          font-size: 9px;
        }

        .exec-member-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
        }

        .exec-member-card {
          min-width: 0;
          border: 1px solid var(--exec-border);
          border-radius: 9px;
          padding: 15px;
          background: white;
        }

        .exec-member-card-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }

        .exec-avatar-large {
          width: 43px;
          height: 43px;
          font-size: 12px;
        }

        .exec-member-card h3 {
          color: var(--exec-navy);
          font-size: 13px;
          margin: 13px 0 5px;
        }

        .exec-member-card p {
          color: var(--exec-muted);
          font-size: 10px;
          margin: 0;
          overflow-wrap: anywhere;
        }

        .exec-member-number {
          display: inline-block;
          margin-top: 9px;
          color: #7b8ba0;
          font-size: 9px;
        }

        .exec-result-count {
          color: var(--exec-muted);
          font-size: 11px;
        }

        .exec-pagination {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-top: 17px;
          color: var(--exec-muted);
          font-size: 10px;
        }

        .exec-pagination > div {
          display: flex;
          gap: 7px;
        }

        .exec-flip {
          transform: rotate(180deg);
        }

        .exec-history-item {
          padding: 12px 0;
        }

        .exec-history-icon {
          width: 32px;
          height: 32px;
          display: grid;
          place-items: center;
          border-radius: 8px;
          color: var(--exec-blue);
          background: #edf3f9;
          flex: 0 0 auto;
        }

        .exec-history-item > div:nth-child(2) {
          flex: 1;
          min-width: 0;
        }

        .exec-history-item strong, .exec-history-item span {
          display: block;
        }

        .exec-history-item strong {
          color: var(--exec-text);
          font-size: 11px;
        }

        .exec-history-item span {
          color: var(--exec-muted);
          font-size: 10px;
          margin-top: 4px;
        }

        .exec-empty {
          min-height: 150px;
          padding: 24px 15px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
        }

        .exec-empty-icon {
          width: 42px;
          height: 42px;
          display: grid;
          place-items: center;
          color: #6f8196;
          background: #f0f3f7;
          border-radius: 10px;
        }

        .exec-empty h3 {
          color: var(--exec-text);
          font-size: 12px;
          margin: 12px 0 5px;
        }

        .exec-empty p {
          color: var(--exec-muted);
          font-size: 10px;
          line-height: 1.6;
          max-width: 340px;
          margin: 0 0 12px;
        }

        .exec-loading {
          min-height: 350px;
          display: grid;
          place-items: center;
          color: var(--exec-muted);
          font-size: 12px;
        }

        .exec-spinner {
          width: 22px;
          height: 22px;
          border: 2px solid #dbe3ec;
          border-top-color: var(--exec-blue);
          border-radius: 50%;
          animation: exec-spin .7s linear infinite;
          margin: 0 auto 10px;
        }

        @keyframes exec-spin {
          to { transform: rotate(360deg); }
        }

        .exec-modal-backdrop {
          position: fixed;
          inset: 0;
          z-index: 2147483000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 18px;
          background: rgba(8, 20, 36, .58);
          backdrop-filter: blur(3px);
        }

        .exec-modal {
          width: min(100%, 540px);
          max-height: min(88vh, 820px);
          display: flex;
          flex-direction: column;
          overflow: hidden;
          background: white;
          border: 1px solid rgba(255,255,255,.5);
          border-radius: 13px;
          box-shadow: 0 24px 80px rgba(5, 20, 40, .25);
        }

        .exec-modal-wide {
          width: min(100%, 720px);
        }

        .exec-modal-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 15px;
          padding: 19px 21px;
          border-bottom: 1px solid var(--exec-border);
        }

        .exec-modal-header h2 {
          color: var(--exec-navy);
          font-size: 16px;
          margin: 0;
        }

        .exec-modal-header p {
          color: var(--exec-muted);
          font-size: 10px;
          line-height: 1.5;
          margin: 6px 0 0;
        }

        .exec-modal-content {
          padding: 20px 21px;
          overflow-y: auto;
        }

        .exec-form {
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        .exec-form-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 13px;
        }

        .exec-field {
          display: flex;
          flex-direction: column;
          gap: 6px;
          min-width: 0;
        }

        .exec-field.full {
          grid-column: 1 / -1;
        }

        .exec-field label {
          color: #465970;
          font-size: 10px;
          font-weight: 750;
        }

        .exec-field input, .exec-field select, .exec-field textarea {
          width: 100%;
          min-height: 39px;
          padding: 9px 10px;
          border: 1px solid #dfe5ec;
          border-radius: 7px;
          outline: 0;
          background: white;
          color: var(--exec-text);
          font-size: 11px;
        }

        .exec-field textarea {
          min-height: 75px;
          resize: vertical;
        }

        .exec-field input:focus, .exec-field select:focus, .exec-field textarea:focus {
          border-color: #8ba8c7;
          box-shadow: 0 0 0 3px rgba(40, 91, 145, .07);
        }

        .exec-field-hint {
          color: #8996a6;
          font-size: 9px;
          line-height: 1.5;
        }

        .exec-check-row {
          display: flex;
          align-items: flex-start;
          gap: 9px;
          padding: 10px;
          border: 1px solid #e8edf2;
          border-radius: 7px;
          background: #fafbfd;
        }

        .exec-check-row input {
          margin-top: 2px;
          accent-color: var(--exec-navy);
        }

        .exec-check-row strong, .exec-check-row small {
          display: block;
        }

        .exec-check-row strong {
          color: var(--exec-text);
          font-size: 10px;
        }

        .exec-check-row small {
          color: var(--exec-muted);
          font-size: 9px;
          margin-top: 3px;
          line-height: 1.5;
        }

        .exec-modal-footer {
          display: flex;
          justify-content: flex-end;
          gap: 8px;
          padding-top: 16px;
          margin-top: 4px;
          border-top: 1px solid #edf0f4;
        }

        .exec-user-picker {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .exec-user-results {
          display: flex;
          flex-direction: column;
          gap: 6px;
          max-height: 210px;
          overflow-y: auto;
        }

        .exec-user-option {
          display: flex;
          align-items: center;
          gap: 10px;
          width: 100%;
          padding: 9px;
          border: 1px solid #e7ecf1;
          border-radius: 8px;
          background: white;
          text-align: left;
          cursor: pointer;
        }

        .exec-user-option.selected {
          border-color: #7597ba;
          background: #f2f6fa;
        }

        .exec-user-option > div:nth-child(2) {
          flex: 1;
          min-width: 0;
        }

        .exec-user-option strong, .exec-user-option small {
          display: block;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .exec-user-option strong {
          color: var(--exec-text);
          font-size: 10px;
        }

        .exec-user-option small {
          color: var(--exec-muted);
          font-size: 9px;
          margin-top: 3px;
        }

        .exec-position-picker {
          display: flex;
          flex-direction: column;
          gap: 6px;
          max-height: 240px;
          overflow-y: auto;
          border: 1px solid #e7ecf1;
          border-radius: 8px;
          padding: 8px;
        }

        .exec-position-option {
          display: flex;
          align-items: center;
          gap: 9px;
          padding: 9px;
          border-radius: 6px;
          cursor: pointer;
        }

        .exec-position-option:hover {
          background: #f5f7fa;
        }

        .exec-position-option input {
          accent-color: var(--exec-navy);
        }

        .exec-position-option > span {
          flex: 1;
          min-width: 0;
        }

        .exec-position-option strong, .exec-position-option small {
          display: block;
        }

        .exec-position-option strong {
          color: var(--exec-text);
          font-size: 10px;
        }

        .exec-position-option small {
          color: var(--exec-muted);
          font-size: 9px;
          margin-top: 3px;
        }

        .exec-picker-heading {
          color: #465970;
          font-size: 10px;
          font-weight: 750;
          margin: 4px 0 2px;
        }

        .exec-selected-user {
          display: flex;
          align-items: center;
          gap: 9px;
          padding: 10px;
          border-radius: 8px;
          background: #f1f5f9;
        }

        .exec-selected-user > div:nth-child(2) {
          flex: 1;
          min-width: 0;
        }

        .exec-selected-user strong, .exec-selected-user small {
          display: block;
        }

        .exec-selected-user strong {
          color: var(--exec-text);
          font-size: 10px;
        }

        .exec-selected-user small {
          color: var(--exec-muted);
          font-size: 9px;
          margin-top: 3px;
        }

        .exec-warning {
          display: flex;
          gap: 9px;
          padding: 11px;
          color: #775d30;
          background: #fbf7ed;
          border: 1px solid #eee3c8;
          border-radius: 8px;
          font-size: 10px;
          line-height: 1.5;
        }

        .exec-toast {
          position: fixed;
          z-index: 2147483640;
          right: 22px;
          bottom: 22px;
          display: flex;
          align-items: center;
          gap: 9px;
          max-width: min(420px, calc(100vw - 30px));
          padding: 12px 15px;
          border-radius: 8px;
          color: white;
          background: #173b5f;
          box-shadow: 0 10px 35px rgba(10, 28, 48, .2);
          font-size: 11px;
          font-weight: 650;
        }

        .exec-toast.error {
          background: #963c3c;
        }

        .exec-toast svg {
          flex: 0 0 auto;
        }

        .exec-refreshing {
          opacity: .65;
          pointer-events: none;
        }

        @media (max-width: 1100px) {
          .exec-metrics-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .exec-member-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 760px) {
          .exec-admin {
            padding: 17px 13px 25px;
          }

          .exec-page-heading {
            align-items: flex-start;
            flex-direction: column;
          }

          .exec-heading-actions {
            width: 100%;
          }

          .exec-overview-grid {
            grid-template-columns: 1fr;
          }

          .exec-tree-row {
            align-items: flex-start;
            flex-direction: column;
            gap: 8px;
          }

          .exec-tree-meta {
            padding-left: 24px;
            flex-wrap: wrap;
          }

          .exec-member-grid {
            grid-template-columns: 1fr;
          }

          .exec-modal-backdrop {
            align-items: flex-end;
            padding: 0;
          }

          .exec-modal, .exec-modal-wide {
            width: 100%;
            max-height: 92dvh;
            border-radius: 15px 15px 0 0;
          }

          .exec-form-grid {
            grid-template-columns: 1fr;
          }

          .exec-field.full {
            grid-column: auto;
          }

          .exec-toast {
            right: 12px;
            bottom: 12px;
          }
        }

        @media (max-width: 480px) {
          .exec-metrics-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 8px;
          }

          .exec-metric {
            padding: 13px;
          }

          .exec-metric > strong {
            font-size: 23px;
          }

          .exec-metric-top {
            font-size: 10px;
          }

          .exec-metric-icon {
            width: 28px;
            height: 28px;
          }

          .exec-tabs {
            margin-right: -13px;
            padding-right: 13px;
          }

          .exec-tab {
            padding: 12px 10px;
            font-size: 10px;
          }

          .exec-panel {
            padding: 14px;
          }

          .exec-category-row {
            grid-template-columns: minmax(80px, 1fr) minmax(45px, 1fr) 32px;
            gap: 8px;
          }

          .exec-pagination {
            align-items: flex-start;
            flex-direction: column;
          }
        }
      `}</style>

      <div className="exec-topbar">
        <div className="exec-brandline">
          <span className="exec-brand-mark">
            <ShieldCheck size={18} />
          </span>
          ZUCA Portal <span>/</span> Administration
        </div>

        <div className="exec-topbar-right">
          <button
            type="button"
            className="exec-button exec-button-secondary exec-button-small"
            onClick={() => fetchAll(false)}
            disabled={refreshing}
          >
            <RefreshCw
              size={14}
              className={refreshing ? "exec-refreshing" : ""}
            />
            {refreshing ? "Refreshing..." : "Refresh data"}
          </button>
        </div>
      </div>

      <nav className="exec-tabs" aria-label="Executive management sections">
        {tabs.map((tab) => {
          const Icon = tab.icon;

          return (
            <button
              type="button"
              key={tab.id}
              className={cx(
                "exec-tab",
                activeTab === tab.id && "active"
              )}
              onClick={() => {
                if (tab.id === "certificates") {
                  navigate("/admin/certificates");
                } else {
                  setActiveTab(tab.id);
                }
              }}
            >
              <Icon size={16} />
              {tab.label}
            </button>
          );
        })}
      </nav>

      {loading ? (
        <div className="exec-loading">
          <div>
            <div className="exec-spinner" />
            Loading executive management...
          </div>
        </div>
      ) : (
        <div className={refreshing ? "exec-refreshing" : ""}>
          {activeTab === "structure" && renderStructure()}
          {activeTab === "overview" && renderOverview()}
          {activeTab === "org-chart" && renderOrgChart()}
          {activeTab === "appointments" && renderAppointments()}
          {activeTab === "members" && renderMembers()}
          {activeTab === "insights" && renderInsights()}
        </div>
      )}

      {positionModal && (
        <Modal
          title={editingPosition ? "Edit position" : "Create position"}
          subtitle="Configure the position and its place in the organisational structure."
          onClose={() => setPositionModal(false)}
        >
          <form className="exec-form" onSubmit={savePosition}>
            <div className="exec-form-grid">
              <div className="exec-field full">
                <label htmlFor="exec-position-title">Position title *</label>
                <input
                  id="exec-position-title"
                  value={positionForm.title}
                  onChange={(event) =>
                    setPositionForm((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                  placeholder="Enter position title"
                  required
                />
              </div>

              <div className="exec-field">
                <label htmlFor="exec-position-category">Category *</label>
                <input
                  id="exec-position-category"
                  list="exec-category-options"
                  value={positionForm.category}
                  onChange={(event) =>
                    setPositionForm((current) => ({
                      ...current,
                      category: event.target.value,
                    }))
                  }
                  placeholder="Enter or select category"
                  required
                />
                <datalist id="exec-category-options">
                  {categories.map((category) => (
                    <option value={category} key={category} />
                  ))}
                </datalist>
                <span className="exec-field-hint">
                  Categories are dynamic. You can enter a new category.
                </span>
              </div>

              <div className="exec-field">
                <label htmlFor="exec-position-level">Level</label>
                <input
                  id="exec-position-level"
                  type="number"
                  min="0"
                  value={positionForm.level}
                  onChange={(event) =>
                    setPositionForm((current) => ({
                      ...current,
                      level: event.target.value,
                    }))
                  }
                />
              </div>

              <div className="exec-field">
                <label htmlFor="exec-position-parent">Parent position</label>
                <select
                  id="exec-position-parent"
                  value={positionForm.parentId}
                  onChange={(event) =>
                    setPositionForm((current) => ({
                      ...current,
                      parentId: event.target.value,
                    }))
                  }
                >
                  <option value="">No parent — top-level position</option>
                  {positions
                    .filter(
                      (position) =>
                        String(getId(position)) !==
                        String(getId(editingPosition))
                    )
                    .map((position) => (
                      <option
                        key={getId(position)}
                        value={getId(position)}
                      >
                        {position.title} ({position.category || "No category"})
                      </option>
                    ))}
                </select>
                <span className="exec-field-hint">
                  Select the position this role reports to.
                </span>
              </div>

              <div className="exec-field">
                <label htmlFor="exec-position-order">Display order</label>
                <input
                  id="exec-position-order"
                  type="number"
                  value={positionForm.sortOrder}
                  onChange={(event) =>
                    setPositionForm((current) => ({
                      ...current,
                      sortOrder: event.target.value,
                    }))
                  }
                />
              </div>

              <div className="exec-field full">
                <label htmlFor="exec-position-description">Description</label>
                <textarea
                  id="exec-position-description"
                  value={positionForm.description}
                  onChange={(event) =>
                    setPositionForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  placeholder="Describe the responsibilities of this position..."
                />
              </div>
            </div>

            <label className="exec-check-row">
              <input
                type="checkbox"
                checked={positionForm.isDefault}
                onChange={(event) =>
                  setPositionForm((current) => ({
                    ...current,
                    isDefault: event.target.checked,
                  }))
                }
              />
              <span>
                <strong>Default position</strong>
                <small>
                  Mark this as a default system position. Deleting a default
                  position requires the backend force option.
                </small>
              </span>
            </label>

            <label className="exec-check-row">
              <input
                type="checkbox"
                checked={positionForm.isHidden}
                onChange={(event) =>
                  setPositionForm((current) => ({
                    ...current,
                    isHidden: event.target.checked,
                  }))
                }
              />
              <span>
                <strong>Hide this position</strong>
                <small>
                  Hidden positions remain manageable in this administration
                  interface.
                </small>
              </span>
            </label>

            <div className="exec-modal-footer">
              <button
                type="button"
                className="exec-button exec-button-secondary"
                onClick={() => setPositionModal(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="exec-button exec-button-primary"
                disabled={saving}
              >
                {saving ? "Saving..." : editingPosition ? "Save changes" : "Create position"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {assignModal && (
        <Modal
          title="Assign executive member"
          subtitle="Choose a member and one or more positions. The backend validates each appointment."
          onClose={() => setAssignModal(false)}
          wide
        >
          <div className="exec-user-picker">
            {assignUser ? (
              <div className="exec-selected-user">
                <div className="exec-avatar">
                  {initials(getUserName(assignUser))}
                </div>
                <div>
                  <strong>{getUserName(assignUser)}</strong>
                  <small>{assignUser.email || "No email recorded"}</small>
                </div>
                <button
                  type="button"
                  className="exec-text-button"
                  onClick={() => setAssignUser(null)}
                >
                  Change member
                </button>
              </div>
            ) : (
              <>
                <div className="exec-picker-heading">1. Select a member</div>
                <div className="exec-search">
                  <Search size={16} />
                  <input
                    value={userSearch}
                    onChange={(event) => {
                      setUserSearch(event.target.value);
                      setUserPage(1);
                    }}
                    placeholder="Search members..."
                  />
                </div>

                <div className="exec-user-results">
                  {users.map((user) => (
                    <button
                      type="button"
                      key={getId(user)}
                      className={cx(
                        "exec-user-option",
                        String(getId(assignUser)) === String(getId(user)) &&
                          "selected"
                      )}
                      onClick={() => setAssignUser(user)}
                    >
                      <div className="exec-avatar">
                        {initials(getUserName(user))}
                      </div>
                      <div>
                        <strong>{getUserName(user)}</strong>
                        <small>{user.email || user.membership_number || "Member"}</small>
                      </div>
                      {String(getId(assignUser)) === String(getId(user)) && (
                        <Check size={16} />
                      )}
                    </button>
                  ))}

                  {!users.length && (
                    <p className="exec-field-hint">
                      No members found for this search.
                    </p>
                  )}
                </div>

                <div className="exec-pagination">
                  <span>
                    Page {userPage} of {Math.max(1, Number(userPages) || 1)}
                  </span>
                  <div>
                    <button
                      type="button"
                      className="exec-button exec-button-secondary exec-button-small"
                      disabled={userPage <= 1}
                      onClick={() => setUserPage((page) => Math.max(1, page - 1))}
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      className="exec-button exec-button-secondary exec-button-small"
                      disabled={userPage >= userPages}
                      onClick={() => setUserPage((page) => page + 1)}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </>
            )}

            <div className="exec-picker-heading">
              2. Select positions ({assignPositionIds.length} selected)
            </div>

            <div className="exec-position-picker">
              {positions.map((position) => {
                const id = String(getId(position));
                const existing = assignmentByPosition.get(id);
                const selected = assignPositionIds.includes(id);

                return (
                  <label className="exec-position-option" key={id}>
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleAssignPosition(id)}
                    />
                    <span>
                      <strong>{getPositionTitle(position)}</strong>
                      <small>
                        {position.category || "Uncategorised"} · Level{" "}
                        {position.level ?? "—"}
                        {position.isHidden ? " · Hidden" : ""}
                      </small>
                    </span>
                    {existing && (
                      <StatusPill muted>
                        Occupied
                      </StatusPill>
                    )}
                  </label>
                );
              })}

              {!positions.length && (
                <p className="exec-field-hint">
                  No positions are available. Create a position first.
                </p>
              )}
            </div>

            <div className="exec-warning">
              <AlertCircle size={16} />
              <span>
                Occupied positions are shown so the structure remains visible.
                The backend will decide whether an appointment is allowed and
                return any skipped or failed items.
              </span>
            </div>

            <div className="exec-modal-footer">
              <button
                type="button"
                className="exec-button exec-button-secondary"
                onClick={() => setAssignModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="exec-button exec-button-primary"
                onClick={submitAssignment}
                disabled={saving || !assignUser || !assignPositionIds.length}
              >
                {saving
                  ? "Processing..."
                  : `Submit ${assignPositionIds.length || ""} appointment${assignPositionIds.length === 1 ? "" : "s"}`}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {contactModal && editingAssignment && (
        <Modal
          title="Edit appointment contacts"
          subtitle={`Update the custom contact information for ${getUserName(editingAssignment.user)}.`}
          onClose={() => setContactModal(false)}
        >
          <form className="exec-form" onSubmit={saveContactDetails}>
            <div className="exec-field">
              <label htmlFor="exec-custom-phone">Custom phone</label>
              <input
                id="exec-custom-phone"
                type="tel"
                value={contactForm.customPhone}
                onChange={(event) =>
                  setContactForm((current) => ({
                    ...current,
                    customPhone: event.target.value,
                  }))
                }
                placeholder="Enter executive contact phone"
              />
              <span className="exec-field-hint">
                Leave blank if the member's normal phone number should be used.
              </span>
            </div>

            <div className="exec-field">
              <label htmlFor="exec-custom-email">Custom email</label>
              <input
                id="exec-custom-email"
                type="email"
                value={contactForm.customEmail}
                onChange={(event) =>
                  setContactForm((current) => ({
                    ...current,
                    customEmail: event.target.value,
                  }))
                }
                placeholder="Enter executive contact email"
              />
              <span className="exec-field-hint">
                Leave blank if the member's normal email should be used.
              </span>
            </div>

            <div className="exec-modal-footer">
              <button
                type="button"
                className="exec-button exec-button-secondary"
                onClick={() => setContactModal(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="exec-button exec-button-primary"
                disabled={saving}
              >
                {saving ? "Saving..." : "Save contact details"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {confirmAction && (
        <Modal
          title={confirmAction.title}
          subtitle={confirmAction.description}
          onClose={() => setConfirmAction(null)}
        >
          <div className="exec-warning">
            <AlertCircle size={17} />
            <span>
              Please review this action before continuing. This operation will
              update the executive records.
            </span>
          </div>

          <div className="exec-modal-footer">
            <button
              type="button"
              className="exec-button exec-button-secondary"
              onClick={() => setConfirmAction(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="exec-button exec-button-danger"
              disabled={saving || confirmAction.disabled}
              onClick={confirmAction.onConfirm}
            >
              {saving
                ? "Processing..."
                : confirmAction.confirmLabel || "Confirm"}
            </button>
          </div>
        </Modal>
      )}

      {toast && (
        <div
          className={cx(
            "exec-toast",
            toast.type === "error" && "error"
          )}
          role="status"
        >
          {toast.type === "error" ? (
            <AlertCircle size={17} />
          ) : (
            <CheckCircle2 size={17} />
          )}
          {toast.message}
        </div>
      )}
    </div>
  );
}

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { useAuthStore } from "@/stores/auth";
import { useToastStore } from "@/stores/toast";
import { axiosInstance } from "@/plugins/axios";
import { getImageUrl, handleImageError } from "@/helpers/imageHelper";
import { getTimezoneLabel } from "@/utils/dateUtils";
import { downloadFile } from "@/utils/downloadFile";
import Pagination from "@/components/common/Pagination.vue";
import EmptyState from "@/components/common/EmptyState.vue";
import {
  ShieldCheck,
  Monitor,
  Smartphone,
  Tablet,
  Globe,
  Cpu,
  Clock,
  Search,
  Filter,
  Calendar,
  Copy,
  Check,
  Eye,
  X,
  RefreshCw,
  AlertTriangle,
  FileSpreadsheet,
  Loader2,
  LogIn,
  LogOut,
  PlusCircle,
  Edit3,
  Trash2,
  ShieldAlert,
  Activity,
  Server,
  User as UserIcon,
  ChevronRight,
  ChevronDown,
} from "lucide-vue-next";

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const toastStore = useToastStore();
const activeTimezoneLabel = computed(() => getTimezoneLabel());

// Audit Logs State
const logs = ref([]);
const meta = ref({
  current_page: 1,
  last_page: 1,
  per_page: 15,
  total: 0,
  from: 0,
  to: 0,
});
const loading = ref(true);
const error = ref(null);

// Current Active Session Info (from backend + browser fallback)
const currentSession = ref(null);
const browserTimezone = ref(Intl.DateTimeFormat().resolvedOptions().timeZone);
const screenRes = ref(`${window.screen.width} × ${window.screen.height}`);
const rawUserAgent = ref(navigator.userAgent);

// Filter & Pagination Controls
const CATEGORY_OPTIONS = [
  { value: "", label: "All Categories" },
  { value: "auth", label: "Authentication" },
  { value: "create", label: "Create" },
  { value: "update", label: "Update" },
  { value: "delete", label: "Delete" },
  { value: "export", label: "Export" },
];

const STATUS_OPTIONS = [
  { value: "", label: "All Statuses" },
  { value: "success", label: "Success" },
  { value: "failed", label: "Failed" },
];

const CODE_OPTIONS = [
  { value: "", label: "All Codes" },
  { value: "401", label: "401 Unauthorized" },
  { value: "403", label: "403 Forbidden" },
  { value: "404", label: "404 Not Found" },
  { value: "422", label: "422 Validation Error" },
  { value: "429", label: "429 Too Many Requests" },
  { value: "5xx", label: "5xx Server Error" },
];

const METHOD_OPTIONS = [
  { value: "", label: "All Methods" },
  { value: "GET", label: "GET" },
  { value: "POST", label: "POST" },
  { value: "PUT_PATCH", label: "PUT / PATCH" },
  { value: "DELETE", label: "DELETE" },
];

const validCategories = CATEGORY_OPTIONS.map((o) => o.value).filter(Boolean);
const validStatuses = STATUS_OPTIONS.map((o) => o.value).filter(Boolean);
const validCodes = CODE_OPTIONS.map((o) => o.value).filter(Boolean);
const validMethods = METHOD_OPTIONS.map((o) => o.value).filter(Boolean);

const searchQuery = ref(
  typeof route.query.search === "string"
    ? route.query.search.trim()
    : typeof route.query.q === "string"
      ? route.query.q.trim()
      : ""
);
const categoryFilter = ref(
  (() => {
    const raw =
      typeof route.query.category === "string"
        ? route.query.category
        : typeof route.query.activity_type === "string"
          ? route.query.activity_type
          : "";
    return validCategories.includes(raw.toLowerCase()) ? raw.toLowerCase() : "";
  })()
);
const statusFilter = ref(
  typeof route.query.status === "string" && validStatuses.includes(route.query.status.toLowerCase())
    ? route.query.status.toLowerCase()
    : ""
);
const codeFilter = ref(
  typeof route.query.code === "string" && validCodes.includes(route.query.code)
    ? route.query.code
    : ""
);
const methodFilter = ref(
  typeof route.query.method === "string" && validMethods.includes(route.query.method.toUpperCase())
    ? route.query.method.toUpperCase()
    : ""
);
const showTimePicker = ref(false);
const timePickerError = ref("");

const QUICK_RANGES = [
  { key: "today", label: "Today", today: true },
  { key: "15m", label: "Last 15 minutes", minutes: 15 },
  { key: "1h", label: "Last 1 hour", minutes: 60 },
  { key: "24h", label: "Last 24 hours", minutes: 24 * 60 },
  { key: "7d", label: "Last 7 days", days: 7 },
  { key: "30d", label: "Last 30 days", days: 30 },
  { key: "90d", label: "Last 90 days", days: 90 },
];

const validQuickKeys = QUICK_RANGES.map((r) => r.key);
const initialRange = (() => {
  if (typeof route.query.range === "string") {
    if (validQuickKeys.includes(route.query.range)) return route.query.range;
    if (route.query.range === "custom" && route.query.start_date && route.query.end_date) {
      return "custom";
    }
  }
  if (route.query.start_date && route.query.end_date) {
    return "custom";
  }
  return "7d";
})();

const selectedRange = ref(initialRange);
const customStart = ref(
  typeof route.query.start_date === "string" ? route.query.start_date.slice(0, 16) : ""
);
const customEnd = ref(
  typeof route.query.end_date === "string" ? route.query.end_date.slice(0, 16) : ""
);
const draftCustomStart = ref(customStart.value);
const draftCustomEnd = ref(customEnd.value);
const rangeRefreshTick = ref(0);
const perPage = ref(15);
const currentPage = ref(1);

const pad2 = (n) => String(n).padStart(2, "0");

const toWibParts = (date) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return map;
};

const toWibApiDateTime = (date) => {
  const p = toWibParts(date);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
};

const toWibInputLocal = (date) => {
  const p = toWibParts(date);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
};

const MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

const formatWibDisplay = (isoOrSql) => {
  if (!isoOrSql) return "";
  const m = String(isoOrSql).match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
  if (!m) return isoOrSql;
  const [, y, mo, d, hh = "00", mm = "00"] = m;
  return `${d} ${MONTHS_ID[Number(mo) - 1] || mo} ${y} ${hh}:${mm}`;
};

const computedRangeBounds = computed(() => {
  // Touch tick so clicking Refresh recalculates relative ranges
  void rangeRefreshTick.value;
  if (selectedRange.value === "custom" && customStart.value && customEnd.value) {
    return {
      start_date: customStart.value.replace("T", " "),
      end_date: customEnd.value.replace("T", " "),
      label: "Custom",
    };
  }
  const preset = QUICK_RANGES.find((r) => r.key === selectedRange.value) || QUICK_RANGES.find((r) => r.key === "7d");
  const now = new Date();
  if (preset.today) {
    const p = toWibParts(now);
    return {
      start_date: `${p.year}-${p.month}-${p.day} 00:00:00`,
      end_date: toWibApiDateTime(now),
      label: preset.label,
    };
  }
  let start;
  if (preset.minutes) {
    start = new Date(now.getTime() - preset.minutes * 60 * 1000);
  } else {
    start = new Date(now.getTime() - (preset.days - 1) * 24 * 60 * 60 * 1000);
  }
  return {
    start_date: preset.minutes ? toWibApiDateTime(start) : `${toWibParts(start).year}-${toWibParts(start).month}-${toWibParts(start).day} 00:00:00`,
    end_date: toWibApiDateTime(now),
    label: preset.label,
  };
});

const activeRangeButtonLabel = computed(() => {
  if (selectedRange.value === "custom" && customStart.value && customEnd.value) {
    return `${formatWibDisplay(customStart.value)} – ${formatWibDisplay(customEnd.value)}`;
  }
  return computedRangeBounds.value.label;
});

const activeDateRangeLabel = computed(() => {
  const b = computedRangeBounds.value;
  return `${b.label} · ${formatWibDisplay(b.start_date)} – ${formatWibDisplay(b.end_date)} WIB`;
});

const syncUrlQuery = () => {
  const nextQuery = {};
  if (searchQuery.value.trim()) {
    nextQuery.search = searchQuery.value.trim();
  }
  if (categoryFilter.value) {
    nextQuery.category = categoryFilter.value;
  }
  if (statusFilter.value) {
    nextQuery.status = statusFilter.value;
  }
  if (codeFilter.value) {
    nextQuery.code = codeFilter.value;
  }
  if (methodFilter.value) {
    nextQuery.method = methodFilter.value;
  }
  if (selectedRange.value !== "7d") {
    nextQuery.range = selectedRange.value;
  }
  if (selectedRange.value === "custom" && customStart.value && customEnd.value) {
    nextQuery.start_date = customStart.value;
    nextQuery.end_date = customEnd.value;
  }
  router.replace({ query: nextQuery }).catch(() => {});
};

const selectQuickRange = (key) => {
  selectedRange.value = key;
  timePickerError.value = "";
  showTimePicker.value = false;
  rangeRefreshTick.value += 1;
  syncUrlQuery();
  currentPage.value = 1;
  fetchAuditLogs(1);
};

const openTimePicker = () => {
  if (!showTimePicker.value) {
    if (selectedRange.value === "custom" && customStart.value && customEnd.value) {
      draftCustomStart.value = customStart.value;
      draftCustomEnd.value = customEnd.value;
    } else {
      const now = new Date();
      const weekAgo = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
      draftCustomStart.value = toWibInputLocal(weekAgo);
      draftCustomEnd.value = toWibInputLocal(now);
    }
    timePickerError.value = "";
  }
  showTimePicker.value = !showTimePicker.value;
};

const applyCustomRange = () => {
  timePickerError.value = "";
  if (!draftCustomStart.value || !draftCustomEnd.value) {
    timePickerError.value = "Start and end date/time are required.";
    return;
  }
  const s = new Date(draftCustomStart.value);
  const e = new Date(draftCustomEnd.value);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) {
    timePickerError.value = "Invalid date/time format.";
    return;
  }
  if (e < s) {
    timePickerError.value = "End time must be after start time.";
    return;
  }
  const diffDays = (e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24);
  if (diffDays > 90) {
    timePickerError.value = "Custom range cannot exceed 90 days.";
    return;
  }
  customStart.value = draftCustomStart.value;
  customEnd.value = draftCustomEnd.value;
  selectedRange.value = "custom";
  showTimePicker.value = false;
  syncUrlQuery();
  currentPage.value = 1;
  fetchAuditLogs(1);
};

const refreshAuditLogs = () => {
  rangeRefreshTick.value += 1;
  fetchAuditLogs(currentPage.value);
};

const activeFilterChips = computed(() => {
  const chips = [];
  if (searchQuery.value.trim()) {
    chips.push({ key: "search", label: "Search", value: searchQuery.value.trim() });
  }
  if (categoryFilter.value) {
    const opt = CATEGORY_OPTIONS.find((o) => o.value === categoryFilter.value);
    chips.push({ key: "category", label: "Category", value: opt?.label || categoryFilter.value });
  }
  if (statusFilter.value) {
    const opt = STATUS_OPTIONS.find((o) => o.value === statusFilter.value);
    chips.push({ key: "status", label: "Status", value: opt?.label || statusFilter.value });
  }
  if (codeFilter.value) {
    const opt = CODE_OPTIONS.find((o) => o.value === codeFilter.value);
    chips.push({ key: "code", label: "Code", value: opt?.label || codeFilter.value });
  }
  if (methodFilter.value) {
    const opt = METHOD_OPTIONS.find((o) => o.value === methodFilter.value);
    chips.push({ key: "method", label: "Method", value: opt?.label || methodFilter.value });
  }
  return chips;
});

const removeFilterChip = (key) => {
  if (key === "search") searchQuery.value = "";
  else if (key === "category") categoryFilter.value = "";
  else if (key === "status") statusFilter.value = "";
  else if (key === "code") codeFilter.value = "";
  else if (key === "method") methodFilter.value = "";
};

const filterByText = (val) => {
  if (!val || val === "—" || val === "-") return;
  searchQuery.value = String(val).trim();
};

const filterByCategory = (cat) => {
  const normalized = String(cat || "").toLowerCase();
  if (validCategories.includes(normalized)) {
    categoryFilter.value = normalized;
  }
};

const filterByStatusCode = (statusCode) => {
  const code = Number(statusCode || 0);
  if (!code) return;
  statusFilter.value = code >= 400 ? "failed" : "success";
  const codeStr = String(code);
  if (validCodes.includes(codeStr)) {
    codeFilter.value = codeStr;
  } else if (code >= 500) {
    codeFilter.value = "5xx";
  } else {
    codeFilter.value = "";
  }
};

// Detail Modal, Inline Expand & Copy Feedback State
const selectedLog = ref(null);
const expandedLogIds = ref(new Set());
const copiedKey = ref(null);

const toggleExpandRow = (id) => {
  const next = new Set(expandedLogIds.value);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  expandedLogIds.value = next;
};

const getCategoryBadgeClass = (category) => {
  switch (String(category || "").toLowerCase()) {
    case "auth":
      return "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800";
    case "create":
      return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800";
    case "update":
      return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800";
    case "delete":
      return "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800";
    case "export":
      return "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800";
    default:
      return "bg-gray-100 text-gray-700 border-gray-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
  }
};

const getStatusMeta = (statusCode) => {
  const code = Number(statusCode || 0);
  if (!code) return { label: "—", cls: "text-gray-400" };
  if (code >= 400) {
    return {
      label: `Failed · ${code}`,
      cls: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800",
    };
  }
  return {
    label: `Success · ${code}`,
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
  };
};

let debounceTimer = null;
let auditAbortController = null;

// Current user display helpers
const currentUserName = computed(
  () => currentSession.value?.user?.name || authStore.user?.name || "N/A"
);
const currentUserEmail = computed(
  () => currentSession.value?.user?.email || authStore.user?.email || "N/A"
);
const currentUserRoles = computed(() => {
  const roles =
    currentSession.value?.user?.roles || authStore.user?.roles || [];
  if (Array.isArray(roles) && roles.length > 0) {
    return roles
      .map((r) => {
        const name = typeof r === "string" ? r : r?.name || "";
        return name.toLowerCase() === "hr"
          ? "HR"
          : name.charAt(0).toUpperCase() + name.slice(1);
      })
      .join(", ");
  }
  return authStore.user?.role || "User";
});

const currentDevice = computed(() => {
  return (
    currentSession.value?.device || {
      browser_label: "Web Browser",
      os_label: navigator.platform || "OS",
      device_type: "Desktop",
    }
  );
});

const currentIpAddress = computed(
  () => currentSession.value?.ip_address || "127.0.0.1"
);

const currentRawUa = computed(
  () => currentSession.value?.user_agent || rawUserAgent.value
);

const hasActiveFilters = computed(() => {
  return (
    searchQuery.value.trim() !== "" ||
    categoryFilter.value !== "" ||
    statusFilter.value !== "" ||
    codeFilter.value !== "" ||
    methodFilter.value !== "" ||
    selectedRange.value !== "7d"
  );
});

// Fetch paginated audit logs from backend
const fetchAuditLogs = async (page = 1) => {
  if (auditAbortController) {
    auditAbortController.abort();
  }
  auditAbortController = new AbortController();
  const currentController = auditAbortController;

  loading.value = true;
  error.value = null;

  try {
    const params = {
      page,
      row_per_page: perPage.value,
    };

    if (searchQuery.value.trim() !== "") {
      params.search = searchQuery.value.trim();
    }
    if (categoryFilter.value) {
      params.category = categoryFilter.value;
    }
    if (statusFilter.value) {
      params.status = statusFilter.value;
    }
    if (codeFilter.value) {
      params.code = codeFilter.value;
    }
    if (methodFilter.value) {
      params.method = methodFilter.value;
    }
    const bounds = computedRangeBounds.value;
    if (bounds.start_date) {
      params.start_date = bounds.start_date;
    }
    if (bounds.end_date) {
      params.end_date = bounds.end_date;
    }

    const response = await axiosInstance.get("/cti/audit-logs", {
      params,
      signal: currentController.signal,
    });
    const payload = response.data?.data || {};

    logs.value = payload.data || [];
    meta.value = payload.meta || {
      current_page: page,
      last_page: 1,
      per_page: perPage.value,
      total: 0,
      from: 0,
      to: 0,
    };
    currentPage.value = meta.value.current_page || page;

    if (payload.current_session) {
      currentSession.value = payload.current_session;
    }
  } catch (err) {
    if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") {
      return;
    }
    error.value =
      err?.response?.data?.message ||
      "Failed to load user audit activity logs. Please try again.";
  } finally {
    if (auditAbortController === currentController) {
      loading.value = false;
    }
  }
};

// Debounced global search watcher (400ms)
watch(searchQuery, () => {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    syncUrlQuery();
    currentPage.value = 1;
    fetchAuditLogs(1);
  }, 400);
});

watch([categoryFilter, statusFilter, codeFilter, methodFilter], () => {
  syncUrlQuery();
  currentPage.value = 1;
  fetchAuditLogs(1);
});

watch(perPage, () => {
  currentPage.value = 1;
  fetchAuditLogs(1);
});

const resetFilters = () => {
  searchQuery.value = "";
  categoryFilter.value = "";
  statusFilter.value = "";
  codeFilter.value = "";
  methodFilter.value = "";
  selectedRange.value = "7d";
  customStart.value = "";
  customEnd.value = "";
  rangeRefreshTick.value += 1;
  syncUrlQuery();
  currentPage.value = 1;
  fetchAuditLogs(1);
};

const goToPage = (page) => {
  if (page < 1 || page > meta.value.last_page || loading.value) return;
  currentPage.value = page;
  fetchAuditLogs(page);
};

const visiblePages = computed(() => {
  const total = meta.value.last_page || 1;
  const current = meta.value.current_page || 1;
  const delta = 2;
  const pages = [];

  for (
    let i = Math.max(1, current - delta);
    i <= Math.min(total, current + delta);
    i++
  ) {
    pages.push(i);
  }
  return pages;
});

// Device & Activity Visual Helpers
const getDeviceIcon = (deviceType) => {
  const normalized = (deviceType || "").toLowerCase();
  if (normalized === "mobile") return Smartphone;
  if (normalized === "tablet") return Tablet;
  return Monitor;
};

const getDeviceBadgeClass = (deviceType) => {
  const normalized = (deviceType || "").toLowerCase();
  if (normalized === "mobile") {
    return "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/70 dark:text-purple-200 dark:border-purple-700";
  }
  if (normalized === "tablet") {
    return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-700";
  }
  return "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-600";
};

const getActivityBadgeClass = (type) => {
  const map = {
    login: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800",
    logout: "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-600",
    create: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/70 dark:text-blue-300 dark:border-blue-800",
    update: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800",
    delete: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/70 dark:text-red-300 dark:border-red-800",
    failed_login: "bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/80 dark:text-rose-200 dark:border-rose-800",
    access: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:border-indigo-800",
    mfa_enabled: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800",
    mfa_disabled: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800",
    mfa_success: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800",
    mfa_failed: "bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/80 dark:text-rose-200 dark:border-rose-800",
    mfa_recovery_used: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/70 dark:text-purple-200 dark:border-purple-800",
    mfa_locked: "bg-red-100 text-red-800 border-red-300 dark:bg-red-950/80 dark:text-red-200 dark:border-red-800",
    mfa_reset: "bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/70 dark:text-orange-200 dark:border-orange-800",
  };
  return map[type] || "bg-gray-100 text-gray-700 border-gray-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-600";
};

const getActivityIcon = (type) => {
  const map = {
    login: LogIn,
    logout: LogOut,
    create: PlusCircle,
    update: Edit3,
    delete: Trash2,
    failed_login: ShieldAlert,
    access: Activity,
    mfa_enabled: ShieldCheck,
    mfa_disabled: ShieldAlert,
    mfa_success: ShieldCheck,
    mfa_failed: ShieldAlert,
    mfa_recovery_used: ShieldCheck,
    mfa_locked: ShieldAlert,
    mfa_reset: RefreshCw,
  };
  return map[type] || Activity;
};

const getStatusBadgeClass = (statusCode) => {
  const code = Number(statusCode || 200);
  if (code >= 500) return "bg-red-100 text-red-800 border-red-200 dark:bg-red-950/80 dark:text-red-200 dark:border-red-800";
  if (code >= 400) return "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/70 dark:text-rose-200 dark:border-rose-800";
  if (code >= 300) return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-800";
  return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800";
};

// Copy helper
const copyText = async (text, key) => {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    copiedKey.value = key;
    setTimeout(() => {
      if (copiedKey.value === key) {
        copiedKey.value = null;
      }
    }, 2000);
  } catch (e) {
    // Fallback textarea copy
    const el = document.createElement("textarea");
    el.value = text;
    document.body.appendChild(el);
    el.select();
    document.execCommand("copy");
    document.body.removeChild(el);
    copiedKey.value = key;
    setTimeout(() => {
      if (copiedKey.value === key) {
        copiedKey.value = null;
      }
    }, 2000);
  }
};

const openDetailModal = (log) => {
  selectedLog.value = log;
};

const closeDetailModal = () => {
  selectedLog.value = null;
};

const handleKeydown = (e) => {
  if (e.key === "Escape" && selectedLog.value) {
    closeDetailModal();
  }
};

const exportingFormat = ref(null);

const exportReport = async () => {
  if (exportingFormat.value) return;
  exportingFormat.value = "xlsx";

  try {
    const bounds = computedRangeBounds.value;
    await downloadFile("/cti/audit-logs/export", {
      params: {
        format: "xlsx",
        search: searchQuery.value.trim() || undefined,
        category: categoryFilter.value || undefined,
        status: statusFilter.value || undefined,
        code: codeFilter.value || undefined,
        method: methodFilter.value || undefined,
        start_date: bounds.start_date || undefined,
        end_date: bounds.end_date || undefined,
      },
      defaultFilename: "audit-log-report.xlsx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });

    toastStore.success("Laporan audit (XLSX) berhasil diunduh.");
  } catch (err) {
    toastStore.error(
      err?.message || "Gagal mengexport laporan audit (XLSX)."
    );
  } finally {
    exportingFormat.value = null;
  }
};

onMounted(() => {
  window.addEventListener("keydown", handleKeydown);
  fetchAuditLogs(1);
});

onBeforeUnmount(() => {
  window.removeEventListener("keydown", handleKeydown);
  if (debounceTimer) clearTimeout(debounceTimer);
});
</script>

<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div
      class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-slate-900 border border-[#DCDEDD] dark:border-slate-700 rounded-[20px] p-6"
    >
      <div class="flex items-start sm:items-center gap-4">
        <div
          class="w-12 h-12 rounded-[14px] bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-800 flex items-center justify-center shrink-0"
        >
          <ShieldCheck class="w-6 h-6 text-[#0C51D9] dark:text-blue-400" />
        </div>
        <div>
          <h1 class="text-xl sm:text-2xl font-bold text-brand-dark dark:text-slate-100">
            {{ t("cti.auditTitle") }}
          </h1>
          <p class="mt-0.5 text-sm text-brand-light dark:text-slate-400">
            {{ t("cti.auditSubtitle") }}
          </p>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
        <button
          type="button"
          @click="fetchAuditLogs(currentPage)"
          :disabled="loading"
          class="inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[40px] border border-[#DCDEDD] dark:border-slate-700 rounded-[12px] text-sm font-semibold text-brand-dark dark:text-slate-200 bg-white dark:bg-slate-800 hover:border-[#0C51D9] hover:bg-gray-50 dark:hover:bg-slate-700 transition-all disabled:opacity-50"
          :aria-label="t('common.refresh')"
        >
          <RefreshCw class="w-4 h-4" :class="{ 'animate-spin': loading }" />
          <span>{{ t("common.refresh") }}</span>
        </button>

        <button
          type="button"
          @click="exportReport()"
          :disabled="Boolean(exportingFormat) || loading"
          class="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] rounded-[12px] text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-all shadow-sm disabled:opacity-60"
        >
          <Loader2 v-if="exportingFormat === 'xlsx'" class="w-4 h-4 animate-spin" />
          <FileSpreadsheet v-else class="w-4 h-4" />
          <span>Export Excel</span>
        </button>
      </div>
    </div>

    <!-- Current Active Session Summary Card -->
    <div class="bg-white dark:bg-slate-900 border border-[#DCDEDD] dark:border-slate-700 rounded-[20px] p-6">
      <div class="flex items-center justify-between mb-4">
        <div class="flex items-center gap-2.5">
          <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
          <h2 class="text-sm font-bold text-gray-700 dark:text-slate-300 uppercase tracking-wider">
            {{ t("cti.yourCurrentSession") }}
          </h2>
        </div>
        <span
          class="text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1 rounded-full"
        >
          Active Session
        </span>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <!-- User Info -->
        <div
          class="lg:col-span-4 bg-gray-50/80 dark:bg-slate-800/70 border border-gray-200/80 dark:border-slate-700 rounded-[14px] p-4 flex items-center gap-3.5 min-w-0"
        >
          <img
            :src="getImageUrl(authStore.user?.profile_photo, currentUserName)"
            :alt="currentUserName"
            @error="handleImageError($event, currentUserName)"
            class="w-12 h-12 rounded-full object-cover border border-gray-200 dark:border-slate-700 shrink-0"
          />
          <div class="min-w-0 flex-1">
            <p class="text-sm font-bold text-gray-900 dark:text-slate-100 truncate">
              {{ currentUserName }}
            </p>
            <p class="text-xs text-gray-500 dark:text-slate-400 truncate">{{ currentUserEmail }}</p>
            <div class="mt-1.5 flex items-center gap-1.5 flex-wrap min-w-0">
              <span
                class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-200"
              >
                {{ currentUserRoles }}
              </span>
              <span
                :title="currentIpAddress"
                class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono bg-gray-200/80 dark:bg-slate-700 text-gray-800 dark:text-slate-200 max-w-full truncate"
              >
                IP: {{ currentIpAddress }}
              </span>
            </div>
          </div>
        </div>

        <!-- Parsed Device & Environment Info -->
        <div
          class="lg:col-span-4 bg-gray-50/80 dark:bg-slate-800/70 border border-gray-200/80 dark:border-slate-700 rounded-[14px] p-4 flex flex-col justify-between gap-2"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-medium text-gray-500 dark:text-slate-400">Device &amp; Browser</span>
            <span
              class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border"
              :class="getDeviceBadgeClass(currentDevice.device_type)"
            >
              <component
                :is="getDeviceIcon(currentDevice.device_type)"
                class="w-3 h-3"
              />
              {{ currentDevice.device_type || "Desktop" }}
            </span>
          </div>
          <div class="flex items-center gap-4 text-sm font-semibold text-gray-900 dark:text-slate-100">
            <div class="flex items-center gap-1.5">
              <Globe class="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
              <span>{{ currentDevice.browser_label || "Browser" }}</span>
            </div>
            <div class="flex items-center gap-1.5">
              <Cpu class="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>{{ currentDevice.os_label || "OS" }}</span>
            </div>
          </div>
          <div class="text-xs text-gray-500 dark:text-slate-400 flex items-center justify-between pt-1 border-t border-gray-200/70 dark:border-slate-700">
            <span>Timezone: <strong class="text-gray-700 dark:text-slate-200">{{ browserTimezone }}</strong></span>
            <span>Screen: <strong class="text-gray-700 dark:text-slate-200 font-mono">{{ screenRes }}</strong></span>
          </div>
        </div>

        <!-- Full Raw User Agent with Copy Button -->
        <div
          class="lg:col-span-4 bg-gray-50/80 dark:bg-slate-800/70 border border-gray-200/80 dark:border-slate-700 rounded-[14px] p-4 flex flex-col justify-between gap-2"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-semibold text-gray-600 dark:text-slate-300">
              Current Session Raw User Agent
            </span>
            <button
              type="button"
              @click="copyText(currentRawUa, 'current-ua')"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors"
              :class="
                copiedKey === 'current-ua'
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                  : 'bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-200 border-gray-200 dark:border-slate-600 hover:border-[#0C51D9] hover:text-[#0C51D9] dark:hover:text-blue-400'
              "
            >
              <Check v-if="copiedKey === 'current-ua'" class="w-3.5 h-3.5" />
              <Copy v-else class="w-3.5 h-3.5" />
              <span>{{ copiedKey === "current-ua" ? "Copied" : "Copy" }}</span>
            </button>
          </div>
          <p
            class="text-xs font-mono text-gray-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-gray-200 dark:border-slate-700 rounded-lg p-2.5 break-all leading-relaxed select-all"
          >
            {{ currentRawUa }}
          </p>
        </div>
      </div>
    </div>

    <!-- Audit Activity Log Table Card -->
    <div class="bg-white dark:bg-slate-900 border border-[#DCDEDD] dark:border-slate-700 rounded-[20px] p-6">
      <!-- Filter & Search Toolbar -->
      <div class="flex flex-col gap-4 mb-6">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 class="text-lg font-bold text-brand-dark dark:text-slate-100">
              User Activity Log Table
            </h3>
            <p class="text-xs text-brand-light dark:text-slate-400">
              Showing most recent access history first (default: last 7 days, max range 90 days • Time in {{ activeTimezoneLabel }})
            </p>
          </div>

          <div class="flex items-center gap-2 text-xs text-gray-500 dark:text-slate-400">
            <span>Total Logs:</span>
            <span class="font-bold text-gray-900 dark:text-slate-100 bg-gray-100 dark:bg-slate-800 px-2.5 py-1 rounded-full">
              {{ meta.total || 0 }}
            </span>
          </div>
        </div>

        <!-- Row 1: Global Search + Time Picker + Refresh -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
          <!-- Global Free-Text Search Box -->
          <div class="lg:col-span-7">
            <label class="block text-xs font-semibold text-gray-600 dark:text-slate-300 mb-1">
              Search
            </label>
            <div class="relative flex items-center">
              <Search class="w-4 h-4 text-gray-400 absolute left-3 pointer-events-none" />
              <input
                v-model="searchQuery"
                type="text"
                maxlength="300"
                placeholder="Search email, IP, or activity..."
                aria-label="Search audit logs"
                class="w-full pl-9 pr-9 py-2 text-sm border border-[#DCDEDD] dark:border-slate-700 rounded-[12px] bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-400 focus:outline-none focus:border-[#0C51D9] focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900/40 transition-all"
              />
              <button
                v-if="searchQuery"
                type="button"
                @click="searchQuery = ''"
                class="absolute right-2.5 p-1 rounded-md text-gray-400 hover:text-gray-600 dark:hover:text-slate-200"
                title="Clear search"
                aria-label="Clear search"
              >
                <X class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <!-- Kibana-style Single-Button Time Picker + Refresh -->
          <div class="lg:col-span-5 flex items-end gap-2 relative">
            <div class="flex-1 min-w-0 relative">
              <label class="block text-xs font-semibold text-gray-600 dark:text-slate-300 mb-1">
                Time Range
              </label>
              <button
                type="button"
                @click="openTimePicker"
                class="w-full inline-flex items-center justify-between gap-2 px-3 py-2 text-sm border border-[#DCDEDD] dark:border-slate-700 rounded-[12px] bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 hover:border-[#0C51D9] transition-all"
              >
                <span class="inline-flex items-center gap-2 truncate">
                  <Calendar class="w-4 h-4 text-[#0C51D9] shrink-0" />
                  <span class="font-semibold truncate">{{ activeRangeButtonLabel }}</span>
                </span>
                <ChevronDown class="w-4 h-4 text-gray-400 shrink-0" />
              </button>

              <!-- Time Picker Popover -->
              <div
                v-if="showTimePicker"
                class="absolute right-0 mt-1.5 w-full sm:w-[360px] z-30 bg-white dark:bg-slate-900 border border-[#DCDEDD] dark:border-slate-700 rounded-[14px] shadow-xl p-4 text-xs space-y-3"
              >
                <div class="flex items-center justify-between">
                  <span class="font-bold text-gray-900 dark:text-slate-100">Quick Ranges</span>
                  <button
                    type="button"
                    @click="showTimePicker = false"
                    class="text-gray-400 hover:text-gray-600 dark:hover:text-slate-200"
                  >
                    <X class="w-4 h-4" />
                  </button>
                </div>
                <div class="grid grid-cols-2 gap-1.5">
                  <button
                    v-for="preset in QUICK_RANGES"
                    :key="preset.key"
                    type="button"
                    @click="selectQuickRange(preset.key)"
                    class="px-2.5 py-2 rounded-lg text-left font-semibold border transition-colors"
                    :class="
                      selectedRange === preset.key
                        ? 'bg-blue-50 text-[#0C51D9] border-blue-200 dark:bg-blue-950/70 dark:text-blue-300 dark:border-blue-800'
                        : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-700'
                    "
                  >
                    {{ preset.label }}
                  </button>
                </div>

                <div class="pt-3 border-t border-gray-200 dark:border-slate-700 space-y-2.5">
                  <div class="font-bold text-gray-900 dark:text-slate-100">Custom Range (WIB, max 90 days)</div>
                  <div class="space-y-2">
                    <div>
                      <label class="block text-[11px] font-semibold text-gray-500 dark:text-slate-300 mb-1">Start</label>
                      <input
                        v-model="draftCustomStart"
                        type="datetime-local"
                        class="w-full px-2.5 py-1.5 text-xs font-mono border border-[#DCDEDD] dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 dark:[color-scheme:dark] focus:outline-none focus:border-[#0C51D9]"
                      />
                    </div>
                    <div>
                      <label class="block text-[11px] font-semibold text-gray-500 dark:text-slate-300 mb-1">End</label>
                      <input
                        v-model="draftCustomEnd"
                        type="datetime-local"
                        class="w-full px-2.5 py-1.5 text-xs font-mono border border-[#DCDEDD] dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 dark:[color-scheme:dark] focus:outline-none focus:border-[#0C51D9]"
                      />
                    </div>
                  </div>
                  <p v-if="timePickerError" class="text-[11px] font-semibold text-red-600 dark:text-red-400">
                    {{ timePickerError }}
                  </p>
                  <button
                    type="button"
                    @click="applyCustomRange"
                    class="w-full py-2 rounded-lg text-xs font-semibold text-white bg-[#0C51D9] hover:bg-blue-700 transition-colors"
                  >
                    Apply Custom Range
                  </button>
                </div>
              </div>
            </div>

            <!-- Refresh Button beside Time Picker -->
            <button
              type="button"
              @click="refreshAuditLogs"
              :disabled="loading"
              class="inline-flex items-center justify-center p-2.5 min-h-[38px] rounded-[12px] border border-[#DCDEDD] dark:border-slate-700 text-gray-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:border-[#0C51D9] hover:text-[#0C51D9] transition-all disabled:opacity-50"
              title="Refresh logs"
              aria-label="Refresh logs"
            >
              <RefreshCw class="w-4 h-4" :class="{ 'animate-spin': loading }" />
            </button>
          </div>
        </div>

        <!-- Row 2: Structured Dropdown Filters -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label class="block text-[11px] font-semibold text-gray-500 dark:text-slate-400 mb-1">
              Category
            </label>
            <select
              v-model="categoryFilter"
              aria-label="Filter by category"
              class="w-full px-3 py-2 text-xs font-medium border border-[#DCDEDD] dark:border-slate-700 rounded-[12px] bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 dark:[color-scheme:dark] focus:outline-none focus:border-[#0C51D9]"
            >
              <option v-for="opt in CATEGORY_OPTIONS" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </option>
            </select>
          </div>

          <div>
            <label class="block text-[11px] font-semibold text-gray-500 dark:text-slate-400 mb-1">
              Status
            </label>
            <select
              v-model="statusFilter"
              aria-label="Filter by status"
              class="w-full px-3 py-2 text-xs font-medium border border-[#DCDEDD] dark:border-slate-700 rounded-[12px] bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 dark:[color-scheme:dark] focus:outline-none focus:border-[#0C51D9]"
            >
              <option v-for="opt in STATUS_OPTIONS" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </option>
            </select>
          </div>

          <div>
            <label class="block text-[11px] font-semibold text-gray-500 dark:text-slate-400 mb-1">
              Status Code
            </label>
            <select
              v-model="codeFilter"
              aria-label="Filter by status code"
              class="w-full px-3 py-2 text-xs font-medium border border-[#DCDEDD] dark:border-slate-700 rounded-[12px] bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 dark:[color-scheme:dark] focus:outline-none focus:border-[#0C51D9]"
            >
              <option v-for="opt in CODE_OPTIONS" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </option>
            </select>
          </div>

          <div>
            <label class="block text-[11px] font-semibold text-gray-500 dark:text-slate-400 mb-1">
              Method
            </label>
            <select
              v-model="methodFilter"
              aria-label="Filter by HTTP method"
              class="w-full px-3 py-2 text-xs font-medium border border-[#DCDEDD] dark:border-slate-700 rounded-[12px] bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 dark:[color-scheme:dark] focus:outline-none focus:border-[#0C51D9]"
            >
              <option v-for="opt in METHOD_OPTIONS" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </option>
            </select>
          </div>
        </div>

        <!-- Active Filter Chips + Clear All -->
        <div v-if="activeFilterChips.length > 0" class="flex flex-wrap items-center gap-1.5">
          <span class="text-[11px] font-semibold text-gray-500 dark:text-slate-400 mr-1">Active filters:</span>
          <span
            v-for="chip in activeFilterChips"
            :key="chip.key"
            class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] bg-blue-50 text-[#0C51D9] border border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800"
          >
            <span class="font-semibold">{{ chip.label }}:</span>
            <span>{{ chip.value }}</span>
            <button
              type="button"
              @click="removeFilterChip(chip.key)"
              class="ml-0.5 hover:text-red-600 dark:hover:text-red-400"
              :aria-label="`Remove ${chip.label} filter`"
            >
              <X class="w-3 h-3" />
            </button>
          </span>
          <button
            type="button"
            @click="resetFilters"
            class="ml-1 text-[11px] font-semibold text-gray-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 underline"
          >
            Clear all
          </button>
        </div>
      </div>

      <!-- Error State -->
      <div
        v-if="error"
        class="rounded-[16px] border border-red-200 dark:border-red-800 bg-red-50/70 dark:bg-red-950/40 p-6 text-center my-4"
      >
        <AlertTriangle class="w-10 h-10 text-red-600 dark:text-red-400 mx-auto mb-2" />
        <h4 class="text-base font-bold text-red-900 dark:text-red-200 mb-1">
          Failed to Load Activity Logs
        </h4>
        <p class="text-sm text-red-700 dark:text-red-300 mb-4">{{ error }}</p>
        <button
          type="button"
          @click="fetchAuditLogs(currentPage)"
          class="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] text-sm font-semibold bg-red-600 text-white hover:bg-red-700 transition-all"
        >
          <RefreshCw class="w-4 h-4" />
          <span>Try Again</span>
        </button>
      </div>

      <!-- Loading Skeleton State -->
      <div v-else-if="loading" class="space-y-3">
        <!-- Desktop Skeleton Table -->
        <div
          class="hidden md:block border border-gray-200 dark:border-slate-700 rounded-[14px] overflow-hidden"
        >
          <div class="bg-gray-50 dark:bg-slate-800 px-4 py-3 border-b border-gray-200 dark:border-slate-700 grid grid-cols-12 gap-4">
            <div class="col-span-2 h-4 bg-gray-200 dark:bg-slate-700 rounded animate-pulse"></div>
            <div class="col-span-3 h-4 bg-gray-200 dark:bg-slate-700 rounded animate-pulse"></div>
            <div class="col-span-2 h-4 bg-gray-200 dark:bg-slate-700 rounded animate-pulse"></div>
            <div class="col-span-2 h-4 bg-gray-200 dark:bg-slate-700 rounded animate-pulse"></div>
            <div class="col-span-2 h-4 bg-gray-200 dark:bg-slate-700 rounded animate-pulse"></div>
            <div class="col-span-1 h-4 bg-gray-200 dark:bg-slate-700 rounded animate-pulse"></div>
          </div>
          <div
            v-for="n in 6"
            :key="n"
            class="px-4 py-4 border-b border-gray-100 dark:border-slate-800 grid grid-cols-12 gap-4 items-center"
          >
            <div class="col-span-2 space-y-2">
              <div class="h-3.5 bg-gray-200 dark:bg-slate-700 rounded w-4/5 animate-pulse"></div>
              <div class="h-2.5 bg-gray-100 dark:bg-slate-800 rounded w-1/2 animate-pulse"></div>
            </div>
            <div class="col-span-3 flex items-center gap-3">
              <div class="w-9 h-9 rounded-full bg-gray-200 dark:bg-slate-700 animate-pulse shrink-0"></div>
              <div class="space-y-1.5 flex-1">
                <div class="h-3.5 bg-gray-200 dark:bg-slate-700 rounded w-3/4 animate-pulse"></div>
                <div class="h-2.5 bg-gray-100 dark:bg-slate-800 rounded w-1/2 animate-pulse"></div>
              </div>
            </div>
            <div class="col-span-2">
              <div class="h-6 bg-gray-200 dark:bg-slate-700 rounded w-28 animate-pulse"></div>
            </div>
            <div class="col-span-2 space-y-1.5">
              <div class="h-3.5 bg-gray-200 dark:bg-slate-700 rounded w-3/4 animate-pulse"></div>
              <div class="h-2.5 bg-gray-100 dark:bg-slate-800 rounded w-1/2 animate-pulse"></div>
            </div>
            <div class="col-span-2 space-y-1.5">
              <div class="h-5 bg-gray-200 dark:bg-slate-700 rounded-full w-20 animate-pulse"></div>
              <div class="h-2.5 bg-gray-100 dark:bg-slate-800 rounded w-4/5 animate-pulse"></div>
            </div>
            <div class="col-span-1 flex justify-center">
              <div class="h-8 bg-gray-200 dark:bg-slate-700 rounded-lg w-16 animate-pulse"></div>
            </div>
          </div>
        </div>

        <!-- Mobile Skeleton Cards -->
        <div class="md:hidden space-y-3">
          <div
            v-for="n in 4"
            :key="n"
            class="border border-gray-200 dark:border-slate-700 rounded-[14px] p-4 space-y-3"
          >
            <div class="flex justify-between items-center">
              <div class="h-5 bg-gray-200 dark:bg-slate-700 rounded-full w-20 animate-pulse"></div>
              <div class="h-3.5 bg-gray-200 dark:bg-slate-700 rounded w-32 animate-pulse"></div>
            </div>
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-full bg-gray-200 dark:bg-slate-700 animate-pulse"></div>
              <div class="space-y-1.5 flex-1">
                <div class="h-4 bg-gray-200 dark:bg-slate-700 rounded w-1/2 animate-pulse"></div>
                <div class="h-3 bg-gray-100 dark:bg-slate-800 rounded w-2/3 animate-pulse"></div>
              </div>
            </div>
            <div class="h-8 bg-gray-100 dark:bg-slate-800 rounded-lg animate-pulse"></div>
          </div>
        </div>
      </div>

      <!-- Error State -->
      <EmptyState
        v-else-if="error"
        :error="error"
        @retry="fetchAuditLogs(meta.current_page || 1)"
      />

      <!-- Empty State -->
      <EmptyState
        v-else-if="logs.length === 0"
        :icon="ShieldCheck"
        title="No activity logs found"
        description="No activity logs match the selected filters."
        :has-active-filters="hasActiveFilters"
        @reset-filters="resetFilters"
      />

      <!-- Data Content: Desktop Log Viewer Table + Mobile Card List -->
      <div v-else class="space-y-3">
        <!-- Info bar above table: count + active range -->
        <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600 dark:text-slate-400 px-1">
          <div class="inline-flex items-center gap-2">
            <span class="font-bold text-gray-900 dark:text-slate-100">{{ meta.total || logs.length }} events</span>
            <span class="text-gray-300 dark:text-slate-600">•</span>
            <span class="inline-flex items-center gap-1">
              <Calendar class="w-3.5 h-3.5 text-gray-400" />
              <strong class="text-gray-800 dark:text-slate-200 font-mono text-[11px]">{{ activeDateRangeLabel }}</strong>
            </span>
          </div>
          <span class="text-[11px] text-gray-500 dark:text-slate-400">Click a row to expand details</span>
        </div>

        <!-- DESKTOP & TABLET LOG-VIEWER TABLE (>= 768px) -->
        <div
          class="hidden md:block border border-[#DCDEDD] dark:border-slate-700 rounded-[14px] overflow-hidden"
        >
          <div class="overflow-x-auto max-h-[640px]">
            <table class="w-full text-left border-collapse text-xs">
              <thead
                class="bg-gray-50/95 dark:bg-slate-800/95 backdrop-blur-sm sticky top-0 z-10 border-b border-[#DCDEDD] dark:border-slate-700"
              >
                <tr>
                  <th scope="col" class="py-2.5 px-2 w-8"></th>
                  <th scope="col" class="py-2.5 px-3 font-bold text-gray-600 dark:text-slate-300 uppercase tracking-wider whitespace-nowrap">
                    Time
                  </th>
                  <th scope="col" class="py-2.5 px-3 font-bold text-gray-600 dark:text-slate-300 uppercase tracking-wider whitespace-nowrap">
                    User
                  </th>
                  <th scope="col" class="py-2.5 px-3 font-bold text-gray-600 dark:text-slate-300 uppercase tracking-wider whitespace-nowrap">
                    Event
                  </th>
                  <th scope="col" class="py-2.5 px-3 font-bold text-gray-600 dark:text-slate-300 uppercase tracking-wider whitespace-nowrap">
                    IP
                  </th>
                  <th scope="col" class="py-2.5 px-3 font-bold text-gray-600 dark:text-slate-300 uppercase tracking-wider whitespace-nowrap text-right">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-100 dark:divide-slate-800">
                <template v-for="log in logs" :key="log.id">
                  <tr
                    @click="toggleExpandRow(log.id)"
                    class="transition-colors cursor-pointer select-none"
                    :class="[
                      Number(log.request?.status_code || 0) >= 400
                        ? 'bg-red-50/45 dark:bg-red-950/25 hover:bg-red-50/80 dark:hover:bg-red-950/40'
                        : 'bg-white dark:bg-slate-900 hover:bg-blue-50/50 dark:hover:bg-slate-800/80',
                      expandedLogIds.has(log.id) ? 'ring-1 ring-inset ring-blue-200/70 dark:ring-blue-800/60' : '',
                    ]"
                  >
                    <!-- Expand Chevron -->
                    <td class="py-2 px-2 text-center text-gray-400">
                      <ChevronDown v-if="expandedLogIds.has(log.id)" class="w-4 h-4 mx-auto text-[#0C51D9]" />
                      <ChevronRight v-else class="w-4 h-4 mx-auto" />
                    </td>

                    <!-- 1. Time (monospace WIB with seconds) -->
                    <td class="py-2 px-3 align-middle whitespace-nowrap font-mono text-[11px] text-gray-800 dark:text-slate-200">
                      {{ log.accessed_at_formatted }}
                    </td>

                    <!-- 2. User (email only, System if empty, Deleted badge) -->
                    <td class="py-2 px-3 align-middle max-w-[220px]">
                      <div class="flex items-center gap-1.5 min-w-0">
                        <button
                          v-if="log.user?.email && log.user.email !== '-'"
                          type="button"
                          @click.stop="filterByText(log.user.email)"
                          class="font-mono text-[11px] text-gray-800 dark:text-slate-200 hover:text-[#0C51D9] dark:hover:text-blue-400 hover:underline truncate text-left"
                          :title="`Search ${log.user.email}`"
                        >
                          {{ log.user.email }}
                        </button>
                        <span
                          v-else
                          class="font-mono text-[11px] text-gray-500 dark:text-slate-400"
                        >
                          System
                        </span>
                        <span
                          v-if="log.user?.is_deleted"
                          class="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200 dark:bg-red-950/70 dark:text-red-300 dark:border-red-800 shrink-0"
                        >
                          Deleted
                        </span>
                      </div>
                    </td>

                    <!-- 3. Event ([CATEGORY] + readable event name) -->
                    <td class="py-2 px-3 align-middle">
                      <div class="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          @click.stop="filterByCategory(log.category || log.activity?.category)"
                          class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border shrink-0 hover:opacity-80 transition-opacity"
                          :class="getCategoryBadgeClass(log.category || log.activity?.category)"
                          :title="`Filter by category: ${log.category || log.activity?.category || 'event'}`"
                        >
                          {{ log.category || log.activity?.category || "event" }}
                        </button>
                        <span
                          class="font-semibold text-gray-900 dark:text-slate-100 truncate"
                          :title="log.activity?.label || log.event"
                        >
                          {{ log.activity?.label || log.event || "Activity" }}
                        </span>
                      </div>
                    </td>

                    <!-- 4. IP + AbuseIPDB / VT links -->
                    <td class="py-2 px-3 align-middle whitespace-nowrap">
                      <div class="inline-flex items-center gap-1">
                        <button
                          v-if="log.ip_address"
                          type="button"
                          @click.stop="filterByText(log.ip_address)"
                          class="font-mono text-[11px] text-gray-700 dark:text-slate-300 hover:text-[#0C51D9] dark:hover:text-blue-400 hover:underline max-w-[170px] truncate inline-block align-middle text-left"
                          :title="log.ip_address"
                        >
                          {{ log.ip_address }}
                        </button>
                        <span v-else class="font-mono text-[11px] text-gray-400">—</span>
                        <template v-if="log.ip_reputation_links">
                          <a
                            :href="log.ip_reputation_links.abuseipdb"
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Check IP on AbuseIPDB"
                            class="px-1 py-0.5 rounded text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/60"
                            @click.stop
                          >
                            AbuseIPDB
                          </a>
                          <a
                            :href="log.ip_reputation_links.virustotal"
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Check IP on VirusTotal"
                            class="px-1 py-0.5 rounded text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60"
                            @click.stop
                          >
                            VT
                          </a>
                        </template>
                      </div>
                    </td>

                    <!-- 5. Status (Success/Failed · HTTP code) -->
                    <td class="py-2 px-3 align-middle whitespace-nowrap text-right">
                      <button
                        v-if="log.request?.status_code"
                        type="button"
                        @click.stop="filterByStatusCode(log.request.status_code)"
                        class="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border font-mono hover:opacity-80 transition-opacity"
                        :class="getStatusMeta(log.request?.status_code).cls"
                        :title="`Filter by status ${log.request.status_code}`"
                      >
                        {{ getStatusMeta(log.request?.status_code).label }}
                      </button>
                      <span v-else class="font-mono text-[10px] text-gray-400">—</span>
                    </td>
                  </tr>

                  <!-- Inline Expanded Detail Row -->
                  <tr v-if="expandedLogIds.has(log.id)" class="bg-slate-50/90 dark:bg-slate-950/70">
                    <td colspan="6" class="px-5 py-3.5 border-t border-gray-200/70 dark:border-slate-800">
                      <div class="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
                        <div class="space-y-1.5">
                          <div>
                            <span class="text-gray-500 dark:text-slate-400 font-semibold">Module: </span>
                            <span class="text-gray-900 dark:text-slate-100 font-medium">{{ log.activity?.module || "System" }}</span>
                          </div>
                          <div>
                            <span class="text-gray-500 dark:text-slate-400 font-semibold">Request: </span>
                            <code class="font-mono text-[11px] bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 px-1.5 py-0.5 rounded text-gray-800 dark:text-slate-200">
                              {{ log.request?.method || "—" }} {{ log.request?.uri || "—" }}
                            </code>
                          </div>
                          <div v-if="log.activity?.description">
                            <span class="text-gray-500 dark:text-slate-400 font-semibold">Description: </span>
                            <span class="text-gray-800 dark:text-slate-200">{{ log.activity.description }}</span>
                          </div>
                        </div>
                        <div class="space-y-1.5">
                          <div>
                            <span class="text-gray-500 dark:text-slate-400 font-semibold">Device: </span>
                            <span class="text-gray-800 dark:text-slate-200">
                              {{ log.device?.browser_label || "Unknown" }} / {{ log.device?.os_label || "Unknown" }} ({{ log.device?.device_type || "Desktop" }})
                            </span>
                            <div v-if="log.user_agent" class="font-mono text-[11px] text-gray-500 dark:text-slate-400 break-all mt-0.5">
                              {{ log.user_agent }}
                            </div>
                          </div>
                        </div>
                      </div>
                      <div
                        v-if="(log.changes && Object.keys(log.changes).length > 0) || (log.meta && Object.keys(log.meta).length > 0)"
                        class="mt-2.5 pt-2.5 border-t border-gray-200/70 dark:border-slate-800"
                      >
                        <div class="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400 mb-1">
                          Changes
                        </div>
                        <pre class="font-mono text-[11px] bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-lg p-2.5 overflow-x-auto text-gray-800 dark:text-slate-200">{{ JSON.stringify(log.changes || log.meta, null, 2) }}</pre>
                      </div>
                    </td>
                  </tr>
                </template>
              </tbody>
            </table>
          </div>
        </div>

        <!-- MOBILE LIST CARDS (< 768px) -->
        <div class="md:hidden space-y-3">
          <div
            v-for="log in logs"
            :key="log.id"
            class="border border-[#DCDEDD] dark:border-slate-700 rounded-[16px] p-4 bg-white dark:bg-slate-900 hover:border-[#0C51D9] dark:hover:border-blue-500 transition-all space-y-3"
          >
            <!-- Top Row: Activity Badge + Timestamp -->
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <span
                class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border"
                :class="getActivityBadgeClass(log.activity?.type)"
              >
                <component
                  :is="getActivityIcon(log.activity?.type)"
                  class="w-3 h-3 shrink-0"
                />
                <span>{{ log.activity?.label }}</span>
              </span>
              <span class="text-xs font-semibold text-gray-600 dark:text-slate-300 flex items-center gap-1">
                <Clock class="w-3.5 h-3.5 text-gray-400 dark:text-slate-400" />
                {{ log.accessed_at_formatted }}
              </span>
            </div>

            <!-- User Row -->
            <div class="flex items-center gap-3">
              <img
                :src="
                  getImageUrl(
                    log.user?.profile_photo,
                    log.user?.name || 'User'
                  )
                "
                :alt="log.user?.name || 'User'"
                @error="handleImageError($event, log.user?.name || 'User')"
                class="w-10 h-10 rounded-full object-cover border border-gray-200 dark:border-slate-700 shrink-0"
              />
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5 min-w-0">
                  <p class="text-sm font-bold text-gray-900 dark:text-slate-100 truncate">
                    {{ log.user?.name || "Guest" }}
                  </p>
                  <span
                    v-if="log.user?.is_deleted"
                    class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200 dark:bg-red-950/70 dark:text-red-300 dark:border-red-800 shrink-0"
                  >
                    Deleted
                  </span>
                </div>
                <p class="text-xs text-gray-500 dark:text-slate-400 truncate">
                  {{ log.user?.email || "-" }} •
                  <span class="font-semibold text-blue-700 dark:text-blue-300">{{
                    log.user?.role || "User"
                  }}</span>
                </p>
              </div>
              <div class="flex flex-col items-end gap-1 min-w-0 max-w-[46%] shrink-0">
                <span
                  :title="log.ip_address"
                  class="px-2 py-0.5 rounded text-[11px] font-mono bg-gray-100 dark:bg-slate-800 text-gray-800 dark:text-slate-200 border border-gray-200 dark:border-slate-700 max-w-full truncate"
                >
                  {{ log.ip_address }}
                </span>
                <div v-if="log.ip_reputation_links" class="flex items-center gap-1">
                  <a
                    :href="log.ip_reputation_links.abuseipdb"
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Check IP on AbuseIPDB"
                    class="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                    @click.stop
                  >
                    AbuseIPDB
                  </a>
                  <a
                    :href="log.ip_reputation_links.virustotal"
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Check IP on VirusTotal"
                    class="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                    @click.stop
                  >
                    VT
                  </a>
                </div>
              </div>
            </div>

            <!-- Activity Description -->
            <p class="text-xs text-gray-700 dark:text-slate-300 bg-gray-50 dark:bg-slate-800/80 rounded-lg p-2.5 border border-gray-100 dark:border-slate-700">
              <strong class="text-gray-900 dark:text-slate-100">{{ log.activity?.module }}:</strong>
              {{ log.activity?.description }}
            </p>

            <!-- Parsed Device Info + Detail Action -->
            <div class="flex items-center justify-between gap-2 pt-1 border-t border-gray-100 dark:border-slate-800">
              <div class="flex items-center gap-2 flex-wrap text-xs text-gray-600 dark:text-slate-300">
                <span
                  class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border"
                  :class="getDeviceBadgeClass(log.device?.device_type)"
                >
                  <component
                    :is="getDeviceIcon(log.device?.device_type)"
                    class="w-3 h-3"
                  />
                  {{ log.device?.device_type }}
                </span>
                <span class="font-semibold text-gray-800 dark:text-slate-100">
                  {{ log.device?.browser_label }}
                </span>
                <span class="text-gray-400 dark:text-slate-500">•</span>
                <span>{{ log.device?.os_label }}</span>
              </div>

              <button
                type="button"
                @click="openDetailModal(log)"
                class="inline-flex items-center gap-1 px-3 py-1.5 rounded-[10px] text-xs font-semibold text-[#0C51D9] dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 shrink-0"
              >
                <Eye class="w-3.5 h-3.5" />
                <span>Detail</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Server-Side Pagination Footer -->
        <Pagination
          :meta="meta"
          :loading="loading"
          item-label="logs"
          :per-page-options="[10, 15, 25, 50]"
          @page-change="goToPage"
          @per-page-change="(val) => (perPage = val)"
        />
      </div>
    </div>

    <!-- MODAL DETAIL LOG AUDIT (Read-Only, Full Raw User Agent with word-break: break-all + Copy) -->
    <Teleport to="body">
      <div
        v-if="selectedLog"
        class="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
        @click.self="closeDetailModal"
      >
      <div
        class="bg-white dark:bg-slate-900 border border-[#DCDEDD] dark:border-slate-700 rounded-[20px] shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="audit-detail-title"
      >
        <!-- Modal Header -->
        <div
          class="px-6 py-4 border-b border-gray-200 dark:border-slate-700 flex items-center justify-between bg-gray-50/70 dark:bg-slate-800/80"
        >
          <div class="flex items-center gap-3">
            <div
              class="w-10 h-10 rounded-[12px] bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-800 flex items-center justify-center"
            >
              <ShieldCheck class="w-5 h-5 text-[#0C51D9] dark:text-blue-400" />
            </div>
            <div>
              <h3 id="audit-detail-title" class="text-base font-bold text-gray-900 dark:text-slate-100">
                User Activity Log Detail
              </h3>
              <p class="text-xs text-gray-500 dark:text-slate-400 font-mono">
                ID: {{ selectedLog.id }} • #{{ selectedLog.sequence }}
              </p>
            </div>
          </div>

          <button
            type="button"
            @click="closeDetailModal"
            class="w-9 h-9 rounded-full border border-gray-200 dark:border-slate-700 flex items-center justify-center text-gray-500 dark:text-slate-300 hover:text-gray-800 dark:hover:text-white hover:border-gray-400 dark:hover:border-slate-500 transition-colors"
            aria-label="Close detail modal"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- Modal Body -->
        <div class="p-6 overflow-y-auto space-y-5">
          <!-- Activity & Time Banner -->
          <div
            class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-[14px] bg-gray-50 dark:bg-slate-800/70 border border-gray-200 dark:border-slate-700"
          >
            <div class="space-y-1">
              <div class="flex items-center gap-2 flex-wrap">
                <span
                  class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border"
                  :class="getActivityBadgeClass(selectedLog.activity?.type)"
                >
                  <component
                    :is="getActivityIcon(selectedLog.activity?.type)"
                    class="w-3.5 h-3.5"
                  />
                  <span>{{ selectedLog.activity?.label }}</span>
                </span>
                <span
                  class="text-xs font-semibold text-gray-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 px-2.5 py-0.5 rounded-md"
                >
                  Module: {{ selectedLog.activity?.module }}
                </span>
              </div>
              <p class="text-sm font-semibold text-gray-900 dark:text-slate-100 pt-1">
                {{ selectedLog.activity?.description }}
              </p>
            </div>

            <div class="text-left sm:text-right shrink-0">
              <div class="text-xs font-bold text-gray-900 dark:text-slate-100 flex sm:justify-end items-center gap-1">
                <Clock class="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>{{ selectedLog.accessed_at_formatted }}</span>
              </div>
              <p class="text-[11px] font-mono text-gray-500 dark:text-slate-400 mt-0.5">
                {{ selectedLog.accessed_at }}
              </p>
            </div>
          </div>

          <!-- User & Network Grid -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <!-- User Info -->
            <div class="border border-gray-200 dark:border-slate-700 rounded-[14px] p-4 space-y-3">
              <div class="flex items-center gap-2 text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">
                <UserIcon class="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>User Information</span>
              </div>
              <div class="flex items-center gap-3">
                <img
                  :src="
                    getImageUrl(
                      selectedLog.user?.profile_photo,
                      selectedLog.user?.name || 'User'
                    )
                  "
                  :alt="selectedLog.user?.name || 'User'"
                  @error="
                    handleImageError($event, selectedLog.user?.name || 'User')
                  "
                  class="w-11 h-11 rounded-full object-cover border border-gray-200 dark:border-slate-700 shrink-0"
                />
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-1.5 min-w-0">
                    <p class="text-sm font-bold text-gray-900 dark:text-slate-100 truncate">
                      {{ selectedLog.user?.name || "Guest / Unauthenticated" }}
                    </p>
                    <span
                      v-if="selectedLog.user?.is_deleted"
                      class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200 dark:bg-red-950/70 dark:text-red-300 dark:border-red-800 shrink-0"
                    >
                      Deleted
                    </span>
                  </div>
                  <p class="text-xs text-gray-600 dark:text-slate-300 truncate">
                    {{ selectedLog.user?.email || "-" }}
                  </p>
                  <span
                    class="inline-flex items-center mt-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                  >
                    Role: {{ selectedLog.user?.role || "Guest" }}
                  </span>
                </div>
              </div>
            </div>

            <!-- Parsed Device Info -->
            <div class="border border-gray-200 dark:border-slate-700 rounded-[14px] p-4 space-y-2.5">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2 text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">
                  <Monitor class="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  <span>Parsed Device Info</span>
                </div>
                <span
                  class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border"
                  :class="getDeviceBadgeClass(selectedLog.device?.device_type)"
                >
                  <component
                    :is="getDeviceIcon(selectedLog.device?.device_type)"
                    class="w-3 h-3"
                  />
                  {{ selectedLog.device?.device_type || "Desktop" }}
                </span>
              </div>

              <div class="space-y-1.5 text-xs pt-1">
                <div class="flex justify-between">
                  <span class="text-gray-500 dark:text-slate-400">Browser &amp; Version:</span>
                  <span class="font-semibold text-gray-900 dark:text-slate-100">
                    {{ selectedLog.device?.browser_label || "-" }}
                  </span>
                </div>
                <div class="flex justify-between">
                  <span class="text-gray-500 dark:text-slate-400">Operating System:</span>
                  <span class="font-semibold text-gray-900 dark:text-slate-100">
                    {{ selectedLog.device?.os_label || "-" }}
                  </span>
                </div>
                <div class="flex justify-between items-start gap-2">
                  <span class="text-gray-500 dark:text-slate-400 shrink-0">IP Address:</span>
                  <div class="flex items-center gap-1.5 flex-wrap justify-end min-w-0">
                    <span
                      :title="selectedLog.ip_address"
                      class="font-mono text-[11px] font-semibold text-gray-900 dark:text-slate-100 bg-gray-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-gray-200 dark:border-slate-700 break-all text-right"
                    >
                      {{ selectedLog.ip_address }}
                    </span>
                    <template v-if="selectedLog.ip_reputation_links">
                      <a
                        :href="selectedLog.ip_reputation_links.abuseipdb"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/60"
                      >
                        AbuseIPDB
                      </a>
                      <a
                        :href="selectedLog.ip_reputation_links.virustotal"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60"
                      >
                        VirusTotal
                      </a>
                    </template>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Raw User Agent Section (Full, word-break: break-all, Copy button) -->
          <div class="border border-gray-200 dark:border-slate-700 rounded-[14px] p-4 space-y-2.5 bg-gray-50/50 dark:bg-slate-800/60">
            <div class="flex items-center justify-between gap-2">
              <div>
                <h4 class="text-xs font-bold text-gray-700 dark:text-slate-200 uppercase tracking-wider">
                  Raw User Agent (Full)
                </h4>
                <p class="text-[11px] text-gray-500 dark:text-slate-400">
                  Displayed in full without character truncation
                </p>
              </div>

              <button
                type="button"
                @click="copyText(selectedLog.user_agent, 'modal-ua')"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all shrink-0"
                :class="
                  copiedKey === 'modal-ua'
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                    : 'bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-200 border-gray-300 dark:border-slate-600 hover:border-[#0C51D9] hover:text-[#0C51D9] dark:hover:text-blue-400'
                "
              >
                <Check v-if="copiedKey === 'modal-ua'" class="w-3.5 h-3.5" />
                <Copy v-else class="w-3.5 h-3.5" />
                <span>{{
                  copiedKey === "modal-ua" ? "Copied!" : "Copy User Agent"
                }}</span>
              </button>
            </div>

            <div
              class="p-3.5 rounded-xl bg-slate-900 dark:bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed break-all select-all border border-slate-800 dark:border-slate-700"
              style="word-break: break-all"
            >
              {{ selectedLog.user_agent || "No User-Agent string available" }}
            </div>
          </div>

          <!-- Technical HTTP Request Metadata -->
          <div class="border border-gray-200 dark:border-slate-700 rounded-[14px] p-4 space-y-3">
            <div class="flex items-center gap-2 text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">
              <Server class="w-3.5 h-3.5 text-gray-600 dark:text-slate-400" />
              <span>Request &amp; Endpoint Metadata</span>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div class="bg-gray-50 dark:bg-slate-800/70 p-2.5 rounded-lg border border-gray-100 dark:border-slate-700">
                <span class="text-gray-500 dark:text-slate-400 block mb-1">Endpoint &amp; Method</span>
                <div class="flex items-center gap-1.5 flex-wrap font-mono">
                  <span
                    class="px-2 py-0.5 rounded font-bold text-[11px] bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-200"
                  >
                    {{ selectedLog.request?.method }}
                  </span>
                  <span class="text-gray-900 dark:text-slate-100 break-all">
                    {{ selectedLog.request?.uri }}
                  </span>
                </div>
              </div>

              <div class="bg-gray-50 dark:bg-slate-800/70 p-2.5 rounded-lg border border-gray-100 dark:border-slate-700">
                <span class="text-gray-500 dark:text-slate-400 block mb-1">HTTP Status &amp; Duration</span>
                <div class="flex items-center gap-2">
                  <span
                    class="px-2 py-0.5 rounded font-mono font-bold text-[11px] border"
                    :class="getStatusBadgeClass(selectedLog.request?.status_code)"
                  >
                    HTTP {{ selectedLog.request?.status_code || 200 }}
                  </span>
                  <span
                    v-if="selectedLog.request?.duration_ms !== null"
                    class="text-gray-700 dark:text-slate-200 font-mono"
                  >
                    {{ selectedLog.request.duration_ms }} ms
                  </span>
                  <span
                    v-if="selectedLog.request?.memory_mb"
                    class="text-gray-500 dark:text-slate-400 font-mono"
                  >
                    • {{ selectedLog.request.memory_mb }} MB
                  </span>
                </div>
              </div>

              <div class="bg-gray-50 dark:bg-slate-800/70 p-2.5 rounded-lg border border-gray-100 dark:border-slate-700 sm:col-span-2">
                <span class="text-gray-500 dark:text-slate-400 block mb-1">Controller Action</span>
                <span class="font-mono text-gray-800 dark:text-slate-200 break-all">
                  {{ selectedLog.request?.controller_action || "-" }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- Modal Footer -->
        <div
          class="px-6 py-3.5 border-t border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800/80 flex items-center justify-end"
        >
          <button
            type="button"
            @click="closeDetailModal"
            class="px-4 py-2 rounded-[10px] text-xs font-semibold bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-600 text-gray-700 dark:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-700 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from "vue";
import { useRoute } from "vue-router";
import VueApexCharts from "vue3-apexcharts";
import {
  Users,
  CalendarCheck,
  Wallet,
  Folder,
  TrendingUp,
  TrendingDown,
  Download,
  FileSpreadsheet,
  Clock,
} from "lucide-vue-next";
import { useReportStore } from "@/stores/report";
import { useStoreStore } from "@/stores/store";
import { useOptionStore } from "@/stores/option";
import { useToastStore } from "@/stores/toast";
import { storeToRefs } from "pinia";
import { formatRupiah, formatRupiahCompact } from "@/utils/formatUtils";
import { downloadFile } from "@/utils/downloadFile";
import { axiosInstance } from "@/plugins/axios";
import { getTimeAgo } from "@/utils/dateUtils";
import Alert from "@/components/common/Alert.vue";
import FilterSelect from "@/components/common/FilterSelect.vue";
import { can } from "@/helpers/permissionHelper";

const reportStore = useReportStore();
const storeStore = useStoreStore();
const optionStore = useOptionStore();
const toast = useToastStore();

const { stores } = storeToRefs(storeStore);
const { departments } = storeToRefs(optionStore);
const {
  overview,
  attendanceReport,
  payrollReport,
  employeeReport,
  activityLog,
  loading,
  error,
} = storeToRefs(reportStore);

const route = useRoute();
const activeTab = ref(
  typeof route.query.tab === "string" &&
    ["overview", "attendance", "payroll", "employees", "project_financials"].includes(route.query.tab)
    ? route.query.tab
    : "overview"
);
const period = ref("last_6_months");
const exporting = ref(false);
const exportingPayrollExcel = ref(false);
const exportingPayrollPdf = ref(false);

const payrollFilters = ref({
  payroll_id: "",
  store_id: "",
  department_id: "",
  status: "",
});

const canViewPayrollReport = computed(() => can("payroll-report-view"));
const canExportPayrollReport = computed(() => can("payroll-report-export"));

// Project Financial Summary state
const projectFinancialData = ref({ rows: [], summary: null });
const loadingProjectFinancials = ref(false);
const exportingProjectFinancials = ref(false);
const projectFinancialFilters = ref({
  store_id: "",
  start_date: "",
  end_date: "",
});

const loadProjectFinancialSummary = async () => {
  loadingProjectFinancials.value = true;
  try {
    const params = {};
    if (projectFinancialFilters.value.store_id) params.store_id = projectFinancialFilters.value.store_id;
    if (projectFinancialFilters.value.start_date) params.start_date = projectFinancialFilters.value.start_date;
    if (projectFinancialFilters.value.end_date) params.end_date = projectFinancialFilters.value.end_date;
    const res = await axiosInstance.get("/reports/project-financial-summary", { params });
    projectFinancialData.value = res.data?.data || { rows: [], summary: null };
  } catch (err) {
    projectFinancialData.value = { rows: [], summary: null };
  } finally {
    loadingProjectFinancials.value = false;
  }
};

const handleExportProjectFinancials = async () => {
  if (exportingProjectFinancials.value) return;
  exportingProjectFinancials.value = true;
  try {
    const params = {};
    if (projectFinancialFilters.value.store_id) params.store_id = projectFinancialFilters.value.store_id;
    if (projectFinancialFilters.value.start_date) params.start_date = projectFinancialFilters.value.start_date;
    if (projectFinancialFilters.value.end_date) params.end_date = projectFinancialFilters.value.end_date;
    await downloadFile("/reports/project-financial-summary/export", {
      params,
      defaultFilename: "project-financial-summary.xlsx",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    toast.success("Project Financial Summary (Excel) downloaded.");
  } catch (err) {
    toast.error(err?.message || "Failed to export Project Financial Summary.");
  } finally {
    exportingProjectFinancials.value = false;
  }
};

const payrollPeriodOptions = computed(() =>
  (payrollReport.value?.available_periods || []).map((p) => ({
    value: String(p.id),
    label: p.label,
  }))
);

const storeOptions = computed(() =>
  (stores.value || []).map((s) => ({
    value: String(s.id),
    label: s.name,
  }))
);

const payrollStatusOptions = [
  { value: "paid", label: "Paid" },
  { value: "processing", label: "Processing" },
  { value: "pending", label: "Pending" },
];

const loadPayrollRecap = async () => {
  if (!canViewPayrollReport.value) return;
  await reportStore.fetchPayrollReport({
    period: period.value,
    ...payrollFilters.value,
  });
};

const handleExportPayroll = async (format) => {
  if (!canExportPayrollReport.value) return;
  const isPdf = format === "pdf";
  if (isPdf) exportingPayrollPdf.value = true;
  else exportingPayrollExcel.value = true;

  try {
    const ext = isPdf ? "pdf" : "xlsx";
    await downloadFile("/reports/payroll/export", {
      params: { period: period.value, ...payrollFilters.value, format: ext },
      defaultFilename: `payroll-report.${ext}`,
      mimeType: isPdf
        ? "application/pdf"
        : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    toast.success(`Rekap gaji (${format.toUpperCase()}) berhasil diunduh.`);
  } catch (err) {
    toast.error(
      err?.message ||
        `Gagal mengunduh rekap gaji (${format.toUpperCase()}).`
    );
  } finally {
    if (isPdf) exportingPayrollPdf.value = false;
    else exportingPayrollExcel.value = false;
  }
};

const tabs = computed(() => [
  { key: "overview", label: "Overview", icon: TrendingUp },
  { key: "attendance", label: "Attendance", icon: CalendarCheck },
  ...(canViewPayrollReport.value
    ? [{ key: "payroll", label: "Payroll", icon: Wallet }]
    : []),
  { key: "employees", label: "Employees", icon: Users },
  { key: "project_financials", label: "Project Financial Summary", icon: Folder },
]);

const loadAll = async () => {
  const tasks = [
    reportStore.fetchOverview(),
    reportStore.fetchAttendanceReport({ period: period.value }),
    reportStore.fetchEmployeeReport({ period: period.value }),
    reportStore.fetchActivityLog(),
    loadProjectFinancialSummary(),
    storeStore.fetchStores({ is_active: 1 }).catch(() => {}),
    optionStore.fetchDepartments().catch(() => {}),
  ];
  if (canViewPayrollReport.value) {
    tasks.push(loadPayrollRecap());
  }
  await Promise.all(tasks);
};

onMounted(() => {
  if (activeTab.value === "payroll" && !canViewPayrollReport.value) {
    activeTab.value = "overview";
  }
  loadAll();
});

watch(period, () => {
  reportStore.fetchAttendanceReport({ period: period.value });
  if (canViewPayrollReport.value) {
    loadPayrollRecap();
  }
});

watch(
  payrollFilters,
  () => {
    if (canViewPayrollReport.value) {
      loadPayrollRecap();
    }
  },
  { deep: true }
);

// ----- Chart options -----
const attendanceTrendOptions = computed(() => ({
  chart: { type: "line", toolbar: { show: false } },
  colors: ["#10B981", "#F59E0B", "#DC2626"],
  stroke: { curve: "smooth", width: 3 },
  xaxis: { categories: attendanceReport.value?.trend.categories || [] },
  legend: { position: "top" },
  grid: { borderColor: "#e7e7e7", strokeDashArray: 4 },
}));

const attendanceTrendSeries = computed(() => [
  { name: "Present", data: attendanceReport.value?.trend.present || [] },
  { name: "Late", data: attendanceReport.value?.trend.late || [] },
  { name: "Absent", data: attendanceReport.value?.trend.absent || [] },
]);

const attendanceByDeptOptions = computed(() => ({
  chart: { type: "bar", toolbar: { show: false } },
  plotOptions: { bar: { borderRadius: 8, horizontal: true } },
  colors: ["#0C51D9"],
  dataLabels: { enabled: true, formatter: (v) => `${v}%` },
  xaxis: {
    categories: attendanceReport.value?.by_department.map((d) => d.department) || [],
    max: 100,
  },
  grid: { borderColor: "#e7e7e7", strokeDashArray: 4 },
}));

const attendanceByDeptSeries = computed(() => [
  { name: "Attendance Rate", data: attendanceReport.value?.by_department.map((d) => d.rate) || [] },
]);

const payrollTrendOptions = computed(() => ({
  chart: { type: "area", toolbar: { show: false } },
  colors: ["#0C51D9"],
  stroke: { curve: "smooth", width: 3 },
  fill: { type: "gradient", gradient: { opacityFrom: 0.4, opacityTo: 0.05 } },
  xaxis: { categories: payrollReport.value?.trend.categories || [] },
  yaxis: { labels: { formatter: (v) => formatRupiahCompact(v) } },
  grid: { borderColor: "#e7e7e7", strokeDashArray: 4 },
}));

const payrollTrendSeries = computed(() => [
  { name: "Total Payroll", data: payrollReport.value?.trend.amount || [] },
]);

const payrollByDeptOptions = computed(() => ({
  chart: { type: "donut" },
  labels: payrollReport.value?.by_department.map((d) => d.department) || [],
  colors: ["#0C51D9", "#10B981", "#F59E0B", "#8B5CF6", "#EC4899"],
  legend: { position: "bottom" },
  dataLabels: { enabled: true, formatter: (v) => `${v.toFixed(1)}%` },
}));

const payrollByDeptSeries = computed(() => payrollReport.value?.by_department.map((d) => d.amount) || []);

const employeeByDeptOptions = computed(() => ({
  chart: { type: "bar", toolbar: { show: false } },
  plotOptions: { bar: { borderRadius: 8, columnWidth: "50%" } },
  colors: ["#10B981"],
  dataLabels: { enabled: false },
  xaxis: { categories: employeeReport.value?.by_department.map((d) => d.department) || [] },
  grid: { borderColor: "#e7e7e7", strokeDashArray: 4 },
}));

const employeeByDeptSeries = computed(() => [
  { name: "Employees", data: employeeReport.value?.by_department.map((d) => d.total) || [] },
]);

const employeeByTypeOptions = computed(() => ({
  chart: { type: "pie" },
  labels: employeeReport.value?.by_employment_type.map((d) => d.type) || [],
  colors: ["#0C51D9", "#F59E0B", "#8B5CF6"],
  legend: { position: "bottom" },
}));

const employeeByTypeSeries = computed(() => employeeReport.value?.by_employment_type.map((d) => d.total) || []);

// ----- Backend Export (PDF & Excel) -----
const exportingExcel = ref(false);

const buildActiveReportExportConfig = (format) => {
  const ext = format === "xlsx" ? "xlsx" : "pdf";
  const tab = activeTab.value;

  if (tab === "payroll") {
    return {
      url: "/reports/payroll/export",
      params: { format: ext, period: period.value, ...payrollFilters.value },
      defaultFilename: `report-payroll.${ext}`,
    };
  }
  if (tab === "attendance") {
    return {
      url: "/reports/attendance/export",
      params: { format: ext, period: period.value },
      defaultFilename: `report-attendance.${ext}`,
    };
  }
  if (tab === "employees") {
    return {
      url: "/reports/employees/export",
      params: { format: ext, period: period.value },
      defaultFilename: `report-employees.${ext}`,
    };
  }
  if (tab === "project_financials") {
    return {
      url: "/reports/project-financial-summary/export",
      params: { ...projectFinancialFilters.value },
      defaultFilename: "project-financial-summary.xlsx",
    };
  }
  return {
    url: "/reports/overview/export",
    params: { format: ext, period: period.value },
    defaultFilename: `report-overview.${ext}`,
  };
};

const exportExcel = async () => {
  if (exportingExcel.value) return;
  exportingExcel.value = true;
  try {
    const cfg = buildActiveReportExportConfig("xlsx");
    await downloadFile(cfg.url, {
      params: cfg.params,
      defaultFilename: cfg.defaultFilename,
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    toast.success(`Laporan ${activeTab.value} (Excel) berhasil diunduh.`);
  } catch (err) {
    toast.error(err?.message || "Gagal mengexport laporan Excel.");
  } finally {
    exportingExcel.value = false;
  }
};

const exportPdf = async () => {
  if (exporting.value) return;
  exporting.value = true;
  try {
    const cfg = buildActiveReportExportConfig("pdf");
    await downloadFile(cfg.url, {
      params: cfg.params,
      defaultFilename: cfg.defaultFilename,
      mimeType: "application/pdf",
    });
    toast.success(`Laporan ${activeTab.value} (PDF) berhasil diunduh.`);
  } catch (err) {
    toast.error(err?.message || "Gagal mengexport laporan PDF.");
  } finally {
    exporting.value = false;
  }
};
</script>

<template>
  <div>
    <!-- Header -->
    <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
      <div>
        <h1 class="text-brand-dark text-2xl font-bold">Reports</h1>
        <p class="text-brand-light text-sm mt-1">
          Company performance summary across attendance, payroll, and employees.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <div class="w-44">
          <FilterSelect
            v-model="period"
            :options="[
              { value: 'last_6_months', label: 'Last 6 Months' },
              { value: 'last_3_months', label: 'Last 3 Months' },
              { value: 'this_year', label: 'This Year' },
            ]"
            aria-label="Report period"
          />
        </div>

        <button
          @click="exportExcel"
          :disabled="exportingExcel"
          class="flex items-center gap-2 px-4 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm font-medium text-brand-dark hover:border-[#0C51D9] hover:border-2 transition-all duration-300 disabled:opacity-60"
        >
          <FileSpreadsheet class="w-4 h-4" />
          {{ exportingExcel ? "Exporting..." : "Export Excel" }}
        </button>

        <button
          @click="exportPdf"
          :disabled="exporting"
          class="btn-primary rounded-[12px] border border-[#2151A0] blue-gradient blue-btn-shadow hover:brightness-110 transition-all duration-300 px-4 py-2.5 disabled:opacity-60"
        >
          <Download class="w-4 h-4 text-white" />
          <span class="text-brand-white text-sm font-semibold">
            {{ exporting ? "Exporting..." : "Export PDF" }}
          </span>
        </button>
      </div>
    </div>

    <Alert
      v-if="error && typeof error === 'string'"
      type="danger"
      title="Failed to load reports"
      :message="error"
    />

    <!-- Overview stat cards -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-5">
        <div class="flex items-center justify-between mb-3">
          <div class="w-12 h-12 bg-blue-50 rounded-[12px] flex items-center justify-center">
            <Users class="w-6 h-6 text-blue-600" />
          </div>
          <span
            class="flex items-center gap-1 text-xs font-semibold"
            :class="(overview?.employee_growth || 0) >= 0 ? 'text-success' : 'text-danger'"
          >
            <component :is="(overview?.employee_growth || 0) >= 0 ? TrendingUp : TrendingDown" class="w-3.5 h-3.5" />
            {{ Math.abs(overview?.employee_growth || 0) }}%
          </span>
        </div>
        <p class="text-brand-dark text-2xl font-extrabold">{{ loading ? "..." : overview?.total_employees }}</p>
        <p class="text-brand-light text-sm">Total Employees</p>
      </div>

      <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-5">
        <div class="flex items-center justify-between mb-3">
          <div class="w-12 h-12 bg-green-50 rounded-[12px] flex items-center justify-center">
            <CalendarCheck class="w-6 h-6 text-green-600" />
          </div>
          <span
            class="flex items-center gap-1 text-xs font-semibold"
            :class="(overview?.attendance_growth || 0) >= 0 ? 'text-success' : 'text-danger'"
          >
            <component :is="(overview?.attendance_growth || 0) >= 0 ? TrendingUp : TrendingDown" class="w-3.5 h-3.5" />
            {{ Math.abs(overview?.attendance_growth || 0) }}%
          </span>
        </div>
        <p class="text-brand-dark text-2xl font-extrabold">{{ loading ? "..." : `${overview?.attendance_rate}%` }}</p>
        <p class="text-brand-light text-sm">Attendance Rate</p>
      </div>

      <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-5">
        <div class="flex items-center justify-between mb-3">
          <div class="w-12 h-12 bg-purple-50 rounded-[12px] flex items-center justify-center">
            <Wallet class="w-6 h-6 text-purple-600" />
          </div>
          <span
            class="flex items-center gap-1 text-xs font-semibold"
            :class="(overview?.payroll_growth || 0) >= 0 ? 'text-success' : 'text-danger'"
          >
            <component :is="(overview?.payroll_growth || 0) >= 0 ? TrendingUp : TrendingDown" class="w-3.5 h-3.5" />
            {{ Math.abs(overview?.payroll_growth || 0) }}%
          </span>
        </div>
        <p class="text-brand-dark text-2xl font-extrabold">
          {{ loading ? "..." : formatRupiahCompact(overview?.total_payroll) }}
        </p>
        <p class="text-brand-light text-sm">Total Payroll</p>
      </div>

      <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-5">
        <div class="flex items-center justify-between mb-3">
          <div class="w-12 h-12 bg-orange-50 rounded-[12px] flex items-center justify-center">
            <Folder class="w-6 h-6 text-orange-600" />
          </div>
          <span
            class="flex items-center gap-1 text-xs font-semibold"
            :class="(overview?.project_growth || 0) >= 0 ? 'text-success' : 'text-danger'"
          >
            <component :is="(overview?.project_growth || 0) >= 0 ? TrendingUp : TrendingDown" class="w-3.5 h-3.5" />
            {{ Math.abs(overview?.project_growth || 0) }}%
          </span>
        </div>
        <p class="text-brand-dark text-2xl font-extrabold">{{ loading ? "..." : overview?.active_projects }}</p>
        <p class="text-brand-light text-sm">Active Projects</p>
      </div>
    </div>

    <!-- Tab Navigation -->
    <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-3 sm:p-6 mb-6">
      <div class="flex items-center gap-2 flex-wrap">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          @click="activeTab = tab.key"
          :class="
            activeTab === tab.key
              ? 'px-3.5 sm:px-6 py-2.5 sm:py-3 rounded-[12px] bg-gradient-to-r from-primary-500 to-primary-600 text-white font-semibold text-sm sm:text-base transition-all duration-300'
              : 'px-3.5 sm:px-6 py-2.5 sm:py-3 rounded-[12px] border border-[#DCDEDD] bg-white text-brand-dark font-medium text-sm sm:text-base hover:border-[#0C51D9] hover:border-2 transition-all duration-300'
          "
        >
          <component :is="tab.icon" class="w-5 h-5 inline mr-2" />
          {{ tab.label }}
        </button>
      </div>
    </div>

    <!-- Overview Tab: Recent Activity -->
    <div v-if="activeTab === 'overview'" class="bg-white border border-[#DCDEDD] rounded-[16px] p-6">
      <h3 class="text-brand-dark text-lg font-bold mb-4">Recent Activity</h3>
      <div class="space-y-3">
        <div
          v-for="item in activityLog"
          :key="item.id"
          class="flex items-start gap-3 p-3 border border-[#DCDEDD] rounded-[12px]"
        >
          <div class="w-9 h-9 rounded-full bg-blue-50 flex items-center justify-center flex-shrink-0">
            <Clock class="w-4 h-4 text-blue-600" />
          </div>
          <div class="flex-1">
            <p class="text-brand-dark text-sm">
              <span class="font-semibold">{{ item.actor }}</span>
              {{ item.action }}
              <span class="font-semibold">{{ item.target }}</span>
            </p>
            <p class="text-brand-light text-xs mt-0.5">{{ getTimeAgo(item.created_at) }}</p>
          </div>
        </div>
      </div>
    </div>

    <!-- Attendance Tab -->
    <div v-if="activeTab === 'attendance'" class="space-y-6">
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-6 lg:col-span-2">
          <h3 class="text-brand-dark text-lg font-bold mb-4">Attendance Trend</h3>
          <VueApexCharts
            v-if="!loading && attendanceReport?.trend"
            type="line"
            height="280"
            :options="attendanceTrendOptions"
            :series="attendanceTrendSeries"
          />
          <p v-else-if="loading" class="text-sm text-gray-500 py-8 text-center">Loading attendance chart...</p>
        </div>
        <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-6 lg:col-span-2">
          <h3 class="text-brand-dark text-lg font-bold mb-4">Attendance Rate by Department</h3>
          <VueApexCharts
            v-if="!loading && attendanceReport?.by_department?.length"
            type="bar"
            height="280"
            :options="attendanceByDeptOptions"
            :series="attendanceByDeptSeries"
          />
          <p v-else-if="!loading" class="text-sm text-gray-500 py-8 text-center">No attendance data by department available.</p>
        </div>
      </div>

      <!-- Employee Attendance Summary Table -->
      <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-6">
        <div class="flex items-center justify-between mb-4">
          <div>
            <h3 class="text-brand-dark text-lg font-bold">Employee Attendance Summary</h3>
            <p class="text-brand-light text-xs mt-0.5">Summary of present, late, leave, sick, and absent records</p>
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-sm">
            <thead>
              <tr class="bg-gray-50 border-b border-gray-200 text-xs font-bold text-gray-600 uppercase">
                <th class="py-3 px-4">Employee</th>
                <th class="py-3 px-4">Team / Department</th>
                <th class="py-3 px-4 text-center">Present</th>
                <th class="py-3 px-4 text-center">Late</th>
                <th class="py-3 px-4 text-center">Leave / Permission</th>
                <th class="py-3 px-4 text-center">Sick</th>
                <th class="py-3 px-4 text-center">Absent</th>
                <th class="py-3 px-4 text-right">Rate</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-100">
              <tr v-if="!attendanceReport?.employees_summary?.length">
                <td colspan="8" class="py-8 text-center text-gray-500">No employee attendance summary data available.</td>
              </tr>
              <tr
                v-for="emp in attendanceReport?.employees_summary || []"
                :key="emp.employee_id"
                class="hover:bg-blue-50/30 transition-colors"
              >
                <td class="py-3 px-4">
                  <p class="font-semibold text-gray-900">{{ emp.name }}</p>
                  <p class="text-xs text-gray-500">{{ emp.employee_code }} • {{ emp.job_title }}</p>
                </td>
                <td class="py-3 px-4">
                  <p class="font-medium text-gray-800">{{ emp.team_name }}</p>
                  <p class="text-xs text-gray-500">{{ emp.department }}</p>
                </td>
                <td class="py-3 px-4 text-center font-semibold text-emerald-700">{{ emp.present }}</td>
                <td class="py-3 px-4 text-center font-semibold text-amber-600">{{ emp.late }}</td>
                <td class="py-3 px-4 text-center font-semibold text-blue-600">{{ emp.permission }}</td>
                <td class="py-3 px-4 text-center font-semibold text-purple-600">{{ emp.sick }}</td>
                <td class="py-3 px-4 text-center font-semibold text-red-600">{{ emp.absent }}</td>
                <td class="py-3 px-4 text-right font-bold text-gray-900">{{ emp.attendance_rate }}%</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Payroll Tab (Read-Only Recap for HR, Finance, Admin, Super Admin) -->
    <div v-if="activeTab === 'payroll' && canViewPayrollReport" class="space-y-6">
      <!-- Filter & Download Bar -->
      <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 class="text-brand-dark text-lg font-bold">
              Rekap Gaji Karyawan (Read-Only)
            </h3>
            <p class="text-brand-light text-xs mt-0.5">
              Periode aktif:
              <strong class="text-brand-dark">{{ payrollReport?.active_period?.label || "-" }}</strong>
              • Karyawan vendor dikecualikan • Tanpa nomor rekening
            </p>
          </div>

          <div v-if="canExportPayrollReport" class="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              :disabled="exportingPayrollExcel"
              @click="handleExportPayroll('xlsx')"
              class="inline-flex items-center gap-2 px-4 py-2.5 rounded-[12px] border border-emerald-600 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
            >
              <FileSpreadsheet class="w-4 h-4" />
              <span>{{ exportingPayrollExcel ? "Mengunduh Excel..." : "Download Excel" }}</span>
            </button>

            <button
              type="button"
              :disabled="exportingPayrollPdf"
              @click="handleExportPayroll('pdf')"
              class="inline-flex items-center gap-2 px-4 py-2.5 rounded-[12px] border border-[#2151A0] blue-gradient blue-btn-shadow text-white hover:brightness-110 text-sm font-semibold transition-all disabled:opacity-50 cursor-pointer"
            >
              <Download class="w-4 h-4" />
              <span>{{ exportingPayrollPdf ? "Mengunduh PDF..." : "Download PDF" }}</span>
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <FilterSelect
            v-model="payrollFilters.payroll_id"
            :options="payrollPeriodOptions"
            placeholder="Periode Terbaru (16–15)"
            aria-label="Filter periode payroll"
          />
          <FilterSelect
            v-model="payrollFilters.store_id"
            :options="storeOptions"
            placeholder="All Locations"
            aria-label="Filter lokasi"
          />
          <FilterSelect
            v-model="payrollFilters.department_id"
            :options="departments"
            placeholder="All Departments"
            aria-label="Filter department"
          />
          <FilterSelect
            v-model="payrollFilters.status"
            :options="payrollStatusOptions"
            placeholder="All Status"
            aria-label="Filter status payroll"
          />
        </div>
      </div>

      <!-- 5 Summary Cards -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-4">
          <p class="text-xs font-semibold text-gray-500 uppercase">Karyawan Dibayar</p>
          <p class="text-2xl font-extrabold text-brand-dark mt-1.5">
            {{ payrollReport?.summary?.total_employees_paid ?? 0 }}
          </p>
          <p class="text-xs text-gray-500 mt-1">Karyawan internal</p>
        </div>
        <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-4">
          <p class="text-xs font-semibold text-gray-500 uppercase">Total Gaji Pokok</p>
          <p class="text-xl font-extrabold text-brand-dark mt-1.5">
            {{ formatRupiah(payrollReport?.summary?.total_base_salary || 0) }}
          </p>
          <p class="text-xs text-gray-500 mt-1">Sebelum potongan</p>
        </div>
        <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-4">
          <p class="text-xs font-semibold text-gray-500 uppercase">Total Potongan</p>
          <p class="text-xl font-extrabold text-red-600 mt-1.5">
            {{ formatRupiah(payrollReport?.summary?.total_deductions || 0) }}
          </p>
          <p class="text-xs text-gray-500 mt-1">Absensi &amp; prorata</p>
        </div>
        <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-4">
          <p class="text-xs font-semibold text-gray-500 uppercase">Total Gaji Bersih</p>
          <p class="text-xl font-extrabold text-emerald-700 mt-1.5">
            {{ formatRupiah(payrollReport?.summary?.total_net_salary || 0) }}
          </p>
          <p class="text-xs text-gray-500 mt-1">Net dibayarkan</p>
        </div>
        <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-4">
          <p class="text-xs font-semibold text-gray-500 uppercase">Rata-rata Bersih</p>
          <p class="text-xl font-extrabold text-[#0C51D9] mt-1.5">
            {{ formatRupiah(payrollReport?.summary?.average_net_salary || 0) }}
          </p>
          <p class="text-xs text-gray-500 mt-1">Per karyawan</p>
        </div>
      </div>

      <!-- Detail Per Employee Table -->
      <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-6">
        <h3 class="text-brand-dark text-lg font-bold mb-4">
          Detail Gaji Per Karyawan ({{ payrollReport?.employees?.length || 0 }})
        </h3>
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-sm">
            <thead>
              <tr class="bg-gray-50 border-b border-gray-200 text-xs font-bold text-gray-600 uppercase">
                <th class="py-3 px-3">Kode</th>
                <th class="py-3 px-3">Nama</th>
                <th class="py-3 px-3">Lokasi</th>
                <th class="py-3 px-3">Department</th>
                <th class="py-3 px-3">Jabatan</th>
                <th class="py-3 px-3 text-right">Gaji Pokok</th>
                <th class="py-3 px-3 text-center">HK</th>
                <th class="py-3 px-3 text-center">Hadir</th>
                <th class="py-3 px-3 text-center">Absen</th>
                <th class="py-3 px-3 text-right">Potongan</th>
                <th class="py-3 px-3 text-right">Gaji Bersih</th>
                <th class="py-3 px-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-100">
              <tr v-if="!payrollReport?.employees?.length">
                <td colspan="12" class="py-8 text-center text-gray-500">
                  Belum ada data rekap gaji untuk periode/filter yang dipilih.
                </td>
              </tr>
              <tr
                v-for="emp in payrollReport?.employees || []"
                :key="emp.id"
                class="hover:bg-blue-50/30 transition-colors"
              >
                <td class="py-3 px-3 font-mono text-xs text-gray-600">{{ emp.code }}</td>
                <td class="py-3 px-3 font-semibold text-gray-900">{{ emp.name }}</td>
                <td class="py-3 px-3 text-gray-700">{{ emp.location }}</td>
                <td class="py-3 px-3 text-gray-700">{{ emp.department }}</td>
                <td class="py-3 px-3 text-gray-600">{{ emp.job_title }}</td>
                <td class="py-3 px-3 text-right">{{ formatRupiah(emp.base_salary) }}</td>
                <td class="py-3 px-3 text-center">{{ emp.working_days }}</td>
                <td class="py-3 px-3 text-center text-emerald-700 font-semibold">{{ emp.attended_days }}</td>
                <td class="py-3 px-3 text-center text-red-600 font-semibold">{{ emp.absent_days }}</td>
                <td class="py-3 px-3 text-right text-red-600">{{ formatRupiah(emp.deductions) }}</td>
                <td class="py-3 px-3 text-right font-bold text-gray-900">{{ formatRupiah(emp.net_salary) }}</td>
                <td class="py-3 px-3 text-center">
                  <span
                    class="px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize"
                    :class="
                      emp.status === 'paid'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-700'
                    "
                  >
                    {{ emp.status }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Recap by Location & by Department -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-6">
          <h3 class="text-brand-dark text-lg font-bold mb-4">Rekap Per Lokasi</h3>
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse text-sm">
              <thead>
                <tr class="bg-gray-50 border-b border-gray-200 text-xs font-bold text-gray-600 uppercase">
                  <th class="py-2.5 px-3">Lokasi</th>
                  <th class="py-2.5 px-3 text-center">Karyawan</th>
                  <th class="py-2.5 px-3 text-right">Total Bersih</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-100">
                <tr v-if="!payrollReport?.by_location?.length">
                  <td colspan="3" class="py-6 text-center text-gray-500">Tidak ada data lokasi.</td>
                </tr>
                <tr v-for="loc in payrollReport?.by_location || []" :key="loc.location">
                  <td class="py-2.5 px-3 font-semibold text-gray-900">{{ loc.location }}</td>
                  <td class="py-2.5 px-3 text-center">{{ loc.employees_count }}</td>
                  <td class="py-2.5 px-3 text-right font-bold text-gray-900">
                    {{ formatRupiah(loc.total_net_salary) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-6">
          <h3 class="text-brand-dark text-lg font-bold mb-4">Rekap Per Department</h3>
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse text-sm">
              <thead>
                <tr class="bg-gray-50 border-b border-gray-200 text-xs font-bold text-gray-600 uppercase">
                  <th class="py-2.5 px-3">Department</th>
                  <th class="py-2.5 px-3 text-center">Karyawan</th>
                  <th class="py-2.5 px-3 text-right">Total Bersih</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-100">
                <tr v-if="!payrollReport?.by_department?.length">
                  <td colspan="3" class="py-6 text-center text-gray-500">Tidak ada data department.</td>
                </tr>
                <tr v-for="dept in payrollReport?.by_department || []" :key="dept.department">
                  <td class="py-2.5 px-3 font-semibold text-gray-900">{{ dept.department }}</td>
                  <td class="py-2.5 px-3 text-center">{{ dept.employees_count ?? "-" }}</td>
                  <td class="py-2.5 px-3 text-right font-bold text-gray-900">
                    {{ formatRupiah(dept.total_net_salary ?? dept.amount ?? 0) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- Charts -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-6">
          <h3 class="text-brand-dark text-lg font-bold mb-4">Payroll Trend</h3>
          <VueApexCharts
            v-if="!loading && payrollReport?.trend"
            type="area"
            height="260"
            :options="payrollTrendOptions"
            :series="payrollTrendSeries"
          />
        </div>
        <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-6">
          <h3 class="text-brand-dark text-lg font-bold mb-4">Distribution by Department</h3>
          <VueApexCharts
            v-if="!loading && payrollReport?.by_department?.length"
            type="donut"
            height="280"
            :options="payrollByDeptOptions"
            :series="payrollByDeptSeries"
          />
          <p v-else class="text-sm text-gray-500 py-10 text-center">No distribution data available.</p>
        </div>
      </div>
    </div>

    <!-- Employees Tab -->
    <div v-if="activeTab === 'employees'" class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-6">
        <h3 class="text-brand-dark text-lg font-bold mb-4">Employees by Department</h3>
        <VueApexCharts
          v-if="!loading"
          type="bar"
          height="280"
          :options="employeeByDeptOptions"
          :series="employeeByDeptSeries"
        />
      </div>
      <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-6">
        <h3 class="text-brand-dark text-lg font-bold mb-4">Employees by Type</h3>
        <VueApexCharts
          v-if="!loading"
          type="pie"
          height="280"
          :options="employeeByTypeOptions"
          :series="employeeByTypeSeries"
        />
      </div>
    </div>

    <!-- Project Financial Summary Tab -->
    <div v-if="activeTab === 'project_financials'" class="space-y-6">
      <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-6">
        <div class="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h3 class="text-brand-dark text-lg font-bold">Project Financial Summary</h3>
            <p class="text-xs text-gray-500 mt-0.5">
              Budget realization, cost variance, and sales target achievement by location and period
            </p>
          </div>
          <button
            v-if="can('report-export')"
            type="button"
            :disabled="exportingProjectFinancials"
            @click="handleExportProjectFinancials"
            class="px-4 py-2 rounded-[10px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-50"
          >
            <FileSpreadsheet class="w-4 h-4" />
            <span>{{ exportingProjectFinancials ? "Exporting..." : "Export Excel" }}</span>
          </button>
        </div>

        <!-- Filters -->
        <div class="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-5">
          <div>
            <label class="block text-xs font-semibold text-gray-600 mb-1">Location</label>
            <select
              v-model="projectFinancialFilters.store_id"
              @change="loadProjectFinancialSummary"
              class="w-full px-3 py-2 border border-[#DCDEDD] rounded-[10px] text-sm bg-white"
            >
              <option value="">All Accessible Locations</option>
              <option v-for="s in storeOptions" :key="s.value" :value="s.value">
                {{ s.label }}
              </option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-600 mb-1">Start Date From</label>
            <input
              type="date"
              v-model="projectFinancialFilters.start_date"
              @change="loadProjectFinancialSummary"
              class="w-full px-3 py-2 border border-[#DCDEDD] rounded-[10px] text-sm"
            />
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-600 mb-1">Start Date To</label>
            <input
              type="date"
              v-model="projectFinancialFilters.end_date"
              @change="loadProjectFinancialSummary"
              class="w-full px-3 py-2 border border-[#DCDEDD] rounded-[10px] text-sm"
            />
          </div>
          <div class="flex items-end">
            <button
              type="button"
              @click="projectFinancialFilters = { store_id: '', start_date: '', end_date: '' }; loadProjectFinancialSummary();"
              class="px-3.5 py-2 rounded-[10px] border border-[#DCDEDD] text-xs font-semibold text-gray-600 hover:bg-gray-50"
            >
              Reset Filters
            </button>
          </div>
        </div>

        <!-- Summary KPI Cards -->
        <div v-if="projectFinancialData.summary" class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
          <div class="p-4 rounded-[12px] bg-gray-50 border border-gray-200">
            <p class="text-xs text-gray-500">Total Budget</p>
            <p class="text-lg font-extrabold text-brand-dark mt-1">
              {{ formatRupiah(projectFinancialData.summary.total_budget || 0) }}
            </p>
          </div>
          <div class="p-4 rounded-[12px] bg-gray-50 border border-gray-200">
            <p class="text-xs text-gray-500">Total Actual Cost</p>
            <p class="text-lg font-extrabold text-brand-dark mt-1">
              {{ formatRupiah(projectFinancialData.summary.total_actual_cost || 0) }}
            </p>
          </div>
          <div class="p-4 rounded-[12px] bg-gray-50 border border-gray-200">
            <p class="text-xs text-gray-500">Total Cost Variance</p>
            <p
              class="text-lg font-extrabold mt-1"
              :class="projectFinancialData.summary.is_over_budget ? 'text-red-600' : 'text-emerald-600'"
            >
              {{ projectFinancialData.summary.total_variance > 0 ? '+' : '' }}{{ formatRupiah(projectFinancialData.summary.total_variance || 0) }}
            </p>
          </div>
          <div class="p-4 rounded-[12px] bg-gray-50 border border-gray-200">
            <p class="text-xs text-gray-500">Sales Achievement</p>
            <p class="text-lg font-extrabold text-brand-dark mt-1">
              {{
                projectFinancialData.summary.total_sales_achievement_pct != null
                  ? `${projectFinancialData.summary.total_sales_achievement_pct}%`
                  : "-"
              }}
            </p>
          </div>
        </div>

        <!-- Table -->
        <div class="overflow-x-auto">
          <table class="w-full text-sm text-left border-collapse">
            <thead>
              <tr class="border-b border-gray-200 text-xs text-gray-500 uppercase bg-gray-50">
                <th class="py-3 px-3">Project</th>
                <th class="py-3 px-3">Location</th>
                <th class="py-3 px-3">Type</th>
                <th class="py-3 px-3">Status</th>
                <th class="py-3 px-3 text-right">Budget</th>
                <th class="py-3 px-3 text-right">Actual Cost</th>
                <th class="py-3 px-3 text-right">Variance</th>
                <th class="py-3 px-3 text-right">Target Sales</th>
                <th class="py-3 px-3 text-right">Actual Sales</th>
                <th class="py-3 px-3 text-right">Achievement</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-100">
              <tr v-if="loadingProjectFinancials">
                <td colspan="10" class="py-8 text-center text-gray-500">Loading project financials...</td>
              </tr>
              <tr v-else-if="!projectFinancialData.rows?.length">
                <td colspan="10" class="py-8 text-center text-gray-500">No projects found for the selected filters.</td>
              </tr>
              <tr v-for="row in projectFinancialData.rows" :key="row.id" class="hover:bg-gray-50">
                <td class="py-3 px-3 font-semibold text-brand-dark">{{ row.name }}</td>
                <td class="py-3 px-3 text-gray-600">{{ row.store_name }}</td>
                <td class="py-3 px-3 text-gray-600">{{ row.type_label }}</td>
                <td class="py-3 px-3 text-gray-600">{{ row.status_label }}</td>
                <td class="py-3 px-3 text-right">{{ row.budget != null ? formatRupiah(row.budget) : "-" }}</td>
                <td class="py-3 px-3 text-right">{{ row.actual_cost != null ? formatRupiah(row.actual_cost) : "-" }}</td>
                <td
                  class="py-3 px-3 text-right font-semibold"
                  :class="row.is_over_budget ? 'text-red-600' : (row.cost_variance != null ? 'text-emerald-600' : 'text-gray-400')"
                >
                  {{ row.cost_variance != null ? `${row.cost_variance > 0 ? '+' : ''}${formatRupiah(row.cost_variance)}` : "-" }}
                </td>
                <td class="py-3 px-3 text-right">{{ row.target_sales != null ? formatRupiah(row.target_sales) : "-" }}</td>
                <td class="py-3 px-3 text-right">{{ row.actual_sales != null ? formatRupiah(row.actual_sales) : "-" }}</td>
                <td class="py-3 px-3 text-right font-semibold">
                  {{ row.sales_achievement_pct != null ? `${row.sales_achievement_pct}%` : "-" }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>

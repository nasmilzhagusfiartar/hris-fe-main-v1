<script setup>
import { ref, computed, onMounted, watch } from "vue";
import { useRoute } from "vue-router";
import VueApexCharts from "vue3-apexcharts";
import {
  Users,
  CalendarCheck,
  Wallet,
  Download,
  FileSpreadsheet,
} from "lucide-vue-next";
import { useReportStore } from "@/stores/report";
import { useStoreStore } from "@/stores/store";
import { useOptionStore } from "@/stores/option";
import { useToastStore } from "@/stores/toast";
import { storeToRefs } from "pinia";
import { formatRupiah, formatRupiahCompact } from "@/utils/formatUtils";
import { downloadFile } from "@/utils/downloadFile";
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
  attendanceReport,
  payrollReport,
  employeeReport,
  loading,
  error,
} = storeToRefs(reportStore);

const route = useRoute();
const activeTab = ref(
  typeof route.query.tab === "string" &&
    ["attendance", "payroll", "employees"].includes(route.query.tab)
    ? route.query.tab
    : "attendance"
);
const period = ref("last_6_months");
const exporting = ref(false);
const exportingPayrollExcel = ref(false);
const exportingPayrollPdf = ref(false);

const toYmdLocal = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};
const _today = new Date();
const _thirtyDaysAgo = new Date(_today);
_thirtyDaysAgo.setDate(_today.getDate() - 30);

const attendanceExportStart = ref(toYmdLocal(_thirtyDaysAgo));
const attendanceExportEnd = ref(toYmdLocal(_today));
const attendanceExportError = computed(() => {
  if (!attendanceExportStart.value || !attendanceExportEnd.value) {
    return "Start date and end date are required.";
  }
  const s = new Date(`${attendanceExportStart.value}T00:00:00`);
  const e = new Date(`${attendanceExportEnd.value}T00:00:00`);
  if (e < s) {
    return "End date must be on or after start date.";
  }
  const diffDays = Math.round((e - s) / (1000 * 60 * 60 * 24));
  if (diffDays > 30) {
    return "Date range cannot exceed 31 days.";
  }
  return "";
});

const payrollFilters = ref({
  payroll_id: "",
  store_id: "",
  department_id: "",
  status: "",
});

const canViewPayrollReport = computed(() => can("payroll-report-view"));
const canExportPayrollReport = computed(() => can("payroll-report-export"));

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
  { key: "attendance", label: "Attendance", icon: CalendarCheck },
  ...(canViewPayrollReport.value
    ? [{ key: "payroll", label: "Payroll", icon: Wallet }]
    : []),
  { key: "employees", label: "Employees", icon: Users },
]);

const loadAll = async () => {
  const tasks = [
    reportStore.fetchAttendanceReport({ period: period.value }),
    reportStore.fetchEmployeeReport({ period: period.value }),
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
    activeTab.value = "attendance";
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
  colors: ["#10B981", "#DC2626"],
  stroke: { curve: "smooth", width: 3 },
  xaxis: { categories: attendanceReport.value?.trend.categories || [] },
  legend: { position: "top" },
  grid: { borderColor: "#e7e7e7", strokeDashArray: 4 },
}));

const attendanceTrendSeries = computed(() => [
  { name: "Present", data: attendanceReport.value?.trend.present || [] },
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
      params: {
        format: ext,
        period: period.value,
        start_date: attendanceExportStart.value,
        end_date: attendanceExportEnd.value,
      },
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
  return {
    url: "/reports/attendance/export",
    params: {
      format: ext,
      period: period.value,
      start_date: attendanceExportStart.value,
      end_date: attendanceExportEnd.value,
    },
    defaultFilename: `report-attendance.${ext}`,
  };
};

const exportExcel = async () => {
  if (exportingExcel.value) return;
  if (activeTab.value === "attendance" && attendanceExportError.value) {
    toast.error(attendanceExportError.value);
    return;
  }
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
  if (activeTab.value === "attendance" && attendanceExportError.value) {
    toast.error(attendanceExportError.value);
    return;
  }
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

      <!-- Bounded Attendance Summary Export Card -->
      <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-5 sm:p-6 space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 class="text-brand-dark text-lg font-bold">Export Employee Attendance Summary</h3>
            <p class="text-brand-light text-xs mt-0.5">
              Select a date range (required, maximum 31 days) to export per-employee attendance summary in Excel or PDF.
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              :disabled="exportingExcel || Boolean(attendanceExportError)"
              @click="exportExcel"
              class="inline-flex items-center gap-2 px-4 py-2.5 rounded-[12px] border border-emerald-600 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
            >
              <FileSpreadsheet class="w-4 h-4" />
              <span>{{ exportingExcel ? "Exporting..." : "Export Excel" }}</span>
            </button>
            <button
              type="button"
              :disabled="exporting || Boolean(attendanceExportError)"
              @click="exportPdf"
              class="inline-flex items-center gap-2 px-4 py-2.5 rounded-[12px] border border-[#2151A0] blue-gradient blue-btn-shadow text-white hover:brightness-110 text-sm font-semibold transition-all disabled:opacity-50 cursor-pointer"
            >
              <Download class="w-4 h-4" />
              <span>{{ exporting ? "Exporting..." : "Export PDF" }}</span>
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div>
            <label class="block text-xs font-semibold text-gray-600 mb-1">Start Date *</label>
            <input
              v-model="attendanceExportStart"
              type="date"
              :max="attendanceExportEnd || undefined"
              required
              class="w-full px-3 py-2 text-sm border border-[#DCDEDD] rounded-[12px] bg-white focus:outline-none focus:border-[#0C51D9]"
            />
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-600 mb-1">End Date *</label>
            <input
              v-model="attendanceExportEnd"
              type="date"
              :min="attendanceExportStart || undefined"
              required
              class="w-full px-3 py-2 text-sm border border-[#DCDEDD] rounded-[12px] bg-white focus:outline-none focus:border-[#0C51D9]"
            />
          </div>
          <div class="sm:col-span-2">
            <p v-if="attendanceExportError" class="text-xs font-semibold text-red-600">
              {{ attendanceExportError }}
            </p>
            <p v-else class="text-xs text-gray-500">
              Exports follow your role location scope (max 31 days per file).
            </p>
          </div>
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
  </div>
</template>

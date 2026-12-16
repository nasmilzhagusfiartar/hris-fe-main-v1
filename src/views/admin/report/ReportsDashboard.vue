<script setup>
import { ref, computed, onMounted } from "vue";
import {
  Users,
  CalendarCheck,
  Wallet,
  Download,
  FileSpreadsheet,
  Loader2,
} from "lucide-vue-next";
import { axiosInstance } from "@/plugins/axios";
import { useAuthStore } from "@/stores/auth";
import { useToastStore } from "@/stores/toast";
import { downloadFile } from "@/utils/downloadFile";
import { can } from "@/helpers/permissionHelper";
import FilterSelect from "@/components/common/FilterSelect.vue";

const authStore = useAuthStore();
const toast = useToastStore();

const stores = ref([]);
const vendors = ref([]);

const vendorOptions = computed(() =>
  (vendors.value || []).map((v) => ({
    value: v,
    label: v,
  }))
);

const employmentFilterOptions = [
  { value: "", label: "All Employees" },
  { value: "internal", label: "Internal" },
  { value: "vendor", label: "Vendor" },
];

const canExportAttendance = computed(() => can("report-export"));
const canExportEmployees = computed(() => can("employee-export"));
const canExportPayroll = computed(() => can("payroll-report-export"));

const isStoreHeadOnly = computed(() => {
  const roles = (authStore.user?.roles || []).map((r) =>
    typeof r === "string" ? r.toLowerCase() : (r?.name || "").toLowerCase()
  );
  return (
    roles.includes("manager") &&
    !roles.some((r) => ["admin", "super-admin", "hr", "finance"].includes(r))
  );
});

const storeOptions = computed(() =>
  (stores.value || []).map((s) => ({
    value: String(s.id),
    label: s.name,
  }))
);

// 1. Attendance Recap filter state (required date range, max 31 days)
const toYmdLocal = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};
const _today = new Date();
const _thirtyDaysAgo = new Date(_today);
_thirtyDaysAgo.setDate(_today.getDate() - 30);

const attendanceFilters = ref({
  start_date: toYmdLocal(_thirtyDaysAgo),
  end_date: toYmdLocal(_today),
  store_id: "",
  employment_type: "",
  vendor_name: "",
});

const attendanceRangeError = computed(() => {
  const { start_date, end_date } = attendanceFilters.value;
  if (!start_date || !end_date) {
    return "Start date and end date are required.";
  }
  const s = new Date(`${start_date}T00:00:00`);
  const e = new Date(`${end_date}T00:00:00`);
  if (e < s) {
    return "End date must be on or after start date.";
  }
  const diffDays = Math.round((e - s) / (1000 * 60 * 60 * 24));
  if (diffDays > 30) {
    return "Date range cannot exceed 31 days.";
  }
  return "";
});

// 2. Employee Data filter state (default: Active)
const employeeFilters = ref({
  store_id: "",
  status: "active",
});

const employeeStatusOptions = [
  { value: "active", label: "Active" },
  { value: "all", label: "All Statuses" },
  { value: "on_leave", label: "On Leave" },
  { value: "resigned", label: "Resigned" },
  { value: "inactive", label: "Inactive" },
];

// 3. Payroll Recap filter state
const payrollPeriods = ref([]);
const payrollFilters = ref({
  payroll_id: "",
  store_id: "",
});

const payrollPeriodOptions = computed(() =>
  (payrollPeriods.value || []).map((p) => ({
    value: String(p.id),
    label: p.label,
  }))
);

const exportingKey = ref(null);

const runExport = async (key, url, params, format, defaultBase) => {
  if (exportingKey.value) return;
  exportingKey.value = key;
  try {
    const ext = format === "xlsx" ? "xlsx" : "pdf";
    await downloadFile(url, {
      params: { ...params, format: ext },
      defaultFilename: `${defaultBase}.${ext}`,
      mimeType:
        ext === "xlsx"
          ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          : "application/pdf",
    });
    toast.success(`Report (${ext.toUpperCase()}) downloaded successfully.`);
  } catch (err) {
    toast.error(err?.message || `Failed to export report (${format.toUpperCase()}).`);
  } finally {
    exportingKey.value = null;
  }
};

const exportAttendance = (format) => {
  if (attendanceRangeError.value) {
    toast.error(attendanceRangeError.value);
    return;
  }
  const params = {
    start_date: attendanceFilters.value.start_date,
    end_date: attendanceFilters.value.end_date,
  };
  if (attendanceFilters.value.store_id) {
    params.store_id = Number(attendanceFilters.value.store_id);
  }
  if (attendanceFilters.value.employment_type) {
    params.employment_type = attendanceFilters.value.employment_type;
  }
  if (attendanceFilters.value.employment_type === "vendor" && attendanceFilters.value.vendor_name) {
    params.vendor_name = attendanceFilters.value.vendor_name;
  }
  runExport(
    `attendance-${format}`,
    "/reports/attendance/export",
    params,
    format,
    "attendance-recap"
  );
};

const exportEmployees = () => {
  const params = {
    status: employeeFilters.value.status || "active",
  };
  if (employeeFilters.value.store_id) {
    params.store_id = Number(employeeFilters.value.store_id);
  }
  runExport(
    "employees-xlsx",
    "/reports/employees/export",
    params,
    "xlsx",
    "employee-data"
  );
};

const exportPayroll = (format) => {
  const params = {};
  if (payrollFilters.value.payroll_id) {
    params.payroll_id = Number(payrollFilters.value.payroll_id);
  }
  if (payrollFilters.value.store_id) {
    params.store_id = Number(payrollFilters.value.store_id);
  }
  runExport(
    `payroll-${format}`,
    "/reports/payroll/export",
    params,
    format,
    "payroll-recap"
  );
};

onMounted(async () => {
  const tasks = [];
  if (!isStoreHeadOnly.value) {
    tasks.push(
      axiosInstance
        .get("/options/stores")
        .then((res) => {
          stores.value = Array.isArray(res.data?.data) ? res.data.data : [];
        })
        .catch(() => {
          stores.value = [];
        })
    );
  }
  if (canExportAttendance.value) {
    tasks.push(
      axiosInstance
        .get("/options/vendors")
        .then((res) => {
          vendors.value = Array.isArray(res.data?.data) ? res.data.data : [];
        })
        .catch(() => {
          vendors.value = [];
        })
    );
  }
  if (canExportPayroll.value) {
    tasks.push(
      axiosInstance
        .get("/reports/payroll/periods")
        .then((res) => {
          payrollPeriods.value = Array.isArray(res.data?.data) ? res.data.data : [];
        })
        .catch(() => {
          payrollPeriods.value = [];
        })
    );
  }
  await Promise.all(tasks);
});
</script>

<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div>
      <h1 class="text-brand-dark text-2xl font-bold">Reports</h1>
      <p class="text-brand-light text-sm mt-1">
        Download official Excel and PDF reports based on your role access. All exports are recorded in the Audit Log.
      </p>
    </div>

    <!-- 3 Export Cards -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
      <!-- 1. Attendance Recap -->
      <div
        v-if="canExportAttendance"
        class="bg-white border border-[#DCDEDD] rounded-[20px] p-6 flex flex-col justify-between gap-5"
      >
        <div class="space-y-4">
          <div class="flex items-start gap-3.5">
            <div class="w-12 h-12 rounded-[14px] bg-emerald-50 flex items-center justify-center shrink-0">
              <CalendarCheck class="w-6 h-6 text-emerald-600" />
            </div>
            <div>
              <h2 class="text-brand-dark text-lg font-bold">Attendance Recap</h2>
              <p class="text-brand-light text-xs mt-0.5">
                Per-employee attendance summary (Present, Leave, Sick, Absent). Maximum 31 days per export.
              </p>
            </div>
          </div>

          <div class="space-y-3">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-semibold text-gray-600 mb-1">Start Date *</label>
                <input
                  v-model="attendanceFilters.start_date"
                  type="date"
                  :max="attendanceFilters.end_date || undefined"
                  required
                  class="w-full px-3 py-2 text-sm border border-[#DCDEDD] rounded-[12px] bg-white focus:outline-none focus:border-[#0C51D9]"
                />
              </div>
              <div>
                <label class="block text-xs font-semibold text-gray-600 mb-1">End Date *</label>
                <input
                  v-model="attendanceFilters.end_date"
                  type="date"
                  :min="attendanceFilters.start_date || undefined"
                  required
                  class="w-full px-3 py-2 text-sm border border-[#DCDEDD] rounded-[12px] bg-white focus:outline-none focus:border-[#0C51D9]"
                />
              </div>
            </div>

            <div v-if="!isStoreHeadOnly">
              <label class="block text-xs font-semibold text-gray-600 mb-1">Location</label>
              <FilterSelect
                v-model="attendanceFilters.store_id"
                :options="storeOptions"
                placeholder="All Locations"
                aria-label="Filter attendance location"
              />
            </div>

            <div>
              <label class="block text-xs font-semibold text-gray-600 mb-1">Employment</label>
              <FilterSelect
                v-model="attendanceFilters.employment_type"
                :options="employmentFilterOptions"
                placeholder="All Employees"
                aria-label="Filter attendance employment type"
                @update:modelValue="(val) => { if (val !== 'vendor') attendanceFilters.vendor_name = ''; }"
              />
            </div>

            <div v-if="attendanceFilters.employment_type === 'vendor'">
              <label class="block text-xs font-semibold text-gray-600 mb-1">Vendor Name</label>
              <FilterSelect
                v-model="attendanceFilters.vendor_name"
                :options="vendorOptions"
                placeholder="All Vendors"
                aria-label="Filter attendance vendor name"
              />
            </div>

            <p v-if="attendanceRangeError" class="text-xs font-semibold text-red-600">
              {{ attendanceRangeError }}
            </p>
            <p v-else-if="isStoreHeadOnly" class="text-xs text-gray-500">
              Scoped automatically to your managed store location.
            </p>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2.5 pt-2 border-t border-gray-100">
          <button
            type="button"
            :disabled="Boolean(exportingKey) || Boolean(attendanceRangeError)"
            @click="exportAttendance('xlsx')"
            class="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-[12px] border border-emerald-600 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Loader2 v-if="exportingKey === 'attendance-xlsx'" class="w-4 h-4 animate-spin" />
            <FileSpreadsheet v-else class="w-4 h-4" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            :disabled="Boolean(exportingKey) || Boolean(attendanceRangeError)"
            @click="exportAttendance('pdf')"
            class="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-[12px] border border-[#2151A0] blue-gradient blue-btn-shadow text-white hover:brightness-110 text-sm font-semibold transition-all disabled:opacity-50 cursor-pointer"
          >
            <Loader2 v-if="exportingKey === 'attendance-pdf'" class="w-4 h-4 animate-spin" />
            <Download v-else class="w-4 h-4" />
            <span>PDF</span>
          </button>
        </div>
      </div>

      <!-- 2. Employee Data (HR & Admin only) -->
      <div
        v-if="canExportEmployees"
        class="bg-white border border-[#DCDEDD] rounded-[20px] p-6 flex flex-col justify-between gap-5"
      >
        <div class="space-y-4">
          <div class="flex items-start gap-3.5">
            <div class="w-12 h-12 rounded-[14px] bg-blue-50 flex items-center justify-center shrink-0">
              <Users class="w-6 h-6 text-[#0C51D9]" />
            </div>
            <div>
              <h2 class="text-brand-dark text-lg font-bold">Employee Data</h2>
              <p class="text-brand-light text-xs mt-0.5">
                Employee distribution and workforce summary filtered by location and employment status.
              </p>
            </div>
          </div>

          <div class="space-y-3">
            <div>
              <label class="block text-xs font-semibold text-gray-600 mb-1">Location</label>
              <FilterSelect
                v-model="employeeFilters.store_id"
                :options="storeOptions"
                placeholder="All Locations"
                aria-label="Filter employee location"
              />
            </div>

            <div>
              <label class="block text-xs font-semibold text-gray-600 mb-1">Employee Status</label>
              <FilterSelect
                v-model="employeeFilters.status"
                :options="employeeStatusOptions"
                placeholder="All Statuses"
                aria-label="Filter employee status"
              />
            </div>
          </div>
        </div>

        <div class="pt-2 border-t border-gray-100">
          <button
            type="button"
            :disabled="Boolean(exportingKey)"
            @click="exportEmployees()"
            class="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-[12px] border border-emerald-600 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Loader2 v-if="exportingKey === 'employees-xlsx'" class="w-4 h-4 animate-spin" />
            <FileSpreadsheet v-else class="w-4 h-4" />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      <!-- 3. Payroll Recap (HR, Finance, Admin) -->
      <div
        v-if="canExportPayroll"
        class="bg-white border border-[#DCDEDD] rounded-[20px] p-6 flex flex-col justify-between gap-5"
      >
        <div class="space-y-4">
          <div class="flex items-start gap-3.5">
            <div class="w-12 h-12 rounded-[14px] bg-purple-50 flex items-center justify-center shrink-0">
              <Wallet class="w-6 h-6 text-purple-600" />
            </div>
            <div>
              <h2 class="text-brand-dark text-lg font-bold">Payroll Recap</h2>
              <p class="text-brand-light text-xs mt-0.5">
                Read-only salary recap per payroll period (16–15). Excludes vendor employees and bank account numbers.
              </p>
            </div>
          </div>

          <div class="space-y-3">
            <div>
              <label class="block text-xs font-semibold text-gray-600 mb-1">Payroll Period</label>
              <FilterSelect
                v-model="payrollFilters.payroll_id"
                :options="payrollPeriodOptions"
                placeholder="Latest Period (16–15)"
                aria-label="Filter payroll period"
              />
            </div>

            <div>
              <label class="block text-xs font-semibold text-gray-600 mb-1">Location</label>
              <FilterSelect
                v-model="payrollFilters.store_id"
                :options="storeOptions"
                placeholder="All Locations"
                aria-label="Filter payroll location"
              />
            </div>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2.5 pt-2 border-t border-gray-100">
          <button
            type="button"
            :disabled="Boolean(exportingKey)"
            @click="exportPayroll('xlsx')"
            class="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-[12px] border border-emerald-600 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Loader2 v-if="exportingKey === 'payroll-xlsx'" class="w-4 h-4 animate-spin" />
            <FileSpreadsheet v-else class="w-4 h-4" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            :disabled="Boolean(exportingKey)"
            @click="exportPayroll('pdf')"
            class="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-[12px] border border-[#2151A0] blue-gradient blue-btn-shadow text-white hover:brightness-110 text-sm font-semibold transition-all disabled:opacity-50 cursor-pointer"
          >
            <Loader2 v-if="exportingKey === 'payroll-pdf'" class="w-4 h-4 animate-spin" />
            <Download v-else class="w-4 h-4" />
            <span>PDF</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { getStatusColor } from "@/utils/styleHelpers.js";
import { formatDateLong as formatDate, formatTenureAtHip } from "@/utils/dateUtils.js";
import { formatWorkPeriod } from "@/utils/formatMonthYear";
import { formatIndonesianPhone, isValidIndonesianPhone } from "@/utils/phoneFormat";
import {
  formatRupiah as formatCurrency,
  capitalize,
  getJobStatusText,
} from "@/utils/formatUtils.js";
import ConfirmationModal from "@/components/common/ConfirmationModal.vue";
import { getImageUrl, handleImageError } from "@/helpers/imageHelper";
import { can, canOneOf, hasRole } from "@/helpers/permissionHelper";
import { axiosInstance } from "@/plugins/axios";
import { useDismissibleModal } from "@/composables/useDismissibleModal";
import { useRoute, useRouter } from "vue-router";
import { useEmployeeStore } from "@/stores/employee";
import { useToastStore } from "@/stores/toast";
import { storeToRefs } from "pinia";
import {
  Edit,
  Link2,
  Download,
  X,
  ShieldAlert,
  Loader2,
  Eye,
  EyeOff,
  Award,
  CheckCircle,
  CalendarCheck,
  Folder,
  TrendingUp,
  Users,
  Contact,
  Calendar,
  Phone,
  MapPin,
  Briefcase,
  FileText,
  Trash2,
  Building,
  User,
  Clock,
  AlertTriangle,
  Crown,
} from "lucide-vue-next";

const formatShortDate = (raw?: string | null) => {
  if (!raw) return "-";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return formatDate(raw);
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const route = useRoute();
const router = useRouter();
const employeeStore = useEmployeeStore();
const toast = useToastStore();
const { loading, performanceStatistics, success } = storeToRefs(employeeStore);

const employee = ref<any>(null);
const showDeleteModal = ref(false);
const showExportModal = ref(false);
const exportingPdf = ref(false);
const revealingSensitive = ref(false);
const sensitiveRevealed = ref(false);
const revealedSensitiveData = ref<any>(null);

const toggleRevealSensitiveData = async () => {
  if (sensitiveRevealed.value) {
    sensitiveRevealed.value = false;
    revealedSensitiveData.value = null;
    return;
  }
  if (revealingSensitive.value) return;
  revealingSensitive.value = true;
  try {
    const res = await axiosInstance.get(`/employees/${route.params.id}/sensitive-data`);
    revealedSensitiveData.value = res.data?.data || null;
    sensitiveRevealed.value = true;
    toast.info("Full sensitive data revealed. This access has been recorded in the Audit Log.");
  } catch (err: any) {
    toast.error(err?.response?.data?.message || "Failed to retrieve sensitive data.");
  } finally {
    revealingSensitive.value = false;
  }
};
const exportOptions = ref({
  includeSalary: false,
  showFullSensitive: false,
  confirmSensitive: false,
});

const canExportPdf = computed(() => can("employee-export"));
const canIncludeSalary = computed(() =>
  canOneOf(["payroll-list", "payroll-menu", "payroll-process"])
);
const canShowFullSensitive = computed(
  () => hasRole("super-admin") || hasRole("hr")
);

useDismissibleModal(
  () => showExportModal.value,
  () => {
    if (!exportingPdf.value) {
      showExportModal.value = false;
    }
  }
);

const openExportModal = () => {
  exportOptions.value = {
    includeSalary: false,
    showFullSensitive: false,
    confirmSensitive: false,
  };
  showExportModal.value = true;
};

const extractFilenameFromHeader = (disposition: string | undefined, fallback: string) => {
  if (!disposition) return fallback;
  const match = disposition.match(/filename="?([^";]+)"?/i);
  return match?.[1] || fallback;
};

const handleExportPdf = async () => {
  if (exportingPdf.value) return;
  if (exportOptions.value.showFullSensitive && !exportOptions.value.confirmSensitive) {
    toast.warning("Please confirm before exporting unmasked sensitive data.");
    return;
  }

  exportingPdf.value = true;
  try {
    const response = await axiosInstance.get(`/employees/${route.params.id}/export-pdf`, {
      params: {
        include_salary: canIncludeSalary.value && exportOptions.value.includeSalary ? 1 : 0,
        show_full_sensitive: canShowFullSensitive.value && exportOptions.value.showFullSensitive ? 1 : 0,
      },
      responseType: "blob",
    });

    const fallbackName = `employee-${employee.value?.code || route.params.id}.pdf`;
    const filename = extractFilenameFromHeader(
      response.headers?.["content-disposition"],
      fallbackName
    );
    const blob = new Blob([response.data], { type: "application/pdf" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);

    showExportModal.value = false;
    toast.success("Employee profile PDF downloaded successfully.");
  } catch (err: any) {
    let message = "Failed to export employee profile PDF.";
    if (err?.response?.data instanceof Blob) {
      try {
        const text = await err.response.data.text();
        const parsed = JSON.parse(text);
        if (parsed?.message) message = parsed.message;
      } catch {
        // fallback message
      }
    } else if (err?.response?.data?.message) {
      message = err.response.data.message;
    }
    toast.error(message);
  } finally {
    exportingPdf.value = false;
  }
};

// Load employee data
const loadEmployee = async () => {
  try {
    const employeeId = route.params.id as string;
    employee.value = await employeeStore.fetchEmployee(employeeId);
  } catch (error) {
    console.error("Error loading employee:", error);
    router.push({ name: "admin.employees" });
    return;
  }

  try {
    const employeeId = route.params.id as string;
    // Load performance statistics
    await employeeStore.fetchPerformanceStatistics(employeeId);
  } catch (error) {
    console.error("Error loading performance statistics:", error);
  }
};

// Computed properties
const statusBadgeClass = computed(() => {
  return getStatusColor(employee.value?.job_information?.status);
});

const statusText = computed(() => {
  return getJobStatusText(employee.value?.job_information?.status);
});

const isTargetSuperAdmin = computed(() => {
  const roles = (employee.value?.user?.roles || []).map((r: any) =>
    typeof r === "string" ? r.toLowerCase() : (r?.name || "").toLowerCase()
  );
  return roles.includes("super-admin");
});

// Actions
const editEmployee = () => {
  router.push({
    name: "admin.employees.edit",
    params: { id: route.params.id },
  });
};

const copyProfileLink = async () => {
  try {
    await navigator.clipboard.writeText(window.location.href);
    toast.success("Profile link copied to clipboard.");
  } catch {
    toast.error("Failed to copy link to clipboard.");
  }
};

const handleDeleteEmployee = async () => {
  try {
    await employeeStore.deleteEmployee(route.params.id as string);
    if (success.value) {
      showDeleteModal.value = false;
      router.push({ name: "admin.employees" });
    }
  } catch (error) {}
};

onMounted(() => {
  loadEmployee();
});
</script>

<template>
  <div v-if="loading" class="flex items-center justify-center min-h-screen">
    <div class="text-center">
      <div
        class="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"
      ></div>
      <p class="text-brand-dark text-lg font-medium">
        Loading employee data...
      </p>
    </div>
  </div>

  <div v-else-if="employee">
    <!-- Employee Header -->
    <div class="bg-white border border-[#DCDEDD] rounded-[20px] mb-6 p-4 sm:p-6">
      <div class="flex flex-col lg:flex-row lg:items-center gap-5 lg:gap-6">
        <div class="relative self-start shrink-0">
          <img
            :src="getImageUrl(employee.user?.profile_photo, employee.user?.name || 'Employee')"
            :alt="employee.user?.name || 'Employee'"
            @error="handleImageError($event, employee.user?.name || 'Employee')"
            class="w-24 h-24 sm:w-32 sm:h-32 rounded-full object-cover"
          />
          <span
            :class="statusBadgeClass"
            class="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-1/2 px-3 py-1 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap"
          >
            {{ capitalize(statusText) }}
          </span>
        </div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-3 mb-2 flex-wrap">
            <h1 class="text-brand-dark text-2xl sm:text-3xl font-extrabold break-words">
              {{ employee.user?.name }}
            </h1>
            <span
              v-if="isTargetSuperAdmin"
              class="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-sm font-bold bg-amber-100 text-amber-800 border border-amber-300"
            >
              <Crown class="w-4 h-4" />
              Super Admin
            </span>
            <span
              v-if="employee.job_information?.employment_type === 'vendor'"
              class="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-sm font-bold bg-purple-100 text-purple-800 border border-purple-200"
            >
              Vendor{{ employee.job_information?.vendor_name ? ` · ${employee.job_information.vendor_name}` : '' }}
            </span>
          </div>
          <p class="text-brand-light text-lg mb-3">
            {{ employee.job_information?.job_title }}
          </p>
          <div class="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm sm:text-base text-gray-600">
            <div class="flex items-center gap-2">
              <Building class="w-4 h-4" />
              <span>{{
                capitalize(employee.job_information?.work_location)
              }}</span>
            </div>
            <div class="flex items-center gap-2">
              <User class="w-4 h-4" />
              <span>{{ employee.code }}</span>
            </div>
            <div class="flex items-center gap-2">
              <Calendar class="w-4 h-4" />
              <span
                >Joined
                {{ formatDate(employee.job_information?.start_date) }}</span
              >
            </div>
          </div>
        </div>
        <div class="flex flex-wrap gap-3">
          <button
            v-if="can('employee-edit') && !isTargetSuperAdmin"
            @click="editEmployee"
            class="btn-primary rounded-[8px] border border-[#2151A0] hover:brightness-110 focus:ring-2 focus:ring-[#0C51D9] transition-all duration-300 blue-gradient blue-btn-shadow px-6 py-3 flex items-center gap-2"
          >
            <Edit class="w-4 h-4 text-white" />
            <span class="text-brand-white text-sm font-semibold"
              >Edit Profile</span
            >
          </button>
          <button
            v-if="canExportPdf"
            type="button"
            @click="openExportModal"
            :disabled="exportingPdf"
            class="bg-white border border-[#DCDEDD] text-brand-dark py-3 px-6 rounded-[8px] font-medium hover:bg-gray-50 transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            <Loader2 v-if="exportingPdf" class="w-4 h-4 animate-spin" />
            <Download v-else class="w-4 h-4" />
            Export PDF
          </button>
          <button
            type="button"
            @click="copyProfileLink"
            class="bg-white border border-[#DCDEDD] text-brand-dark py-3 px-6 rounded-[8px] font-medium hover:bg-gray-50 transition-colors flex items-center gap-2"
          >
            <Link2 class="w-4 h-4" />
            Copy Link
          </button>
        </div>
      </div>
    </div>

    <!-- Performance Stats -->
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <div
        class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-5"
      >
        <div class="flex items-center justify-between">
          <div>
            <p class="text-brand-dark text-base font-medium">Tasks Completed</p>
            <p
              class="text-brand-dark text-3xl font-extrabold leading-tight my-2"
            >
              {{ loading ? "..." : performanceStatistics.tasks_completed }}
            </p>
            <p class="text-success text-base font-medium">This month</p>
          </div>
          <div
            class="w-12 h-12 bg-blue-50 rounded-[16px] flex items-center justify-center"
          >
            <CheckCircle class="w-6 h-6 text-blue-600" />
          </div>
        </div>
      </div>
      <div
        class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-5"
      >
        <div class="flex items-center justify-between">
          <div>
            <p class="text-brand-dark text-base font-medium">Attendance Rate</p>
            <p
              class="text-brand-dark text-3xl font-extrabold leading-tight my-2"
            >
              {{
                loading ? "..." : `${performanceStatistics.attendance_rate}%`
              }}
            </p>
            <p class="text-success text-base font-medium">
              {{
                performanceStatistics.attendance_rate >= 80
                  ? "Above average"
                  : "Below average"
              }}
            </p>
          </div>
          <div
            class="w-12 h-12 bg-green-50 rounded-[16px] flex items-center justify-center"
          >
            <CalendarCheck class="w-6 h-6 text-green-600" />
          </div>
        </div>
      </div>
      <div
        class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-5"
      >
        <div class="flex items-center justify-between">
          <div>
            <p class="text-brand-dark text-base font-medium">Projects</p>
            <p
              class="text-brand-dark text-3xl font-extrabold leading-tight my-2"
            >
              {{ loading ? "..." : performanceStatistics.projects_count }}
            </p>
            <p class="text-success text-base font-medium">Active projects</p>
          </div>
          <div
            class="w-12 h-12 bg-purple-50 rounded-[16px] flex items-center justify-center"
          >
            <Folder class="w-6 h-6 text-purple-600" />
          </div>
        </div>
      </div>
      <div
        class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-5"
      >
        <div class="flex items-center justify-between">
          <div>
            <p class="text-brand-dark text-base font-medium">Performance</p>
            <p
              class="text-brand-dark text-3xl font-extrabold leading-tight my-2"
            >
              {{
                loading ? "..." : `${performanceStatistics.performance_score}%`
              }}
            </p>
            <p
              :class="
                performanceStatistics.performance_score >= 80
                  ? 'text-success'
                  : performanceStatistics.performance_score >= 60
                  ? 'text-warning'
                  : 'text-danger'
              "
              class="text-base font-medium"
            >
              {{
                performanceStatistics.performance_score >= 80
                  ? "Excellent rating"
                  : performanceStatistics.performance_score >= 60
                  ? "Good rating"
                  : "Needs improvement"
              }}
            </p>
          </div>
          <div
            class="w-12 h-12 bg-orange-50 rounded-[16px] flex items-center justify-center"
          >
            <TrendingUp class="w-6 h-6 text-orange-600" />
          </div>
        </div>
      </div>
    </div>

    <!-- Information Cards Row 1 -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
      <!-- Team Information -->
      <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-6">
        <div class="flex items-center gap-3 mb-4">
          <div
            class="w-12 h-12 bg-indigo-50 rounded-[12px] flex items-center justify-center"
          >
            <Users class="w-6 h-6 text-indigo-600" />
          </div>
          <div>
            <h3 class="text-brand-dark text-lg font-bold">Team Information</h3>
            <p class="text-brand-light text-sm">
              Current team and reporting structure
            </p>
          </div>
        </div>
        <div class="space-y-4">
          <div class="flex justify-between items-center">
            <span class="text-brand-light text-base">Team</span>
            <span class="text-brand-dark text-base font-medium">
              {{ employee.team?.name || "-" }}
            </span>
          </div>
          <div class="flex justify-between items-center">
            <span class="text-brand-light text-base">Team Members</span>
            <span class="text-brand-dark text-base font-medium">
              {{ employee.team?.members_count || 0 }} members
            </span>
          </div>
          <div class="flex justify-between items-center">
            <span class="text-brand-light text-base">Team Status</span>
            <span class="text-brand-dark text-base font-medium">
              {{ capitalize(employee.team?.status) }}
            </span>
          </div>
        </div>
      </div>

      <!-- Contact Details -->
      <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-6">
        <div class="flex items-center gap-3 mb-4">
          <div
            class="w-12 h-12 bg-teal-50 rounded-[12px] flex items-center justify-center"
          >
            <Contact class="w-6 h-6 text-teal-600" />
          </div>
          <div>
            <h3 class="text-brand-dark text-lg font-bold">Contact Details</h3>
            <p class="text-brand-light text-sm">How to reach this employee</p>
          </div>
        </div>
        <div class="space-y-4">
          <div class="flex justify-between items-center">
            <span class="text-brand-light text-base">Email</span>
            <span class="text-brand-dark text-base font-medium">
              {{ employee.user?.email }}
            </span>
          </div>
          <div class="flex justify-between items-center">
            <span class="text-brand-light text-base">Phone</span>
            <span class="text-brand-dark text-base font-medium inline-flex items-center gap-1.5 flex-wrap justify-end">
              <span>{{ formatIndonesianPhone(employee.phone) }}</span>
              <span
                v-if="employee.phone && !isValidIndonesianPhone(employee.phone)"
                class="px-1.5 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-semibold"
              >
                Invalid format
              </span>
            </span>
          </div>
          <div class="flex justify-between items-center">
            <span class="text-brand-light text-base">Identity Number</span>
            <span class="text-brand-dark text-base font-medium">
              {{ employee.identity_number }}
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- Information Cards Row 2 -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
      <!-- Personal Information -->
      <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-6">
        <div class="flex items-center gap-3 mb-4">
          <div
            class="w-12 h-12 bg-blue-50 rounded-[12px] flex items-center justify-center"
          >
            <Calendar class="w-6 h-6 text-blue-600" />
          </div>
          <div>
            <h3 class="text-brand-dark text-lg font-bold">
              Personal Information
            </h3>
            <p class="text-brand-light text-sm">Birth and personal details</p>
          </div>
        </div>
        <div class="space-y-4">
          <div class="flex justify-between items-center">
            <span class="text-brand-light text-base">Date of Birth</span>
            <span class="text-brand-dark text-base font-medium">
              {{ formatShortDate(employee.date_of_birth) }}
            </span>
          </div>
          <div class="flex justify-between items-center">
            <span class="text-brand-light text-base">Place of Birth</span>
            <span class="text-brand-dark text-base font-medium">
              {{ employee.place_of_birth }}
            </span>
          </div>
          <div class="flex justify-between items-center">
            <span class="text-brand-light text-base">Gender</span>
            <span class="text-brand-dark text-base font-medium">
              {{ capitalize(employee.gender) }}
            </span>
          </div>
          <div class="flex justify-between items-center">
            <span class="text-brand-light text-base">Hobby</span>
            <span class="text-brand-dark text-base font-medium">
              {{ employee.hobby || "-" }}
            </span>
          </div>
        </div>
      </div>

      <!-- Emergency Contact -->
      <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-6">
        <div class="flex items-center gap-3 mb-4">
          <div
            class="w-12 h-12 bg-red-50 rounded-[12px] flex items-center justify-center"
          >
            <Phone class="w-6 h-6 text-red-600" />
          </div>
          <div>
            <h3 class="text-brand-dark text-lg font-bold">Emergency Contact</h3>
            <p class="text-brand-light text-sm">
              Person to contact in emergency
            </p>
          </div>
        </div>
        <div
          class="space-y-4"
          v-if="
            employee.emergency_contacts &&
            employee.emergency_contacts.length > 0
          "
        >
          <div class="flex justify-between items-center">
            <span class="text-brand-light text-base">Contact Name</span>
            <span class="text-brand-dark text-base font-medium">
              {{ employee.emergency_contacts[0].full_name }}
            </span>
          </div>
          <div class="flex justify-between items-center">
            <span class="text-brand-light text-base">Relationship</span>
            <span class="text-brand-dark text-base font-medium">
              {{ capitalize(employee.emergency_contacts[0].relationship) }}
            </span>
          </div>
          <div class="flex justify-between items-center">
            <span class="text-brand-light text-base">Phone</span>
            <span class="text-brand-dark text-base font-medium inline-flex items-center gap-1.5 flex-wrap justify-end">
              <span>{{ formatIndonesianPhone(employee.emergency_contacts[0].phone) }}</span>
              <span
                v-if="employee.emergency_contacts[0].phone && !isValidIndonesianPhone(employee.emergency_contacts[0].phone)"
                class="px-1.5 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-semibold"
              >
                Invalid format
              </span>
            </span>
          </div>
          <div class="flex justify-between items-center">
            <span class="text-brand-light text-base">Email</span>
            <span class="text-brand-dark text-base font-medium">
              {{ employee.emergency_contacts[0].email || "-" }}
            </span>
          </div>
        </div>
        <div v-else class="text-center py-4">
          <p class="text-brand-light text-sm">
            No emergency contact information
          </p>
        </div>
      </div>
    </div>

    <!-- Information Cards Row 3 -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
      <!-- Address Information -->
      <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-6">
        <div class="flex items-center gap-3 mb-4">
          <div
            class="w-12 h-12 bg-purple-50 rounded-[12px] flex items-center justify-center"
          >
            <MapPin class="w-6 h-6 text-purple-600" />
          </div>
          <div>
            <h3 class="text-brand-dark text-lg font-bold">
              Address Information
            </h3>
            <p class="text-brand-light text-sm">Location and postal details</p>
          </div>
        </div>
        <div class="space-y-4">
          <div class="flex justify-between items-start">
            <span class="text-brand-light text-base">Address</span>
            <span
              class="text-brand-dark text-base font-medium text-right max-w-[60%]"
            >
              {{ employee.address }}
            </span>
          </div>
          <div class="flex justify-between items-center">
            <span class="text-brand-light text-base">City</span>
            <span class="text-brand-dark text-base font-medium">
              {{ employee.city }}
            </span>
          </div>
          <div class="flex justify-between items-center">
            <span class="text-brand-light text-base">Post Code</span>
            <span class="text-brand-dark text-base font-medium">
              {{ employee.postal_code }}
            </span>
          </div>
        </div>
      </div>

      <!-- Employment Details -->
      <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-6">
        <div class="flex items-center gap-3 mb-4">
          <div
            class="w-12 h-12 bg-green-50 rounded-[12px] flex items-center justify-center"
          >
            <Briefcase class="w-6 h-6 text-green-600" />
          </div>
          <div>
            <h3 class="text-brand-dark text-lg font-bold">
              Employment Details
            </h3>
            <p class="text-brand-light text-sm">
              Work arrangement and compensation
            </p>
          </div>
        </div>
        <div class="space-y-4">
          <div class="flex justify-between items-center" v-if="employee.job_information?.department_name || employee.job_information?.department">
            <span class="text-brand-light text-base">Department</span>
            <span class="text-brand-dark text-base font-medium">
              {{ employee.job_information?.department_name || capitalize(employee.job_information.department.replace(/_/g, ' ')) }}
            </span>
          </div>
          <div class="flex justify-between items-center" v-if="employee.job_information?.store?.name">
            <span class="text-brand-light text-base">Store</span>
            <span class="text-brand-dark text-base font-medium">
              {{ employee.job_information.store.name }} ({{ employee.job_information.store.brand }})
            </span>
          </div>
          <div class="flex justify-between items-center" v-if="employee.job_information?.employment_type === 'vendor' && employee.job_information?.vendor_name">
            <span class="text-brand-light text-base">Vendor Name</span>
            <span class="text-brand-dark text-base font-medium">
              {{ employee.job_information.vendor_name }}
            </span>
          </div>
          <div class="flex justify-between items-center">
            <span class="text-brand-light text-base">Tenure at HIP</span>
            <span class="text-brand-dark text-base font-medium">
              {{ employee.job_information?.tenure_at_hip || formatTenureAtHip(employee.job_information?.start_date, employee.job_information?.end_date) }}
            </span>
          </div>
          <div class="flex justify-between items-center">
            <span class="text-brand-light text-base">Employment Type</span>
            <span class="text-brand-dark text-base font-medium">
              {{ capitalize(employee.job_information?.employment_type) }}
            </span>
          </div>
          <div class="flex justify-between items-center">
            <span class="text-brand-light text-base">Start Date</span>
            <span class="text-brand-dark text-base font-medium">
              {{ formatDate(employee.job_information?.start_date) }}
            </span>
          </div>
          <div class="flex justify-between items-center">
            <span class="text-brand-light text-base">Monthly Salary</span>
            <span class="text-brand-dark text-base font-medium">
              {{ formatCurrency(employee.job_information?.monthly_salary) }}
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- Information Cards Row 4 -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
      <!-- Administrative Information -->
      <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-6">
        <div class="flex items-center gap-3 mb-4">
          <div
            class="w-12 h-12 bg-orange-50 rounded-[12px] flex items-center justify-center"
          >
            <FileText class="w-6 h-6 text-orange-600" />
          </div>
          <div>
            <h3 class="text-brand-dark text-lg font-bold">
              Administrative Information
            </h3>
            <p class="text-brand-light text-sm">
              System details and preferences
            </p>
          </div>
        </div>
        <div class="space-y-4">
          <div class="flex justify-between items-center">
            <span class="text-brand-light text-base">Employee ID</span>
            <span class="text-brand-dark text-base font-medium">
              {{ employee.code }}
            </span>
          </div>
          <div class="space-y-2" v-if="employee.additional_notes">
            <span class="text-brand-light text-base mb-[10px] block"
              >Additional Notes</span
            >
            <div class="bg-gray-50 rounded-[12px] p-4 border border-gray-200">
              <p class="text-brand-dark text-base font-medium leading-relaxed">
                {{ employee.additional_notes }}
              </p>
            </div>
          </div>
        </div>
      </div>

      <!-- Bank Information -->
      <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-6">
        <div class="flex items-center gap-3 mb-4">
          <div
            class="w-12 h-12 bg-cyan-50 rounded-[12px] flex items-center justify-center"
          >
            <Briefcase class="w-6 h-6 text-cyan-600" />
          </div>
          <div>
            <h3 class="text-brand-dark text-lg font-bold">Bank Information</h3>
            <p class="text-brand-light text-sm">Banking details for payroll</p>
          </div>
        </div>
        <div class="space-y-4">
          <div class="flex justify-between items-center">
            <span class="text-brand-light text-base">Bank Name</span>
            <span class="text-brand-dark text-base font-medium">
              {{ capitalize(employee.bank_information?.bank_name) }}
            </span>
          </div>
          <div class="flex justify-between items-center">
            <span class="text-brand-light text-base">Account Number</span>
            <span class="text-brand-dark text-base font-medium">
              {{ employee.bank_information?.account_number }}
            </span>
          </div>
          <div class="flex justify-between items-center">
            <span class="text-brand-light text-base">Account Holder Name</span>
            <span class="text-brand-dark text-base font-medium">
              {{ employee.bank_information?.account_holder_name || "-" }}
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- Education History -->
    <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-6 mb-6">
      <div class="flex items-center gap-3 mb-4">
        <div
          class="w-12 h-12 bg-indigo-50 rounded-[12px] flex items-center justify-center"
        >
          <Briefcase class="w-6 h-6 text-indigo-600" />
        </div>
        <div>
          <h3 class="text-brand-dark text-lg font-bold">Education History</h3>
          <p class="text-brand-light text-sm">Academic background and qualifications</p>
        </div>
      </div>
      <div
        v-if="employee.educations && employee.educations.length > 0"
        class="grid grid-cols-1 md:grid-cols-2 gap-4"
      >
        <div
          v-for="edu in employee.educations"
          :key="edu.id"
          class="p-4 border border-[#DCDEDD] rounded-[12px] bg-gray-50/50 space-y-1.5"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="text-brand-dark font-bold text-base">
              {{ capitalize(edu.level) }}
            </span>
            <span
              v-if="edu.is_highest"
              class="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-blue-100 text-blue-700"
            >
              Highest Education
            </span>
          </div>
          <p class="text-brand-dark text-sm font-semibold">
            {{ edu.institution }}
          </p>
          <p v-if="edu.major" class="text-brand-light text-sm">
            Major: {{ edu.major }}
          </p>
          <div class="flex items-center gap-4 text-xs text-brand-light pt-1">
            <span>{{ edu.start_year }} – {{ edu.end_year || "Present" }}</span>
            <span v-if="edu.gpa !== null && edu.gpa !== undefined">GPA: {{ Number(edu.gpa).toFixed(2) }}</span>
          </div>
        </div>
      </div>
      <p v-else class="text-brand-light text-sm italic">
        No education history recorded.
      </p>
    </div>

    <!-- Work Experience -->
    <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-6 mb-6">
      <div class="flex items-center gap-3 mb-4">
        <div
          class="w-12 h-12 bg-indigo-50 rounded-[12px] flex items-center justify-center"
        >
          <Briefcase class="w-6 h-6 text-indigo-600" />
        </div>
        <div>
          <h3 class="text-brand-dark text-lg font-bold">Work Experience</h3>
          <p class="text-brand-light text-sm">Previous employment history</p>
        </div>
      </div>
      <div
        v-if="employee.work_experiences && employee.work_experiences.length > 0"
        class="grid grid-cols-1 md:grid-cols-2 gap-4"
      >
        <div
          v-for="exp in employee.work_experiences"
          :key="exp.id"
          class="border border-[#DCDEDD] rounded-[12px] p-4 bg-gray-50/50 space-y-1.5"
        >
          <p class="text-brand-dark font-bold text-base">{{ exp.position }}</p>
          <p class="text-brand-dark text-sm font-semibold">{{ exp.company_name }}</p>
          <p class="text-xs text-brand-light">
            {{ formatWorkPeriod(exp.start_month_year, exp.end_month_year) }}
          </p>
          <p v-if="exp.job_description" class="text-sm text-gray-600 pt-1">
            {{ exp.job_description }}
          </p>
          <p v-if="exp.reason_for_leaving" class="text-xs text-gray-500 italic">
            Reason for leaving: {{ exp.reason_for_leaving }}
          </p>
        </div>
      </div>
      <p v-else class="text-brand-light text-sm italic">
        No prior work experience recorded.
      </p>
    </div>

    <!-- Identity, Tax & BPJS (Sensitive Data Protected) -->
    <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-6 mb-6">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div class="flex items-center gap-3">
          <div class="w-12 h-12 bg-amber-50 rounded-[12px] flex items-center justify-center">
            <ShieldAlert class="w-6 h-6 text-amber-600" />
          </div>
          <div>
            <h3 class="text-brand-dark text-lg font-bold">Identity, Tax &amp; BPJS</h3>
            <p class="text-brand-light text-sm">Sensitive numbers are masked by default</p>
          </div>
        </div>
        <button
          v-if="employee.can_reveal_sensitive"
          type="button"
          @click="toggleRevealSensitiveData"
          :disabled="revealingSensitive"
          class="self-start sm:self-center inline-flex items-center gap-2 px-4 py-2 rounded-[10px] border border-[#DCDEDD] bg-white hover:bg-gray-50 text-sm font-semibold text-brand-dark disabled:opacity-50"
        >
          <Loader2 v-if="revealingSensitive" class="w-4 h-4 animate-spin" />
          <EyeOff v-else-if="sensitiveRevealed" class="w-4 h-4" />
          <Eye v-else class="w-4 h-4" />
          <span>{{ sensitiveRevealed ? "Hide" : "Show" }}</span>
        </button>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <div class="flex justify-between py-2 border-b border-gray-100">
          <span class="text-brand-light">Identity Number (NIK)</span>
          <span class="font-mono font-semibold text-brand-dark">
            {{ (sensitiveRevealed ? revealedSensitiveData?.identity_number : employee.identity_number) || "-" }}
          </span>
        </div>
        <div class="flex justify-between py-2 border-b border-gray-100">
          <span class="text-brand-light">NPWP</span>
          <span class="font-mono font-semibold text-brand-dark">
            {{ (sensitiveRevealed ? revealedSensitiveData?.npwp : employee.npwp) || "-" }}
          </span>
        </div>
        <div class="flex justify-between py-2 border-b border-gray-100">
          <span class="text-brand-light">BPJS Health</span>
          <span class="font-mono font-semibold text-brand-dark">
            {{ (sensitiveRevealed ? revealedSensitiveData?.bpjs_health_number : employee.bpjs_health_number) || "-" }}
          </span>
        </div>
        <div class="flex justify-between py-2 border-b border-gray-100">
          <span class="text-brand-light">BPJS Employment</span>
          <span class="font-mono font-semibold text-brand-dark">
            {{ (sensitiveRevealed ? revealedSensitiveData?.bpjs_employment_number : employee.bpjs_employment_number) || "-" }}
          </span>
        </div>
        <div class="flex justify-between py-2 border-b border-gray-100">
          <span class="text-brand-light">Marital Status &amp; Dependents</span>
          <span class="font-semibold text-brand-dark">
            {{ employee.marital_status ? capitalize(employee.marital_status) : "-" }} ({{ employee.number_of_dependents ?? 0 }} dep.)
          </span>
        </div>
        <div class="flex justify-between py-2 border-b border-gray-100">
          <span class="text-brand-light">Tax Status (PTKP)</span>
          <span class="font-bold text-blue-700">{{ employee.tax_status || "-" }}</span>
        </div>
        <div class="flex justify-between py-2 border-b border-gray-100">
          <span class="text-brand-light">Nationality</span>
          <span class="font-semibold text-brand-dark">{{ employee.nationality || "Indonesia" }}</span>
        </div>
        <div v-if="employee.domicile_address" class="flex justify-between py-2 border-b border-gray-100">
          <span class="text-brand-light">Domicile Address</span>
          <span class="font-semibold text-brand-dark text-right max-w-[60%]">{{ employee.domicile_address }}</span>
        </div>
        <div v-if="'religion' in employee" class="flex justify-between py-2 border-b border-gray-100">
          <span class="text-brand-light">Religion</span>
          <span class="font-semibold text-brand-dark">{{ employee.religion || "-" }}</span>
        </div>
        <div v-if="'blood_type' in employee" class="flex justify-between py-2 border-b border-gray-100">
          <span class="text-brand-light">Blood Type</span>
          <span class="font-semibold text-brand-dark">{{ employee.blood_type || "-" }}</span>
        </div>
      </div>
    </div>

    <!-- Family Members & Certifications -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
      <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-6">
        <div class="flex items-center gap-3 mb-4">
          <div class="w-12 h-12 bg-green-50 rounded-[12px] flex items-center justify-center">
            <Users class="w-6 h-6 text-green-600" />
          </div>
          <div>
            <h3 class="text-brand-dark text-lg font-bold">Family Members</h3>
            <p class="text-brand-light text-sm">Registered family &amp; dependents</p>
          </div>
        </div>
        <div v-if="employee.family_members && employee.family_members.length > 0" class="space-y-3">
          <div
            v-for="fam in employee.family_members"
            :key="fam.id"
            class="border border-[#DCDEDD] rounded-[12px] p-3.5 bg-gray-50/50 flex items-start justify-between gap-2"
          >
            <div>
              <p class="font-bold text-brand-dark text-sm">{{ fam.name }}</p>
              <p class="text-xs text-brand-light">
                {{ capitalize(fam.relationship) }}
                <span v-if="fam.occupation"> &middot; {{ fam.occupation }}</span>
                <span v-if="fam.date_of_birth"> &middot; DOB: {{ formatShortDate(fam.date_of_birth) }}</span>
                <span v-if="fam.phone">
                  &middot; {{ formatIndonesianPhone(fam.phone) }}
                  <span
                    v-if="!isValidIndonesianPhone(fam.phone)"
                    class="ml-1 px-1.5 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-semibold"
                  >
                    Invalid format
                  </span>
                </span>
              </p>
            </div>
            <span
              v-if="fam.is_dependent"
              class="px-2 py-0.5 text-xs font-semibold rounded-full bg-blue-100 text-blue-700 shrink-0"
            >
              Dependent
            </span>
          </div>
        </div>
        <p v-else class="text-brand-light text-sm italic">No family members recorded.</p>
      </div>

      <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-6">
        <div class="flex items-center gap-3 mb-4">
          <div class="w-12 h-12 bg-purple-50 rounded-[12px] flex items-center justify-center">
            <Award class="w-6 h-6 text-purple-600" />
          </div>
          <div>
            <h3 class="text-brand-dark text-lg font-bold">Certifications</h3>
            <p class="text-brand-light text-sm">Professional certificates &amp; validity</p>
          </div>
        </div>
        <div v-if="employee.certifications && employee.certifications.length > 0" class="space-y-3">
          <div
            v-for="cert in employee.certifications"
            :key="cert.id"
            class="border border-[#DCDEDD] rounded-[12px] p-3.5 bg-gray-50/50 space-y-1"
          >
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <p class="font-bold text-brand-dark text-sm">{{ cert.name }}</p>
              <span
                v-if="cert.is_expired"
                class="px-2 py-0.5 text-xs font-bold rounded-full bg-red-100 text-red-700 border border-red-200"
              >
                Expired
              </span>
              <span
                v-else-if="cert.is_expiring_soon"
                class="px-2 py-0.5 text-xs font-bold rounded-full bg-amber-100 text-amber-800 border border-amber-200"
              >
                Expiring within 30 days
              </span>
            </div>
            <p class="text-xs text-brand-dark font-medium">{{ cert.issuer }}</p>
            <p class="text-xs text-brand-light">
              Issued: {{ formatDate(cert.issued_date) }}
              <span v-if="cert.expiry_date"> &middot; Expires: {{ formatDate(cert.expiry_date) }}</span>
              <span v-if="cert.certificate_number"> &middot; #{{ cert.certificate_number }}</span>
            </p>
          </div>
        </div>
        <p v-else class="text-brand-light text-sm italic">No certifications recorded.</p>
      </div>
    </div>

    <!-- Danger Zone (hidden for Super Admin accounts and users without employee-delete) -->
    <div v-if="can('employee-delete') && !isTargetSuperAdmin" class="bg-white border border-[#FEE2E2] rounded-[16px] p-6">
      <div class="flex items-center gap-3 mb-6">
        <div
          class="w-12 h-12 bg-red-50 rounded-[12px] flex items-center justify-center"
        >
          <AlertTriangle class="w-6 h-6 text-red-600" />
        </div>
        <div>
          <h3 class="text-brand-dark text-lg font-bold">Danger Zone</h3>
          <p class="text-brand-light text-sm">
            Irreversible and destructive actions
          </p>
        </div>
      </div>
      <div
        class="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center p-4 bg-red-50 rounded-[12px]"
      >
        <div class="flex-1">
          <h4 class="text-brand-dark text-base font-bold mb-1">
            Delete Employee Profile
          </h4>
          <p class="text-brand-light text-sm">
            Permanently remove this employee and all associated data. This
            action cannot be undone.
          </p>
        </div>
        <div class="flex gap-3">
          <button
            type="button"
            @click="showDeleteModal = true"
            class="bg-red-600 border border-red-700 text-white py-3 px-6 rounded-[8px] font-semibold hover:bg-red-700 transition-colors flex items-center gap-2"
          >
            <Trash2 class="w-4 h-4" />
            Delete Employee
          </button>
        </div>
      </div>
    </div>
    <ConfirmationModal
      :show="showDeleteModal"
      title="Delete Employee"
      :message="`Are you sure you want to delete '${employee.user?.name}'? This action cannot be undone.`"
      confirmText="Delete Employee"
      cancelText="Cancel"
      type="danger"
      :loading="loading"
      @confirm="handleDeleteEmployee"
      @cancel="showDeleteModal = false"
    />

    <!-- Export PDF Options Modal -->
    <div
      v-if="showExportModal"
      class="fixed inset-0 backdrop-blur-sm bg-black/30 z-50 flex items-center justify-center p-4"
      @click.self="!exportingPdf && (showExportModal = false)"
    >
      <div class="bg-white rounded-[20px] border border-[#DCDEDD] w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl">
        <div class="p-6 border-b border-[#DCDEDD] flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 bg-blue-50 rounded-[12px] flex items-center justify-center">
              <Download class="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h3 class="text-brand-dark text-lg font-bold">Export Employee Profile (PDF)</h3>
              <p class="text-brand-light text-xs">Document will include CONFIDENTIAL watermark and audit log</p>
            </div>
          </div>
          <button
            type="button"
            :disabled="exportingPdf"
            @click="showExportModal = false"
            class="w-9 h-9 rounded-full border border-[#DCDEDD] flex items-center justify-center hover:bg-gray-50 disabled:opacity-50"
          >
            <X class="w-4 h-4 text-gray-600" />
          </button>
        </div>

        <div class="p-6 space-y-4">
          <div class="bg-gray-50 border border-gray-200 rounded-[12px] p-4 text-sm text-gray-600">
            By default, <strong>NIK</strong> and <strong>Bank Account Number</strong> are masked and <strong>Salary</strong> is omitted.
          </div>

          <label
            v-if="canIncludeSalary"
            class="flex items-start gap-3 p-3.5 border border-[#DCDEDD] rounded-[12px] cursor-pointer hover:bg-gray-50"
          >
            <input
              v-model="exportOptions.includeSalary"
              type="checkbox"
              class="mt-1 w-4 h-4 text-blue-600 rounded border-gray-300"
            />
            <div>
              <p class="text-sm font-semibold text-brand-dark">Include salary information</p>
              <p class="text-xs text-brand-light">Include monthly salary in the exported PDF document.</p>
            </div>
          </label>

          <div v-if="canShowFullSensitive" class="space-y-3">
            <label
              class="flex items-start gap-3 p-3.5 border border-[#DCDEDD] rounded-[12px] cursor-pointer hover:bg-gray-50"
            >
              <input
                v-model="exportOptions.showFullSensitive"
                type="checkbox"
                @change="!exportOptions.showFullSensitive && (exportOptions.confirmSensitive = false)"
                class="mt-1 w-4 h-4 text-red-600 rounded border-gray-300"
              />
              <div>
                <p class="text-sm font-semibold text-brand-dark">Show full sensitive data</p>
                <p class="text-xs text-brand-light">Display full unmasked NIK and bank account number (Super Admin / HR only).</p>
              </div>
            </label>

            <div
              v-if="exportOptions.showFullSensitive"
              class="bg-red-50 border border-red-200 rounded-[12px] p-4 space-y-3"
            >
              <div class="flex items-start gap-2.5 text-red-800">
                <ShieldAlert class="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                <p class="text-xs leading-relaxed">
                  <strong>Security Warning:</strong> Exporting unmasked NIK and bank account numbers is strictly logged in the Audit Log under your account. Handle and store this PDF securely.
                </p>
              </div>
              <label class="flex items-center gap-2.5 cursor-pointer">
                <input
                  v-model="exportOptions.confirmSensitive"
                  type="checkbox"
                  class="w-4 h-4 text-red-600 rounded border-red-300"
                />
                <span class="text-xs font-semibold text-red-900">
                  I confirm I am authorized to export full sensitive data.
                </span>
              </label>
            </div>
          </div>
        </div>

        <div class="p-6 border-t border-[#DCDEDD] flex justify-end gap-3">
          <button
            type="button"
            :disabled="exportingPdf"
            @click="showExportModal = false"
            class="border border-[#DCDEDD] rounded-[8px] px-5 py-2.5 text-sm font-semibold text-brand-dark hover:bg-gray-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            :disabled="exportingPdf || (exportOptions.showFullSensitive && !exportOptions.confirmSensitive)"
            @click="handleExportPdf"
            class="btn-primary rounded-[8px] border border-[#2151A0] blue-gradient blue-btn-shadow px-5 py-2.5 text-sm font-semibold text-white flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Loader2 v-if="exportingPdf" class="w-4 h-4 animate-spin" />
            <Download v-else class="w-4 h-4" />
            <span>{{ exportingPdf ? "Generating PDF..." : "Download PDF" }}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

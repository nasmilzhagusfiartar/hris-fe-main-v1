<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useEmployeeStore } from "@/stores/employee";
import { useTaskStore } from "@/stores/task";
import { useToastStore } from "@/stores/toast";
import { axiosInstance } from "@/plugins/axios";
import { storeToRefs } from "pinia";
import { getStatusColor } from "@/utils/styleHelpers.js";
import { formatDateLong as formatDate, formatTenureAtHip } from "@/utils/dateUtils.js";
import { formatWorkPeriod } from "@/utils/formatMonthYear";
import { formatIndonesianPhone } from "@/utils/phoneFormat";
import {
  formatRupiah as formatCurrency,
  capitalize,
} from "@/utils/formatUtils.js";
import { getImageUrl, handleImageError } from "@/helpers/imageHelper";
import { downloadFile } from "@/utils/downloadFile";
import MfaSecuritySection from "@/components/employee/MfaSecuritySection.vue";
import DirectProfileEditModal from "@/components/employee/DirectProfileEditModal.vue";
import ProfileChangeRequestModal from "@/components/employee/ProfileChangeRequestModal.vue";
import MyChangeRequestsTab from "@/components/employee/MyChangeRequestsTab.vue";
import { useProfileChangeRequestStore } from "@/stores/profileChangeRequest";
import {
  Download,
  Edit3,
  FileEdit,
  Loader2,
  CheckCircle,
  CalendarCheck,
  Folder,
  TrendingUp,
  Contact,
  Briefcase,
  MapPin,
  Phone,
  Users,
  ListChecks,
  Calendar,
  Code,
  Star,
  Building,
  User,
  Clock,
} from "lucide-vue-next";

const employeeStore = useEmployeeStore();
const taskStore = useTaskStore();
const toast = useToastStore();
const pcrStore = useProfileChangeRequestStore();
const { loading, performanceStatistics } = storeToRefs(employeeStore);
const { myRequests, loading: loadingRequests, pendingSections, myPendingCount } = storeToRefs(pcrStore);

const activeProfileTab = ref<"overview" | "requests">("overview");
const showDirectEditModal = ref(false);
const showChangeRequestModal = ref(false);
const changeRequestSection = ref("personal_identity");
const changeRequestInitialPayload = ref<any>(null);

const isVendor = computed(() => {
  const empType = profile.value?.job_information?.employment_type;
  return typeof empType === "string" && empType.toLowerCase() === "vendor";
});

const requestableSections = computed(() => {
  const sections = [
    { key: "personal_identity", label: "Personal Identity", desc: "Name, NIK, birth info, gender, marital status & dependents" },
    { key: "tax_bpjs", label: "Tax & BPJS", desc: "NPWP / Use NIK as NPWP, BPJS Health & Employment" },
    { key: "bank_information", label: "Bank Information", desc: "Bank name, account number & account holder name", hideForVendor: true },
    { key: "family_members", label: "Family Members", desc: "Spouse, children, parents & phone numbers" },
    { key: "educations", label: "Education History", desc: "Degrees, institutions & graduation years" },
    { key: "work_experiences", label: "Work Experience", desc: "Previous employers, roles & periods" },
    { key: "certifications", label: "Certifications", desc: "Certificates, issuers & expiry dates" },
  ];
  return sections.filter((s) => !(s.hideForVendor && isVendor.value));
});

const openRequestModal = (sectionKey: string, initialPayload: any = null) => {
  if (pendingSections.value.has(sectionKey)) {
    toast.warning("This section already has a pending change request.");
    return;
  }
  changeRequestSection.value = sectionKey;
  changeRequestInitialPayload.value = initialPayload;
  showChangeRequestModal.value = true;
};

const handleResubmitRequest = (req: any) => {
  openRequestModal(req.section, req.payload || null);
};

const handleDirectUpdated = (updated: any) => {
  if (updated) {
    profile.value = updated;
  } else {
    loadProfile();
  }
};

const profile = ref<any>(null);
const profileError = ref<string | null>(null);
const exportingMyPdf = ref(false);

const downloadMyProfilePdf = async () => {
  if (exportingMyPdf.value || !profile.value?.id) return;
  exportingMyPdf.value = true;
  try {
    await downloadFile("/my-profile/export-pdf", {
      defaultFilename: `employee-${profile.value?.code || "profile"}.pdf`,
      mimeType: "application/pdf",
    });
    toast.success("Your profile PDF has been downloaded.");
  } catch (err: any) {
    toast.error(err?.message || "Failed to download profile PDF.");
  } finally {
    exportingMyPdf.value = false;
  }
};

const loadProfile = async () => {
  profileError.value = null;
  try {
    profile.value = await employeeStore.fetchMyProfile();
    if (profile.value?.id) {
      await Promise.allSettled([
        employeeStore.fetchPerformanceStatistics(profile.value.id),
        taskStore.fetchTasksPaginated({
          assignee_id: profile.value.id,
          row_per_page: 5,
          page: 1,
        }),
        pcrStore.fetchMyRequests(),
      ]);
    }
  } catch (error: any) {
    profileError.value = error?.response?.data?.message || "Failed to load profile.";
  }
};

const statusBadgeClass = computed(() => {
  return getStatusColor(profile.value?.job_information?.status);
});

const mapTaskStatusClass = (status: string) => {
  if (status === "done" || status === "completed") return "bg-[#F0FDF4] text-[#166534]";
  if (status === "in_progress") return "bg-[#FEF3C7] text-[#D97706]";
  return "bg-[#EBF8FF] text-[#1E40AF]";
};

// Real tasks assigned to this employee from API
const latestTasks = computed(() => {
  return (taskStore.tasks || []).slice(0, 5).map((t: any) => ({
    id: t.id,
    title: t.name || t.title || "-",
    description: t.description || "-",
    status: capitalize(t.status || "todo"),
    statusClass: mapTaskStatusClass(t.status || "todo"),
    dueDate: t.due_date ? formatDate(t.due_date) : "-",
    project: t.project?.name || "-",
  }));
});

onMounted(() => {
  loadProfile();
});
</script>

<template>
  <div v-if="loading" class="flex items-center justify-center h-64">
    <p class="text-gray-500">Loading...</p>
  </div>

  <div v-else-if="profile">
    <!-- Employee Header -->
    <div class="bg-white border border-[#DCDEDD] rounded-[20px] mb-6 p-6">
      <div class="flex flex-col lg:flex-row lg:items-center gap-5 lg:gap-6">
        <div class="relative self-start shrink-0">
          <img
            :src="
              getImageUrl(
                profile?.user?.profile_photo,
                profile?.user?.name || 'Employee'
              )
            "
            :alt="profile?.user?.name"
            @error="handleImageError($event, profile?.user?.name || 'Employee')"
            class="w-24 h-24 sm:w-32 sm:h-32 shrink-0 rounded-full object-cover"
          />
          <span
            :class="statusBadgeClass"
            class="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-1/2 px-3 py-1 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap"
          >
            {{ capitalize(profile?.job_information?.status) }}
          </span>
        </div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-3 mb-2 flex-wrap">
            <h1 class="text-brand-dark text-2xl sm:text-3xl font-extrabold break-words">
              {{ profile?.user?.name }}
            </h1>
          </div>
          <p class="text-brand-light text-base sm:text-lg mb-3">
            {{ capitalize(profile?.job_information?.job_title) }}
          </p>
          <div class="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm sm:text-base text-gray-600">
            <div class="flex items-center gap-2">
              <Building class="w-4 h-4" />
              <span>{{
                capitalize(profile?.job_information?.work_location)
              }}</span>
            </div>
            <div class="flex items-center gap-2">
              <User class="w-4 h-4" />
              <span>{{ profile?.code }}</span>
            </div>
            <div class="flex items-center gap-2">
              <Calendar class="w-4 h-4" />
              <span
                >Joined
                {{ formatDate(profile?.job_information?.start_date) }}</span
              >
            </div>
          </div>
        </div>
        <div v-if="profile?.id" class="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            @click="showDirectEditModal = true"
            class="rounded-[8px] border border-[#DCDEDD] bg-white hover:border-[#0C51D9] hover:bg-blue-50/40 transition-all duration-200 px-4 py-3 flex items-center gap-2 cursor-pointer"
          >
            <Edit3 class="w-4 h-4 text-[#0C51D9]" />
            <span class="text-brand-dark text-sm font-semibold">Edit Contact &amp; Address</span>
          </button>
          <button
            type="button"
            @click="downloadMyProfilePdf"
            :disabled="exportingMyPdf"
            class="btn-primary rounded-[8px] border border-[#2151A0] hover:brightness-110 focus:ring-2 focus:ring-[#0C51D9] transition-all duration-300 blue-gradient blue-btn-shadow px-5 py-3 flex items-center gap-2 disabled:opacity-50"
          >
            <Loader2 v-if="exportingMyPdf" class="w-4 h-4 text-white animate-spin" />
            <Download v-else class="w-4 h-4 text-white" />
            <span class="text-brand-white text-sm font-semibold">
              {{ exportingMyPdf ? "Generating PDF..." : "Download My Profile (PDF)" }}
            </span>
          </button>
        </div>
      </div>
    </div>

    <!-- Profile Sub-Navigation Tabs -->
    <div class="flex flex-wrap items-center gap-2 mb-6">
      <button
        type="button"
        @click="activeProfileTab = 'overview'"
        class="px-5 py-2.5 rounded-full text-sm font-semibold transition-all cursor-pointer"
        :class="activeProfileTab === 'overview' ? 'bg-[#0C51D9] text-white shadow-sm' : 'bg-white border border-[#DCDEDD] text-brand-dark hover:bg-gray-50'"
      >
        Profile Overview
      </button>
      <button
        type="button"
        @click="activeProfileTab = 'requests'"
        class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all cursor-pointer"
        :class="activeProfileTab === 'requests' ? 'bg-[#0C51D9] text-white shadow-sm' : 'bg-white border border-[#DCDEDD] text-brand-dark hover:bg-gray-50'"
      >
        <span>My Change Requests</span>
        <span
          v-if="myPendingCount > 0"
          class="px-2 py-0.5 rounded-full text-xs font-bold"
          :class="activeProfileTab === 'requests' ? 'bg-white text-[#0C51D9]' : 'bg-amber-100 text-amber-800'"
        >
          {{ myPendingCount }}
        </span>
      </button>
    </div>

    <!-- TAB: My Change Requests -->
    <div v-if="activeProfileTab === 'requests'" class="mb-6">
      <MyChangeRequestsTab
        :requests="myRequests"
        :loading="loadingRequests"
        @resubmit="handleResubmitRequest"
        @refresh="pcrStore.fetchMyRequests()"
      />
    </div>

    <!-- TAB: Profile Overview -->
    <template v-else>
    <!-- Protected Biodata Request Change Section -->
    <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-5 mb-6">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h3 class="text-brand-dark text-lg font-bold flex items-center gap-2">
            <FileEdit class="w-5 h-5 text-[#0C51D9]" />
            Request Biodata Change (HR Head Office Approval)
          </h3>
          <p class="text-xs text-gray-500 mt-0.5">
            Protected identity, tax/BPJS, bank, and history records require HR approval. Job info, salary, and role remain managed by HR.
          </p>
        </div>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        <div
          v-for="sec in requestableSections"
          :key="sec.key"
          class="border border-[#DCDEDD] rounded-[14px] p-4 flex flex-col justify-between gap-3 bg-gray-50/40"
        >
          <div>
            <div class="flex items-center justify-between gap-2">
              <h4 class="text-sm font-bold text-brand-dark">{{ sec.label }}</h4>
              <span
                v-if="pendingSections.has(sec.key)"
                class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold shrink-0"
              >
                Pending review
              </span>
            </div>
            <p class="text-xs text-gray-500 mt-1">{{ sec.desc }}</p>
          </div>
          <button
            type="button"
            :disabled="pendingSections.has(sec.key)"
            @click="openRequestModal(sec.key)"
            class="w-full py-2 px-3 rounded-[10px] text-xs font-semibold transition-all"
            :class="
              pendingSections.has(sec.key)
                ? 'bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed'
                : 'bg-white border border-[#0C51D9] text-[#0C51D9] hover:bg-blue-50 cursor-pointer'
            "
          >
            {{ pendingSections.has(sec.key) ? "Pending Review" : "Request Change" }}
          </button>
        </div>
      </div>
    </div>

    <!-- Statistics Cards -->
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <!-- Tasks Completed Card -->
      <div
        class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-5"
      >
        <div class="flex items-center justify-between">
          <div>
            <p class="text-brand-dark text-sm font-medium">Tasks Completed</p>
            <p
              class="text-brand-dark text-3xl font-extrabold leading-none my-2"
            >
              {{ performanceStatistics?.tasks_completed || 0 }}
            </p>
            <p class="text-success text-sm font-medium">This month</p>
          </div>
          <div
            class="w-14 h-14 bg-blue-50 rounded-[16px] flex items-center justify-center"
          >
            <CheckCircle class="w-6 h-6 text-blue-600" />
          </div>
        </div>
      </div>

      <!-- Attendance Rate Card -->
      <div
        class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-5"
      >
        <div class="flex items-center justify-between">
          <div>
            <p class="text-brand-dark text-sm font-medium">Attendance Rate</p>
            <p
              class="text-brand-dark text-3xl font-extrabold leading-none my-2"
            >
              {{ performanceStatistics?.attendance_rate || 0 }}%
            </p>
            <p class="text-success text-sm font-medium">Above average</p>
          </div>
          <div
            class="w-14 h-14 bg-green-50 rounded-[16px] flex items-center justify-center"
          >
            <CalendarCheck class="w-6 h-6 text-green-600" />
          </div>
        </div>
      </div>

      <!-- Active Projects Card -->
      <div
        class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-5"
      >
        <div class="flex items-center justify-between">
          <div>
            <p class="text-brand-dark text-sm font-medium">Active Projects</p>
            <p
              class="text-brand-dark text-3xl font-extrabold leading-none my-2"
            >
              {{ performanceStatistics?.projects_count || 0 }}
            </p>
            <p class="text-success text-sm font-medium">Current projects</p>
          </div>
          <div
            class="w-14 h-14 bg-purple-50 rounded-[16px] flex items-center justify-center"
          >
            <Folder class="w-6 h-6 text-purple-600" />
          </div>
        </div>
      </div>

      <!-- Performance Rating Card -->
      <div
        class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-5"
      >
        <div class="flex items-center justify-between">
          <div>
            <p class="text-brand-dark text-sm font-medium">Performance</p>
            <p
              class="text-brand-dark text-3xl font-extrabold leading-none my-2"
            >
              {{ performanceStatistics?.performance_score || 0 }}%
            </p>
            <p class="text-success text-sm font-medium">Excellent rating</p>
          </div>
          <div
            class="w-14 h-14 bg-orange-50 rounded-[16px] flex items-center justify-center"
          >
            <TrendingUp class="w-6 h-6 text-orange-600" />
          </div>
        </div>
      </div>
    </div>

    <!-- Content Grid -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6 items-start">
      <!-- Left Column -->
      <div class="space-y-6">
        <!-- Personal Information -->
        <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-5">
          <div class="flex items-center gap-3 mb-4">
            <div
              class="w-12 h-12 bg-teal-50 rounded-[12px] flex items-center justify-center"
            >
              <Contact class="w-6 h-6 text-teal-600" />
            </div>
            <div>
              <h3 class="text-brand-dark text-lg font-bold">
                Personal Information
              </h3>
              <p class="text-brand-light text-base">
                Your contact and profile details
              </p>
            </div>
          </div>
          <div class="space-y-4">
            <div class="flex justify-between items-center">
              <span class="text-brand-light text-base">Email</span>
              <span class="text-brand-dark text-base font-medium">{{
                profile?.user?.email
              }}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-brand-light text-base">Phone</span>
              <span class="text-brand-dark text-base font-medium">{{
                formatIndonesianPhone(profile?.phone)
              }}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-brand-light text-base">Date of Birth</span>
              <span class="text-brand-dark text-base font-medium">{{
                formatDate(profile?.date_of_birth)
              }}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-brand-light text-base">Employee ID</span>
              <span class="text-brand-dark text-base font-medium">{{
                profile?.code
              }}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-brand-light text-base">Office Location</span>
              <span class="text-brand-dark text-base font-medium">{{
                capitalize(profile?.job_information?.work_location)
              }}</span>
            </div>
            <div class="flex justify-between items-start">
              <span class="text-brand-light text-base">Hobbies</span>
              <span
                class="text-brand-dark text-base font-medium text-right max-w-[60%]"
                >{{ profile?.hobby || "-" }}</span
              >
            </div>
          </div>
        </div>

        <!-- Education History (Read-Only) -->
        <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-5">
          <div class="flex items-center gap-3 mb-4">
            <div
              class="w-12 h-12 bg-indigo-50 rounded-[12px] flex items-center justify-center"
            >
              <Contact class="w-6 h-6 text-indigo-600" />
            </div>
            <div>
              <h3 class="text-brand-dark text-lg font-bold">
                Education History
              </h3>
              <p class="text-brand-light text-base">
                Your academic background (read-only)
              </p>
            </div>
          </div>
          <div
            v-if="profile?.educations && profile.educations.length > 0"
            class="space-y-3"
          >
            <div
              v-for="edu in profile.educations"
              :key="edu.id"
              class="p-4 border border-[#DCDEDD] rounded-[12px] bg-gray-50/50 space-y-1"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="text-brand-dark font-bold text-sm">
                  {{ capitalize(edu.level) }}
                </span>
                <span
                  v-if="edu.is_highest"
                  class="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-blue-100 text-blue-700"
                >
                  Highest
                </span>
              </div>
              <p class="text-brand-dark text-sm font-semibold">
                {{ edu.institution }}
              </p>
              <p v-if="edu.major" class="text-brand-light text-xs">
                Major: {{ edu.major }}
              </p>
              <div class="flex items-center gap-3 text-xs text-brand-light pt-1">
                <span>{{ edu.start_year }} – {{ edu.end_year || "Present" }}</span>
                <span v-if="edu.gpa !== null && edu.gpa !== undefined">GPA: {{ Number(edu.gpa).toFixed(2) }}</span>
              </div>
            </div>
          </div>
          <p v-else class="text-brand-light text-sm italic">
            No education history recorded.
          </p>
        </div>

        <!-- Employment Details -->
        <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-5">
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
              <p class="text-brand-light text-base">
                Work and compensation information
              </p>
            </div>
          </div>
          <div class="space-y-4">
            <div class="flex justify-between items-center">
              <span class="text-brand-light text-base">Job Title</span>
              <span class="text-brand-dark text-base font-medium">{{
                capitalize(profile?.job_information?.job_title)
              }}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-brand-light text-base">Start Date</span>
              <span class="text-brand-dark text-base font-medium">{{
                formatDate(profile?.job_information?.start_date)
              }}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-brand-light text-base">Employment Type</span>
              <span class="text-brand-dark text-base font-medium">{{
                capitalize(profile?.job_information?.employment_type)
              }}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-brand-light text-base">Monthly Salary</span>
              <span class="text-brand-dark text-base font-medium">{{
                formatCurrency(profile?.job_information?.monthly_salary)
              }}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-brand-light text-base">Tenure at HIP</span>
              <span class="text-brand-dark text-base font-medium">{{
                profile?.job_information?.tenure_at_hip ||
                formatTenureAtHip(profile?.job_information?.start_date, profile?.job_information?.end_date)
              }}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-brand-light text-base">Work Location</span>
              <span class="text-brand-dark text-base font-medium">{{
                capitalize(profile?.job_information?.work_location)
              }}</span>
            </div>
          </div>
        </div>

        <!-- Work Experience (Read-Only) -->
        <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-5">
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
            v-if="profile?.work_experiences && profile.work_experiences.length > 0"
            class="space-y-3"
          >
            <div
              v-for="exp in profile.work_experiences"
              :key="exp.id"
              class="border border-[#DCDEDD] rounded-[12px] p-4 bg-gray-50/50 space-y-1"
            >
              <p class="text-brand-dark text-base font-bold">{{ exp.position }}</p>
              <p class="text-brand-dark text-sm font-semibold">{{ exp.company_name }}</p>
              <p class="text-xs text-brand-light">
                {{ formatWorkPeriod(exp.start_month_year, exp.end_month_year) }}
              </p>
              <p v-if="exp.job_description" class="text-sm text-gray-600 pt-1">
                {{ exp.job_description }}
              </p>
            </div>
          </div>
          <p v-else class="text-brand-light text-sm italic">
            No prior work experience recorded.
          </p>
        </div>

        <!-- Location Details -->
        <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-5">
          <div class="flex items-center gap-3 mb-4">
            <div
              class="w-12 h-12 bg-purple-50 rounded-[12px] flex items-center justify-center"
            >
              <MapPin class="w-6 h-6 text-purple-600" />
            </div>
            <div>
              <h3 class="text-brand-dark text-lg font-bold">
                Location Details
              </h3>
              <p class="text-brand-light text-base">
                Address and location information
              </p>
            </div>
          </div>
          <div class="space-y-4">
            <div class="flex justify-between items-center">
              <span class="text-brand-light text-base">Gender</span>
              <span class="text-brand-dark text-base font-medium">{{
                capitalize(profile?.gender)
              }}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-brand-light text-base">Place of Birth</span>
              <span class="text-brand-dark text-base font-medium">{{
                profile?.place_of_birth || "-"
              }}</span>
            </div>
            <div class="flex justify-between items-start">
              <span class="text-brand-light text-base">Address</span>
              <span
                class="text-brand-dark text-base font-medium text-right max-w-[60%]"
                >{{ profile?.address || "-" }}</span
              >
            </div>
            <div class="flex justify-between items-center">
              <span class="text-brand-light text-base">City</span>
              <span class="text-brand-dark text-base font-medium">{{
                profile?.city || "-"
              }}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-brand-light text-base">Post Code</span>
              <span class="text-brand-dark text-base font-medium">{{
                profile?.postal_code || "-"
              }}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-brand-light text-base">Country</span>
              <span class="text-brand-dark text-base font-medium"
                >Indonesia</span
              >
            </div>
          </div>
        </div>

        <!-- Emergency Contact -->
        <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-5">
          <div class="flex items-center gap-3 mb-4">
            <div
              class="w-12 h-12 bg-red-50 rounded-[12px] flex items-center justify-center"
            >
              <Phone class="w-6 h-6 text-red-600" />
            </div>
            <div>
              <h3 class="text-brand-dark text-lg font-bold">
                Emergency Contact
              </h3>
              <p class="text-brand-light text-base">
                Person to contact in case of emergency
              </p>
            </div>
          </div>
          <div
            class="space-y-4"
            v-if="
              profile?.emergency_contacts &&
              profile.emergency_contacts.length > 0
            "
          >
            <div class="flex justify-between items-center">
              <span class="text-brand-light text-base">Contact Name</span>
              <span class="text-brand-dark text-base font-medium">{{
                profile.emergency_contacts[0]?.name || "-"
              }}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-brand-light text-base">Relationship</span>
              <span class="text-brand-dark text-base font-medium">{{
                capitalize(profile.emergency_contacts[0]?.relationship)
              }}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-brand-light text-base">Phone Number</span>
              <span class="text-brand-dark text-base font-medium">{{
                formatIndonesianPhone(profile.emergency_contacts[0]?.phone)
              }}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-brand-light text-base">Email</span>
              <span class="text-brand-dark text-base font-medium">{{
                profile.emergency_contacts[0]?.email || "-"
              }}</span>
            </div>
          </div>
          <div v-else class="text-center text-gray-500 py-4">
            No emergency contact added
          </div>
        </div>
      </div>

      <!-- Right Column -->
      <div class="space-y-6">
        <!-- Team Information -->
        <div
          class="bg-white border border-[#DCDEDD] rounded-[20px] p-5 h-fit"
          v-if="profile?.team"
        >
          <div class="flex items-center justify-between mb-4">
            <div class="flex items-center gap-3">
              <div
                class="w-12 h-12 bg-indigo-50 rounded-[12px] flex items-center justify-center"
              >
                <Users class="w-6 h-6 text-indigo-600" />
              </div>
              <div>
                <h3 class="text-brand-dark text-lg font-bold">My Team</h3>
                <p class="text-brand-light text-base">Team information</p>
              </div>
            </div>
            <RouterLink
              :to="{ name: 'employee.team' }"
              class="border border-[#DCDEDD] rounded-[8px] hover:border-[#0C51D9] hover:border-2 hover:bg-gray-50 transition-all duration-300 px-4 py-2 flex items-center gap-2"
            >
              <Users class="w-4 h-4 text-gray-600" />
              <span class="text-brand-dark text-sm font-semibold"
                >View Team</span
              >
            </RouterLink>
          </div>

          <!-- Team Header -->
          <div
            class="flex items-center gap-4 mb-4 p-4 bg-gradient-to-br from-primary-500 to-primary-600 rounded-[16px]"
          >
            <div
              class="w-16 h-16 relative flex items-center justify-center rounded-[12px] overflow-hidden"
            >
              <div
                class="w-full h-full absolute bg-white/20 rounded-[12px]"
              ></div>
              <Code class="w-8 h-8 text-white relative z-10" />
            </div>
            <div class="flex-1">
              <h4 class="text-white text-xl font-bold">
                {{ profile.team.name }}
              </h4>
              <p class="text-white/80 text-base font-normal">
                {{ profile.team.team_size }} members •
                {{ capitalize(profile.team.status) }}
              </p>
            </div>
            <div class="flex items-center gap-1">
              <Star class="w-4 h-4 text-white fill-white" />
              <Star class="w-4 h-4 text-white fill-white" />
              <Star class="w-4 h-4 text-white fill-white" />
              <Star class="w-4 h-4 text-white fill-white" />
              <Star class="w-4 h-4 text-white fill-white" />
            </div>
          </div>

          <!-- Team Details -->
          <div class="space-y-3">
            <div class="flex justify-between items-center">
              <span class="text-brand-light text-base">Team Lead</span>
              <div class="flex items-center gap-2">
                <span class="text-brand-dark text-base font-medium">{{
                  profile.team.leader_name || "-"
                }}</span>
              </div>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-brand-light text-base">Department</span>
              <span class="text-brand-dark text-base font-medium">{{
                capitalize(profile.team.department)
              }}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-brand-light text-base">Team Size</span>
              <span class="text-brand-dark text-base font-medium"
                >{{ profile.team.team_size }} members</span
              >
            </div>
          </div>
        </div>

        <!-- Latest 5 Tasks Assigned -->
        <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-5">
          <div class="flex items-center justify-between mb-4">
            <div class="flex items-center gap-3">
              <div
                class="w-12 h-12 bg-orange-50 rounded-[12px] flex items-center justify-center"
              >
                <ListChecks class="w-6 h-6 text-orange-600" />
              </div>
              <div>
                <h3 class="text-brand-dark text-lg font-bold">Latest Tasks</h3>
                <p class="text-brand-light text-sm">Recently assigned tasks</p>
              </div>
            </div>
          </div>

          <div v-if="latestTasks.length === 0" class="py-8 text-center">
            <ListChecks class="w-8 h-8 text-gray-300 mx-auto mb-2" />
            <p class="text-sm font-semibold text-gray-600">No tasks assigned yet</p>
            <p class="text-xs text-gray-400 mt-1">Tasks assigned to you will appear here.</p>
          </div>

          <div v-else class="space-y-4">
            <div
              v-for="task in latestTasks"
              :key="task.id"
              class="border border-[#DCDEDD] rounded-[12px] p-4 hover:border-[#0C51D9] hover:border-2 transition-all duration-300"
            >
              <div class="flex items-start justify-between mb-2">
                <h4 class="text-brand-dark text-base font-semibold">
                  {{ task.title }}
                </h4>
                <span
                  :class="task.statusClass"
                  class="px-2 py-1 rounded-md text-xs font-semibold flex-shrink-0"
                  >{{ task.status }}</span
                >
              </div>
              <p class="text-brand-light text-sm mb-3">
                {{ task.description }}
              </p>
              <div class="flex items-center gap-4 text-xs text-gray-600">
                <div class="flex items-center gap-1">
                  <Calendar class="w-3 h-3" />
                  <span>{{ task.dueDate }}</span>
                </div>
                <div class="flex items-center gap-1">
                  <Folder class="w-3 h-3" />
                  <span>{{ task.project }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Account Security & MFA Self-Service (available for all roles) -->
    <div v-if="profile" class="mt-6">
      <MfaSecuritySection />
    </div>
    </template>

    <!-- Modals -->
    <DirectProfileEditModal
      :open="showDirectEditModal"
      :profile="profile"
      @close="showDirectEditModal = false"
      @updated="handleDirectUpdated"
    />
    <ProfileChangeRequestModal
      :open="showChangeRequestModal"
      :section="changeRequestSection"
      :profile="profile"
      :initial-payload="changeRequestInitialPayload"
      @close="showChangeRequestModal = false"
      @submitted="pcrStore.fetchMyRequests()"
    />
  </div>
</template>

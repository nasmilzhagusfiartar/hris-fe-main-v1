<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useEmployeeStore } from "@/stores/employee";
import { useToastStore } from "@/stores/toast";
import { useProfileChangeRequestStore } from "@/stores/profileChangeRequest";
import { storeToRefs } from "pinia";
import { getStatusColor } from "@/utils/styleHelpers.js";
import { formatDateLong as formatDate, formatTenureAtHip } from "@/utils/dateUtils.js";
import { formatWorkPeriod } from "@/utils/formatMonthYear";
import { formatIndonesianPhone, isValidIndonesianPhone } from "@/utils/phoneFormat";
import {
  formatRupiah as formatCurrency,
  capitalize,
} from "@/utils/formatUtils.js";
import { getImageUrl, handleImageError } from "@/helpers/imageHelper";
import { downloadFile } from "@/utils/downloadFile";
import DirectProfileEditModal from "@/components/employee/DirectProfileEditModal.vue";
import ProfileChangeRequestModal from "@/components/employee/ProfileChangeRequestModal.vue";
import ProfilePhotoModal from "@/components/employee/ProfilePhotoModal.vue";
import MyChangeRequestsTab from "@/components/employee/MyChangeRequestsTab.vue";
import {
  Camera,
  Download,
  Edit3,
  Pencil,
  FileEdit,
  Loader2,
  Contact,
  Briefcase,
  MapPin,
  Phone,
  Users,
  Calendar,
  Building,
  User,
  Shield,
  CreditCard,
  GraduationCap,
  Award,
  Info,
} from "lucide-vue-next";

const employeeStore = useEmployeeStore();
const toast = useToastStore();
const pcrStore = useProfileChangeRequestStore();
const { loading } = storeToRefs(employeeStore);
const { myRequests, loading: loadingRequests, pendingSections, myPendingCount } =
  storeToRefs(pcrStore);

const profile = ref<any>(null);
const profileError = ref<string | null>(null);
const exportingMyPdf = ref(false);

const activeProfileTab = ref<"overview" | "requests">("overview");
const showDirectEditModal = ref(false);
const showPhotoModal = ref(false);
const showChangeRequestModal = ref(false);
const changeRequestSection = ref("");
const changeRequestInitialPayload = ref<any>(null);

const isVendor = computed(() => {
  const empType = profile.value?.job_information?.employment_type;
  return typeof empType === "string" && empType.toLowerCase() === "vendor";
});

const locationDisplayName = computed(() => {
  return profile.value?.job_information?.store?.name || "—";
});

const formatJoinedDate = (raw?: string | null) => {
  if (!raw) return "-";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return formatDate(raw);
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const maskSensitive = (val?: string | null) => {
  if (!val) return "-";
  const str = String(val);
  if (str.includes("*")) return str;
  if (str.length <= 4) return "*".repeat(str.length);
  return `${"*".repeat(str.length - 4)}${str.slice(-4)}`;
};

const openRequestPickerModal = () => {
  changeRequestSection.value = "";
  changeRequestInitialPayload.value = null;
  showChangeRequestModal.value = true;
};

const openRequestSectionModal = (sectionKey: string, initialPayload: any = null) => {
  if (pendingSections.value.has(sectionKey)) {
    toast.warning("This section already has a pending change request.");
    return;
  }
  changeRequestSection.value = sectionKey;
  changeRequestInitialPayload.value = initialPayload;
  showChangeRequestModal.value = true;
};

const handleResubmitRequest = (req: any) => {
  openRequestSectionModal(req.section, req.payload || null);
};

const handleDirectUpdated = (updated: any) => {
  if (updated) {
    profile.value = updated;
  } else {
    loadProfile();
  }
};

const handlePhotoUpdated = (newPhotoUrl: string | null) => {
  if (profile.value?.user) {
    profile.value = {
      ...profile.value,
      user: {
        ...profile.value.user,
        profile_photo: newPhotoUrl,
      },
    };
  }
};

const downloadMyProfilePdf = async () => {
  if (!profile.value?.id || exportingMyPdf.value) return;
  exportingMyPdf.value = true;
  try {
    const code = profile.value.code || `employee-${profile.value.id}`;
    await downloadFile("/my-profile/export-pdf", {
      fallbackFilename: `my-profile-${code}.pdf`,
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
      await Promise.allSettled([pcrStore.fetchMyRequests()]);
    }
  } catch (error: any) {
    profileError.value = error?.response?.data?.message || "Failed to load profile.";
  }
};

const statusBadgeClass = computed(() => {
  return getStatusColor(profile.value?.job_information?.status);
});

const primaryEmergencyContact = computed(() => {
  const list = profile.value?.emergency_contacts;
  return Array.isArray(list) && list.length > 0 ? list[0] : null;
});

onMounted(() => {
  loadProfile();
});
</script>

<template>
  <div v-if="loading" class="flex items-center justify-center h-64">
    <p class="text-gray-500">Loading...</p>
  </div>

  <div v-else-if="profile" class="space-y-6">
    <!-- Employee Header -->
    <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-5 sm:p-6">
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
            class="w-20 h-20 sm:w-24 sm:h-24 shrink-0 rounded-full object-cover"
          />
          <button
            type="button"
            @click="showPhotoModal = true"
            title="Change profile photo"
            aria-label="Change profile photo"
            class="absolute -top-1 -right-1 w-8 h-8 rounded-full bg-[#0C51D9] text-white border-2 border-white shadow-sm flex items-center justify-center hover:bg-blue-700 transition-colors cursor-pointer"
          >
            <Camera class="w-3.5 h-3.5" />
          </button>
          <span
            v-if="profile?.job_information?.status"
            :class="statusBadgeClass"
            class="absolute -bottom-1 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap"
          >
            {{ capitalize(profile?.job_information?.status) }}
          </span>
        </div>

        <div class="flex-1 min-w-0">
          <h1 class="text-brand-dark text-xl sm:text-2xl font-extrabold break-words">
            {{ profile?.user?.name }}
          </h1>
          <p class="text-brand-light text-sm sm:text-base mt-0.5">
            {{ capitalize(profile?.job_information?.job_title) }}
          </p>
          <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm text-gray-600 mt-2.5">
            <span class="inline-flex items-center gap-1.5">
              <Building class="w-4 h-4 text-gray-400 shrink-0" />
              <span>{{ locationDisplayName }}</span>
            </span>
            <span class="inline-flex items-center gap-1.5">
              <User class="w-4 h-4 text-gray-400 shrink-0" />
              <span>{{ profile?.code }}</span>
            </span>
            <span class="inline-flex items-center gap-1.5">
              <Calendar class="w-4 h-4 text-gray-400 shrink-0" />
              <span>Joined {{ formatJoinedDate(profile?.job_information?.start_date) }}</span>
            </span>
          </div>
        </div>

        <!-- Header Actions: 1 primary, 1 secondary/outline, 1 small icon/ghost PDF button -->
        <div v-if="profile?.id" class="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            @click="openRequestPickerModal"
            class="inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] bg-[#0C51D9] text-white text-sm font-semibold hover:bg-blue-700 transition-colors cursor-pointer"
          >
            <FileEdit class="w-4 h-4" />
            <span>Request Change</span>
          </button>
          <button
            type="button"
            @click="showDirectEditModal = true"
            class="inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] border border-[#DCDEDD] bg-white text-brand-dark text-sm font-semibold hover:border-[#0C51D9] hover:text-[#0C51D9] transition-colors cursor-pointer"
          >
            <Edit3 class="w-4 h-4" />
            <span>Edit Contact &amp; Address</span>
          </button>
          <button
            type="button"
            @click="downloadMyProfilePdf"
            :disabled="exportingMyPdf"
            title="Download My Profile (PDF)"
            aria-label="Download My Profile (PDF)"
            class="inline-flex items-center justify-center w-10 h-10 rounded-[10px] text-gray-500 hover:text-[#0C51D9] hover:bg-gray-100 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Loader2 v-if="exportingMyPdf" class="w-4 h-4 animate-spin" />
            <Download v-else class="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>

    <!-- Profile Sub-Navigation Tabs -->
    <div class="flex flex-wrap items-center gap-2">
      <button
        type="button"
        @click="activeProfileTab = 'overview'"
        class="px-5 py-2 rounded-full text-sm font-semibold transition-all cursor-pointer"
        :class="
          activeProfileTab === 'overview'
            ? 'bg-[#0C51D9] text-white shadow-sm'
            : 'bg-white border border-[#DCDEDD] text-brand-dark hover:bg-gray-50'
        "
      >
        Profile Overview
      </button>
      <button
        type="button"
        @click="activeProfileTab = 'requests'"
        class="inline-flex items-center gap-2 px-5 py-2 rounded-full text-sm font-semibold transition-all cursor-pointer"
        :class="
          activeProfileTab === 'requests'
            ? 'bg-[#0C51D9] text-white shadow-sm'
            : 'bg-white border border-[#DCDEDD] text-brand-dark hover:bg-gray-50'
        "
      >
        <span>My Change Requests</span>
        <span
          v-if="myPendingCount > 0"
          class="px-2 py-0.5 rounded-full text-xs font-bold"
          :class="
            activeProfileTab === 'requests'
              ? 'bg-white text-[#0C51D9]'
              : 'bg-amber-100 text-amber-800'
          "
        >
          {{ myPendingCount }}
        </span>
      </button>
    </div>

    <!-- TAB: My Change Requests -->
    <div v-if="activeProfileTab === 'requests'">
      <MyChangeRequestsTab
        :requests="myRequests"
        :loading="loadingRequests"
        @resubmit="handleResubmitRequest"
        @refresh="pcrStore.fetchMyRequests()"
      />
    </div>

    <!-- TAB: Profile Overview -->
    <template v-else>
      <p class="text-xs text-gray-500 flex items-center gap-1.5 px-1">
        <Info class="w-3.5 h-3.5 text-gray-400 shrink-0" />
        <span>Changes to identity, tax, bank, and history data require HR approval.</span>
      </p>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <!-- Left Column -->
        <div class="space-y-5">
          <!-- 1. Personal Identity -->
          <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-5">
            <div class="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-gray-100">
              <div class="flex items-center gap-2.5 min-w-0">
                <Contact class="w-5 h-5 text-teal-600 shrink-0" />
                <h3 class="text-brand-dark text-base font-bold truncate">Personal Identity</h3>
                <span
                  v-if="pendingSections.has('personal_identity')"
                  class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-semibold shrink-0"
                >
                  Pending review
                </span>
              </div>
              <button
                v-if="!pendingSections.has('personal_identity')"
                type="button"
                @click="openRequestSectionModal('personal_identity')"
                class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#DCDEDD] bg-white text-xs font-semibold text-brand-dark hover:border-[#0C51D9] hover:text-[#0C51D9] hover:bg-blue-50/50 transition-colors shrink-0 cursor-pointer"
              >
                <Pencil class="w-3.5 h-3.5" />
                <span>Request change</span>
              </button>
              <span v-else class="text-xs text-gray-400 font-medium shrink-0 select-none">
                Awaiting HR review
              </span>
            </div>
            <dl class="space-y-3 text-sm">
              <div class="flex justify-between gap-4">
                <dt class="text-brand-light">Full Name</dt>
                <dd class="text-brand-dark font-medium text-right">{{ profile?.user?.name || "-" }}</dd>
              </div>
              <div class="flex justify-between gap-4">
                <dt class="text-brand-light">Identity Number (NIK)</dt>
                <dd class="text-brand-dark font-medium font-mono text-right">{{ maskSensitive(profile?.identity_number) }}</dd>
              </div>
              <div class="flex justify-between gap-4">
                <dt class="text-brand-light">Place &amp; Date of Birth</dt>
                <dd class="text-brand-dark font-medium text-right">
                  {{ profile?.place_of_birth || "-" }}, {{ formatJoinedDate(profile?.date_of_birth) }}
                </dd>
              </div>
              <div class="flex justify-between gap-4">
                <dt class="text-brand-light">Gender</dt>
                <dd class="text-brand-dark font-medium text-right">{{ capitalize(profile?.gender) || "-" }}</dd>
              </div>
              <div class="flex justify-between gap-4">
                <dt class="text-brand-light">Marital Status</dt>
                <dd class="text-brand-dark font-medium text-right">{{ capitalize(profile?.marital_status) || "-" }}</dd>
              </div>
              <div class="flex justify-between gap-4">
                <dt class="text-brand-light">Dependents</dt>
                <dd class="text-brand-dark font-medium text-right">{{ profile?.number_of_dependents ?? 0 }}</dd>
              </div>
            </dl>
          </div>

          <!-- 2. Contact & Address (Direct Edit) -->
          <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-5">
            <div class="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-gray-100">
              <div class="flex items-center gap-2.5">
                <MapPin class="w-5 h-5 text-blue-600 shrink-0" />
                <h3 class="text-brand-dark text-base font-bold">Contact &amp; Address</h3>
              </div>
              <button
                type="button"
                @click="showDirectEditModal = true"
                class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#DCDEDD] bg-white text-xs font-semibold text-brand-dark hover:border-[#0C51D9] hover:text-[#0C51D9] hover:bg-blue-50/50 transition-colors shrink-0 cursor-pointer"
              >
                <Pencil class="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            </div>
            <dl class="space-y-3 text-sm">
              <div class="flex justify-between gap-4">
                <dt class="text-brand-light">Email</dt>
                <dd class="text-brand-dark font-medium text-right break-all">{{ profile?.user?.email || "-" }}</dd>
              </div>
              <div class="flex justify-between gap-4">
                <dt class="text-brand-light">Phone</dt>
                <dd class="text-brand-dark font-medium text-right flex items-center justify-end gap-1.5 flex-wrap">
                  <span>{{ formatIndonesianPhone(profile?.phone) }}</span>
                  <span
                    v-if="profile?.phone && !isValidIndonesianPhone(profile.phone)"
                    class="px-1.5 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-semibold"
                  >
                    Invalid format
                  </span>
                </dd>
              </div>
              <div class="flex justify-between gap-4">
                <dt class="text-brand-light shrink-0">Address (KTP)</dt>
                <dd class="text-brand-dark font-medium text-right">{{ profile?.address || "-" }}</dd>
              </div>
              <div v-if="profile?.domicile_address" class="flex justify-between gap-4">
                <dt class="text-brand-light shrink-0">Domicile Address</dt>
                <dd class="text-brand-dark font-medium text-right">{{ profile.domicile_address }}</dd>
              </div>
              <div class="flex justify-between gap-4">
                <dt class="text-brand-light">City / Postal Code</dt>
                <dd class="text-brand-dark font-medium text-right">
                  {{ profile?.city || "-" }} {{ profile?.postal_code ? `(${profile.postal_code})` : "" }}
                </dd>
              </div>
              <div class="pt-3 mt-3 border-t border-gray-100">
                <p class="text-xs font-bold text-brand-dark mb-2 flex items-center gap-1.5">
                  <Phone class="w-3.5 h-3.5 text-red-500" />
                  Emergency Contact
                </p>
                <div v-if="primaryEmergencyContact" class="space-y-1.5 text-sm">
                  <div class="flex justify-between gap-4">
                    <span class="text-brand-light">Name</span>
                    <span class="text-brand-dark font-medium text-right">
                      {{ primaryEmergencyContact.full_name }} ({{ primaryEmergencyContact.relationship }})
                    </span>
                  </div>
                  <div class="flex justify-between gap-4">
                    <span class="text-brand-light">Phone</span>
                    <span class="text-brand-dark font-medium text-right inline-flex items-center gap-1.5 flex-wrap justify-end">
                      <span>{{ formatIndonesianPhone(primaryEmergencyContact.phone) }}</span>
                      <span
                        v-if="primaryEmergencyContact.phone && !isValidIndonesianPhone(primaryEmergencyContact.phone)"
                        class="px-1.5 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-semibold"
                      >
                        Invalid format
                      </span>
                    </span>
                  </div>
                </div>
                <p v-else class="text-xs text-gray-400 italic">No emergency contact recorded.</p>
              </div>
            </dl>
          </div>

          <!-- 3. Tax & BPJS -->
          <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-5">
            <div class="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-gray-100">
              <div class="flex items-center gap-2.5 min-w-0">
                <Shield class="w-5 h-5 text-indigo-600 shrink-0" />
                <h3 class="text-brand-dark text-base font-bold truncate">Tax &amp; BPJS</h3>
                <span
                  v-if="pendingSections.has('tax_bpjs')"
                  class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-semibold shrink-0"
                >
                  Pending review
                </span>
              </div>
              <button
                v-if="!pendingSections.has('tax_bpjs')"
                type="button"
                @click="openRequestSectionModal('tax_bpjs')"
                class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#DCDEDD] bg-white text-xs font-semibold text-brand-dark hover:border-[#0C51D9] hover:text-[#0C51D9] hover:bg-blue-50/50 transition-colors shrink-0 cursor-pointer"
              >
                <Pencil class="w-3.5 h-3.5" />
                <span>Request change</span>
              </button>
              <span v-else class="text-xs text-gray-400 font-medium shrink-0 select-none">
                Awaiting HR review
              </span>
            </div>
            <dl class="space-y-3 text-sm">
              <div class="flex justify-between gap-4">
                <dt class="text-brand-light">NPWP</dt>
                <dd class="text-brand-dark font-medium font-mono text-right">{{ maskSensitive(profile?.npwp) }}</dd>
              </div>
              <div class="flex justify-between gap-4">
                <dt class="text-brand-light">BPJS Health</dt>
                <dd class="text-brand-dark font-medium font-mono text-right">{{ maskSensitive(profile?.bpjs_health_number) }}</dd>
              </div>
              <div class="flex justify-between gap-4">
                <dt class="text-brand-light">BPJS Employment</dt>
                <dd class="text-brand-dark font-medium font-mono text-right">{{ maskSensitive(profile?.bpjs_employment_number) }}</dd>
              </div>
            </dl>
          </div>

          <!-- 4. Bank Information (hidden for vendor) -->
          <div v-if="!isVendor" class="bg-white border border-[#DCDEDD] rounded-[16px] p-5">
            <div class="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-gray-100">
              <div class="flex items-center gap-2.5 min-w-0">
                <CreditCard class="w-5 h-5 text-emerald-600 shrink-0" />
                <h3 class="text-brand-dark text-base font-bold truncate">Bank Information</h3>
                <span
                  v-if="pendingSections.has('bank_information')"
                  class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-semibold shrink-0"
                >
                  Pending review
                </span>
              </div>
              <button
                v-if="!pendingSections.has('bank_information')"
                type="button"
                @click="openRequestSectionModal('bank_information')"
                class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#DCDEDD] bg-white text-xs font-semibold text-brand-dark hover:border-[#0C51D9] hover:text-[#0C51D9] hover:bg-blue-50/50 transition-colors shrink-0 cursor-pointer"
              >
                <Pencil class="w-3.5 h-3.5" />
                <span>Request change</span>
              </button>
              <span v-else class="text-xs text-gray-400 font-medium shrink-0 select-none">
                Awaiting HR review
              </span>
            </div>
            <dl class="space-y-3 text-sm">
              <div class="flex justify-between gap-4">
                <dt class="text-brand-light">Bank Name</dt>
                <dd class="text-brand-dark font-medium uppercase text-right">{{ profile?.bank_information?.bank_name || "-" }}</dd>
              </div>
              <div class="flex justify-between gap-4">
                <dt class="text-brand-light">Account Number</dt>
                <dd class="text-brand-dark font-medium font-mono text-right">{{ maskSensitive(profile?.bank_information?.account_number) }}</dd>
              </div>
              <div class="flex justify-between gap-4">
                <dt class="text-brand-light">Account Holder</dt>
                <dd class="text-brand-dark font-medium text-right">{{ profile?.bank_information?.account_holder_name || "-" }}</dd>
              </div>
            </dl>
          </div>
        </div>

        <!-- Right Column -->
        <div class="space-y-5">
          <!-- 5. Employment Details (HR-managed, read-only) -->
          <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-5">
            <div class="flex items-center gap-2.5 pb-3 mb-4 border-b border-gray-100">
              <Briefcase class="w-5 h-5 text-green-600 shrink-0" />
              <h3 class="text-brand-dark text-base font-bold">Employment Details</h3>
            </div>
            <dl class="space-y-3 text-sm">
              <div class="flex justify-between gap-4">
                <dt class="text-brand-light">Job Title</dt>
                <dd class="text-brand-dark font-medium text-right">{{ capitalize(profile?.job_information?.job_title) || "-" }}</dd>
              </div>
              <div class="flex justify-between gap-4">
                <dt class="text-brand-light">Location</dt>
                <dd class="text-brand-dark font-medium text-right">{{ locationDisplayName }}</dd>
              </div>
              <div class="flex justify-between gap-4">
                <dt class="text-brand-light">Employment Type</dt>
                <dd class="text-brand-dark font-medium text-right">{{ capitalize(profile?.job_information?.employment_type) || "-" }}</dd>
              </div>
              <div class="flex justify-between gap-4">
                <dt class="text-brand-light">Start Date</dt>
                <dd class="text-brand-dark font-medium text-right">{{ formatJoinedDate(profile?.job_information?.start_date) }}</dd>
              </div>
              <div class="flex justify-between gap-4">
                <dt class="text-brand-light">Tenure at HIP</dt>
                <dd class="text-brand-dark font-medium text-right">
                  {{
                    profile?.job_information?.tenure_at_hip ||
                    formatTenureAtHip(profile?.job_information?.start_date, profile?.job_information?.end_date)
                  }}
                </dd>
              </div>
              <div v-if="!isVendor" class="flex justify-between gap-4">
                <dt class="text-brand-light">Monthly Salary</dt>
                <dd class="text-brand-dark font-medium text-right">{{ formatCurrency(profile?.job_information?.monthly_salary) }}</dd>
              </div>
            </dl>
          </div>

          <!-- 6. Family Members -->
          <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-5">
            <div class="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-gray-100">
              <div class="flex items-center gap-2.5 min-w-0">
                <Users class="w-5 h-5 text-blue-600 shrink-0" />
                <h3 class="text-brand-dark text-base font-bold truncate">Family Members</h3>
                <span
                  v-if="pendingSections.has('family_members')"
                  class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-semibold shrink-0"
                >
                  Pending review
                </span>
              </div>
              <button
                v-if="!pendingSections.has('family_members')"
                type="button"
                @click="openRequestSectionModal('family_members')"
                class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#DCDEDD] bg-white text-xs font-semibold text-brand-dark hover:border-[#0C51D9] hover:text-[#0C51D9] hover:bg-blue-50/50 transition-colors shrink-0 cursor-pointer"
              >
                <Pencil class="w-3.5 h-3.5" />
                <span>Request change</span>
              </button>
              <span v-else class="text-xs text-gray-400 font-medium shrink-0 select-none">
                Awaiting HR review
              </span>
            </div>
            <div v-if="profile?.family_members && profile.family_members.length > 0" class="space-y-2.5">
              <div
                v-for="fam in profile.family_members"
                :key="fam.id"
                class="p-3 rounded-[12px] border border-gray-200 bg-gray-50/40 flex items-start justify-between gap-2"
              >
                <div class="min-w-0">
                  <p class="text-sm font-semibold text-brand-dark">{{ fam.name }}</p>
                  <p class="text-xs text-brand-light">
                    {{ capitalize(fam.relationship) }}
                    <span v-if="fam.occupation"> • {{ fam.occupation }}</span>
                    <span v-if="fam.phone">
                      • {{ formatIndonesianPhone(fam.phone) }}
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
                  class="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-[11px] font-semibold shrink-0"
                >
                  Dependent
                </span>
              </div>
            </div>
            <p v-else class="text-xs text-gray-400 italic">No family members recorded.</p>
          </div>

          <!-- 7. Education History -->
          <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-5">
            <div class="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-gray-100">
              <div class="flex items-center gap-2.5 min-w-0">
                <GraduationCap class="w-5 h-5 text-indigo-600 shrink-0" />
                <h3 class="text-brand-dark text-base font-bold truncate">Education</h3>
                <span
                  v-if="pendingSections.has('educations')"
                  class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-semibold shrink-0"
                >
                  Pending review
                </span>
              </div>
              <button
                v-if="!pendingSections.has('educations')"
                type="button"
                @click="openRequestSectionModal('educations')"
                class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#DCDEDD] bg-white text-xs font-semibold text-brand-dark hover:border-[#0C51D9] hover:text-[#0C51D9] hover:bg-blue-50/50 transition-colors shrink-0 cursor-pointer"
              >
                <Pencil class="w-3.5 h-3.5" />
                <span>Request change</span>
              </button>
              <span v-else class="text-xs text-gray-400 font-medium shrink-0 select-none">
                Awaiting HR review
              </span>
            </div>
            <div v-if="profile?.educations && profile.educations.length > 0" class="space-y-2.5">
              <div
                v-for="edu in profile.educations"
                :key="edu.id"
                class="p-3 rounded-[12px] border border-gray-200 bg-gray-50/40"
              >
                <div class="flex items-center justify-between gap-2">
                  <p class="text-sm font-semibold text-brand-dark">{{ edu.institution }}</p>
                  <span
                    v-if="edu.is_highest"
                    class="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-[11px] font-semibold shrink-0"
                  >
                    Highest
                  </span>
                </div>
                <p class="text-xs text-brand-light mt-0.5">
                  {{ capitalize(edu.level) }}
                  <span v-if="edu.major"> • {{ edu.major }}</span>
                  • {{ edu.start_year }} – {{ edu.end_year || "Present" }}
                </p>
              </div>
            </div>
            <p v-else class="text-xs text-gray-400 italic">No education history recorded.</p>
          </div>

          <!-- 8. Work Experience -->
          <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-5">
            <div class="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-gray-100">
              <div class="flex items-center gap-2.5 min-w-0">
                <Briefcase class="w-5 h-5 text-purple-600 shrink-0" />
                <h3 class="text-brand-dark text-base font-bold truncate">Work Experience</h3>
                <span
                  v-if="pendingSections.has('work_experiences')"
                  class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-semibold shrink-0"
                >
                  Pending review
                </span>
              </div>
              <button
                v-if="!pendingSections.has('work_experiences')"
                type="button"
                @click="openRequestSectionModal('work_experiences')"
                class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#DCDEDD] bg-white text-xs font-semibold text-brand-dark hover:border-[#0C51D9] hover:text-[#0C51D9] hover:bg-blue-50/50 transition-colors shrink-0 cursor-pointer"
              >
                <Pencil class="w-3.5 h-3.5" />
                <span>Request change</span>
              </button>
              <span v-else class="text-xs text-gray-400 font-medium shrink-0 select-none">
                Awaiting HR review
              </span>
            </div>
            <div v-if="profile?.work_experiences && profile.work_experiences.length > 0" class="space-y-2.5">
              <div
                v-for="exp in profile.work_experiences"
                :key="exp.id"
                class="p-3 rounded-[12px] border border-gray-200 bg-gray-50/40"
              >
                <p class="text-sm font-semibold text-brand-dark">{{ exp.position }}</p>
                <p class="text-xs text-brand-light mt-0.5">
                  {{ exp.company_name }} • {{ formatWorkPeriod(exp.start_month_year, exp.end_month_year) }}
                </p>
              </div>
            </div>
            <p v-else class="text-xs text-gray-400 italic">No previous work experience recorded.</p>
          </div>

          <!-- 9. Certifications -->
          <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-5">
            <div class="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-gray-100">
              <div class="flex items-center gap-2.5 min-w-0">
                <Award class="w-5 h-5 text-amber-600 shrink-0" />
                <h3 class="text-brand-dark text-base font-bold truncate">Certifications</h3>
                <span
                  v-if="pendingSections.has('certifications')"
                  class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-semibold shrink-0"
                >
                  Pending review
                </span>
              </div>
              <button
                v-if="!pendingSections.has('certifications')"
                type="button"
                @click="openRequestSectionModal('certifications')"
                class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#DCDEDD] bg-white text-xs font-semibold text-brand-dark hover:border-[#0C51D9] hover:text-[#0C51D9] hover:bg-blue-50/50 transition-colors shrink-0 cursor-pointer"
              >
                <Pencil class="w-3.5 h-3.5" />
                <span>Request change</span>
              </button>
              <span v-else class="text-xs text-gray-400 font-medium shrink-0 select-none">
                Awaiting HR review
              </span>
            </div>
            <div v-if="profile?.certifications && profile.certifications.length > 0" class="space-y-2.5">
              <div
                v-for="cert in profile.certifications"
                :key="cert.id"
                class="p-3 rounded-[12px] border border-gray-200 bg-gray-50/40"
              >
                <p class="text-sm font-semibold text-brand-dark">{{ cert.name }}</p>
                <p class="text-xs text-brand-light mt-0.5">
                  {{ cert.issuer }} • Issued {{ formatJoinedDate(cert.issued_date) }}
                  <span v-if="cert.expiry_date"> • Expires {{ formatJoinedDate(cert.expiry_date) }}</span>
                </p>
              </div>
            </div>
            <p v-else class="text-xs text-gray-400 italic">No certifications recorded.</p>
          </div>
        </div>
      </div>
    </template>

    <!-- Modals -->
    <ProfilePhotoModal
      :open="showPhotoModal"
      :current-photo="profile?.user?.profile_photo"
      :user-name="profile?.user?.name"
      @close="showPhotoModal = false"
      @updated="handlePhotoUpdated"
    />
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
      :pending-sections="pendingSections"
      :is-vendor="isVendor"
      @close="showChangeRequestModal = false"
      @submitted="pcrStore.fetchMyRequests()"
    />
  </div>

  <div v-else-if="profileError" class="bg-white border border-red-200 rounded-[20px] p-10 text-center space-y-3">
    <p class="text-sm text-red-600 font-semibold">{{ profileError }}</p>
    <button
      type="button"
      @click="loadProfile"
      class="px-4 py-2 rounded-lg bg-[#0C51D9] text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
    >
      Retry
    </button>
  </div>
</template>

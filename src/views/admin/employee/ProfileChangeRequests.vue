<script setup>
import { ref, computed, onMounted, watch } from "vue";
import { useRoute } from "vue-router";
import { storeToRefs } from "pinia";
import { debounce } from "lodash";
import {
  Search,
  Clock,
  CheckCircle2,
  XCircle,
  Ban,
  Eye,
  EyeOff,
  Download,
  Paperclip,
  AlertTriangle,
  X,
  Loader2,
  FileEdit,
  Building2,
  Briefcase,
} from "lucide-vue-next";
import { useProfileChangeRequestStore } from "@/stores/profileChangeRequest";
import { useStoreStore } from "@/stores/store";
import { useAuthStore } from "@/stores/auth";
import { useToastStore } from "@/stores/toast";
import { getImageUrl, handleImageError } from "@/helpers/imageHelper";
import Pagination from "@/components/common/Pagination.vue";
import EmptyState from "@/components/common/EmptyState.vue";

const route = useRoute();
const pcrStore = useProfileChangeRequestStore();
const storeStore = useStoreStore();
const authStore = useAuthStore();
const toast = useToastStore();

const validStatuses = new Set(["all", "pending", "approved", "rejected", "cancelled"]);
const initialStatus = (() => {
  const raw = Array.isArray(route.query.status) ? route.query.status[0] : route.query.status;
  const lower = String(raw || "").toLowerCase().trim();
  return validStatuses.has(lower) ? lower : "pending";
})();

const isOwnRequest = (req) => {
  const myId = Number(authStore.user?.id || 0);
  if (!myId || !req) return false;
  return Number(req.requested_by) === myId;
};

const { adminRequests, adminMeta, loading, error, submitting, rejectReasons } = storeToRefs(pcrStore);
const { stores } = storeToRefs(storeStore);

const filters = ref({
  status: initialStatus,
  store_id: "",
  section: "",
  search: "",
  page: 1,
  row_per_page: 15,
});

const hasActiveFilters = computed(
  () =>
    Boolean(filters.value.search?.trim()) ||
    Boolean(filters.value.store_id) ||
    Boolean(filters.value.section) ||
    filters.value.status !== "pending"
);

const resetFilters = () => {
  filters.value = {
    status: "pending",
    store_id: "",
    section: "",
    search: "",
    page: 1,
    row_per_page: 15,
  };
};

const sectionOptions = [
  { value: "", label: "All Sections" },
  { value: "personal_identity", label: "Personal Identity" },
  { value: "tax_bpjs", label: "Tax & BPJS" },
  { value: "bank_information", label: "Bank Information" },
];

// Detail modal state
const selectedRequest = ref(null);
const showDetailModal = ref(false);
const revealedChanges = ref(null);
const loadingSensitive = ref(false);
const conflictMessage = ref("");

// Approve / Reject modal state
const approveNote = ref("");
const showRejectModal = ref(false);
const rejectNote = ref("");
const previewImageUrl = ref(null);
const previewImageName = ref("");
const loadingPreview = ref(false);

const loadList = async () => {
  const params = {
    page: filters.value.page,
    row_per_page: filters.value.row_per_page,
    status: filters.value.status || "pending",
  };
  if (filters.value.store_id) params.store_id = Number(filters.value.store_id);
  if (filters.value.section) params.section = filters.value.section;
  if (filters.value.search.trim()) params.search = filters.value.search.trim();

  await pcrStore.fetchAdminRequests(params);
};

const debouncedSearch = debounce(() => {
  filters.value.page = 1;
  loadList();
}, 300);

watch(
  () => [filters.value.status, filters.value.store_id, filters.value.section],
  () => {
    filters.value.page = 1;
    loadList();
  }
);

watch(
  () => filters.value.search,
  () => debouncedSearch()
);

const onPageChange = (page) => {
  filters.value.page = page;
  loadList();
};

const openDetail = async (req) => {
  selectedRequest.value = req;
  revealedChanges.value = null;
  conflictMessage.value = "";
  approveNote.value = "";
  showRejectModal.value = false;
  rejectNote.value = "";
  showDetailModal.value = true;
};

const closeImagePreview = () => {
  if (previewImageUrl.value) {
    URL.revokeObjectURL(previewImageUrl.value);
    previewImageUrl.value = null;
    previewImageName.value = "";
  }
};

const closeDetail = () => {
  closeImagePreview();
  showDetailModal.value = false;
  selectedRequest.value = null;
  revealedChanges.value = null;
  conflictMessage.value = "";
};

const handlePreviewImage = async (reqId, att) => {
  closeImagePreview();
  loadingPreview.value = true;
  try {
    previewImageUrl.value = await pcrStore.fetchAttachmentBlobUrl(reqId, att.id);
    previewImageName.value = att.original_name || "Attachment Preview";
  } catch {
    toast.error("Failed to preview image attachment.");
  } finally {
    loadingPreview.value = false;
  }
};

const displayedChanges = computed(() => {
  if (revealedChanges.value) return revealedChanges.value;
  return selectedRequest.value?.changes || [];
});

const toggleSensitive = async () => {
  if (!selectedRequest.value) return;
  if (revealedChanges.value) {
    revealedChanges.value = null;
    return;
  }
  loadingSensitive.value = true;
  try {
    revealedChanges.value = await pcrStore.fetchSensitiveData(selectedRequest.value.id);
    toast.info("Sensitive data revealed (logged to Audit Log).");
  } catch (err) {
    toast.error(err?.response?.data?.message || "Failed to load sensitive data.");
  } finally {
    loadingSensitive.value = false;
  }
};

const handleApprove = async () => {
  if (!selectedRequest.value) return;
  conflictMessage.value = "";
  try {
    const updated = await pcrStore.approveRequest(selectedRequest.value.id, approveNote.value);
    selectedRequest.value = updated;
    toast.success("Profile change request approved and applied.");
    await loadList();
  } catch (err) {
    const status = err?.response?.status;
    const msg = err?.response?.data?.message || "Failed to approve request.";
    if (status === 409) {
      conflictMessage.value = msg;
    }
    toast.error(msg);
  }
};

const openRejectModal = () => {
  rejectNote.value = "";
  showRejectModal.value = true;
};

const applyQuickReason = (reason) => {
  rejectNote.value = reason;
};

const handleReject = async () => {
  if (!selectedRequest.value) return;
  if (rejectNote.value.trim().length < 10) {
    toast.error("Rejection reason must be at least 10 characters.");
    return;
  }
  try {
    const updated = await pcrStore.rejectRequest(selectedRequest.value.id, rejectNote.value.trim());
    selectedRequest.value = updated;
    showRejectModal.value = false;
    toast.success("Profile change request rejected.");
    await loadList();
  } catch (err) {
    toast.error(err?.response?.data?.message || "Failed to reject request.");
  }
};

const handleDownload = async (reqId, att) => {
  try {
    await pcrStore.downloadAttachment(reqId, att.id, att.original_name);
  } catch {
    toast.error("Failed to download attachment.");
  }
};

const statusBadge = (status) => {
  switch (status) {
    case "pending":
      return "bg-amber-100 text-amber-800 border border-amber-200";
    case "approved":
      return "bg-emerald-100 text-emerald-800 border border-emerald-200";
    case "rejected":
      return "bg-red-100 text-red-800 border border-red-200";
    default:
      return "bg-gray-100 text-gray-600 border border-gray-200";
  }
};

const formatDateTimeWib = (iso) => {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.day} ${map.month} ${map.year}, ${map.hour}:${map.minute}`;
};

const formatDisplayValue = (val) => {
  if (val === null || val === undefined || val === "") return "—";
  if (Array.isArray(val)) {
    if (val.length === 0) return "None";
    return val
      .map((item) => {
        if (typeof item !== "object" || !item) return String(item);
        return item.name || item.institution || item.company_name || JSON.stringify(item);
      })
      .join(", ");
  }
  if (typeof val === "boolean") return val ? "Yes" : "No";
  return String(val);
};

onMounted(async () => {
  await Promise.allSettled([
    loadList(),
    pcrStore.fetchPendingCount(),
    storeStore.fetchStores({ limit: 100 }),
  ]);
});
</script>

<template>
  <div class="space-y-6">
    <!-- Filter Bar -->
    <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-4 sm:p-5">
      <div class="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div class="relative">
          <Search class="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            v-model="filters.search"
            type="text"
            placeholder="Search employee name..."
            class="w-full pl-10 pr-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm focus:border-[#0C51D9] focus:outline-none"
          />
        </div>

        <select
          v-model="filters.status"
          class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm bg-white focus:border-[#0C51D9] focus:outline-none"
        >
          <option value="pending">Pending</option>
          <option value="all">All Status</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
        </select>

        <select
          v-model="filters.store_id"
          class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm bg-white focus:border-[#0C51D9] focus:outline-none"
        >
          <option value="">All Locations</option>
          <option v-for="s in stores" :key="s.id" :value="String(s.id)">
            {{ s.name }}
          </option>
        </select>

        <select
          v-model="filters.section"
          class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm bg-white focus:border-[#0C51D9] focus:outline-none"
        >
          <option v-for="sec in sectionOptions" :key="sec.value" :value="sec.value">
            {{ sec.label }}
          </option>
        </select>
      </div>
    </div>

    <!-- Requests Table -->
    <div class="bg-white border border-[#DCDEDD] rounded-[20px] overflow-hidden">
      <div v-if="loading" class="p-12 text-center">
        <div class="w-8 h-8 border-4 border-blue-200 border-t-[#0C51D9] rounded-full animate-spin mx-auto mb-3"></div>
        <p class="text-sm text-gray-500">Loading change requests...</p>
      </div>

      <EmptyState
        v-else-if="error"
        :error="error"
        @retry="loadList"
      />

      <EmptyState
        v-else-if="adminRequests.length === 0"
        :icon="FileEdit"
        title="No profile change requests found"
        :description="hasActiveFilters ? 'No requests match the selected filters.' : 'There are no pending profile change requests at the moment.'"
        :has-active-filters="hasActiveFilters"
        @reset-filters="resetFilters"
      />

      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-50 border-b border-gray-200 text-xs uppercase text-gray-500">
            <tr>
              <th class="px-5 py-3.5 font-semibold">Employee</th>
              <th class="px-5 py-3.5 font-semibold">Location &amp; Title</th>
              <th class="px-5 py-3.5 font-semibold">Section</th>
              <th class="px-5 py-3.5 font-semibold">Status</th>
              <th class="px-5 py-3.5 font-semibold">Submitted</th>
              <th class="px-5 py-3.5 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            <tr
              v-for="req in adminRequests"
              :key="req.id"
              class="hover:bg-blue-50/30 transition-colors"
            >
              <td class="px-5 py-3.5">
                <div class="flex items-center gap-3">
                  <img
                    :src="getImageUrl(req.employee?.profile_photo, req.employee?.name || 'Employee')"
                    :alt="req.employee?.name"
                    @error="(e) => handleImageError(e, req.employee?.name || 'Employee')"
                    class="w-9 h-9 rounded-full object-cover shrink-0"
                  />
                  <div class="min-w-0">
                    <p class="font-semibold text-brand-dark truncate">{{ req.employee?.name || "Unknown" }}</p>
                    <p class="text-xs text-gray-500 truncate">{{ req.employee?.code || "" }}</p>
                  </div>
                </div>
              </td>
              <td class="px-5 py-3.5">
                <p class="text-sm font-medium text-brand-dark">{{ req.employee?.store_name || "—" }}</p>
                <p class="text-xs text-gray-500">{{ req.employee?.job_title || "-" }}</p>
              </td>
              <td class="px-5 py-3.5">
                <p class="font-semibold text-brand-dark">{{ req.section_label }}</p>
                <p class="text-xs text-gray-500">{{ (req.changes || []).length }} field(s) changed</p>
              </td>
              <td class="px-5 py-3.5">
                <span
                  class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize"
                  :class="statusBadge(req.status)"
                >
                  {{ req.status }}
                </span>
              </td>
              <td class="px-5 py-3.5 text-xs text-gray-600 whitespace-nowrap">
                {{ formatDateTimeWib(req.created_at) }}
              </td>
              <td class="px-5 py-3.5 text-right">
                <button
                  type="button"
                  @click="openDetail(req)"
                  class="px-3.5 py-1.5 rounded-[10px] border border-[#0C51D9] text-[#0C51D9] text-xs font-semibold hover:bg-blue-50 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Eye class="w-3.5 h-3.5" />
                  Review
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="adminMeta.last_page > 1" class="p-4 border-t border-gray-100">
        <Pagination :meta="adminMeta" @page-change="onPageChange" />
      </div>
    </div>

    <!-- Detail & Review Modal -->
    <Teleport to="body">
      <div
        v-if="showDetailModal && selectedRequest"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
        @click.self="closeDetail"
      >
        <div class="bg-white rounded-[20px] border border-[#DCDEDD] w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-xl">
          <div class="flex items-center justify-between px-6 py-4 border-b border-[#DCDEDD] sticky top-0 bg-white z-10">
            <div>
              <div class="flex items-center gap-2">
                <h3 class="text-lg font-bold text-brand-dark">
                  Change Request #{{ selectedRequest.id }} — {{ selectedRequest.section_label }}
                </h3>
                <span
                  class="px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize"
                  :class="statusBadge(selectedRequest.status)"
                >
                  {{ selectedRequest.status }}
                </span>
              </div>
              <p class="text-xs text-gray-500 mt-0.5">
                Submitted {{ formatDateTimeWib(selectedRequest.created_at) }} WIB
              </p>
            </div>
            <button type="button" @click="closeDetail" class="p-2 rounded-lg text-gray-400 hover:bg-gray-100 cursor-pointer">
              <X class="w-5 h-5" />
            </button>
          </div>

          <div class="p-6 space-y-5">
            <!-- Employee Card -->
            <div class="flex flex-wrap items-center gap-4 p-4 rounded-[14px] bg-gray-50 border border-gray-200">
              <img
                :src="getImageUrl(selectedRequest.employee?.profile_photo, selectedRequest.employee?.name || 'Employee')"
                :alt="selectedRequest.employee?.name"
                @error="(e) => handleImageError(e, selectedRequest.employee?.name || 'Employee')"
                class="w-12 h-12 rounded-full object-cover shrink-0"
              />
              <div class="flex-1 min-w-0">
                <p class="text-base font-bold text-brand-dark">{{ selectedRequest.employee?.name }}</p>
                <div class="flex flex-wrap items-center gap-3 text-xs text-gray-600 mt-1">
                  <span class="inline-flex items-center gap-1">
                    <Building2 class="w-3.5 h-3.5 text-gray-400" />
                    {{ selectedRequest.employee?.store_name || "—" }}
                  </span>
                  <span class="inline-flex items-center gap-1">
                    <Briefcase class="w-3.5 h-3.5 text-gray-400" />
                    {{ selectedRequest.employee?.job_title || "-" }}
                  </span>
                </div>
              </div>
            </div>

            <!-- Conflict Banner -->
            <div
              v-if="conflictMessage"
              class="p-4 rounded-[12px] bg-red-50 border border-red-200 flex items-start gap-2.5"
            >
              <AlertTriangle class="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p class="text-sm font-bold text-red-800">Data Conflict Detected</p>
                <p class="text-xs text-red-700 mt-0.5">{{ conflictMessage }}</p>
              </div>
            </div>

            <!-- Changes Comparison Table -->
            <div class="space-y-2">
              <div class="flex items-center justify-between">
                <h4 class="text-sm font-bold text-brand-dark">Requested Field Changes</h4>
                <button
                  v-if="selectedRequest.has_sensitive_fields"
                  type="button"
                  :disabled="loadingSensitive"
                  @click="toggleSensitive"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-800 text-xs font-semibold hover:bg-amber-100 cursor-pointer"
                >
                  <Loader2 v-if="loadingSensitive" class="w-3.5 h-3.5 animate-spin" />
                  <EyeOff v-else-if="revealedChanges" class="w-3.5 h-3.5" />
                  <Eye v-else class="w-3.5 h-3.5" />
                  <span>{{ revealedChanges ? "Mask Sensitive Data" : "Show Sensitive Data" }}</span>
                </button>
              </div>

              <div class="overflow-x-auto border border-gray-200 rounded-[12px]">
                <table class="w-full text-left text-xs">
                  <thead class="bg-gray-50 text-gray-600">
                    <tr>
                      <th class="px-4 py-2.5 font-semibold">Field</th>
                      <th class="px-4 py-2.5 font-semibold">Old Value</th>
                      <th class="px-4 py-2.5 font-semibold">New Value</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-gray-100">
                    <tr v-for="(c, idx) in displayedChanges" :key="idx">
                      <td class="px-4 py-2.5 font-semibold text-brand-dark whitespace-nowrap">
                        {{ c.label || c.field }}
                      </td>
                      <td class="px-4 py-2.5 text-gray-500 font-mono">
                        {{ formatDisplayValue(c.old_value) }}
                      </td>
                      <td class="px-4 py-2.5 font-semibold text-[#0C51D9] font-mono">
                        {{ formatDisplayValue(c.new_value) }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <!-- Employee Note -->
            <div v-if="selectedRequest.employee_note" class="p-3.5 rounded-[12px] bg-blue-50/60 border border-blue-100">
              <p class="text-xs font-bold text-blue-900">Employee Note</p>
              <p class="text-sm text-blue-800 mt-0.5">{{ selectedRequest.employee_note }}</p>
            </div>

            <!-- Supporting Attachments -->
            <div class="space-y-2">
              <h4 class="text-sm font-bold text-brand-dark flex items-center gap-1.5">
                <Paperclip class="w-4 h-4 text-gray-500" />
                Supporting Documents ({{ (selectedRequest.attachments || []).length }})
              </h4>
              <div v-if="selectedRequest.attachments && selectedRequest.attachments.length > 0" class="space-y-3">
                <div class="flex flex-wrap gap-2">
                  <div
                    v-for="att in selectedRequest.attachments"
                    :key="att.id"
                    class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-[#DCDEDD] bg-gray-50 text-xs font-semibold text-brand-dark"
                  >
                    <span class="truncate max-w-[180px]">{{ att.original_name }}</span>
                    <span
                      v-if="att.is_removed || att.file_deleted_at"
                      class="text-[11px] font-medium text-gray-500 italic"
                    >
                      Attachment removed after retention period
                    </span>
                    <template v-else>
                      <button
                        v-if="att.mime_type && att.mime_type.startsWith('image/')"
                        type="button"
                        @click="handlePreviewImage(selectedRequest.id, att)"
                        class="px-2 py-0.5 rounded bg-blue-50 text-[#0C51D9] hover:bg-blue-100 cursor-pointer"
                      >
                        Preview
                      </button>
                      <button
                        type="button"
                        @click="handleDownload(selectedRequest.id, att)"
                        class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-gray-200 hover:border-[#0C51D9] text-brand-dark cursor-pointer"
                      >
                        <Download class="w-3 h-3 text-[#0C51D9]" />
                        Download
                      </button>
                    </template>
                  </div>
                </div>
                <div v-if="loadingPreview" class="text-xs text-gray-500">Loading image preview...</div>
                <div v-else-if="previewImageUrl" class="border border-gray-200 rounded-[12px] p-3 bg-gray-50 space-y-2">
                  <div class="flex items-center justify-between">
                    <span class="text-xs font-semibold text-brand-dark">{{ previewImageName }}</span>
                    <button type="button" @click="closeImagePreview" class="text-xs text-gray-500 hover:text-gray-800 cursor-pointer">Close Preview</button>
                  </div>
                  <img :src="previewImageUrl" :alt="previewImageName" class="max-h-72 rounded-lg object-contain mx-auto" />
                </div>
              </div>
              <p v-else class="text-xs text-gray-400 italic">No supporting documents attached.</p>
            </div>

            <!-- Review Note if already finalized -->
            <div
              v-if="selectedRequest.status !== 'pending' && selectedRequest.review_note"
              class="p-3.5 rounded-[12px] border"
              :class="selectedRequest.status === 'rejected' ? 'bg-red-50 border-red-200 text-red-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'"
            >
              <p class="text-xs font-bold">
                Review Note ({{ selectedRequest.reviewer?.name || "HR" }})
              </p>
              <p class="text-sm mt-0.5">{{ selectedRequest.review_note }}</p>
            </div>

            <!-- Pending Action Controls -->
            <div v-if="selectedRequest.status === 'pending'" class="border-t border-gray-200 pt-4 space-y-4">
              <div
                v-if="isOwnRequest(selectedRequest)"
                class="p-3.5 rounded-[12px] bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800 flex items-center gap-2"
              >
                <AlertTriangle class="w-4 h-4 text-amber-600 shrink-0" />
                <span>Your own request — must be reviewed by another reviewer</span>
              </div>
              <template v-else>
              <div>
                <label class="block text-xs font-semibold text-brand-dark mb-1">
                  Approval Note (Optional)
                </label>
                <input
                  v-model="approveNote"
                  type="text"
                  placeholder="Optional note for the employee..."
                  class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm focus:border-[#0C51D9] focus:outline-none"
                />
              </div>

              <div class="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  :disabled="submitting"
                  @click="openRejectModal"
                  class="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[12px] border border-red-300 bg-red-50 text-red-700 text-sm font-semibold hover:bg-red-100 cursor-pointer"
                >
                  <XCircle class="w-4 h-4" />
                  <span>Reject</span>
                </button>
                <button
                  type="button"
                  :disabled="submitting"
                  @click="handleApprove"
                  class="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[12px] bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                >
                  <Loader2 v-if="submitting" class="w-4 h-4 animate-spin" />
                  <CheckCircle2 v-else class="w-4 h-4" />
                  <span>{{ submitting ? "Processing..." : "Approve & Apply" }}</span>
                </button>
              </div>
              </template>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Reject Reason Modal -->
    <Teleport to="body">
      <div
        v-if="showRejectModal && selectedRequest"
        class="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
        @click.self="showRejectModal = false"
      >
        <div class="bg-white rounded-[20px] border border-[#DCDEDD] w-full max-w-lg p-6 space-y-4 shadow-2xl">
          <div class="flex items-center justify-between">
            <h3 class="text-lg font-bold text-brand-dark">Reject Change Request</h3>
            <button type="button" @click="showRejectModal = false" class="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 cursor-pointer">
              <X class="w-5 h-5" />
            </button>
          </div>

          <div class="space-y-2">
            <p class="text-xs font-semibold text-gray-600">Quick Reasons (click to fill, editable):</p>
            <div class="flex flex-wrap gap-1.5">
              <button
                v-for="reason in rejectReasons"
                :key="reason"
                type="button"
                @click="applyQuickReason(reason)"
                class="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-gray-50 hover:bg-red-50 hover:border-red-300 text-xs text-gray-700 font-medium cursor-pointer text-left"
              >
                {{ reason }}
              </button>
            </div>
          </div>

          <div>
            <label class="block text-xs font-semibold text-brand-dark mb-1">
              Rejection Reason * (minimum 10 characters)
            </label>
            <textarea
              v-model="rejectNote"
              rows="3"
              required
              placeholder="Explain clearly why this change request is rejected..."
              class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm focus:border-red-500 focus:outline-none"
            ></textarea>
            <p class="text-xs text-gray-400 mt-1">{{ rejectNote.trim().length }} / 10 characters minimum</p>
          </div>

          <div class="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              @click="showRejectModal = false"
              class="px-4 py-2 rounded-[10px] border border-[#DCDEDD] text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              :disabled="submitting || rejectNote.trim().length < 10"
              @click="handleReject"
              class="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-50 cursor-pointer"
            >
              <Loader2 v-if="submitting" class="w-4 h-4 animate-spin" />
              <span>Confirm Reject</span>
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { storeToRefs } from "pinia";
import { debounce } from "lodash";
import {
  CalendarClock,
  Check,
  X,
  RotateCcw,
} from "lucide-vue-next";
import { useLeaveRequestStore } from "@/stores/leaveRequest";
import { useStoreStore } from "@/stores/store";
import { useAuthStore } from "@/stores/auth";
import { useToastStore } from "@/stores/toast";
import { can } from "@/helpers/permissionHelper";
import { getImageUrl, handleImageError } from "@/helpers/imageHelper";
import {
  getLeaveTypeBadgeClass,
  getLeaveRequestStatusBadgeClass,
} from "@/utils/styleHelpers";
import { formatDateShort } from "@/utils/dateUtils";
import { formatLeaveType } from "@/utils/attendanceUtils";
import { capitalize } from "@/utils/formatUtils";
import SearchInput from "@/components/common/SearchInput.vue";
import FilterSelect from "@/components/common/FilterSelect.vue";
import Pagination from "@/components/common/Pagination.vue";
import EmptyState from "@/components/common/EmptyState.vue";
import LeaveDecisionModal from "@/components/admin/leave/LeaveDecisionModal.vue";

const route = useRoute();
const router = useRouter();
const leaveRequestStore = useLeaveRequestStore();
const storeStore = useStoreStore();
const authStore = useAuthStore();
const toast = useToastStore();

const { leaveRequests, meta, loading, error } = storeToRefs(leaveRequestStore);
const { stores } = storeToRefs(storeStore);

const validStatuses = new Set(["", "all", "pending", "approved", "rejected"]);
const parseInitialStatus = () => {
  const raw = Array.isArray(route.query.status)
    ? route.query.status[0]
    : route.query.status;
  if (typeof raw === "string") {
    const lower = raw.toLowerCase().trim();
    if (lower === "all" || lower === "") return "";
    if (validStatuses.has(lower)) return lower;
  }
  return "pending";
};

const userRoles = computed(() =>
  (authStore.user?.roles || []).map((r) =>
    typeof r === "string" ? r.toLowerCase() : (r?.name || "").toLowerCase()
  )
);
const canFilterByStore = computed(
  () =>
    can("store-list") &&
    userRoles.value.some((r) => ["admin", "super-admin", "hr"].includes(r))
);

const serverOptions = ref({
  page: 1,
  row_per_page: 15,
});

const filters = ref({
  search: "",
  status: parseInitialStatus(),
  leave_type: "",
  store_id: "",
  start_date: "",
  end_date: "",
});

const statusOptions = [
  { value: "", label: "All Status" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

const leaveTypeOptions = [
  { value: "annual_leave", label: "Annual Leave" },
  { value: "sick_leave", label: "Sick Leave" },
  { value: "personal_leave", label: "Personal Leave" },
  { value: "emergency_leave", label: "Emergency Leave" },
  { value: "maternity_leave", label: "Maternity Leave" },
  { value: "paternity_leave", label: "Paternity Leave" },
  { value: "compassionate_leave", label: "Compassionate Leave" },
];

const storeOptions = computed(() =>
  (stores.value || []).map((s) => ({
    value: String(s.id),
    label: s.name,
  }))
);

const hasActiveFilters = computed(
  () =>
    Boolean(filters.value.search?.trim()) ||
    Boolean(filters.value.leave_type) ||
    Boolean(filters.value.store_id) ||
    Boolean(filters.value.start_date) ||
    Boolean(filters.value.end_date) ||
    filters.value.status !== "pending"
);

const resetFilters = () => {
  filters.value = {
    search: "",
    status: "pending",
    leave_type: "",
    store_id: "",
    start_date: "",
    end_date: "",
  };
};

const loadList = async () => {
  await leaveRequestStore.fetchLeaveRequestsPaginated({
    ...serverOptions.value,
    search: filters.value.search?.trim() || undefined,
    status: filters.value.status || undefined,
    leave_type: filters.value.leave_type || undefined,
    store_id: canFilterByStore.value && filters.value.store_id ? filters.value.store_id : undefined,
    start_date: filters.value.start_date || undefined,
    end_date: filters.value.end_date || undefined,
  });
};

// Sync status to URL query
watch(
  () => filters.value.status,
  (nextStatus) => {
    const current = route.query.status || "";
    const target = nextStatus || "all";
    if (current !== target) {
      router.replace({ query: { ...route.query, status: target } });
    }
  }
);

watch(
  filters,
  debounce(() => {
    serverOptions.value.page = 1;
    loadList();
  }, 300),
  { deep: true }
);

const handlePageChange = (page) => {
  serverOptions.value.page = page;
  loadList();
};

const handlePerPageChange = (perPage) => {
  serverOptions.value.row_per_page = perPage;
  serverOptions.value.page = 1;
  loadList();
};

// Decision Modal
const decisionModalOpen = ref(false);
const decisionMode = ref("approve");
const selectedRequest = ref(null);
const processingAction = ref(false);

const openDecisionModal = (req, mode) => {
  selectedRequest.value = req;
  decisionMode.value = mode;
  decisionModalOpen.value = true;
};

const closeDecisionModal = () => {
  if (processingAction.value) return;
  decisionModalOpen.value = false;
  selectedRequest.value = null;
};

const confirmDecision = async () => {
  if (!selectedRequest.value) return;
  processingAction.value = true;
  try {
    if (decisionMode.value === "approve") {
      await leaveRequestStore.approveLeaveRequest(selectedRequest.value.id);
      toast.success("Leave request approved.");
    } else {
      await leaveRequestStore.rejectLeaveRequest(selectedRequest.value.id);
      toast.success("Leave request rejected.");
    }
    decisionModalOpen.value = false;
    selectedRequest.value = null;
    await Promise.all([loadList(), leaveRequestStore.fetchPendingCount()]);
  } catch (err) {
    const msg =
      err?.response?.data?.message ||
      `Failed to ${decisionMode.value} leave request.`;
    toast.error(msg);
  } finally {
    processingAction.value = false;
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

onMounted(async () => {
  const tasks = [loadList(), leaveRequestStore.fetchPendingCount()];
  if (canFilterByStore.value) {
    tasks.push(storeStore.fetchStores({ is_active: 1 }).catch(() => {}));
  }
  await Promise.allSettled(tasks);
});
</script>

<template>
  <div class="space-y-6">
    <!-- Filter Bar -->
    <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-4 sm:p-5 space-y-3">
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
        <div :class="canFilterByStore ? 'lg:col-span-4' : 'lg:col-span-6'">
          <SearchInput
            v-model="filters.search"
            placeholder="Search employee name or reason..."
            aria-label="Search leave requests"
          />
        </div>

        <div class="lg:col-span-2">
          <select
            v-model="filters.status"
            aria-label="Filter by status"
            class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[14px] text-sm bg-white focus:border-[#0C51D9] focus:outline-none"
          >
            <option v-for="opt in statusOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
        </div>

        <div :class="canFilterByStore ? 'lg:col-span-3' : 'lg:col-span-4'">
          <FilterSelect
            v-model="filters.leave_type"
            :options="leaveTypeOptions"
            placeholder="All Leave Types"
            aria-label="Filter by leave type"
          />
        </div>

        <div v-if="canFilterByStore" class="lg:col-span-3">
          <FilterSelect
            v-model="filters.store_id"
            :options="storeOptions"
            placeholder="All Locations"
            aria-label="Filter by location"
          />
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
        <div class="lg:col-span-4 flex items-center gap-2">
          <span class="text-xs text-gray-500 font-medium whitespace-nowrap">From:</span>
          <input
            type="date"
            v-model="filters.start_date"
            class="w-full px-3 py-2 border border-[#DCDEDD] rounded-[14px] hover:border-[#0C51D9] focus:border-[#0C51D9] text-sm font-medium"
          />
        </div>

        <div class="lg:col-span-4 flex items-center gap-2">
          <span class="text-xs text-gray-500 font-medium whitespace-nowrap">To:</span>
          <input
            type="date"
            v-model="filters.end_date"
            :min="filters.start_date || undefined"
            class="w-full px-3 py-2 border border-[#DCDEDD] rounded-[14px] hover:border-[#0C51D9] focus:border-[#0C51D9] text-sm font-medium"
          />
        </div>

        <div class="lg:col-span-4 flex justify-end" v-if="hasActiveFilters">
          <button
            type="button"
            @click="resetFilters"
            class="px-4 py-2 border border-[#DCDEDD] rounded-[12px] hover:bg-gray-50 text-sm font-semibold text-gray-700 inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw class="w-4 h-4" />
            Reset filters
          </button>
        </div>
      </div>
    </div>

    <!-- Leave Requests Table -->
    <div class="bg-white border border-[#DCDEDD] rounded-[20px] overflow-hidden">
      <div v-if="loading" class="p-10 text-center">
        <div class="w-8 h-8 border-4 border-blue-200 border-t-[#0C51D9] rounded-full animate-spin mx-auto mb-3"></div>
        <p class="text-sm text-gray-500">Loading leave requests...</p>
      </div>

      <EmptyState
        v-else-if="error"
        :error="error"
        @retry="loadList"
      />

      <EmptyState
        v-else-if="leaveRequests.length === 0"
        :icon="CalendarClock"
        title="No leave requests found"
        :description="
          hasActiveFilters
            ? 'No leave requests match the selected filters.'
            : 'There are no pending leave requests at the moment.'
        "
        :has-active-filters="hasActiveFilters"
        @reset-filters="resetFilters"
      />

      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-50 border-b border-gray-200 text-xs uppercase text-gray-500">
            <tr>
              <th class="px-5 py-3.5 font-semibold">Employee</th>
              <th class="px-4 py-3.5 font-semibold whitespace-nowrap">Leave Type</th>
              <th class="px-4 py-3.5 font-semibold whitespace-nowrap">Dates</th>
              <th class="px-4 py-3.5 font-semibold text-center whitespace-nowrap">Days</th>
              <th class="px-4 py-3.5 font-semibold">Reason</th>
              <th class="px-4 py-3.5 font-semibold whitespace-nowrap">Status</th>
              <th class="px-4 py-3.5 font-semibold whitespace-nowrap">Submitted</th>
              <th class="px-5 py-3.5 font-semibold text-right whitespace-nowrap">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            <tr
              v-for="req in leaveRequests"
              :key="req.id"
              class="hover:bg-blue-50/30 transition-colors"
            >
              <td class="px-5 py-3.5">
                <div class="flex items-center gap-3 min-w-[200px]">
                  <img
                    :src="getImageUrl(req.employee?.user?.profile_photo, req.employee?.user?.name || 'Employee')"
                    :alt="req.employee?.user?.name"
                    @error="(e) => handleImageError(e, req.employee?.user?.name || 'Employee')"
                    class="w-9 h-9 rounded-full object-cover shrink-0"
                  />
                  <div class="min-w-0">
                    <p class="font-semibold text-brand-dark truncate">
                      {{ req.employee?.user?.name || "Unknown" }}
                    </p>
                    <p class="text-xs text-gray-500 truncate">
                      {{ req.employee?.job_information?.job_title || "—" }}
                      <template v-if="req.employee?.job_information?.store?.name">
                        &middot; {{ req.employee.job_information.store.name }}
                      </template>
                    </p>
                  </div>
                </div>
              </td>
              <td class="px-4 py-3.5 whitespace-nowrap">
                <span
                  class="px-2.5 py-0.5 rounded-md text-xs font-semibold"
                  :class="getLeaveTypeBadgeClass(req.leave_type || req.type)"
                >
                  {{ formatLeaveType(req.leave_type || req.type) }}
                </span>
              </td>
              <td class="px-4 py-3.5 text-xs text-brand-dark font-medium whitespace-nowrap">
                {{ formatDateShort(req.start_date) }} – {{ formatDateShort(req.end_date) }}
              </td>
              <td class="px-4 py-3.5 text-center font-semibold text-brand-dark whitespace-nowrap">
                {{ req.total_days ?? req.days ?? 0 }}
              </td>
              <td class="px-4 py-3.5 text-xs text-gray-600 max-w-[220px]">
                <p class="line-clamp-2" :title="req.reason">{{ req.reason || "—" }}</p>
              </td>
              <td class="px-4 py-3.5 whitespace-nowrap">
                <span
                  class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize"
                  :class="getLeaveRequestStatusBadgeClass(req.status)"
                >
                  {{ capitalize(req.status) }}
                </span>
              </td>
              <td class="px-4 py-3.5 text-xs text-gray-600 whitespace-nowrap">
                {{ formatDateTimeWib(req.created_at) }}
              </td>
              <td class="px-5 py-3.5 text-right whitespace-nowrap">
                <div v-if="req.can_decide" class="inline-flex items-center gap-2">
                  <button
                    type="button"
                    @click="openDecisionModal(req, 'approve')"
                    class="px-3 py-1.5 rounded-[8px] bg-green-600 hover:bg-green-700 text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Check class="w-3.5 h-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    @click="openDecisionModal(req, 'reject')"
                    class="px-3 py-1.5 rounded-[8px] border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <X class="w-3.5 h-3.5" />
                    Reject
                  </button>
                </div>
                <span v-else class="text-xs text-gray-400">—</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="!loading && !error && (meta.total || 0) > 0" class="p-4 border-t border-gray-100">
        <Pagination
          :meta="meta"
          :loading="loading"
          item-label="leave requests"
          @page-change="handlePageChange"
          @per-page-change="handlePerPageChange"
        />
      </div>
    </div>

    <LeaveDecisionModal
      :open="decisionModalOpen"
      :mode="decisionMode"
      :leave-request="selectedRequest"
      :processing="processingAction"
      @close="closeDecisionModal"
      @confirm="confirmDecision"
    />
  </div>
</template>

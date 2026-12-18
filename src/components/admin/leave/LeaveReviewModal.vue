<script setup>
import { ref, computed, watch } from "vue";
import {
  X,
  Check,
  AlertTriangle,
  Calendar,
  Building2,
  Briefcase,
  UserCheck,
  Clock,
  FileText,
} from "lucide-vue-next";
import { getImageUrl, handleImageError } from "@/helpers/imageHelper";
import {
  getLeaveTypeBadgeClass,
  getLeaveRequestStatusBadgeClass,
} from "@/utils/styleHelpers";
import { formatDateShort } from "@/utils/dateUtils";
import { formatLeaveType } from "@/utils/attendanceUtils";
import { capitalize } from "@/utils/formatUtils";

const props = defineProps({
  open: {
    type: Boolean,
    default: false,
  },
  leaveRequest: {
    type: Object,
    default: null,
  },
  loading: {
    type: Boolean,
    default: false,
  },
  processing: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(["close", "approve", "reject"]);

// 'view' | 'confirm-approve' | 'confirm-reject'
const actionStep = ref("view");
const approveNote = ref("");
const rejectReason = ref("");
const rejectError = ref("");

watch(
  () => [props.open, props.leaveRequest?.id],
  () => {
    actionStep.value = "view";
    approveNote.value = "";
    rejectReason.value = "";
    rejectError.value = "";
  }
);

const leaveType = computed(
  () => props.leaveRequest?.leave_type || props.leaveRequest?.type || ""
);
const isAnnualLeave = computed(
  () => String(leaveType.value).toLowerCase() === "annual_leave"
);
const totalDays = computed(
  () => Number(props.leaveRequest?.total_days ?? props.leaveRequest?.days ?? 0)
);
const balance = computed(() => props.leaveRequest?.employee_leave_balance || null);

const remainingIfApproved = computed(() => {
  if (!balance.value || !balance.value.eligible) return 0;
  return Number(balance.value.remaining ?? 0) - totalDays.value;
});

const hasBalanceWarning = computed(() => {
  if (!isAnnualLeave.value || !balance.value) return false;
  if (!balance.value.eligible) return true;
  if (props.leaveRequest?.status === "pending" && remainingIfApproved.value < 0) {
    return true;
  }
  return false;
});

const employmentTypeLabel = computed(() => {
  const job = props.leaveRequest?.employee?.job_information;
  const empType = String(job?.employment_type || "").toLowerCase();
  if (empType === "vendor") {
    return job?.vendor_name ? `Vendor (${job.vendor_name})` : "Vendor";
  }
  return "Internal";
});

const decidedByName = computed(
  () =>
    props.leaveRequest?.decided_by?.name ||
    props.leaveRequest?.approver?.user?.name ||
    null
);

const formatDateTimeWib = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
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
  return `${map.day} ${map.month} ${map.year}, ${map.hour}:${map.minute} WIB`;
};

const handleApproveSubmit = () => {
  emit("approve", approveNote.value.trim());
};

const handleRejectSubmit = () => {
  const trimmed = rejectReason.value.trim();
  if (trimmed.length < 10) {
    rejectError.value = "Rejection reason must be at least 10 characters.";
    return;
  }
  rejectError.value = "";
  emit("reject", trimmed);
};
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open && leaveRequest"
      class="fixed inset-0 bg-black/50 backdrop-blur-[1px] z-50 flex items-center justify-center p-3 sm:p-4"
      @click.self="!processing && emit('close')"
    >
      <div class="bg-white rounded-[20px] border border-[#DCDEDD] shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <!-- Header -->
        <div class="px-6 py-4 border-b border-gray-200 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <h3 class="text-lg font-bold text-brand-dark truncate">
              Review Leave Request
            </h3>
            <span
              class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize shrink-0"
              :class="getLeaveRequestStatusBadgeClass(leaveRequest.status)"
            >
              {{ capitalize(leaveRequest.status) }}
            </span>
          </div>
          <button
            type="button"
            @click="emit('close')"
            :disabled="processing"
            class="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500 cursor-pointer"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- Body -->
        <div class="p-6 overflow-y-auto space-y-5 flex-1">
          <!-- Employee Section -->
          <div class="flex items-start gap-3.5 p-4 rounded-[14px] bg-gray-50 border border-gray-200">
            <img
              :src="getImageUrl(leaveRequest.employee?.user?.profile_photo, leaveRequest.employee?.user?.name || 'Employee')"
              :alt="leaveRequest.employee?.user?.name"
              @error="(e) => handleImageError(e, leaveRequest.employee?.user?.name || 'Employee')"
              class="w-12 h-12 rounded-full object-cover shrink-0"
            />
            <div class="min-w-0 flex-1 space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <p class="font-bold text-brand-dark text-base">
                  {{ leaveRequest.employee?.user?.name || "Unknown Employee" }}
                </p>
                <span
                  class="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-100"
                >
                  {{ employmentTypeLabel }}
                </span>
              </div>
              <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
                <span class="inline-flex items-center gap-1">
                  <Briefcase class="w-3.5 h-3.5 text-gray-400" />
                  {{ leaveRequest.employee?.job_information?.job_title || "—" }}
                </span>
                <span class="inline-flex items-center gap-1">
                  <Building2 class="w-3.5 h-3.5 text-gray-400" />
                  {{ leaveRequest.employee?.job_information?.store?.name || "Head Office" }}
                </span>
              </div>
            </div>
          </div>

          <!-- Leave Request Details -->
          <div class="border border-[#DCDEDD] rounded-[14px] p-4 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span
                class="px-2.5 py-1 rounded-md text-xs font-semibold"
                :class="getLeaveTypeBadgeClass(leaveType)"
              >
                {{ formatLeaveType(leaveType) }}
              </span>
              <span class="text-xs text-gray-500 inline-flex items-center gap-1">
                <Clock class="w-3.5 h-3.5" />
                Submitted {{ formatDateTimeWib(leaveRequest.created_at) }}
              </span>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div class="p-3 rounded-[10px] bg-gray-50">
                <p class="text-[11px] uppercase tracking-wider text-gray-500 font-semibold">Date Range</p>
                <p class="text-sm font-bold text-brand-dark mt-0.5 inline-flex items-center gap-1.5">
                  <Calendar class="w-4 h-4 text-[#0C51D9]" />
                  {{ formatDateShort(leaveRequest.start_date) }} – {{ formatDateShort(leaveRequest.end_date) }}
                </p>
              </div>
              <div class="p-3 rounded-[10px] bg-gray-50">
                <p class="text-[11px] uppercase tracking-wider text-gray-500 font-semibold">Duration</p>
                <p class="text-sm font-bold text-brand-dark mt-0.5">
                  {{ totalDays }} {{ totalDays === 1 ? "working day" : "working days" }}
                </p>
              </div>
            </div>

            <div>
              <p class="text-xs font-semibold text-gray-600 mb-1 flex items-center gap-1">
                <FileText class="w-3.5 h-3.5 text-gray-400" />
                Reason
              </p>
              <p class="text-sm text-brand-dark whitespace-pre-line bg-gray-50 rounded-[10px] p-3 border border-gray-100">
                {{ leaveRequest.reason || "—" }}
              </p>
            </div>
          </div>

          <!-- Annual Leave Balance (only for annual_leave) -->
          <div
            v-if="isAnnualLeave && balance"
            class="border rounded-[14px] p-4 space-y-3"
            :class="hasBalanceWarning ? 'border-amber-300 bg-amber-50/40' : 'border-[#DCDEDD] bg-white'"
          >
            <div class="flex items-center justify-between gap-2">
              <h4 class="text-sm font-bold text-brand-dark">Annual Leave Balance</h4>
              <span
                v-if="!balance.eligible"
                class="text-xs font-semibold text-amber-700"
              >
                Not yet eligible ({{ balance.eligible_from_label }})
              </span>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              <div class="p-2.5 rounded-[10px] bg-gray-50 border border-gray-100">
                <p class="text-[11px] text-gray-500 font-medium">Entitlement</p>
                <p class="text-base font-extrabold text-brand-dark mt-0.5">{{ balance.entitled }}d</p>
              </div>
              <div class="p-2.5 rounded-[10px] bg-gray-50 border border-gray-100">
                <p class="text-[11px] text-gray-500 font-medium">Approved Used</p>
                <p class="text-base font-extrabold text-brand-dark mt-0.5">{{ balance.used }}d</p>
              </div>
              <div class="p-2.5 rounded-[10px] bg-gray-50 border border-gray-100">
                <p class="text-[11px] text-gray-500 font-medium">Pending</p>
                <p class="text-base font-extrabold text-amber-700 mt-0.5">{{ balance.pending }}d</p>
              </div>
              <div class="p-2.5 rounded-[10px] bg-gray-50 border border-gray-100">
                <p class="text-[11px] text-gray-500 font-medium">
                  {{ leaveRequest.status === "pending" ? "If Approved" : "Remaining" }}
                </p>
                <p
                  class="text-base font-extrabold mt-0.5"
                  :class="remainingIfApproved < 0 ? 'text-red-600' : 'text-emerald-700'"
                >
                  {{ leaveRequest.status === "pending" ? remainingIfApproved : balance.remaining }}d
                </p>
              </div>
            </div>

            <div
              v-if="hasBalanceWarning"
              class="flex items-start gap-2 text-xs text-amber-800 bg-amber-100/70 rounded-[10px] p-3"
            >
              <AlertTriangle class="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p v-if="!balance.eligible">
                This employee has less than 12 months of service and is not eligible for annual leave yet ({{ balance.eligible_from_label }}).
              </p>
              <p v-else>
                Insufficient annual leave balance. Approving this request ({{ totalDays }} days) exceeds the remaining balance ({{ balance.remaining }} days).
              </p>
            </div>
          </div>

          <!-- Decision History (if already decided) -->
          <div
            v-if="leaveRequest.status !== 'pending'"
            class="border border-[#DCDEDD] rounded-[14px] p-4 space-y-2 bg-gray-50/70"
          >
            <div class="flex items-center justify-between gap-2">
              <h4 class="text-sm font-bold text-brand-dark inline-flex items-center gap-1.5">
                <UserCheck class="w-4 h-4 text-[#0C51D9]" />
                Decision History
              </h4>
              <span
                class="px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize"
                :class="getLeaveRequestStatusBadgeClass(leaveRequest.status)"
              >
                {{ capitalize(leaveRequest.status) }}
              </span>
            </div>
            <p class="text-xs text-gray-600">
              Decided by <strong class="text-brand-dark">{{ decidedByName || "—" }}</strong>
              <template v-if="leaveRequest.decided_at">
                on {{ formatDateTimeWib(leaveRequest.decided_at) }}
              </template>
            </p>
            <div v-if="leaveRequest.decision_note" class="pt-1">
              <p class="text-xs font-semibold text-gray-600 mb-1">Decision Note / Reason:</p>
              <p class="text-sm text-brand-dark bg-white rounded-[10px] p-3 border border-gray-200 whitespace-pre-line">
                {{ leaveRequest.decision_note }}
              </p>
            </div>
          </div>

          <!-- Inline Decision Step (Approve Note / Reject Reason) -->
          <div
            v-if="leaveRequest.status === 'pending' && leaveRequest.can_decide && actionStep === 'confirm-approve'"
            class="border border-emerald-200 bg-emerald-50/50 rounded-[14px] p-4 space-y-3"
          >
            <h4 class="text-sm font-bold text-emerald-900">Confirm Approval</h4>
            <div>
              <label class="block text-xs font-semibold text-gray-700 mb-1">
                Optional Note
              </label>
              <textarea
                v-model="approveNote"
                rows="2"
                maxlength="500"
                placeholder="Add an optional note for the employee..."
                class="w-full px-3 py-2 text-sm border border-[#DCDEDD] rounded-[10px] bg-white focus:border-[#0C51D9] focus:outline-none"
              />
            </div>
          </div>

          <div
            v-if="leaveRequest.status === 'pending' && leaveRequest.can_decide && actionStep === 'confirm-reject'"
            class="border border-red-200 bg-red-50/50 rounded-[14px] p-4 space-y-3"
          >
            <h4 class="text-sm font-bold text-red-900">Confirm Rejection</h4>
            <div>
              <label class="block text-xs font-semibold text-gray-700 mb-1">
                Rejection Reason * <span class="font-normal text-gray-500">(min. 5 characters)</span>
              </label>
              <textarea
                v-model="rejectReason"
                rows="3"
                maxlength="500"
                placeholder="Explain why this leave request is rejected..."
                class="w-full px-3 py-2 text-sm border border-[#DCDEDD] rounded-[10px] bg-white focus:border-red-500 focus:outline-none"
              />
              <p v-if="rejectError" class="text-xs text-red-600 font-medium mt-1">
                {{ rejectError }}
              </p>
            </div>
          </div>

          <!-- Read-only notice -->
          <div
            v-if="leaveRequest.status === 'pending' && !leaveRequest.can_decide"
            class="text-xs text-gray-500 bg-gray-50 border border-gray-200 rounded-[10px] px-3.5 py-2.5"
          >
            Read-only view: you do not have permission to approve or reject this request.
          </div>
        </div>

        <!-- Footer -->
        <div class="px-6 py-4 border-t border-gray-200 bg-gray-50/50 flex flex-wrap items-center justify-end gap-2.5">
          <template v-if="leaveRequest.status === 'pending' && leaveRequest.can_decide">
            <template v-if="actionStep === 'view'">
              <button
                type="button"
                @click="emit('close')"
                class="px-4 py-2 rounded-[10px] border border-[#DCDEDD] bg-white text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                @click="actionStep = 'confirm-reject'"
                class="px-4 py-2 rounded-[10px] border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <X class="w-4 h-4" />
                Reject
              </button>
              <button
                type="button"
                @click="actionStep = 'confirm-approve'"
                class="px-4 py-2 rounded-[10px] bg-green-600 hover:bg-green-700 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check class="w-4 h-4" />
                Approve
              </button>
            </template>

            <template v-else-if="actionStep === 'confirm-approve'">
              <button
                type="button"
                @click="actionStep = 'view'"
                :disabled="processing"
                class="px-4 py-2 rounded-[10px] border border-[#DCDEDD] bg-white text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer disabled:opacity-50"
              >
                Back
              </button>
              <button
                type="button"
                @click="handleApproveSubmit"
                :disabled="processing"
                class="px-4 py-2 rounded-[10px] bg-green-600 hover:bg-green-700 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Check class="w-4 h-4" />
                {{ processing ? "Approving..." : "Confirm Approve" }}
              </button>
            </template>

            <template v-else-if="actionStep === 'confirm-reject'">
              <button
                type="button"
                @click="actionStep = 'view'"
                :disabled="processing"
                class="px-4 py-2 rounded-[10px] border border-[#DCDEDD] bg-white text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer disabled:opacity-50"
              >
                Back
              </button>
              <button
                type="button"
                @click="handleRejectSubmit"
                :disabled="processing"
                class="px-4 py-2 rounded-[10px] bg-red-600 hover:bg-red-700 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <X class="w-4 h-4" />
                {{ processing ? "Rejecting..." : "Confirm Reject" }}
              </button>
            </template>
          </template>

          <button
            v-else
            type="button"
            @click="emit('close')"
            class="px-4 py-2 rounded-[10px] border border-[#DCDEDD] bg-white text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

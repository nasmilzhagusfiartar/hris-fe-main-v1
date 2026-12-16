<script setup>
import { computed } from "vue";
import { Check, X } from "lucide-vue-next";
import { getLeaveTypeBadgeClass } from "@/utils/styleHelpers";
import { formatDateShort } from "@/utils/dateUtils";
import { formatLeaveType } from "@/utils/attendanceUtils";

const props = defineProps({
  open: {
    type: Boolean,
    default: false,
  },
  mode: {
    type: String,
    default: "approve", // 'approve' | 'reject'
  },
  leaveRequest: {
    type: Object,
    default: null,
  },
  processing: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(["close", "confirm"]);

const isApprove = computed(() => props.mode === "approve");
const leaveType = computed(
  () => props.leaveRequest?.leave_type || props.leaveRequest?.type || ""
);
const totalDays = computed(
  () => props.leaveRequest?.total_days ?? props.leaveRequest?.days ?? 0
);
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open && leaveRequest"
      class="fixed inset-0 bg-black/50 backdrop-blur-[1px] flex items-center justify-center z-50 p-4"
      @click.self="!processing && emit('close')"
    >
      <div class="bg-white rounded-[20px] p-5 sm:p-8 max-w-md w-full mx-auto max-h-[90vh] overflow-y-auto border border-[#DCDEDD] shadow-xl">
        <div class="flex items-center gap-4 mb-6">
          <div
            class="w-12 h-12 rounded-full flex items-center justify-center shrink-0"
            :class="isApprove ? 'bg-green-100' : 'bg-red-100'"
          >
            <Check v-if="isApprove" class="w-6 h-6 text-green-600" />
            <X v-else class="w-6 h-6 text-red-600" />
          </div>
          <div>
            <h3 class="text-brand-dark text-xl font-bold">
              {{ isApprove ? "Approve Leave Request" : "Reject Leave Request" }}
            </h3>
            <p class="text-brand-light text-sm">
              {{
                isApprove
                  ? "Confirm approval for this leave request"
                  : "Confirm rejection for this leave request"
              }}
            </p>
          </div>
        </div>

        <div class="mb-6 space-y-3">
          <div class="border border-[#DCDEDD] rounded-[12px] p-4 space-y-2">
            <p class="text-brand-dark text-sm font-semibold">
              {{ leaveRequest.employee?.user?.name || "Unknown Employee" }}
            </p>
            <div class="flex items-center gap-2 flex-wrap">
              <span
                class="px-2 py-0.5 rounded-md text-xs font-semibold"
                :class="getLeaveTypeBadgeClass(leaveType)"
              >
                {{ formatLeaveType(leaveType) }}
              </span>
              <span
                v-if="leaveRequest.employee?.job_information?.store?.name"
                class="text-xs text-gray-500"
              >
                &middot; {{ leaveRequest.employee.job_information.store.name }}
              </span>
            </div>
            <p class="text-brand-dark text-sm">
              {{ formatDateShort(leaveRequest.start_date) }} –
              {{ formatDateShort(leaveRequest.end_date) }}
              ({{ totalDays }} {{ totalDays === 1 ? "day" : "days" }})
            </p>
            <p v-if="leaveRequest.reason" class="text-brand-light text-sm">
              {{ leaveRequest.reason }}
            </p>

            <div
              v-if="isApprove && leaveRequest.employee_leave_balance"
              class="mt-3 pt-2.5 border-t border-gray-100 text-xs text-gray-600 flex items-center justify-between gap-2"
            >
              <span class="font-medium">Annual Leave Balance:</span>
              <span
                v-if="leaveRequest.employee_leave_balance.eligible"
                class="font-bold text-brand-dark"
              >
                {{ leaveRequest.employee_leave_balance.remaining }} /
                {{ leaveRequest.employee_leave_balance.entitled }} days remaining
              </span>
              <span v-else class="font-semibold text-amber-700">
                0 days ({{ leaveRequest.employee_leave_balance.eligible_from_label }})
              </span>
            </div>
          </div>
        </div>

        <div class="flex gap-3">
          <button
            type="button"
            @click="emit('close')"
            :disabled="processing"
            class="flex-1 px-4 py-3 border border-[#DCDEDD] rounded-[12px] text-brand-dark text-sm font-semibold hover:border-[#0C51D9] transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            @click="emit('confirm')"
            :disabled="processing"
            class="flex-1 px-4 py-3 text-white rounded-[12px] text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            :class="
              isApprove
                ? 'bg-green-600 hover:bg-green-700'
                : 'bg-red-600 hover:bg-red-700'
            "
          >
            {{
              processing
                ? isApprove
                  ? "Approving..."
                  : "Rejecting..."
                : isApprove
                ? "Approve"
                : "Reject"
            }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

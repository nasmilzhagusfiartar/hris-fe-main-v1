<script setup>
import { computed } from "vue";
import { CalendarCheck, CalendarDays, Clock, Clock3 } from "lucide-vue-next";

const props = defineProps({
  statistics: {
    type: Object,
    required: true,
  },
  pendingRequestsCount: {
    type: Number,
    default: 0,
  },
});

const hasAverageHours = computed(
  () =>
    props.statistics?.average_hours !== null &&
    props.statistics?.average_hours !== undefined
);

const leaveBalanceDisplay = computed(() =>
  props.statistics?.leave_balance !== null &&
  props.statistics?.leave_balance !== undefined
    ? props.statistics.leave_balance
    : "—"
);
</script>

<template>
  <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
    <!-- Current 16–15 Period Attendance -->
    <div
      class="bg-white border border-[#DCDEDD] rounded-[16px] sm:rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-3.5 sm:p-5"
    >
      <div class="flex items-start sm:items-center justify-between gap-2">
        <div class="min-w-0">
          <p class="text-brand-dark text-xs sm:text-sm font-medium truncate">
            Present (16–15)
          </p>
          <p class="text-brand-dark text-xl sm:text-2xl font-extrabold leading-tight my-1">
            {{ statistics.present_days ?? 0 }}
            <span class="text-sm font-semibold text-brand-light">
              {{ (statistics.present_days ?? 0) === 1 ? "day" : "days" }}
            </span>
          </p>
          <p class="text-success text-[11px] sm:text-xs font-medium truncate" :title="statistics.period_label">
            {{ statistics.period_label || "Current 16–15 period" }}
          </p>
        </div>
        <div
          class="w-9 h-9 sm:w-12 sm:h-12 bg-green-50 rounded-[10px] sm:rounded-[12px] flex items-center justify-center shrink-0"
        >
          <CalendarCheck class="w-4 h-4 sm:w-6 sm:h-6 text-green-600" />
        </div>
      </div>
    </div>

    <!-- Leave Balance -->
    <div
      class="bg-white border border-[#DCDEDD] rounded-[16px] sm:rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-3.5 sm:p-5"
    >
      <div class="flex items-start sm:items-center justify-between gap-2">
        <div class="min-w-0">
          <p class="text-brand-dark text-xs sm:text-sm font-medium truncate">
            Leave Balance
          </p>
          <p class="text-brand-dark text-xl sm:text-2xl font-extrabold leading-tight my-1">
            {{ leaveBalanceDisplay }}
          </p>
          <p class="text-brand-light text-[11px] sm:text-xs font-medium">
            {{
              statistics.leave_eligible === false && statistics.leave_eligible_from_label
                ? statistics.leave_eligible_from_label
                : "Remaining"
            }}
          </p>
          <p
            v-if="statistics.leave_pending > 0"
            class="text-warning text-[11px] font-semibold mt-0.5"
          >
            Pending: {{ statistics.leave_pending }} {{ statistics.leave_pending === 1 ? "day" : "days" }}
          </p>
        </div>
        <div
          class="w-9 h-9 sm:w-12 sm:h-12 bg-blue-50 rounded-[10px] sm:rounded-[12px] flex items-center justify-center shrink-0"
        >
          <CalendarDays class="w-4 h-4 sm:w-6 sm:h-6 text-blue-600" />
        </div>
      </div>
    </div>

    <!-- Pending Requests -->
    <div
      class="bg-white border border-[#DCDEDD] rounded-[16px] sm:rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-3.5 sm:p-5"
    >
      <div class="flex items-start sm:items-center justify-between gap-2">
        <div class="min-w-0">
          <p class="text-brand-dark text-xs sm:text-sm font-medium truncate">
            Pending Requests
          </p>
          <p class="text-brand-dark text-xl sm:text-2xl font-extrabold leading-tight my-1">
            {{ pendingRequestsCount }}
          </p>
          <p class="text-warning text-[11px] sm:text-xs font-medium">
            Awaiting approval
          </p>
        </div>
        <div
          class="w-9 h-9 sm:w-12 sm:h-12 bg-orange-50 rounded-[10px] sm:rounded-[12px] flex items-center justify-center shrink-0"
        >
          <Clock class="w-4 h-4 sm:w-6 sm:h-6 text-orange-600" />
        </div>
      </div>
    </div>

    <!-- Average Hours -->
    <div
      class="bg-white border border-[#DCDEDD] rounded-[16px] sm:rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-3.5 sm:p-5"
    >
      <div class="flex items-start sm:items-center justify-between gap-2">
        <div class="min-w-0">
          <p class="text-brand-dark text-xs sm:text-sm font-medium truncate">
            Average Hours
          </p>
          <p class="text-brand-dark text-xl sm:text-2xl font-extrabold leading-tight my-1">
            {{ hasAverageHours ? `${statistics.average_hours}h` : "—" }}
          </p>
          <p
            :class="hasAverageHours ? 'text-success' : 'text-brand-light'"
            class="text-[11px] sm:text-xs font-medium"
          >
            {{ hasAverageHours ? "Daily average" : "No data yet" }}
          </p>
        </div>
        <div
          class="w-9 h-9 sm:w-12 sm:h-12 bg-purple-50 rounded-[10px] sm:rounded-[12px] flex items-center justify-center shrink-0"
        >
          <Clock3 class="w-4 h-4 sm:w-6 sm:h-6 text-purple-600" />
        </div>
      </div>
    </div>
  </div>
</template>

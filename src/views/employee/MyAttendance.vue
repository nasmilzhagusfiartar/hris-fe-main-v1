<script setup>
import { ref, onMounted, computed, watch } from "vue";
import { debounce } from "lodash";
import { axiosInstance } from "@/plugins/axios";
import { useRoute } from "vue-router";
import {
  CalendarCheck,
  CalendarDays,
  Clock,
  Clock3,
  Download,
  Plus,
  User,
  CalendarPlus,
  Eye,
  CalendarX,
  Camera,
} from "lucide-vue-next";
import { useAttendanceStore } from "@/stores/attendance";
import { useLeaveRequestStore } from "@/stores/leaveRequest";
import { useOptionStore } from "@/stores/option";
import { useAuthStore } from "@/stores/auth";
import { useToastStore } from "@/stores/toast";
import { can } from "@/helpers/permissionHelper";
import { storeToRefs } from "pinia";

const authStore = useAuthStore();
const toast = useToastStore();
const canCreateLeave = computed(() => can("leave-request-create"));

// Utils
import {
  formatDateShort,
  formatDateLong,
  formatRequestDate,
  formatRequestDateLong,
  getDayName,
  formatTime,
  calculateWorkingHours,
  calculateWorkingDays,
} from "@/utils/dateUtils";
import { getStatusConfig, formatLeaveType } from "@/utils/attendanceUtils";
import AttendanceStatsCards from "@/components/employee/attendance/AttendanceStatsCards.vue";
import LeaveRequestSuccessModal from "@/components/employee/attendance/LeaveRequestSuccessModal.vue";
import EmptyState from "@/components/common/EmptyState.vue";
import AttendanceDetailModal from "@/components/common/AttendanceDetailModal.vue";

const selectedAttendanceDetail = ref(null);
const openAttendanceDetail = (record) => {
  selectedAttendanceDetail.value = record;
};
const closeAttendanceDetail = () => {
  selectedAttendanceDetail.value = null;
};

const attendanceStore = useAttendanceStore();
const { loading: attendanceLoading, error: attendanceError, attendances, statistics } = storeToRefs(attendanceStore);
const { fetchAttendances, fetchStatistics } = attendanceStore;

const leaveRequestStore = useLeaveRequestStore();
const { loading: leaveLoading, error: leaveError, myLeaveRequests } = storeToRefs(leaveRequestStore);
const { fetchMyLeaveRequests, createLeaveRequest } = leaveRequestStore;

const optionStore = useOptionStore();
const { leaveTypes } = storeToRefs(optionStore);
const { fetchLeaveTypes } = optionStore;

// State
const showLeaveRequestModal = ref(false);
const showLeaveDetailsModal = ref(false);
const showSuccessModal = ref(false);
const selectedLeaveRequest = ref(null);
const submittedLeaveData = ref(null);
const leaveForm = ref({
  leave_type: "",
  start_date: "",
  end_date: "",
  reason: "",
  emergency_contact: "",
});

// Computed
const recentAttendances = computed(() => {
  return attendances.value.slice(0, 7);
});

const totalDaysCalculated = ref(0);
const calculatingDays = ref(false);
let calcSeq = 0;

const fetchCalculatedDays = debounce(async () => {
  const start = leaveForm.value.start_date;
  const end = leaveForm.value.end_date;
  if (!start || !end || new Date(end) < new Date(start)) {
    totalDaysCalculated.value = 0;
    return;
  }
  const seq = ++calcSeq;
  calculatingDays.value = true;
  try {
    const res = await axiosInstance.get("leave-requests/calculate-days", {
      params: { start_date: start, end_date: end },
    });
    if (seq !== calcSeq) return;
    totalDaysCalculated.value = Number(res.data?.data?.total_days ?? 0);
  } catch {
    if (seq !== calcSeq) return;
    totalDaysCalculated.value = calculateWorkingDays(start, end);
  } finally {
    if (seq === calcSeq) {
      calculatingDays.value = false;
    }
  }
}, 250);

watch(
  () => [leaveForm.value.start_date, leaveForm.value.end_date, showLeaveRequestModal.value],
  ([start, end, isOpen]) => {
    if (isOpen && start && end) {
      fetchCalculatedDays();
    } else {
      totalDaysCalculated.value = 0;
    }
  }
);

const pendingRequestsCount = computed(() => {
  return myLeaveRequests.value.filter((r) => r.status === "pending").length;
});

const openLeaveRequestModal = () => {
  showLeaveRequestModal.value = true;
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  leaveForm.value.start_date = tomorrow.toISOString().split("T")[0];
  leaveForm.value.end_date = tomorrow.toISOString().split("T")[0];
};

const closeLeaveRequestModal = () => {
  showLeaveRequestModal.value = false;
  leaveForm.value = {
    leave_type: "",
    start_date: "",
    end_date: "",
    reason: "",
    emergency_contact: "",
  };
};

const submitLeaveRequest = async () => {
  const startDate = new Date(leaveForm.value.start_date);
  const endDate = new Date(leaveForm.value.end_date);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (startDate <= today) {
    toast.warning("Start date must be at least tomorrow.");
    return;
  }

  if (endDate < startDate) {
    toast.warning("End date must be after start date.");
    return;
  }

  const totalDays = totalDaysCalculated.value;

  try {
    const created = await createLeaveRequest({
      ...leaveForm.value,
      total_days: totalDays,
    });

    submittedLeaveData.value = {
      leave_type: leaveForm.value.leave_type,
      start_date: leaveForm.value.start_date,
      end_date: leaveForm.value.end_date,
      total_days: Number(created?.total_days ?? totalDays),
    };
    showSuccessModal.value = true;

    closeLeaveRequestModal();
    await Promise.all([fetchMyLeaveRequests(), fetchStatistics()]);
  } catch (error) {
    const respErrors = error?.response?.data?.errors;
    const firstFieldError =
      respErrors && typeof respErrors === "object"
        ? Object.values(respErrors).flat()[0]
        : null;
    toast.error(
      firstFieldError ||
        error?.response?.data?.message ||
        "Failed to submit leave request. Please try again."
    );
  }
};

const closeSuccessModal = () => {
  showSuccessModal.value = false;
  submittedLeaveData.value = null;
};

const openLeaveDetailsModal = (requestId) => {
  const request = myLeaveRequests.value.find((r) => r.id === requestId);
  if (!request) return;
  selectedLeaveRequest.value = request;
  showLeaveDetailsModal.value = true;
};

const closeLeaveDetailsModal = () => {
  showLeaveDetailsModal.value = false;
  selectedLeaveRequest.value = null;
};

const updateEndDateMin = () => {
  if (leaveForm.value.start_date && leaveForm.value.end_date) {
    if (new Date(leaveForm.value.end_date) < new Date(leaveForm.value.start_date)) {
      leaveForm.value.end_date = leaveForm.value.start_date;
    }
  }
};

const route = useRoute();

// Lifecycle
onMounted(async () => {
  if (route.query.action === "request-leave" && canCreateLeave.value) {
    openLeaveRequestModal();
  }
  const tasks = [];
  if (can("attendance-my-attendances")) {
    tasks.push(fetchAttendances(), fetchStatistics());
  }
  if (can("leave-request-my-requests")) {
    tasks.push(fetchMyLeaveRequests(), fetchLeaveTypes());
  }
  await Promise.all(tasks);
});
</script>

<template>
  <div class="space-y-6">
    <!-- Banner Section -->
    <div
      class="relative rounded-[20px] overflow-hidden sm:min-h-[180px] bg-gradient-to-r from-[#0C1C3C] via-[#13326B] to-[#0C51D9]"
    >
      <!-- Subtle Overlay -->
      <div class="absolute inset-0 bg-black/15"></div>

      <!-- Banner Content (responsive: button stacks full-width below text on <640px) -->
      <div class="relative z-10 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 sm:gap-6">
        <div class="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
          <div
            class="w-12 h-12 sm:w-16 sm:h-16 bg-white/20 backdrop-blur-sm rounded-[14px] sm:rounded-[16px] flex items-center justify-center shrink-0"
          >
            <CalendarCheck class="w-6 h-6 sm:w-8 sm:h-8 text-white" />
          </div>
          <div class="min-w-0">
            <h3 class="text-white text-xl sm:text-2xl font-bold leading-snug">
              Attendance Overview
            </h3>
            <p class="text-white/90 text-sm sm:text-base font-normal mt-1 leading-relaxed">
              Track your daily presence and manage leave requests efficiently
            </p>
          </div>
        </div>

        <div v-if="canCreateLeave" class="w-full sm:w-auto shrink-0">
          <button
            @click="openLeaveRequestModal"
            class="btn-primary w-full sm:w-auto justify-center rounded-[10px] border border-[#2151A0] hover:brightness-110 focus:ring-2 focus:ring-[#0C51D9] transition-all duration-300 blue-gradient blue-btn-shadow px-4 py-3 flex items-center gap-2 shadow-lg cursor-pointer"
          >
            <Plus class="w-4 h-4 text-white" />
            <span class="text-white text-sm font-semibold">Request Leave</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Stats Cards -->
    <AttendanceStatsCards
      :statistics="statistics"
      :pending-requests-count="pendingRequestsCount"
    />

    <!-- Content Grid -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <!-- Recent Attendance -->
      <div
        class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-6"
      >
        <div class="flex items-center justify-between mb-6">
          <div class="flex items-center gap-3">
            <div
              class="w-12 h-12 bg-green-50 rounded-[12px] flex items-center justify-center"
            >
              <CalendarCheck class="w-6 h-6 text-green-600" />
            </div>
            <div>
              <h3 class="text-brand-dark text-lg font-bold">
                Recent Attendance
              </h3>
              <p class="text-brand-light text-sm">Last 7 days</p>
            </div>
          </div>
        </div>

        <div v-if="loading" class="text-center py-8">
          <p class="text-brand-light">Loading...</p>
        </div>

        <div v-else class="space-y-3">
          <div
            v-for="record in recentAttendances"
            :key="record.id"
            class="border border-[#DCDEDD] rounded-[16px] hover:border-[#0C51D9] hover:border-2 hover:shadow-lg transition-all duration-300 p-4"
          >
            <div class="flex items-center justify-between mb-3">
              <div class="flex items-center gap-3">
                <div
                  class="w-12 h-12 bg-gradient-to-br from-primary-500 to-primary-600 rounded-[12px] flex items-center justify-center"
                >
                  <User class="w-5 h-5 text-white" />
                </div>
                <div>
                  <h4 class="text-brand-dark text-sm font-semibold">
                    {{ getDayName(record.date) }}
                  </h4>
                  <p class="text-brand-light text-sm">
                    {{ formatDateShort(record.date) }}
                  </p>
                </div>
              </div>
              <span
                :class="getStatusConfig(record.status).class"
                class="px-2 py-1 rounded-md text-sm font-semibold"
              >
                {{ getStatusConfig(record.status).text }}
              </span>
            </div>

            <div class="border-b border-[#DCDEDD] mb-3"></div>

            <div v-if="record.check_in" class="space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-brand-dark text-sm font-medium"
                  >Check-in</span
                >
                <span class="text-brand-dark text-sm font-semibold">{{
                  formatTime(record.check_in)
                }}</span>
              </div>
              <div v-if="record.check_out">
                <div class="flex items-center justify-between">
                  <span class="text-brand-dark text-sm font-medium"
                    >Check-out</span
                  >
                  <span class="text-brand-dark text-sm font-semibold">{{
                    formatTime(record.check_out)
                  }}</span>
                </div>
                <div class="flex items-center justify-between">
                  <span class="text-brand-dark text-sm font-medium"
                    >Total Hours</span
                  >
                  <span class="text-brand-dark text-sm font-semibold">{{
                    calculateWorkingHours(record.check_in, record.check_out)
                  }}</span>
                </div>
              </div>
              <div v-else class="flex items-center justify-between">
                <span class="text-brand-dark text-sm font-medium">Status</span>
                <span
                  class="text-green-600 text-sm font-semibold flex items-center gap-1"
                >
                  <div class="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  Currently Working
                </span>
              </div>
              <div class="pt-2">
                <button
                  type="button"
                  @click="openAttendanceDetail(record)"
                  class="w-full border border-[#DCDEDD] dark:border-slate-700 rounded-[8px] hover:border-[#0C51D9] hover:bg-gray-50 dark:hover:bg-slate-800 transition-all px-3 py-1.5 flex items-center justify-center gap-1.5 text-xs font-semibold text-brand-dark dark:text-slate-200 cursor-pointer"
                >
                  <Camera class="w-3.5 h-3.5 text-gray-500" />
                  <span>View Selfie &amp; Detail</span>
                </button>
              </div>
            </div>
            <div v-else class="flex items-center justify-center py-2">
              <span class="text-brand-light text-sm italic"
                >No attendance data</span
              >
            </div>
          </div>

          <EmptyState
            v-if="!attendanceLoading && attendanceError"
            :error="attendanceError"
            compact
            @retry="fetchAttendances()"
          />

          <EmptyState
            v-else-if="!attendanceLoading && recentAttendances.length === 0"
            :icon="CalendarCheck"
            title="No attendance records found"
            description="Your attendance history for this period will appear here."
            compact
          />
        </div>
      </div>

      <!-- Leave Requests -->
      <div
        class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-6"
      >
        <div class="flex items-center justify-between mb-6">
          <div class="flex items-center gap-3">
            <div
              class="w-12 h-12 bg-orange-50 rounded-[12px] flex items-center justify-center"
            >
              <CalendarX class="w-6 h-6 text-orange-600" />
            </div>
            <div>
              <h3 class="text-brand-dark text-lg font-bold">
                My Leave Requests
              </h3>
              <p class="text-brand-light text-sm">Recent requests</p>
            </div>
          </div>
        </div>

        <div v-if="leaveLoading" class="text-center py-8">
          <p class="text-brand-light">Loading...</p>
        </div>

        <div v-else class="space-y-4">
          <div
            v-for="request in myLeaveRequests"
            :key="request.id"
            class="border border-[#DCDEDD] rounded-[16px] hover:border-[#0C51D9] hover:border-2 hover:shadow-lg transition-all duration-300 p-4"
          >
            <div class="flex items-center justify-between mb-3">
              <div class="flex items-center gap-3">
                <div
                  class="w-12 h-12 bg-gradient-to-br from-primary-500 to-primary-600 rounded-[12px] flex items-center justify-center"
                >
                  <CalendarPlus class="w-5 h-5 text-white" />
                </div>
                <div>
                  <h4 class="text-brand-dark text-sm font-semibold">
                    {{ formatLeaveType(request.leave_type) }}
                  </h4>
                  <p class="text-brand-light text-sm">
                    {{ request.total_days }} {{ request.total_days === 1 ? "day" : "days" }}
                  </p>
                </div>
              </div>
              <span
                :class="getStatusConfig(request.status).class"
                class="px-2 py-1 rounded-md text-sm font-semibold"
              >
                {{ getStatusConfig(request.status).text }}
              </span>
            </div>

            <div class="border-b border-[#DCDEDD] mb-3"></div>

            <div class="space-y-2 mb-3">
              <div class="flex items-center justify-between">
                <span class="text-brand-dark text-sm font-medium"
                  >Start Date</span
                >
                <span class="text-brand-dark text-sm font-semibold">{{
                  formatDateShort(request.start_date)
                }}</span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-brand-dark text-sm font-medium"
                  >End Date</span
                >
                <span class="text-brand-dark text-sm font-semibold">{{
                  formatDateShort(request.end_date)
                }}</span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-brand-dark text-sm font-medium"
                  >Requested</span
                >
                <span class="text-brand-light text-sm">{{
                  formatRequestDate(request.created_at)
                }}</span>
              </div>
              <div
                v-if="request.decision_note"
                class="mt-2 p-2.5 rounded-[10px] text-xs"
                :class="
                  request.status === 'rejected'
                    ? 'bg-red-50 border border-red-200 text-red-800'
                    : 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                "
              >
                <span class="font-semibold">
                  {{ request.status === "rejected" ? "Rejection Reason:" : "Approver Note:" }}
                </span>
                {{ request.decision_note }}
              </div>
            </div>

            <button
              @click="openLeaveDetailsModal(request.id)"
              class="w-full border border-[#DCDEDD] rounded-[8px] hover:border-[#0C51D9] hover:border-2 hover:bg-gray-50 transition-all duration-300 px-3 py-2 flex items-center justify-center gap-2"
            >
              <Eye class="w-4 h-4 text-gray-600" />
              <span class="text-brand-dark text-sm font-semibold"
                >View Details</span
              >
            </button>
          </div>

          <EmptyState
            v-if="!leaveLoading && leaveError"
            :error="leaveError"
            compact
            @retry="fetchMyLeaveRequests()"
          />

          <EmptyState
            v-else-if="!leaveLoading && myLeaveRequests.length === 0"
            :icon="CalendarX"
            title="No leave requests found"
            description="You have not submitted any leave requests yet."
            compact
          />
        </div>
      </div>
    </div>

    <!-- Attendance Selfie & Detail Modal -->
    <AttendanceDetailModal
      :open="Boolean(selectedAttendanceDetail)"
      :attendance="selectedAttendanceDetail"
      @close="closeAttendanceDetail"
    />

    <!-- Leave Request Modal -->
    <Teleport to="body">
      <div
        v-if="showLeaveRequestModal"
        class="fixed inset-0 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4"
        @click.self="closeLeaveRequestModal"
      >
        <div
          class="bg-white rounded-[20px] border border-[#DCDEDD] w-full max-w-3xl max-h-[90vh] overflow-y-auto"
        >
          <!-- Modal Header -->
          <div class="p-6 border-b border-[#DCDEDD]">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-3">
                <div
                  class="w-12 h-12 bg-blue-50 rounded-[12px] flex items-center justify-center"
                >
                  <CalendarPlus class="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <h3 class="text-brand-dark text-xl font-bold">
                    Request New Leave
                  </h3>
                  <p class="text-brand-light text-sm font-normal">
                    Submit a leave request for approval
                  </p>
                </div>
              </div>
              <button
                type="button"
                @click="closeLeaveRequestModal"
                class="w-10 h-10 rounded-full border border-[#DCDEDD] flex items-center justify-center hover:border-[#0C51D9] hover:border-2 transition-all duration-200"
              >
                <span class="text-gray-600 text-xl">×</span>
              </button>
            </div>
          </div>

          <!-- Modal Content -->
          <div class="p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
            <form @submit.prevent="submitLeaveRequest" class="space-y-6">
              <!-- Leave Information Section -->
              <div
                class="bg-white border border-[#DCDEDD] rounded-[20px] p-6"
              >
                <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <!-- Leave Type -->
                  <div class="md:col-span-2">
                    <label
                      class="block text-brand-dark text-base font-semibold mb-1"
                      >Leave Type *</label
                    >
                    <select
                      v-model="leaveForm.leave_type"
                      required
                      class="w-full px-4 py-3 border border-[#DCDEDD] rounded-[16px] hover:border-[#0C51D9] hover:border-2 focus:border-[#0C51D9] focus:border-2 focus:bg-white transition-all duration-300 font-semibold"
                    >
                      <option value="">Select leave type</option>
                      <option
                        v-for="type in leaveTypes"
                        :key="type.value"
                        :value="type.value"
                      >
                        {{ type.label }}
                      </option>
                    </select>
                  </div>

                  <!-- Start Date -->
                  <div>
                    <label
                      class="block text-brand-dark text-base font-semibold mb-1"
                      >Start Date *</label
                    >
                    <input
                      type="date"
                      v-model="leaveForm.start_date"
                      @change="updateEndDateMin"
                      required
                      class="w-full px-4 py-3 border border-[#DCDEDD] rounded-[16px] hover:border-[#0C51D9] hover:border-2 focus:border-[#0C51D9] focus:border-2 focus:bg-white transition-all duration-300 font-semibold"
                    />
                  </div>

                  <!-- End Date -->
                  <div>
                    <label
                      class="block text-brand-dark text-base font-semibold mb-1"
                      >End Date *</label
                    >
                    <input
                      type="date"
                      v-model="leaveForm.end_date"
                      :min="leaveForm.start_date"
                      required
                      class="w-full px-4 py-3 border border-[#DCDEDD] rounded-[16px] hover:border-[#0C51D9] hover:border-2 focus:border-[#0C51D9] focus:border-2 focus:bg-white transition-all duration-300 font-semibold"
                    />
                  </div>

                  <!-- Total Days -->
                  <div class="md:col-span-2">
                    <label
                      class="block text-brand-dark text-base font-semibold mb-1"
                      >Total Days</label
                    >
                    <div
                      class="p-4 bg-gray-50 rounded-[12px] border border-[#DCDEDD]"
                    >
                      <div class="flex items-center gap-3">
                        <div
                          class="w-10 h-10 bg-blue-50 rounded-[12px] flex items-center justify-center"
                        >
                          <Clock class="w-5 h-5 text-blue-600" />
                        </div>
                        <div>
                          <p class="text-brand-dark text-lg font-bold">
                            {{ totalDaysCalculated }}
                            {{ totalDaysCalculated === 1 ? "day" : "days" }}
                          </p>
                          <p class="text-brand-light text-sm">
                            Excluding weekends
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Reason Section -->
              <div
                class="bg-white border border-[#DCDEDD] rounded-[20px] p-6"
              >
                <div class="space-y-4">
                  <!-- Reason -->
                  <div>
                    <label
                      class="block text-brand-dark text-base font-semibold mb-1"
                      >Reason for Leave *</label
                    >
                    <textarea
                      v-model="leaveForm.reason"
                      required
                      rows="4"
                      class="w-full px-4 py-3 border border-[#DCDEDD] rounded-[16px] hover:border-[#0C51D9] hover:border-2 focus:border-[#0C51D9] focus:border-2 focus:bg-white transition-all duration-300 font-semibold resize-none"
                      placeholder="Please provide a detailed reason for your leave request..."
                    ></textarea>
                  </div>

                  <!-- Emergency Contact -->
                  <div>
                    <label
                      class="block text-brand-dark text-base font-semibold mb-1"
                      >Emergency Contact (Optional)</label
                    >
                    <input
                      type="tel"
                      v-model="leaveForm.emergency_contact"
                      class="w-full px-4 py-3 border border-[#DCDEDD] rounded-[16px] hover:border-[#0C51D9] hover:border-2 focus:border-[#0C51D9] focus:border-2 focus:bg-white transition-all duration-300 font-semibold"
                      placeholder="Phone number for emergency contact"
                    />
                  </div>
                </div>
              </div>

              <!-- Form Actions -->
              <div class="flex items-center gap-4">
                <button
                  type="button"
                  @click="closeLeaveRequestModal"
                  class="border border-[#DCDEDD] rounded-[8px] hover:border-[#0C51D9] hover:border-2 hover:bg-gray-50 transition-all duration-300 px-6 py-3 flex items-center gap-2"
                >
                  <span class="text-brand-dark text-base font-semibold"
                    >Cancel</span
                  >
                </button>
                <button
                  type="submit"
                  class="btn-primary rounded-[8px] border border-[#2151A0] hover:brightness-110 focus:ring-2 focus:ring-[#0C51D9] transition-all duration-300 blue-gradient blue-btn-shadow px-6 py-3 flex items-center gap-2"
                >
                  <span class="text-brand-white text-base font-semibold"
                    >Submit Request</span
                  >
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Leave Details Modal -->
    <Teleport to="body">
      <div
        v-if="showLeaveDetailsModal && selectedLeaveRequest"
        class="fixed inset-0 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4"
        @click.self="closeLeaveDetailsModal"
      >
        <div
          class="bg-white rounded-[20px] border border-[#DCDEDD] w-full max-w-2xl max-h-[90vh] overflow-y-auto"
        >
          <!-- Modal Header -->
          <div class="p-6 border-b border-[#DCDEDD]">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-3">
                <div
                  class="w-12 h-12 bg-blue-50 rounded-[12px] flex items-center justify-center"
                >
                  <CalendarCheck class="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <h3 class="text-brand-dark text-xl font-bold">
                    Leave Request Details
                  </h3>
                  <p class="text-brand-light text-sm font-normal">
                    Complete information about this leave request
                  </p>
                </div>
              </div>
              <button
                type="button"
                @click="closeLeaveDetailsModal"
                class="w-10 h-10 rounded-full border border-[#DCDEDD] flex items-center justify-center hover:border-[#0C51D9] hover:border-2 transition-all duration-200"
              >
                <span class="text-gray-600 text-xl">×</span>
              </button>
            </div>
          </div>

          <!-- Modal Content -->
          <div class="p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
            <div class="space-y-6">
              <!-- Leave Information Section -->
              <div
                class="bg-white border border-[#DCDEDD] rounded-[20px] p-6"
              >
                <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <!-- Leave Type -->
                  <div>
                    <label
                      class="block text-brand-dark text-base font-semibold mb-2"
                      >Leave Type</label
                    >
                    <div
                      class="p-3 bg-gray-50 rounded-[12px] border border-[#DCDEDD]"
                    >
                      <span class="text-brand-dark text-base font-medium">{{
                        formatLeaveType(selectedLeaveRequest.leave_type)
                      }}</span>
                    </div>
                  </div>

                  <!-- Status -->
                  <div>
                    <label
                      class="block text-brand-dark text-base font-semibold mb-2"
                      >Status</label
                    >
                    <div
                      class="p-3 bg-gray-50 rounded-[12px] border border-[#DCDEDD]"
                    >
                      <span
                        :class="
                          getStatusConfig(selectedLeaveRequest.status).class
                        "
                        class="text-base font-semibold"
                      >
                        {{
                          getStatusConfig(selectedLeaveRequest.status).text
                        }}
                      </span>
                    </div>
                  </div>

                  <!-- Start Date -->
                  <div>
                    <label
                      class="block text-brand-dark text-base font-semibold mb-2"
                      >Start Date</label
                    >
                    <div
                      class="p-3 bg-gray-50 rounded-[12px] border border-[#DCDEDD]"
                    >
                      <span class="text-brand-dark text-base font-medium">{{
                        formatDateLong(selectedLeaveRequest.start_date)
                      }}</span>
                    </div>
                  </div>

                  <!-- End Date -->
                  <div>
                    <label
                      class="block text-brand-dark text-base font-semibold mb-2"
                      >End Date</label
                    >
                    <div
                      class="p-3 bg-gray-50 rounded-[12px] border border-[#DCDEDD]"
                    >
                      <span class="text-brand-dark text-base font-medium">{{
                        formatDateLong(selectedLeaveRequest.end_date)
                      }}</span>
                    </div>
                  </div>

                  <!-- Total Days -->
                  <div class="md:col-span-2">
                    <label
                      class="block text-brand-dark text-base font-semibold mb-2"
                      >Total Duration</label
                    >
                    <div
                      class="p-4 bg-blue-50 rounded-[12px] border border-[#DCDEDD]"
                    >
                      <div class="flex items-center gap-3">
                        <div
                          class="w-10 h-10 bg-blue-100 rounded-[12px] flex items-center justify-center"
                        >
                          <Clock class="w-5 h-5 text-blue-600" />
                        </div>
                        <div>
                          <p class="text-brand-dark text-lg font-bold">
                            {{ selectedLeaveRequest.total_days }}
                            {{
                              selectedLeaveRequest.total_days === 1 ? "day" : "days"
                            }}
                          </p>
                          <p class="text-brand-light text-sm">
                            Working days (excluding weekends)
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Reason Section -->
              <div
                class="bg-white border border-[#DCDEDD] rounded-[20px] p-6"
              >
                <div class="space-y-4">
                  <!-- Reason -->
                  <div>
                    <label
                      class="block text-brand-dark text-base font-semibold mb-2"
                      >Reason for Leave</label
                    >
                    <div
                      class="p-4 bg-gray-50 rounded-[12px] border border-[#DCDEDD] min-h-[100px]"
                    >
                      <p class="text-brand-dark text-base leading-relaxed">
                        {{ selectedLeaveRequest.reason }}
                      </p>
                    </div>
                  </div>

                  <!-- Request Date -->
                  <div>
                    <label
                      class="block text-brand-dark text-base font-semibold mb-2"
                      >Request Submitted</label
                    >
                    <div
                      class="p-3 bg-gray-50 rounded-[12px] border border-[#DCDEDD]"
                    >
                      <span class="text-brand-dark text-base font-medium">{{
                        formatRequestDateLong(selectedLeaveRequest.created_at)
                      }}</span>
                    </div>
                  </div>

                  <!-- Decision Note / Rejection Reason -->
                  <div v-if="selectedLeaveRequest.decision_note">
                    <label
                      class="block text-brand-dark text-base font-semibold mb-2"
                    >
                      {{
                        selectedLeaveRequest.status === "rejected"
                          ? "Rejection Reason"
                          : "Decision Note"
                      }}
                    </label>
                    <div
                      class="p-4 rounded-[12px] border"
                      :class="
                        selectedLeaveRequest.status === 'rejected'
                          ? 'bg-red-50 border-red-200 text-red-900'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      "
                    >
                      <p class="text-sm leading-relaxed whitespace-pre-line">
                        {{ selectedLeaveRequest.decision_note }}
                      </p>
                      <p
                        v-if="selectedLeaveRequest.decided_by?.name"
                        class="text-xs opacity-75 mt-2"
                      >
                        By {{ selectedLeaveRequest.decided_by.name }}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Action Buttons -->
              <div class="flex items-center justify-end gap-4">
                <button
                  type="button"
                  @click="closeLeaveDetailsModal"
                  class="border border-[#DCDEDD] rounded-[8px] hover:border-[#0C51D9] hover:border-2 hover:bg-gray-50 transition-all duration-300 px-6 py-3 flex items-center gap-2"
                >
                  <span class="text-brand-dark text-base font-semibold"
                    >Close</span
                  >
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Success Modal -->
    <LeaveRequestSuccessModal
      :show="showSuccessModal"
      :leave-data="submittedLeaveData"
      @close="closeSuccessModal"
    />
  </div>
</template>

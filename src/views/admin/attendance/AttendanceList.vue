<script setup>
import { ref, onMounted } from "vue";
import {
  TrendingUp,
  CheckCircle,
  Star,
  XCircle,
  Clock,
  CalendarX,
  Laptop,
  Clock4,
  CalendarClock,
  Users,
  Check,
  X,
} from "lucide-vue-next";
import { useAttendanceStore } from "@/stores/attendance";
import { useLeaveRequestStore } from "@/stores/leaveRequest";
import {
  getLeaveTypeBadgeClass,
  getLeaveRequestStatusBadgeClass,
} from "@/utils/styleHelpers.js";
import {
  formatDateShort,
  formatTime as formatTimeUtil,
} from "@/utils/dateUtils.js";
import { capitalize } from "@/utils/formatUtils.js";
import { can, canOneOf } from "@/helpers/permissionHelper";
import { FEATURES } from "@/config/features";
import { getImageUrl, handleImageError } from "@/helpers/imageHelper";
import EmptyState from "@/components/common/EmptyState.vue";

const attendanceStore = useAttendanceStore();
const leaveRequestStore = useLeaveRequestStore();

const statistics = ref({
  present_today: 0,
  present_change: 0,
  absent_today: 0,
  absent_change: 0,
  incomplete_checkouts: 0,
  on_leave_today: 0,
  remote_today: 0,
  attendance_rate: 0,
  rate_change: 0,
  pending_requests: 0,
});
const leaveRequests = ref([]);
const todayAttendances = ref([]);
const loadingLeaveRequests = ref(false);
const loadingAttendances = ref(false);
const filterIncompleteOnly = ref(false);
const showAllLeaveRequests = ref(false);
const showAllAttendances = ref(false);

// Modal state
const showApproveModalState = ref(false);
const showRejectModalState = ref(false);
const selectedLeaveRequest = ref(null);
const processingAction = ref(false);

const loadStatistics = async () => {
  try {
    const data = await attendanceStore.fetchAdminStatistics();
    statistics.value = {
      present_today: data?.present_today || 0,
      present_change: data?.present_change || 0,
      absent_today: data?.absent_today || 0,
      absent_change: data?.absent_change || 0,
      incomplete_checkouts: data?.incomplete_checkouts || 0,
      on_leave_today: data?.on_leave_today || 0,
      remote_today: data?.remote_today || 0,
      attendance_rate: data?.attendance_rate || 0,
      rate_change: data?.rate_change || 0,
      pending_requests: data?.pending_requests || 0,
    };
  } catch (error) {
    console.error("Error loading statistics:", error);
    // Keep the default values from the initial ref
  }
};

const loadLeaveRequests = async () => {
  loadingLeaveRequests.value = true;
  try {
    const limit = showAllLeaveRequests.value ? 50 : 5;
    leaveRequests.value = await leaveRequestStore.fetchLatestLeaveRequests(limit);
  } catch (error) {
    console.error("Error loading leave requests:", error);
  } finally {
    loadingLeaveRequests.value = false;
  }
};

const toggleAllLeaveRequests = async () => {
  showAllLeaveRequests.value = !showAllLeaveRequests.value;
  await loadLeaveRequests();
};

const loadTodayAttendances = async () => {
  loadingAttendances.value = true;
  try {
    const limit = showAllAttendances.value ? 100 : 5;
    todayAttendances.value = filterIncompleteOnly.value
      ? await attendanceStore.fetchIncompleteCheckouts(showAllAttendances.value ? 100 : 20)
      : await attendanceStore.fetchTodayAttendances(limit);
  } catch (error) {
    console.error("Error loading attendances:", error);
  } finally {
    loadingAttendances.value = false;
  }
};

const toggleAllAttendances = async () => {
  showAllAttendances.value = !showAllAttendances.value;
  await loadTodayAttendances();
};

const toggleIncompleteFilter = async () => {
  filterIncompleteOnly.value = !filterIncompleteOnly.value;
  await loadTodayAttendances();
};

const formatDate = (date) => (date ? formatDateShort(date) : "N/A");
const formatTime = (time) => (time ? formatTimeUtil(time) : "N/A");

// Use shared helpers

const showApproveModal = (request) => {
  selectedLeaveRequest.value = request;
  showApproveModalState.value = true;
};

const showRejectModal = (request) => {
  selectedLeaveRequest.value = request;
  showRejectModalState.value = true;
};

const closeApproveModal = () => {
  showApproveModalState.value = false;
  selectedLeaveRequest.value = null;
};

const closeRejectModal = () => {
  showRejectModalState.value = false;
  selectedLeaveRequest.value = null;
};

const confirmApprove = async () => {
  if (!selectedLeaveRequest.value) return;

  processingAction.value = true;
  try {
    await leaveRequestStore.approveLeaveRequest(selectedLeaveRequest.value.id);

    // Refresh data
    await loadLeaveRequests();
    await loadStatistics();

    closeApproveModal();
  } catch (error) {
    console.error("Error approving leave request:", error);
  } finally {
    processingAction.value = false;
  }
};

const confirmReject = async () => {
  if (!selectedLeaveRequest.value) return;

  processingAction.value = true;
  try {
    await leaveRequestStore.rejectLeaveRequest(selectedLeaveRequest.value.id);

    // Refresh data
    await loadLeaveRequests();
    await loadStatistics();

    closeRejectModal();
  } catch (error) {
    console.error("Error rejecting leave request:", error);
  } finally {
    processingAction.value = false;
  }
};

onMounted(async () => {
  await Promise.all([
    loadStatistics(),
    loadLeaveRequests(),
    loadTodayAttendances(),
  ]);
});
</script>

<template>
  <div class="flex-1 flex flex-col overflow-hidden">
    <!-- Main Content Area -->
    <!-- Stats Cards Layout -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
      <!-- Total Present Today - Highlighted Card -->
      <div
        class="main-card col-span-2 lg:col-span-1 rounded-[20px] border border-[#0B1042] relative overflow-hidden p-5"
      >
        <div class="flex flex-col justify-center h-full relative z-10">
          <!-- Trending Badge -->
          <div class="flex items-center gap-2 mb-3">
            <div
              class="flex items-center gap-1 px-3 py-1 bg-white/20 rounded-full backdrop-blur-sm"
            >
              <TrendingUp class="w-3 h-3 text-white" />
              <span class="text-brand-white text-xs font-semibold"
                >{{ statistics.present_change >= 0 ? "+" : "" }}{{ statistics.present_change || 0 }} from yesterday</span
              >
            </div>
          </div>

          <div class="flex items-center justify-between mb-4">
            <div>
              <p class="text-brand-white-90 text-sm font-medium">
                Present Today
              </p>
              <p
                class="text-brand-white text-5xl font-extrabold leading-none my-4"
              >
                {{ statistics.present_today || 0 }}
              </p>
              <p class="text-brand-white-80 text-base font-normal">
                Active employees
              </p>
            </div>
            <div
              class="w-16 h-16 bg-white/20 rounded-[20px] flex items-center justify-center"
            >
              <CheckCircle class="w-8 h-8 text-white" />
            </div>
          </div>

          <!-- Additional Info -->
          <div class="flex items-center gap-3 mt-auto">
            <div class="flex items-center gap-1">
              <div
                class="w-2 h-2 bg-green-400 rounded-full animate-pulse"
              ></div>
              <span class="text-brand-white-70 text-xs font-normal"
                >Real-time</span
              >
            </div>
            <div class="flex items-center gap-1">
              <Star class="w-3 h-3 text-white opacity-70" />
              <span class="text-brand-white-70 text-xs font-normal"
                >High Attendance</span
              >
            </div>
          </div>
        </div>
      </div>

      <!-- Stacked Cards Column -->
      <div class="flex flex-col gap-4">
        <!-- Absent Today -->
        <div
          class="stats-card bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-4"
        >
          <div class="flex items-center justify-between">
            <div>
              <p class="text-brand-dark text-sm font-medium">Absent Today</p>
              <p
                class="text-brand-dark text-2xl font-extrabold leading-tight my-1"
              >
                {{ statistics.absent_today || 0 }}
              </p>
              <p class="text-danger text-xs font-medium">
                {{ statistics.absent_change >= 0 ? "+" : ""
                }}{{ statistics.absent_change || 0 }} from yesterday
              </p>
            </div>
            <div
              class="w-10 h-10 bg-red-50 rounded-[12px] flex items-center justify-center"
            >
              <XCircle class="w-5 h-5 text-red-600" />
            </div>
          </div>
        </div>

        <!-- Incomplete Check-out -->
        <button
          type="button"
          @click="toggleIncompleteFilter"
          :class="
            filterIncompleteOnly
              ? 'border-[#0C51D9] border-2 bg-blue-50/40'
              : 'border-[#DCDEDD] bg-white hover:border-[#0C51D9] hover:border-2'
          "
          class="stats-card text-left w-full border rounded-[20px] transition-all duration-300 p-4 cursor-pointer"
        >
          <div class="flex items-center justify-between">
            <div>
              <p class="text-brand-dark text-sm font-medium">Incomplete Check-out</p>
              <p
                class="text-brand-dark text-2xl font-extrabold leading-tight my-1"
              >
                {{ statistics.incomplete_checkouts || 0 }}
              </p>
              <p class="text-warning text-xs font-medium">
                {{ filterIncompleteOnly ? "Filter active (click to reset)" : "Missing clock-out this month" }}
              </p>
            </div>
            <div
              class="w-10 h-10 bg-orange-50 rounded-[12px] flex items-center justify-center shrink-0"
            >
              <Clock class="w-5 h-5 text-orange-600" />
            </div>
          </div>
        </button>
      </div>

      <!-- Stacked Cards Column 2 -->
      <div class="flex flex-col gap-4">
        <!-- On Leave -->
        <div
          class="stats-card bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-4"
        >
          <div class="flex items-center justify-between">
            <div>
              <p class="text-brand-dark text-sm font-medium">On Leave</p>
              <p
                class="text-brand-dark text-2xl font-extrabold leading-tight my-1"
              >
                {{ statistics.on_leave_today || 0 }}
              </p>
              <p class="text-brand-light text-xs font-medium">
                Approved requests
              </p>
            </div>
            <div
              class="w-10 h-10 bg-yellow-50 rounded-[12px] flex items-center justify-center"
            >
              <CalendarX class="w-5 h-5 text-yellow-600" />
            </div>
          </div>
        </div>

        <!-- Remote Workers -->
        <div
          class="stats-card bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-4"
        >
          <div class="flex items-center justify-between">
            <div>
              <p class="text-brand-dark text-sm font-medium">Remote Workers</p>
              <p
                class="text-brand-dark text-2xl font-extrabold leading-tight my-1"
              >
                {{ statistics.remote_today || 0 }}
              </p>
              <p class="text-brand-light text-xs font-medium">
                Working from home
              </p>
            </div>
            <div
              class="w-10 h-10 bg-purple-50 rounded-[12px] flex items-center justify-center"
            >
              <Laptop class="w-5 h-5 text-purple-600" />
            </div>
          </div>
        </div>
      </div>

      <!-- Stacked Cards Column 3 -->
      <div class="flex flex-col gap-4">
        <!-- Attendance Rate -->
        <div
          class="stats-card bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-4"
        >
          <div class="flex items-center justify-between">
            <div>
              <p class="text-brand-dark text-sm font-medium">Attendance Rate</p>
              <p
                class="text-brand-dark text-2xl font-extrabold leading-tight my-1"
              >
                {{ statistics.attendance_rate || 0 }}%
              </p>
              <p class="text-success text-xs font-medium">
                {{ statistics.rate_change >= 0 ? "+" : ""
                }}{{ statistics.rate_change || 0 }}% from last week
              </p>
            </div>
            <div
              class="w-10 h-10 bg-blue-50 rounded-[12px] flex items-center justify-center"
            >
              <TrendingUp class="w-5 h-5 text-blue-600" />
            </div>
          </div>
        </div>

        <!-- Pending Requests -->
        <div
          class="stats-card bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-4"
        >
          <div class="flex items-center justify-between">
            <div>
              <p class="text-brand-dark text-sm font-medium">
                Pending Requests
              </p>
              <p
                class="text-brand-dark text-2xl font-extrabold leading-tight my-1"
              >
                {{ statistics.pending_requests || 0 }}
              </p>
              <p class="text-warning text-xs font-medium">Awaiting approval</p>
            </div>
            <div
              class="w-10 h-10 bg-amber-50 rounded-[12px] flex items-center justify-center"
            >
              <Clock4 class="w-5 h-5 text-amber-600" />
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Pending Leave Requests Summary Banner -->
    <div
      v-if="canOneOf(['leave-request-list', 'leave-request-approve'])"
      class="bg-white border border-[#DCDEDD] rounded-[16px] px-5 py-4 flex flex-wrap items-center justify-between gap-3"
    >
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 bg-orange-50 rounded-[12px] flex items-center justify-center shrink-0">
          <CalendarClock class="w-5 h-5 text-orange-600" />
        </div>
        <div>
          <p class="text-brand-dark text-sm font-bold">
            {{ statistics.pending_requests || 0 }} pending leave {{ (statistics.pending_requests || 0) === 1 ? "request" : "requests" }}
          </p>
          <p class="text-brand-light text-xs">
            Review, filter, and approve employee leave applications
          </p>
        </div>
      </div>
      <RouterLink
        :to="{ name: 'admin.approvals', query: { tab: 'leave', status: 'pending' } }"
        class="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] border border-[#0C51D9] text-[#0C51D9] text-xs font-semibold hover:bg-blue-50 transition-colors"
      >
        View all &rarr;
      </RouterLink>
    </div>

    <!-- Content Grid -->
    <div class="grid grid-cols-1 gap-6">
      <!-- Today's Attendance -->
      <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6">
        <div class="flex items-center justify-between mb-6">
          <div class="flex items-center gap-3">
            <div
              class="w-12 h-12 bg-green-50 rounded-[12px] flex items-center justify-center"
            >
              <Users class="w-6 h-6 text-green-600" />
            </div>
            <div>
              <h3 class="text-brand-dark text-lg font-bold">
                Today's Attendance
              </h3>
              <p class="text-brand-light text-sm">Who's in the office today</p>
            </div>
          </div>
          <button
            type="button"
            @click="toggleAllAttendances"
            :disabled="loadingAttendances"
            class="btn-secondary text-brand-dark text-sm font-semibold border border-[#DCDEDD] rounded-[8px] hover:border-[#0C51D9] hover:border-2 hover:bg-gray-50 transition-all duration-300 px-3 py-2 cursor-pointer disabled:opacity-50"
          >
            {{ showAllAttendances ? "Show Less" : "View All" }}
          </button>
        </div>

        <div v-if="loadingAttendances" class="text-center py-12">
          <p class="text-gray-500 text-lg font-medium">Loading...</p>
        </div>
        <div v-else class="space-y-4">
          <div
            v-for="attendance in todayAttendances"
            :key="attendance.id"
            class="flex items-center gap-4 p-4 border border-[#DCDEDD] rounded-[12px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300"
          >
            <img
              :src="
                getImageUrl(
                  attendance.employee?.user?.profile_photo,
                  attendance.employee?.user?.name || 'Employee'
                )
              "
              :alt="attendance.employee?.user?.name"
              @error="
                handleImageError(
                  $event,
                  attendance.employee?.user?.name || 'Employee'
                )
              "
              class="w-12 h-12 rounded-full object-cover"
            />
            <div class="flex-1">
              <div class="flex items-center gap-2 mb-1">
                <h4 class="text-brand-dark text-sm font-semibold">
                  {{ attendance.employee?.user?.name }}
                </h4>
              </div>
              <p class="text-brand-light text-sm">
                {{ attendance.employee?.jobInformation?.job_title }}
              </p>
              <p v-if="FEATURES.teams" class="text-brand-light text-sm">
                Team
                {{ attendance.employee?.jobInformation?.team?.name || "N/A" }}
              </p>
            </div>
            <div class="flex items-center gap-3">
              <span
                class="px-2 py-1 bg-green-100 text-green-700 rounded-md text-xs font-semibold"
              >
                Present
              </span>
              <div class="text-right">
                <div
                  class="flex items-center gap-1 text-brand-dark text-sm font-medium"
                >
                  <Clock class="w-4 h-4 text-gray-500" />
                  {{ formatTime(attendance.check_in) }}
                </div>
                <p class="text-brand-light text-xs">Check-in time</p>
              </div>
            </div>
          </div>

          <!-- Empty State -->
          <EmptyState
            v-if="!loadingAttendances && todayAttendances.length === 0"
            :icon="Users"
            title="No attendance records yet"
            description="Attendance check-ins will appear here as employees clock in."
            compact
          />
        </div>
      </div>
    </div>
  </div>
</template>

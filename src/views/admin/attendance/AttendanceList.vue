<script setup>
import { ref, computed, onMounted } from "vue";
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
  Camera,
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
import AttendanceDetailModal from "@/components/common/AttendanceDetailModal.vue";

const attendanceStore = useAttendanceStore();
const leaveRequestStore = useLeaveRequestStore();

const statistics = ref({
  date: null,
  present_today: 0,
  on_leave_today: 0,
  not_clocked_out: 0,
  incomplete_checkouts: 0,
});
const leaveRequests = ref([]);
const todayAttendances = ref([]);
const loadingLeaveRequests = ref(false);
const loadingAttendances = ref(false);
const filterIncompleteOnly = ref(false);
const filterNotClockedOutOnly = ref(false);
const showAllLeaveRequests = ref(false);
const showAllAttendances = ref(false);

const displayedAttendances = computed(() => {
  if (!filterNotClockedOutOnly.value) return todayAttendances.value;
  return (todayAttendances.value || []).filter(
    (att) => att.check_in && !att.check_out
  );
});

const toggleNotClockedOutFilter = () => {
  filterNotClockedOutOnly.value = !filterNotClockedOutOnly.value;
};

const showPresentTodayOnly = () => {
  filterNotClockedOutOnly.value = false;
  if (filterIncompleteOnly.value) {
    filterIncompleteOnly.value = false;
    loadTodayAttendances();
  }
};

// Detail / Selfie modal state
const selectedAttendance = ref(null);
const openAttendanceDetail = (attendance) => {
  selectedAttendance.value = attendance;
};
const closeAttendanceDetail = () => {
  selectedAttendance.value = null;
};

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
    <!-- Essential 3 Today Stat Cards -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
      <!-- Present Today -->
      <button
        type="button"
        @click="showPresentTodayOnly"
        :class="
          !filterNotClockedOutOnly
            ? 'border-[#0B1042] ring-2 ring-[#0C51D9]/20'
            : 'border-[#0B1042] opacity-90 hover:opacity-100'
        "
        class="main-card text-left rounded-[20px] border relative overflow-hidden p-5 transition-all duration-300 cursor-pointer"
      >
        <div class="flex items-start justify-between gap-3 relative z-10">
          <div>
            <p class="text-brand-white-90 text-sm font-medium">Present Today</p>
            <p class="text-brand-white text-3xl sm:text-4xl font-extrabold leading-tight my-2">
              {{ statistics.present_today || 0 }}
            </p>
            <p class="text-brand-white-80 text-xs font-medium">
              Clocked in today
            </p>
          </div>
          <div class="w-11 h-11 bg-white/20 rounded-[14px] flex items-center justify-center shrink-0">
            <CheckCircle class="w-5 h-5 text-white" />
          </div>
        </div>
      </button>

      <!-- On Leave Today -->
      <div
        class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] transition-all duration-300 p-5 flex items-start justify-between gap-3"
      >
        <div>
          <p class="text-brand-dark text-sm font-medium">On Leave Today</p>
          <p class="text-brand-dark text-3xl sm:text-4xl font-extrabold leading-tight my-2">
            {{ statistics.on_leave_today || 0 }}
          </p>
          <p class="text-brand-light text-xs font-medium">
            Approved leave covering today
          </p>
        </div>
        <div class="w-11 h-11 bg-yellow-50 rounded-[14px] flex items-center justify-center shrink-0">
          <CalendarX class="w-5 h-5 text-yellow-600" />
        </div>
      </div>

      <!-- Not Clocked Out -->
      <button
        type="button"
        @click="toggleNotClockedOutFilter"
        :class="
          filterNotClockedOutOnly
            ? 'border-[#0C51D9] border-2 bg-blue-50/40'
            : 'border-[#DCDEDD] bg-white hover:border-[#0C51D9]'
        "
        class="text-left w-full border rounded-[20px] transition-all duration-300 p-5 cursor-pointer flex items-start justify-between gap-3"
      >
        <div>
          <p class="text-brand-dark text-sm font-medium">Not Clocked Out</p>
          <p class="text-brand-dark text-3xl sm:text-4xl font-extrabold leading-tight my-2">
            {{ statistics.not_clocked_out || 0 }}
          </p>
          <p class="text-amber-600 text-xs font-medium">
            {{ filterNotClockedOutOnly ? "Filter active (click to reset)" : "Clocked in today, no clock-out yet" }}
          </p>
        </div>
        <div class="w-11 h-11 bg-orange-50 rounded-[14px] flex items-center justify-center shrink-0">
          <Clock class="w-5 h-5 text-orange-600" />
        </div>
      </button>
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
            v-for="attendance in displayedAttendances"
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
            <div class="flex items-center gap-3 shrink-0">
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
              <button
                type="button"
                @click="openAttendanceDetail(attendance)"
                class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] border border-[#DCDEDD] dark:border-slate-700 text-xs font-semibold text-brand-dark dark:text-slate-200 hover:border-[#0C51D9] hover:text-[#0C51D9] transition-colors cursor-pointer"
                title="View selfie & GPS detail"
              >
                <Camera class="w-3.5 h-3.5" />
                <span class="hidden sm:inline">Detail</span>
              </button>
            </div>
          </div>

          <!-- Empty State -->
          <EmptyState
            v-if="!loadingAttendances && displayedAttendances.length === 0"
            :icon="Users"
            :title="filterNotClockedOutOnly ? 'Everyone has clocked out' : 'No attendance records yet'"
            :description="filterNotClockedOutOnly ? 'All employees who clocked in today have already clocked out.' : 'Attendance check-ins will appear here as employees clock in.'"
            compact
          />
        </div>
      </div>
    </div>

    <AttendanceDetailModal
      :open="Boolean(selectedAttendance)"
      :attendance="selectedAttendance"
      @close="closeAttendanceDetail"
    />
  </div>
</template>

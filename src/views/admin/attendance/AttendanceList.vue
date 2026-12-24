<script setup>
import { ref, computed, watch, onMounted } from "vue";
import { useRoute } from "vue-router";
import {
  CheckCircle,
  Clock,
  CalendarX,
  Calendar,
  Users,
  Camera,
} from "lucide-vue-next";
import { useAttendanceStore } from "@/stores/attendance";
import {
  formatTime as formatTimeUtil,
} from "@/utils/dateUtils.js";
import { FEATURES } from "@/config/features";
import { getImageUrl, handleImageError } from "@/helpers/imageHelper";
import EmptyState from "@/components/common/EmptyState.vue";
import AttendanceDetailModal from "@/components/common/AttendanceDetailModal.vue";

const route = useRoute();
const attendanceStore = useAttendanceStore();

const formatLocalYmd = (d) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getTodayYmd = () => formatLocalYmd(new Date());
const getYesterdayYmd = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return formatLocalYmd(d);
};

const todayYmd = ref(getTodayYmd());
const yesterdayYmd = ref(getYesterdayYmd());

const resolveInitialDate = () => {
  const qDate = typeof route.query.date === "string" ? route.query.date : "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(qDate) && qDate <= todayYmd.value) {
    return qDate;
  }
  return todayYmd.value;
};

const selectedDate = ref(resolveInitialDate());

const isSelectedToday = computed(() => selectedDate.value === todayYmd.value);
const isSelectedYesterday = computed(
  () => selectedDate.value === yesterdayYmd.value
);

const formatHeadingDate = (ymd) => {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return "";
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const listHeading = computed(() =>
  isSelectedToday.value
    ? "Today's Attendance"
    : `Attendance on ${formatHeadingDate(selectedDate.value)}`
);

const listSubheading = computed(() => {
  if (filterNotClockedOutOnly.value) {
    return isSelectedToday.value
      ? "Employees who haven't clocked out yet (including overnight open sessions)"
      : `Employees without clock-out on ${formatHeadingDate(selectedDate.value)}`;
  }
  return isSelectedToday.value
    ? "Who's in the office today"
    : `Attendance records for ${formatHeadingDate(selectedDate.value)}`;
});

const statistics = ref({
  date: null,
  present_today: 0,
  on_leave_today: 0,
  not_clocked_out: 0,
  incomplete_checkouts: 0,
});
const attendances = ref([]);
const loadingAttendances = ref(false);
const filterNotClockedOutOnly = ref(false);
const showAllAttendances = ref(false);

const displayedAttendances = computed(() => attendances.value || []);

const selectToday = () => {
  selectedDate.value = todayYmd.value;
};

const selectYesterday = () => {
  selectedDate.value = yesterdayYmd.value;
};

const handleDateInput = (event) => {
  const val = event?.target?.value;
  if (!val) {
    selectedDate.value = todayYmd.value;
    return;
  }
  selectedDate.value = val > todayYmd.value ? todayYmd.value : val;
};

const toggleNotClockedOutFilter = async () => {
  filterNotClockedOutOnly.value = !filterNotClockedOutOnly.value;
  await loadAttendances();
};

const showPresentTodayOnly = async () => {
  filterNotClockedOutOnly.value = false;
  if (selectedDate.value !== todayYmd.value) {
    selectedDate.value = todayYmd.value;
  } else {
    await loadAttendances();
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

const loadStatistics = async () => {
  try {
    const data = await attendanceStore.fetchAdminStatistics();
    statistics.value = {
      date: data?.date || todayYmd.value,
      present_today: data?.present_today || 0,
      on_leave_today: data?.on_leave_today || 0,
      not_clocked_out: data?.not_clocked_out || 0,
      incomplete_checkouts: data?.incomplete_checkouts || 0,
    };
  } catch (error) {
    console.error("Error loading statistics:", error);
  }
};

const loadAttendances = async () => {
  loadingAttendances.value = true;
  try {
    const limit = showAllAttendances.value ? 100 : 20;
    attendances.value = await attendanceStore.fetchAttendancesByDate(
      selectedDate.value,
      {
        limit,
        notClockedOut: filterNotClockedOutOnly.value,
      }
    );
  } catch (error) {
    console.error("Error loading attendances:", error);
  } finally {
    loadingAttendances.value = false;
  }
};

const toggleAllAttendances = async () => {
  showAllAttendances.value = !showAllAttendances.value;
  await loadAttendances();
};

const formatTime = (time) => (time ? formatTimeUtil(time) : "N/A");

watch(selectedDate, (newVal) => {
  if (!newVal) {
    selectedDate.value = todayYmd.value;
    return;
  }
  if (newVal > todayYmd.value) {
    selectedDate.value = todayYmd.value;
    return;
  }
  loadAttendances();
});

onMounted(async () => {
  await Promise.all([loadStatistics(), loadAttendances()]);
});
</script>

<template>
  <div class="space-y-6">
    <!-- Main Content Area -->
    <!-- Essential 3 Today Stat Cards -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-5 sm:gap-6">
      <!-- Present Today -->
      <button
        type="button"
        @click="showPresentTodayOnly"
        :class="
          !filterNotClockedOutOnly
            ? 'border-[#0B1042] ring-2 ring-[#0C51D9]/20'
            : 'border-[#0B1042] opacity-90 hover:opacity-100'
        "
        class="main-card text-left rounded-[20px] border relative overflow-hidden p-5 sm:p-6 transition-all duration-300 cursor-pointer"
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
        class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] transition-all duration-300 p-5 sm:p-6 flex items-start justify-between gap-3"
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
      <!-- Attendance List by Date -->
      <div class="bg-white dark:bg-slate-900 border border-[#DCDEDD] dark:border-slate-700 rounded-[20px] p-5 sm:p-6">
        <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
          <div class="flex items-center gap-3">
            <div
              class="w-12 h-12 bg-green-50 dark:bg-green-950/40 rounded-[12px] flex items-center justify-center shrink-0"
            >
              <Users class="w-6 h-6 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <h3 class="text-brand-dark dark:text-slate-100 text-lg font-bold">
                {{ listHeading }}
              </h3>
              <p class="text-brand-light dark:text-slate-400 text-sm">
                {{ listSubheading }}
              </p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <!-- Quick Date Buttons -->
            <button
              type="button"
              @click="selectToday"
              :class="
                isSelectedToday
                  ? 'bg-[#0C51D9] text-white border-[#0C51D9]'
                  : 'bg-white dark:bg-slate-800 text-brand-dark dark:text-slate-200 border-[#DCDEDD] dark:border-slate-700 hover:border-[#0C51D9]'
              "
              class="text-xs sm:text-sm font-semibold border rounded-[8px] px-3 py-2 transition-colors cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              @click="selectYesterday"
              :class="
                isSelectedYesterday
                  ? 'bg-[#0C51D9] text-white border-[#0C51D9]'
                  : 'bg-white dark:bg-slate-800 text-brand-dark dark:text-slate-200 border-[#DCDEDD] dark:border-slate-700 hover:border-[#0C51D9]'
              "
              class="text-xs sm:text-sm font-semibold border rounded-[8px] px-3 py-2 transition-colors cursor-pointer"
            >
              Yesterday
            </button>

            <!-- Native Date Picker (max today) -->
            <div class="relative flex items-center">
              <Calendar class="w-4 h-4 text-gray-400 dark:text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="date"
                :value="selectedDate"
                :max="todayYmd"
                @change="handleDateInput"
                aria-label="Filter attendance by date"
                class="pl-9 pr-3 py-1.5 text-xs sm:text-sm font-medium rounded-[8px] border border-[#DCDEDD] dark:border-slate-700 bg-white dark:bg-slate-800 text-brand-dark dark:text-slate-100 focus:outline-none focus:border-[#0C51D9]"
              />
            </div>

            <button
              type="button"
              @click="toggleAllAttendances"
              :disabled="loadingAttendances"
              class="btn-secondary text-brand-dark dark:text-slate-200 text-xs sm:text-sm font-semibold border border-[#DCDEDD] dark:border-slate-700 rounded-[8px] hover:border-[#0C51D9] hover:bg-gray-50 dark:hover:bg-slate-800 transition-all duration-300 px-3 py-2 cursor-pointer disabled:opacity-50"
            >
              {{ showAllAttendances ? "Show Less" : "View All" }}
            </button>
          </div>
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
            <div class="flex-1 min-w-0">
              <div class="flex flex-wrap items-center gap-2 mb-1">
                <h4 class="text-brand-dark dark:text-slate-100 text-sm font-semibold truncate">
                  {{ attendance.employee?.user?.name }}
                </h4>
                <span
                  v-if="attendance.is_overnight_open_session"
                  class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"
                >
                  Overnight ({{ formatHeadingDate(attendance.date) }})
                </span>
              </div>
              <p class="text-brand-light dark:text-slate-400 text-sm">
                {{ attendance.employee?.jobInformation?.job_title }}
              </p>
              <p v-if="FEATURES.teams" class="text-brand-light dark:text-slate-400 text-sm">
                Team
                {{ attendance.employee?.jobInformation?.team?.name || "N/A" }}
              </p>
            </div>
            <div class="flex items-center gap-3 shrink-0">
              <span
                class="px-2 py-1 bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300 rounded-md text-xs font-semibold"
              >
                Present
              </span>
              <div class="text-right">
                <div
                  class="flex items-center gap-1 text-brand-dark dark:text-slate-100 text-sm font-medium"
                >
                  <Clock class="w-4 h-4 text-gray-500 dark:text-slate-400" />
                  {{ formatTime(attendance.check_in) }}
                  <span v-if="attendance.check_out" class="text-xs text-gray-500 dark:text-slate-400">
                    – {{ formatTime(attendance.check_out) }}
                  </span>
                </div>
                <p class="text-brand-light dark:text-slate-400 text-xs">
                  {{ attendance.check_out ? "In – Out" : "Check-in time" }}
                </p>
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
            :title="filterNotClockedOutOnly ? 'Everyone has clocked out' : 'No attendance records on this date'"
            :description="filterNotClockedOutOnly ? 'All employees who clocked in on this date have already clocked out.' : 'No employees recorded attendance on this date.'"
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

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import {
  CalendarCheckIcon,
  CheckSquareIcon,
  FolderIcon,
  ClockIcon,
  TrendingUpIcon,
  StarIcon,
  AlertCircle,
  CheckCircle2,
  Clock3,
  Calendar,
  Users,
  UserCheck,
  MessageSquare,
} from "lucide-vue-next";
import QuickActions from "./QuickActions.vue";
import { FEATURES } from "@/config/features";
import { useAuthStore } from "@/stores/auth";
import { axiosInstance } from "@/plugins/axios";
import { useTaskStore } from "@/stores/task";
import { useEmployeeStore } from "@/stores/employee";
import { getTimeAgo } from "@/utils/dateUtils";

const { t } = useI18n();
const authStore = useAuthStore();

const statistics = ref({
  attendance_rate: 0,
  present_days: 0,
  absent_days: 0,
  sick_days: 0,
  tasks_done: 0,
  tasks_done_yesterday: 0,
  tasks_in_progress: 0,
  tasks_todo: 0,
  tasks_review: 0,
  assigned_active_projects: 0,
  led_active_projects: 0,
  total_hours_worked: null as number | null,
  leave_balance: null as number | null,
  leave_pending: 0,
  leave_eligible: true,
  leave_eligible_from_label: null as string | null,
});

const taskStore = useTaskStore();
const employeeStore = useEmployeeStore();
const statsError = ref<string | null>(null);
const loading = ref(false);
const userName = computed(() => authStore.user?.name || "Employee");
const currentDayOfMonth = computed(() => new Date().getDate());

const performanceLabel = computed(() => {
  const totalTracked =
    (statistics.value.present_days || 0) +
    (statistics.value.absent_days || 0) +
    (statistics.value.sick_days || 0);
  if (totalTracked === 0) return "No data yet";
  const rate = Number(statistics.value.attendance_rate || 0);
  if (rate >= 95) return "Excellent";
  if (rate >= 80) return "Good";
  return "Needs attention";
});

const fetchMyStatistics = async () => {
  loading.value = true;
  statsError.value = null;
  try {
    const response = await axiosInstance.get("/dashboard/my-statistics");
    const data = response.data?.data || {};

    const attendance = data.attendance || {};
    const tasks = data.tasks || {};
    const projects = data.projects || {};

    statistics.value = {
      attendance_rate: attendance.rate ?? 0,
      present_days: attendance.present_days ?? 0,
      absent_days: attendance.absent_days ?? 0,
      sick_days: attendance.sick_days ?? 0,
      tasks_done: tasks.done ?? 0,
      tasks_done_yesterday: tasks.done_yesterday ?? 0,
      tasks_in_progress: tasks.in_progress ?? 0,
      tasks_todo: tasks.todo ?? 0,
      tasks_review: tasks.review ?? 0,
      assigned_active_projects: projects.assigned_active ?? 0,
      led_active_projects: projects.led_active ?? 0,
      total_hours_worked: data.total_hours_worked ?? 0,
      leave_balance: data.leave_balance ?? 0,
      leave_pending: data.leave_pending ?? 0,
      leave_eligible: data.leave_eligible ?? true,
      leave_eligible_from_label: data.leave_eligible_from_label ?? null,
    };
  } catch (error: any) {
    statsError.value = error?.response?.data?.message || "Failed to load dashboard statistics.";
  } finally {
    loading.value = false;
  }
};

onMounted(() => {
  fetchMyStatistics();
});
</script>

<template>
  <!-- Employee Stats Layout -->
  <div class="mb-6">
    <!-- Welcome Message -->
    <div class="mb-4">
      <h2 class="text-brand-dark text-xl sm:text-2xl font-bold">
        {{ t("dashboard.welcomeBack", { name: userName }) }}
      </h2>
      <p class="text-gray-600 text-xs sm:text-sm">
        {{ t("dashboard.performanceOverview") }}
      </p>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
      <!-- My Attendance Card (spans 2 rows on the left) -->
      <div
        class="main-card md:col-span-2 lg:col-span-1 lg:row-span-2 rounded-[20px] border border-[#0B1042] relative overflow-hidden p-4 sm:p-5"
      >
        <div class="flex flex-col justify-center h-full relative z-10">
          <!-- Trending Badge -->
          <div class="flex items-center gap-2 mb-3">
            <div
              class="flex items-center gap-1 px-3 py-1 bg-white/20 rounded-full backdrop-blur-sm"
            >
              <TrendingUpIcon class="w-3 h-3 text-white" />
              <span class="text-brand-white text-xs font-semibold"
                >This Month</span
              >
            </div>
          </div>

          <div
            class="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4 gap-3"
          >
            <div>
              <p class="text-brand-white-90 text-sm font-medium">
                Attendance Rate
              </p>
              <p
                class="text-brand-white text-3xl sm:text-5xl font-extrabold leading-none my-4"
              >
                {{ loading ? "..." : statistics.attendance_rate }}%
              </p>
              <p class="text-brand-white-80 text-base font-normal">
                {{ statistics.present_days }} of {{ currentDayOfMonth }} days
              </p>
            </div>
            <div
              class="w-12 h-12 sm:w-16 sm:h-16 bg-white/20 rounded-[20px] flex items-center justify-center"
            >
              <CalendarCheckIcon class="w-6 h-6 sm:w-8 sm:h-8 text-white" />
            </div>
          </div>

          <!-- Additional Info -->
          <div class="flex items-center gap-3 mt-auto">
            <div class="flex items-center gap-1">
              <div
                class="w-2 h-2 bg-green-400 rounded-full animate-pulse"
              ></div>
              <span class="text-brand-white-70 text-xs font-normal"
                >{{ statistics.present_days || 0 }} {{ (statistics.present_days || 0) === 1 ? "day" : "days" }} present</span
              >
            </div>
            <div class="flex items-center gap-1">
              <StarIcon class="w-3 h-3 text-white opacity-70" />
              <span class="text-brand-white-70 text-xs font-normal">{{
                loading ? "..." : performanceLabel
              }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Row 1 Stats Cards -->
      <!-- Total Hours Worked -->
      <div
        class="stats-card bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-4 sm:p-5"
      >
        <div class="flex items-center justify-between">
          <div>
            <p class="text-brand-dark text-sm font-medium">Hours Worked</p>
            <p
              class="text-brand-dark text-2xl sm:text-3xl font-extrabold leading-tight my-2"
            >
              {{
                loading ? "..." : (statistics.total_hours_worked ?? "-") + "h"
              }}
            </p>
            <p class="text-success text-sm font-medium">This month</p>
          </div>
          <div
            class="w-10 h-10 sm:w-12 sm:h-12 bg-blue-50 rounded-[16px] flex items-center justify-center"
          >
            <ClockIcon class="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" />
          </div>
        </div>
      </div>

      <!-- Leave Balance -->
      <div
        class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-4 sm:p-5"
      >
        <div class="flex items-center justify-between">
          <div>
            <p class="text-brand-dark text-sm font-medium">Leave Balance</p>
            <p
              class="text-brand-dark text-2xl sm:text-3xl font-extrabold leading-tight my-2"
            >
              {{ loading ? "..." : statistics.leave_balance ?? "-" }}
            </p>
            <p class="text-gray-500 text-sm font-medium">
              {{
                statistics.leave_eligible === false && statistics.leave_eligible_from_label
                  ? statistics.leave_eligible_from_label
                  : "Remaining"
              }}
            </p>
            <p
              v-if="statistics.leave_pending > 0"
              class="text-warning text-xs font-semibold mt-0.5"
            >
              Pending: {{ statistics.leave_pending }} {{ statistics.leave_pending === 1 ? "day" : "days" }}
            </p>
          </div>
          <div
            class="w-10 h-10 sm:w-12 sm:h-12 bg-green-50 rounded-[16px] flex items-center justify-center"
          >
            <CalendarCheckIcon class="w-5 h-5 sm:w-6 sm:h-6 text-green-600" />
          </div>
        </div>
      </div>

      <!-- Row 2 Stats Cards -->
      <!-- Tasks Done -->
      <div
        v-if="FEATURES.projectTasks"
        class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-4 sm:p-5"
      >
        <div class="flex items-center justify-between">
          <div>
            <p class="text-brand-dark text-sm font-medium">Tasks Done</p>
            <p
              class="text-brand-dark text-2xl sm:text-3xl font-extrabold leading-tight my-2"
            >
              {{ loading ? "..." : statistics.tasks_done || 0 }}
            </p>
            <p class="text-success text-sm font-medium">
              +{{ statistics.tasks_done_yesterday || 0 }} yesterday
            </p>
          </div>
          <div
            class="w-10 h-10 sm:w-12 sm:h-12 bg-purple-50 rounded-[16px] flex items-center justify-center"
          >
            <CheckSquareIcon class="w-5 h-5 sm:w-6 sm:h-6 text-purple-600" />
          </div>
        </div>
      </div>

      <!-- Active Projects -->
      <div
        class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-4 sm:p-5"
      >
        <div class="flex items-center justify-between">
          <div>
            <p class="text-brand-dark text-sm font-medium">Active Projects</p>
            <p
              class="text-brand-dark text-2xl sm:text-3xl font-extrabold leading-tight my-2"
            >
              {{ loading ? "..." : statistics.assigned_active_projects || 0 }}
            </p>
            <p class="text-gray-500 text-sm font-medium">
              Assigned to you • Leading:
              {{ statistics.led_active_projects || 0 }}
            </p>
          </div>
          <div
            class="w-10 h-10 sm:w-12 sm:h-12 bg-orange-50 rounded-[16px] flex items-center justify-center"
          >
            <FolderIcon class="w-5 h-5 sm:w-6 sm:h-6 text-orange-600" />
          </div>
        </div>
      </div>
    </div>

    <!-- Quick Actions Section (Dedicated Full-Width Section) -->
    <QuickActions />
  </div>
</template>

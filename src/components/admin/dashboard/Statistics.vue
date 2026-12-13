<script setup lang="ts">
import { onMounted, computed } from "vue";
import { RouterLink } from "vue-router";
import { useI18n } from "vue-i18n";
import {
  TrendingUpIcon,
  UsersIcon,
  CalendarCheckIcon,
  CheckSquareIcon,
  FolderIcon,
  ShieldAlertIcon,
} from "lucide-vue-next";
import QuickActions from "./QuickActions.vue";
import { useDashboardStore } from "@/stores/dashboard";
import { can } from "@/helpers/permissionHelper";

const { t } = useI18n();
const dashboardStore = useDashboardStore();

onMounted(() => {
  dashboardStore.fetchStatistics();
});

// Computed properties for statistics
const employees = computed(() => dashboardStore.statistics.employees);
const teams = computed(() => dashboardStore.statistics.teams);
const attendance = computed(() => dashboardStore.statistics.attendance);
const tasks = computed(() => dashboardStore.statistics.tasks);
const projects = computed(() => dashboardStore.statistics.projects);
const failedLogins24h = computed(() => Number((dashboardStore.statistics as any)?.failed_logins_24h ?? 0));
const canViewAuditLogs = computed(() => can("audit-log.view"));
const loading = computed(() => dashboardStore.loading);
</script>

<template>
  <!-- Stats Layout -->
  <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
    <!-- Our Employees Card (spans 2 rows on the left) -->
    <div
      class="main-card md:col-span-2 lg:col-span-1 lg:row-span-2 rounded-[20px] border border-[#0B1042] relative overflow-hidden p-4 sm:p-5"
    >
      <div class="flex flex-col justify-center h-full relative z-10">
        <!-- Trending Badge (shown only when real comparison data exists) -->
        <div v-if="employees.added_this_month > 0" class="flex items-center gap-2 mb-3">
          <div
            class="flex items-center gap-1 px-3 py-1 bg-white/20 rounded-full backdrop-blur-sm"
          >
            <TrendingUpIcon class="w-3 h-3 text-white" />
            <span class="text-brand-white text-xs font-semibold"
              >{{ t("dashboard.addedThisMonth", { count: employees.added_this_month }) }}</span
            >
          </div>
        </div>

        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4 gap-3">
          <div>
            <p class="text-brand-white-90 text-sm font-medium">{{ t("dashboard.ourEmployees") }}</p>
            <p
              class="text-brand-white text-3xl sm:text-5xl font-extrabold leading-none my-4"
            >
              {{ loading ? '...' : employees.total.toLocaleString() }}
            </p>
            <p class="text-brand-white-80 text-base font-normal">
              {{ t("dashboard.activeTeamMembers") }}
            </p>
          </div>
          <div
            class="w-12 h-12 sm:w-16 sm:h-16 bg-white/20 rounded-[20px] flex items-center justify-center"
          >
            <UsersIcon class="w-6 h-6 sm:w-8 sm:h-8 text-white" />
          </div>
        </div>

        <!-- Additional Info -->
        <div class="flex items-center gap-3 mt-auto">
          <div class="flex items-center gap-1">
            <div class="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
            <span class="text-brand-white-70 text-xs font-normal"
              >{{ t("dashboard.activeStatus") }}</span
            >
          </div>
        </div>
      </div>
    </div>

    <!-- Row 1 Stats Cards -->
    <!-- Total Teams -->
    <div
      class="stats-card bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-4 sm:p-5"
    >
      <div class="flex items-center justify-between">
        <div>
          <p class="text-brand-dark text-sm font-medium">{{ t("dashboard.totalTeams") }}</p>
          <p class="text-brand-dark text-2xl sm:text-3xl font-extrabold leading-tight my-2">
            {{ loading ? '...' : teams.total }}
          </p>
          <p v-if="teams.new_teams > 0" class="text-success text-sm font-medium">{{ t("dashboard.newTeams", { count: teams.new_teams }) }}</p>
        </div>
        <div
          class="w-10 h-10 sm:w-12 sm:h-12 bg-blue-50 rounded-[16px] flex items-center justify-center"
        >
          <UsersIcon class="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" />
        </div>
      </div>
    </div>

    <!-- Attendance Rate -->
    <div
      class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-4 sm:p-5"
    >
      <div class="flex items-center justify-between">
        <div>
          <p class="text-brand-dark text-sm font-medium">{{ t("dashboard.attendanceRate") }}</p>
          <p class="text-brand-dark text-2xl sm:text-3xl font-extrabold leading-tight my-2">
            {{ loading ? '...' : attendance.rate }}%
          </p>
          <p v-if="attendance.change !== 0" :class="attendance.change >= 0 ? 'text-success' : 'text-danger'" class="text-sm font-medium">
            {{ t("dashboard.fromLastWeek", { sign: attendance.change >= 0 ? '+' : '', change: attendance.change }) }}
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
    <!-- Tasks Completed (below Total Employees) -->
    <div
      class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-4 sm:p-5"
    >
      <div class="flex items-center justify-between">
        <div>
          <p class="text-brand-dark text-sm font-medium">{{ t("dashboard.tasksCompleted") }}</p>
          <p class="text-brand-dark text-2xl sm:text-3xl font-extrabold leading-tight my-2">
            {{ loading ? '...' : tasks.completed }}
          </p>
          <p v-if="tasks.change !== 0" :class="tasks.change >= 0 ? 'text-success' : 'text-danger'" class="text-sm font-medium">
            {{ t("dashboard.fromYesterday", { sign: tasks.change >= 0 ? '+' : '', change: tasks.change }) }}
          </p>
        </div>
        <div
          class="w-10 h-10 sm:w-12 sm:h-12 bg-purple-50 rounded-[16px] flex items-center justify-center"
        >
          <CheckSquareIcon class="w-5 h-5 sm:w-6 sm:h-6 text-purple-600" />
        </div>
      </div>
    </div>

    <!-- Active Projects (below Attendance Rate) -->
    <div
      class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 p-4 sm:p-5"
    >
      <div class="flex items-center justify-between">
        <div>
          <p class="text-brand-dark text-sm font-medium">{{ t("dashboard.activeProjects") }}</p>
          <p class="text-brand-dark text-2xl sm:text-3xl font-extrabold leading-tight my-2">
            {{ loading ? '...' : projects.active }}
          </p>
          <p v-if="projects.new_projects > 0" class="text-success text-sm font-medium">{{ t("dashboard.newProjects", { count: projects.new_projects }) }}</p>
        </div>
        <div
          class="w-10 h-10 sm:w-12 sm:h-12 bg-orange-50 rounded-[16px] flex items-center justify-center"
        >
          <FolderIcon class="w-5 h-5 sm:w-6 sm:h-6 text-orange-600" />
        </div>
      </div>
    </div>
  </div>

  <!-- Admin Security Summary: Failed Logins (24h) -->
  <div v-if="canViewAuditLogs" class="mb-6">
    <RouterLink
      :to="{ name: 'admin.cti.audit-user', query: { activity_type: 'failed_login' } }"
      class="flex items-center justify-between gap-4 bg-white border border-[#DCDEDD] rounded-[20px] hover:border-rose-400 hover:shadow-sm transition-all duration-200 p-4 sm:p-5"
    >
      <div class="flex items-center gap-3.5">
        <div class="w-11 h-11 bg-rose-50 rounded-[14px] flex items-center justify-center shrink-0">
          <ShieldAlertIcon class="w-5 h-5 text-rose-600" />
        </div>
        <div>
          <p class="text-brand-dark text-sm font-bold">Failed Logins (24h)</p>
          <p class="text-xs text-gray-500">Click to inspect failed login attempts in Audit Log</p>
        </div>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <span
          class="text-2xl sm:text-3xl font-extrabold"
          :class="failedLogins24h > 0 ? 'text-rose-600' : 'text-brand-dark'"
        >
          {{ loading ? "..." : failedLogins24h }}
        </span>
      </div>
    </RouterLink>
  </div>

  <!-- Quick Actions Section (Dedicated Full-Width Section) -->
  <div class="mb-6">
    <QuickActions />
  </div>
</template>

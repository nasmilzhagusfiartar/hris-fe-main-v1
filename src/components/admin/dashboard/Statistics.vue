<script setup lang="ts">
import { onMounted, computed } from "vue";
import { useRouter } from "vue-router";
import {
  TrendingUpIcon,
  UsersIcon,
  CalendarCheckIcon,
  ClipboardCheckIcon,
  FolderIcon,
} from "lucide-vue-next";
import { useDashboardStore } from "@/stores/dashboard";
import { can, canOneOf } from "@/helpers/permissionHelper";

const router = useRouter();
const dashboardStore = useDashboardStore();

onMounted(() => {
  dashboardStore.fetchStatistics();
});

const scope = computed(() => dashboardStore.statistics?.scope || "global");
const employees = computed(() => dashboardStore.statistics?.employees || {
  total: 0,
  internal_count: 0,
  vendor_count: 0,
  added_this_month: 0,
});
const attendance = computed(() => dashboardStore.statistics?.attendance || {
  rate: 0,
  change: 0,
  period_label: "",
});
const pendingApprovals = computed(() => dashboardStore.statistics?.pending_approvals || {
  total: 0,
  leave_requests: 0,
  change_requests: 0,
});
const projects = computed(() => dashboardStore.statistics?.projects || {
  active: 0,
  ongoing: 0,
  upcoming: 0,
});
const loading = computed(() => dashboardStore.loading);

const canViewEmployees = computed(() => can("employee-list"));
const canViewAttendance = computed(() => can("attendance-list"));
const canSeeLeaveApprovals = computed(() => canOneOf(["leave-request-approve", "leave-request-list"]));
const canReviewProfileChanges = computed(() => can("profile-change-review"));
const canViewApprovals = computed(() => canSeeLeaveApprovals.value || canReviewProfileChanges.value);
const canViewProjects = computed(() => can("project-list"));

const goToEmployees = () => {
  if (canViewEmployees.value) {
    router.push({ name: "admin.employees" });
  }
};

const goToAttendance = () => {
  if (canViewAttendance.value) {
    router.push({ name: "admin.attendances" });
  }
};

const goToPendingApprovals = () => {
  const leaves = pendingApprovals.value.leave_requests ?? 0;
  const changes = pendingApprovals.value.change_requests ?? 0;

  if (canSeeLeaveApprovals.value && canReviewProfileChanges.value) {
    if (changes > leaves) {
      router.push({ name: "admin.profile-change-requests" });
    } else {
      router.push({ name: "admin.leave-requests", query: { status: "pending" } });
    }
    return;
  }

  if (canSeeLeaveApprovals.value) {
    router.push({ name: "admin.leave-requests", query: { status: "pending" } });
  } else if (canReviewProfileChanges.value) {
    router.push({ name: "admin.profile-change-requests" });
  }
};

const goToOngoingProjects = () => {
  if (canViewProjects.value) {
    router.push({ name: "admin.projects", query: { status: "ongoing" } });
  }
};
</script>

<template>
  <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
    <!-- 1. Active Employees -->
    <div
      @click="goToEmployees"
      :class="canViewEmployees ? 'cursor-pointer hover:brightness-105' : ''"
      class="main-card rounded-[20px] border border-[#0B1042] relative overflow-hidden p-5 flex flex-col justify-between transition-all duration-300"
    >
      <div class="flex items-start justify-between gap-3 relative z-10">
        <div>
          <p class="text-brand-white-90 text-sm font-medium">Active Employees</p>
          <p class="text-brand-white text-3xl sm:text-4xl font-extrabold leading-tight my-2">
            {{ loading ? "..." : (employees.total ?? 0).toLocaleString() }}
          </p>
        </div>
        <div class="w-11 h-11 bg-white/20 rounded-[14px] flex items-center justify-center shrink-0">
          <UsersIcon class="w-5 h-5 text-white" />
        </div>
      </div>

      <div class="space-y-1.5 mt-2 relative z-10">
        <p class="text-brand-white-80 text-xs font-medium">
          Internal {{ employees.internal_count ?? 0 }} &bull; Vendor {{ employees.vendor_count ?? 0 }}
        </p>
        <div class="flex items-center gap-1.5 text-xs text-brand-white-80">
          <TrendingUpIcon class="w-3.5 h-3.5 text-emerald-300 shrink-0" />
          <span class="font-semibold">
            +{{ employees.added_this_month ?? 0 }} new this month
          </span>
          <span v-if="scope === 'store'" class="text-brand-white-70">&middot; Your store</span>
        </div>
      </div>
    </div>

    <!-- 2. Attendance Rate -->
    <div
      @click="goToAttendance"
      :class="canViewAttendance ? 'cursor-pointer hover:border-[#0C51D9]' : ''"
      class="bg-white border border-[#DCDEDD] rounded-[20px] hover:shadow-md transition-all duration-300 p-5 flex flex-col justify-between"
    >
      <div class="flex items-start justify-between gap-3">
        <div>
          <p class="text-brand-dark text-sm font-medium">Attendance Rate</p>
          <p class="text-brand-dark text-3xl font-extrabold leading-tight my-2">
            {{ loading ? "..." : `${attendance.rate ?? 0}%` }}
          </p>
        </div>
        <div class="w-11 h-11 bg-green-50 rounded-[14px] flex items-center justify-center shrink-0">
          <CalendarCheckIcon class="w-5 h-5 text-green-600" />
        </div>
      </div>

      <div class="space-y-1 mt-2">
        <p v-if="attendance.period_label" class="text-xs font-medium text-gray-500">
          {{ attendance.period_label }}
        </p>
        <p
          v-if="!loading && attendance.change !== 0"
          :class="attendance.change >= 0 ? 'text-success' : 'text-danger'"
          class="text-xs font-semibold"
        >
          {{ attendance.change >= 0 ? "+" : "" }}{{ attendance.change }} pts vs previous period
        </p>
        <p v-else-if="!loading" class="text-xs text-gray-400">
          No change vs previous period
        </p>
      </div>
    </div>

    <!-- 3. Pending Approvals -->
    <div
      v-if="canViewApprovals"
      @click="goToPendingApprovals"
      class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:shadow-md transition-all duration-300 p-5 flex flex-col justify-between cursor-pointer"
    >
      <div class="flex items-start justify-between gap-3">
        <div>
          <p class="text-brand-dark text-sm font-medium">Pending Approvals</p>
          <p class="text-brand-dark text-3xl font-extrabold leading-tight my-2">
            {{ loading ? "..." : (pendingApprovals.total ?? 0) }}
          </p>
        </div>
        <div class="w-11 h-11 bg-amber-50 rounded-[14px] flex items-center justify-center shrink-0">
          <ClipboardCheckIcon class="w-5 h-5 text-amber-600" />
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2 mt-2 text-xs">
        <RouterLink
          v-if="canSeeLeaveApprovals"
          :to="{ name: 'admin.leave-requests', query: { status: 'pending' } }"
          @click.stop
          class="font-semibold text-[#0C51D9] hover:underline"
        >
          {{ pendingApprovals.leave_requests ?? 0 }} leave
        </RouterLink>
        <span
          v-if="canSeeLeaveApprovals && canReviewProfileChanges"
          class="text-gray-300"
        >&bull;</span>
        <RouterLink
          v-if="canReviewProfileChanges"
          :to="{ name: 'admin.profile-change-requests' }"
          @click.stop
          class="font-semibold text-[#0C51D9] hover:underline"
        >
          {{ pendingApprovals.change_requests ?? 0 }} change requests
        </RouterLink>
      </div>
    </div>

    <!-- 4. Ongoing Projects -->
    <div
      v-if="canViewProjects"
      @click="goToOngoingProjects"
      class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:shadow-md transition-all duration-300 p-5 flex flex-col justify-between cursor-pointer"
    >
      <div class="flex items-start justify-between gap-3">
        <div>
          <p class="text-brand-dark text-sm font-medium">Ongoing Projects</p>
          <p class="text-brand-dark text-3xl font-extrabold leading-tight my-2">
            {{ loading ? "..." : (projects.ongoing ?? projects.active ?? 0) }}
          </p>
        </div>
        <div class="w-11 h-11 bg-orange-50 rounded-[14px] flex items-center justify-center shrink-0">
          <FolderIcon class="w-5 h-5 text-orange-600" />
        </div>
      </div>

      <div class="mt-2">
        <p class="text-xs font-semibold text-blue-600">
          {{ projects.upcoming ?? 0 }} upcoming
        </p>
      </div>
    </div>
  </div>
</template>

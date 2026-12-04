<script setup>
import { useProjectStore } from "@/stores/project";
import { useTaskStore } from "@/stores/task";
import { storeToRefs } from "pinia";
import {
  Briefcase,
  Crown,
  Target,
  DollarSign,
  CalendarCheck,
  Clock,
  Calendar,
  User,
  Users,
  MapPin,
  Store,
  Edit,
  Lock,
  Play,
  CheckCircle2,
  XCircle,
  AlertTriangle,
} from "lucide-vue-next";
import { useRoute } from "vue-router";
import router from "@/router";
import { onMounted, ref, computed } from "vue";
import { formatDate, calculateDuration } from "@/utils/dateUtils";
import { formatRupiah } from "@/utils/formatUtils";
import { parseSalaryToInt, formatSalaryDisplay } from "@/utils/salaryFormat";
import { useToastStore } from "@/stores/toast";
import {
  getPriorityColor,
  getProjectStatusColor,
  getProjectStatusLabel,
  getProjectTypeColor,
  getProjectTypeLabel,
  getProgressColor,
} from "@/utils/badgeUtils";
import _ from "lodash";
import TaskBoard from "@/components/admin/project/detail/TaskBoard.vue";
import { getImageUrl, handleImageError } from "@/helpers/imageHelper";
import { can } from "@/helpers/permissionHelper";

const route = useRoute();
const id = route.params.id;

const projectStore = useProjectStore();
const { fetchProject, startProject, completeProject, cancelProject } = projectStore;
const toast = useToastStore();

const taskStore = useTaskStore();
const { tasks } = storeToRefs(taskStore);

const project = ref({});
const actionLoading = ref(false);

// Complete modal state
const showCompleteModal = ref(false);
const completeForm = ref({
  actual_cost_display: "",
  actual_sales_display: "",
  cost_notes: "",
});
const completeError = ref("");
const unfinishedTasks = ref([]);

// Cancel modal state
const showCancelModal = ref(false);
const cancelReason = ref("");
const cancelError = ref("");

const handleStartProject = async () => {
  actionLoading.value = true;
  try {
    const updated = await startProject(id);
    if (updated) {
      project.value = updated;
      toast.success("Project started successfully.");
    }
  } catch (err) {
    toast.error(err?.response?.data?.message || "Failed to start project.");
  } finally {
    actionLoading.value = false;
  }
};

const openCompleteModal = () => {
  completeForm.value = {
    actual_cost_display: project.value.actual_cost != null ? formatSalaryDisplay(project.value.actual_cost) : "",
    actual_sales_display: project.value.actual_sales != null ? formatSalaryDisplay(project.value.actual_sales) : "",
    cost_notes: project.value.cost_notes || "",
  };
  completeError.value = "";
  unfinishedTasks.value = [];
  showCompleteModal.value = true;
};

const onActualCostInput = (e) => {
  completeForm.value.actual_cost_display = formatSalaryDisplay(e.target.value);
};

const onActualSalesInput = (e) => {
  completeForm.value.actual_sales_display = formatSalaryDisplay(e.target.value);
};

const submitCompleteProject = async () => {
  completeError.value = "";
  unfinishedTasks.value = [];

  if (!String(completeForm.value.actual_cost_display || "").trim()) {
    completeError.value = "Actual cost is required.";
    return;
  }
  const requiresSales = project.value.supports_sales_target && project.value.target_sales !== null && project.value.target_sales !== undefined;
  if (requiresSales && !String(completeForm.value.actual_sales_display || "").trim()) {
    completeError.value = "Actual sales is required because this project has a Target Sales.";
    return;
  }

  actionLoading.value = true;
  try {
    const payload = {
      actual_cost: parseSalaryToInt(completeForm.value.actual_cost_display),
      cost_notes: completeForm.value.cost_notes || null,
    };
    if (project.value.supports_sales_target && String(completeForm.value.actual_sales_display || "").trim() !== "") {
      payload.actual_sales = parseSalaryToInt(completeForm.value.actual_sales_display);
    }
    const updated = await completeProject(id, payload);
    if (updated) {
      project.value = updated;
      showCompleteModal.value = false;
      toast.success("Project completed successfully.");
    }
  } catch (err) {
    const resp = err?.response?.data;
    completeError.value = resp?.message || "Failed to complete project.";
    if (Array.isArray(resp?.data?.unfinished_tasks)) {
      unfinishedTasks.value = resp.data.unfinished_tasks;
    }
  } finally {
    actionLoading.value = false;
  }
};

const openCancelModal = () => {
  cancelReason.value = "";
  cancelError.value = "";
  showCancelModal.value = true;
};

const submitCancelProject = async () => {
  cancelError.value = "";
  if (cancelReason.value.trim().length < 10) {
    cancelError.value = "Cancellation reason must be at least 10 characters.";
    return;
  }
  actionLoading.value = true;
  try {
    const updated = await cancelProject(id, cancelReason.value.trim());
    if (updated) {
      project.value = updated;
      showCancelModal.value = false;
      toast.success("Project cancelled successfully.");
    }
  } catch (err) {
    cancelError.value = err?.response?.data?.message || "Failed to cancel project.";
  } finally {
    actionLoading.value = false;
  }
};

const handleFetchProject = async () => {
  try {
    const response = await fetchProject(id);
    if (response) {
      project.value = response;
    } else {
      router.push({ name: "admin.projects" });
    }
  } catch (error) {
    console.error("Error fetching project:", error);
    project.value = {};
  }
};

const aboutParagraphs = computed(() => {
  if (!project.value.description) return [];
  return project.value.description.split("\n\n").map((p) => p.trim());
});

const hasBudgetAccess = computed(
  () =>
    Boolean(project.value?.can_view_financials) ||
    (project.value && Object.prototype.hasOwnProperty.call(project.value, "budget"))
);

const budgetVariance = computed(() => {
  if (project.value?.actual_cost == null) return null;
  const budget = Number(project.value.budget || 0);
  return Number(project.value.actual_cost) - budget;
});

const isOverBudget = computed(() => {
  if (project.value?.actual_cost == null) return false;
  const budget = Number(project.value.budget || 0);
  return budget > 0 && Number(project.value.actual_cost) > budget;
});

const salesAchievementPct = computed(() => {
  const target = Number(project.value?.target_sales || 0);
  if (!target || project.value?.actual_sales == null) return null;
  return Math.round((Number(project.value.actual_sales) / target) * 1000) / 10;
});

const projectProgress = computed(() => {
  const sourceTasks =
    tasks.value && tasks.value.length > 0
      ? tasks.value
      : project.value?.tasks || [];

  if (sourceTasks.length > 0) {
    const activeTasks = sourceTasks.filter((t) => t.status !== "cancelled");
    if (activeTasks.length === 0) return 0;
    const completedTasks = activeTasks.filter((t) => t.status === "done").length;
    return Math.round((completedTasks / activeTasks.length) * 100);
  }
  if (
    project.value?.progress !== undefined &&
    project.value?.progress !== null
  ) {
    return Number(project.value.progress);
  }
  return 0;
});

onMounted(async () => {
  await handleFetchProject();
});
</script>

<template>
  <!-- Read-only notice when completed/cancelled -->
  <div
    v-if="project.is_read_only"
    class="mb-4 p-4 rounded-[16px] bg-amber-50 border border-amber-200 flex items-start gap-3 text-amber-800 text-sm font-medium"
  >
    <Lock class="w-4 h-4 shrink-0 mt-0.5" />
    <div>
      <span>
        This project is marked as <strong>{{ getProjectStatusLabel(project.status) }}</strong> and is strictly read-only.
      </span>
      <p v-if="project.status === 'cancelled' && project.cancellation_reason" class="text-xs text-amber-700 mt-1">
        <strong>Cancellation Reason:</strong> {{ project.cancellation_reason }}
      </p>
    </div>
  </div>

  <!-- Project Information Section -->
  <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
    <!-- Project Details Card -->
    <div
      class="lg:col-span-2 bg-white border border-[#DCDEDD] rounded-[20px] p-6"
    >
      <div class="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div class="flex items-center gap-3">
          <div
            class="w-12 h-12 bg-blue-50 rounded-[12px] flex items-center justify-center"
          >
            <Briefcase class="w-6 h-6 text-blue-600" />
          </div>
          <div>
            <h3 class="text-brand-dark text-xl font-bold">
              Project Overview
            </h3>
            <p class="text-brand-light text-sm font-normal">
              Location, event details, and assigned members
            </p>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <span
            v-if="project.type"
            class="px-3 py-1 rounded-full text-xs font-semibold"
            :class="getProjectTypeColor(project.type)"
          >
            {{ getProjectTypeLabel(project.type) }}
          </span>
          <span
            v-if="project.is_overdue"
            class="px-3 py-1 rounded-full text-xs font-semibold bg-red-600 text-white"
          >
            Overdue
          </span>
          <span
            v-if="project.status"
            class="px-3 py-1 rounded-full text-xs font-semibold"
            :class="getProjectStatusColor(project.status)"
          >
            {{ getProjectStatusLabel(project.status) }}
          </span>
          <button
            v-if="project.can_start"
            type="button"
            :disabled="actionLoading"
            @click="handleStartProject"
            class="px-3 py-1.5 rounded-[8px] bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
          >
            <Play class="w-3.5 h-3.5" />
            Start Project
          </button>
          <button
            v-if="project.can_complete"
            type="button"
            :disabled="actionLoading"
            @click="openCompleteModal"
            class="px-3 py-1.5 rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
          >
            <CheckCircle2 class="w-3.5 h-3.5" />
            Complete Project
          </button>
          <button
            v-if="project.can_cancel"
            type="button"
            :disabled="actionLoading"
            @click="openCancelModal"
            class="px-3 py-1.5 rounded-[8px] border border-red-300 text-red-600 hover:bg-red-50 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
          >
            <XCircle class="w-3.5 h-3.5" />
            Cancel Project
          </button>
          <RouterLink
            v-if="can('project-edit') && project.id && !project.is_read_only"
            :to="{ name: 'admin.projects.edit', params: { id: project.id } }"
            class="px-3 py-1.5 rounded-[8px] border border-[#DCDEDD] hover:border-[#0C51D9] text-xs font-semibold text-brand-dark flex items-center gap-1.5"
          >
            <Edit class="w-3.5 h-3.5" />
            Edit
          </RouterLink>
        </div>
      </div>

      <!-- Project Image -->
      <div
        v-if="project.photo"
        class="w-full max-h-64 bg-gradient-to-br from-blue-100 to-purple-100 relative overflow-hidden rounded-[12px] mb-6"
      >
        <img
          :src="getImageUrl(project.photo, project.name || 'Project')"
          :alt="project.name || 'Project Image'"
          @error="handleImageError($event, project.name || 'Project')"
          class="w-full max-h-64 object-cover rounded-[12px]"
        />
      </div>

      <!-- Project Basic Info -->
      <div class="space-y-5">
        <div>
          <h4 class="text-brand-dark text-2xl font-bold mb-2">
            {{ project.name }}
          </h4>
          <div class="flex flex-wrap items-center gap-4 text-sm text-gray-600">
            <div v-if="project.store" class="flex items-center gap-1.5">
              <Store class="w-4 h-4 text-blue-600" />
              <span class="font-semibold text-brand-dark">
                {{ project.store.name }}
              </span>
              <span v-if="project.store.code" class="text-xs text-gray-400">
                ({{ project.store.code }})
              </span>
            </div>
            <div v-if="project.venue" class="flex items-center gap-1.5">
              <MapPin class="w-4 h-4 text-purple-600" />
              <span>{{ project.venue }}</span>
            </div>
          </div>
        </div>

        <!-- About Project Section -->
        <div v-if="aboutParagraphs.length > 0">
          <h5 class="text-brand-dark text-base font-semibold mb-2">
            About Project
          </h5>
          <div class="text-brand-light text-sm leading-relaxed space-y-2">
            <p v-for="(paragraph, index) in aboutParagraphs" :key="index">
              {{ paragraph }}
            </p>
          </div>
        </div>

        <!-- Project Members Section -->
        <div>
          <div class="flex items-center justify-between mb-3">
            <h5 class="text-brand-dark text-base font-semibold flex items-center gap-2">
              <Users class="w-4 h-4 text-blue-600" />
              Project Members ({{ project.members?.length || 0 }})
            </h5>
          </div>
          <div
            v-if="!project.members || project.members.length === 0"
            class="text-center py-8 text-gray-500 text-sm bg-gray-50 rounded-[14px]"
          >
            No active members assigned yet
          </div>
          <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div
              v-for="member in project.members"
              :key="member.id"
              class="border border-[#DCDEDD] rounded-[14px] hover:border-[#0C51D9] transition-all p-3.5 flex items-center gap-3"
            >
              <img
                :src="
                  getImageUrl(
                    member.employee?.user?.profile_photo,
                    member.employee?.user?.name || 'Member'
                  )
                "
                :alt="member.employee?.user?.name"
                @error="
                  handleImageError(
                    $event,
                    member.employee?.user?.name || 'Member'
                  )
                "
                class="w-10 h-10 rounded-full object-cover shrink-0"
              />
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <p class="text-brand-dark text-sm font-bold truncate">
                    {{ member.employee?.user?.name || "Employee" }}
                  </p>
                  <span
                    v-if="member.role === 'PIC'"
                    class="px-1.5 py-0.5 rounded bg-green-100 text-green-700 text-[10px] font-bold"
                  >
                    PIC
                  </span>
                  <span
                    v-if="member.employee?.job_information?.work_location === 'event'"
                    class="px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 text-[10px] font-bold"
                  >
                    Event Staff
                  </span>
                </div>
                <p class="text-brand-light text-xs truncate">
                  {{ member.employee?.job_information?.job_title || "Staff" }}
                  <template v-if="member.employee?.job_information?.store?.name">
                    • {{ member.employee.job_information.store.name }}
                  </template>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Right Sidebar -->
    <div class="space-y-4">
      <!-- Project Leader (PIC) Card -->
      <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6 h-fit">
        <div class="flex items-center gap-3 mb-4">
          <div
            class="w-12 h-12 bg-green-50 rounded-[12px] flex items-center justify-center"
          >
            <Crown class="w-6 h-6 text-green-600" />
          </div>
          <div>
            <h3 class="text-brand-dark text-lg font-bold">Project PIC</h3>
            <p class="text-brand-light text-xs font-normal">
              Person in charge
            </p>
          </div>
        </div>

        <div v-if="project.leader" class="flex items-center gap-3">
          <img
            :src="
              getImageUrl(
                project.leader.user?.profile_photo,
                project.leader.user?.name || 'Leader'
              )
            "
            :alt="project.leader.user?.name"
            @error="
              handleImageError($event, project.leader.user?.name || 'Leader')
            "
            class="w-12 h-12 rounded-full object-cover shrink-0"
          />
          <div class="flex-1 min-w-0">
            <h4 class="text-brand-dark text-sm font-bold truncate">
              {{ project.leader?.user?.name }}
            </h4>
            <p class="text-brand-light text-xs truncate">
              {{ project.leader?.job_information?.job_title || "PIC" }}
            </p>
          </div>
          <RouterLink
            v-if="can('employee-list')"
            :to="{
              name: 'admin.employees.detail',
              params: { id: project.leader.id },
            }"
            class="border border-[#DCDEDD] text-brand-dark py-1.5 px-3 rounded-[8px] font-medium hover:bg-gray-50 hover:border-[#0C51D9] transition-all flex items-center gap-1.5 shrink-0"
          >
            <User class="w-3.5 h-3.5" />
            <span class="text-xs font-semibold">Profile</span>
          </RouterLink>
        </div>
        <p v-else class="text-sm text-gray-500">No PIC assigned</p>
      </div>

      <!-- Progress Card -->
      <div
        class="bg-white border border-[#DCDEDD] rounded-[20px] p-5"
      >
        <div class="flex items-center justify-between mb-4">
          <div>
            <p class="text-brand-dark text-sm font-medium">Progress</p>
            <p class="text-brand-dark text-xl font-extrabold leading-none my-2">
              {{ projectProgress }}%
            </p>
            <p class="text-purple-600 text-xs font-medium">
              Task completion
            </p>
          </div>
          <div
            class="w-12 h-12 bg-purple-50 rounded-[14px] flex items-center justify-center"
          >
            <Target class="w-6 h-6 text-purple-600" />
          </div>
        </div>
        <div class="w-full bg-gray-200 rounded-full h-2.5">
          <div
            class="h-2.5 rounded-full transition-all duration-300"
            :class="getProgressColor(projectProgress)"
            :style="{ width: `${projectProgress}%` }"
          ></div>
        </div>
      </div>

      <!-- Financial Summary Card (ONLY shown for authorized roles: owner, PIC, HR, Finance, Admin) -->
      <div
        v-if="hasBudgetAccess"
        class="bg-white border border-[#DCDEDD] rounded-[20px] p-5 space-y-4"
      >
        <div class="flex items-center justify-between">
          <div>
            <p class="text-brand-dark text-sm font-bold">Financial Summary</p>
            <p class="text-xs text-gray-500">Budget realization &amp; sales target</p>
          </div>
          <div
            class="w-10 h-10 bg-green-50 rounded-[12px] flex items-center justify-center"
          >
            <DollarSign class="w-5 h-5 text-green-600" />
          </div>
        </div>

        <div class="space-y-2 text-sm border-t border-gray-100 pt-3">
          <div class="flex items-center justify-between">
            <span class="text-gray-500">Budget</span>
            <span class="font-bold text-brand-dark">
              {{ project.budget != null ? formatRupiah(project.budget) : "-" }}
            </span>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-gray-500">Actual Cost</span>
            <span class="font-bold text-brand-dark">
              {{ project.actual_cost != null ? formatRupiah(project.actual_cost) : "-" }}
            </span>
          </div>
          <div v-if="budgetVariance !== null" class="flex items-center justify-between">
            <span class="text-gray-500">Variance</span>
            <span
              class="font-bold"
              :class="isOverBudget ? 'text-red-600' : 'text-emerald-600'"
            >
              {{ budgetVariance > 0 ? "+" : "" }}{{ formatRupiah(budgetVariance) }}
              <span v-if="isOverBudget" class="text-[11px] font-semibold">(Over budget)</span>
            </span>
          </div>
        </div>

        <div
          v-if="project.supports_sales_target"
          class="space-y-2 text-sm border-t border-gray-100 pt-3"
        >
          <div class="flex items-center justify-between">
            <span class="text-gray-500">Target Sales</span>
            <span class="font-bold text-brand-dark">
              {{ project.target_sales != null ? formatRupiah(project.target_sales) : "-" }}
            </span>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-gray-500">Actual Sales</span>
            <span class="font-bold text-brand-dark">
              {{ project.actual_sales != null ? formatRupiah(project.actual_sales) : "-" }}
            </span>
          </div>
          <div v-if="salesAchievementPct !== null" class="flex items-center justify-between">
            <span class="text-gray-500">Achievement</span>
            <span
              class="px-2 py-0.5 rounded-full text-xs font-bold"
              :class="salesAchievementPct >= 100 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'"
            >
              {{ salesAchievementPct }}%
            </span>
          </div>
        </div>

        <div v-if="project.cost_notes" class="border-t border-gray-100 pt-2 text-xs text-gray-600">
          <span class="font-semibold text-gray-700">Cost Notes:</span> {{ project.cost_notes }}
        </div>
      </div>

      <!-- Schedule Card -->
      <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-5 space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <p class="text-brand-dark text-xs font-medium text-gray-500">Start Date</p>
            <p class="text-brand-dark text-base font-bold mt-0.5">
              {{ formatDate(project.start_date) || "N/A" }}
            </p>
          </div>
          <div class="w-10 h-10 bg-indigo-50 rounded-[12px] flex items-center justify-center">
            <Calendar class="w-5 h-5 text-indigo-600" />
          </div>
        </div>
        <div class="border-t border-gray-100 pt-3 flex items-center justify-between">
          <div>
            <p class="text-brand-dark text-xs font-medium text-gray-500">End Date</p>
            <p class="text-brand-dark text-base font-bold mt-0.5">
              {{ formatDate(project.end_date) || "N/A" }}
            </p>
          </div>
          <div class="w-10 h-10 bg-orange-50 rounded-[12px] flex items-center justify-center">
            <CalendarCheck class="w-5 h-5 text-orange-600" />
          </div>
        </div>
        <div class="border-t border-gray-100 pt-3 flex items-center justify-between">
          <div>
            <p class="text-brand-dark text-xs font-medium text-gray-500">Duration</p>
            <p class="text-brand-dark text-base font-bold mt-0.5">
              {{ calculateDuration(project.start_date, project.end_date) }}
            </p>
          </div>
          <div class="w-10 h-10 bg-blue-50 rounded-[12px] flex items-center justify-center">
            <Clock class="w-5 h-5 text-blue-600" />
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Tasks Section -->
  <TaskBoard :project="project" @updated="handleFetchProject" />

  <!-- Complete Project Modal -->
  <div
    v-if="showCompleteModal"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
  >
    <div class="bg-white rounded-[20px] max-w-lg w-full p-6 space-y-4 shadow-xl">
      <div class="flex items-center justify-between">
        <h3 class="text-lg font-bold text-brand-dark">Complete Project</h3>
        <button type="button" @click="showCompleteModal = false" class="text-gray-400 hover:text-gray-600">&times;</button>
      </div>

      <div v-if="completeError" class="p-3 rounded-[12px] bg-red-50 border border-red-200 text-red-700 text-sm">
        <p class="font-semibold">{{ completeError }}</p>
        <ul v-if="unfinishedTasks.length > 0" class="mt-2 list-disc list-inside text-xs space-y-1">
          <li v-for="ut in unfinishedTasks" :key="ut.id">
            {{ ut.name }} <span class="uppercase font-semibold">({{ ut.status }})</span>
          </li>
        </ul>
      </div>

      <div class="space-y-3">
        <div>
          <label class="block text-xs font-semibold text-brand-dark mb-1">Actual Cost (Rp) *</label>
          <input
            type="text"
            inputmode="numeric"
            :value="completeForm.actual_cost_display"
            @input="onActualCostInput"
            placeholder="e.g. 12.500.000"
            class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm focus:border-[#0C51D9] focus:outline-none"
          />
        </div>

        <div v-if="project.supports_sales_target">
          <label class="block text-xs font-semibold text-brand-dark mb-1">
            Actual Sales (Rp) {{ project.target_sales != null ? '*' : '(Optional)' }}
          </label>
          <input
            type="text"
            inputmode="numeric"
            :value="completeForm.actual_sales_display"
            @input="onActualSalesInput"
            placeholder="e.g. 50.000.000"
            class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm focus:border-[#0C51D9] focus:outline-none"
          />
        </div>

        <div>
          <label class="block text-xs font-semibold text-brand-dark mb-1">Cost Notes (Optional)</label>
          <textarea
            v-model="completeForm.cost_notes"
            rows="3"
            placeholder="Summary of actual spending or variance..."
            class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm focus:border-[#0C51D9] focus:outline-none"
          ></textarea>
        </div>
      </div>

      <div class="flex justify-end gap-2 pt-2">
        <button
          type="button"
          @click="showCompleteModal = false"
          class="px-4 py-2 rounded-[8px] border border-[#DCDEDD] text-sm font-semibold text-gray-700 hover:bg-gray-50"
        >
          Cancel
        </button>
        <button
          type="button"
          :disabled="actionLoading"
          @click="submitCompleteProject"
          class="px-4 py-2 rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-50"
        >
          {{ actionLoading ? "Completing..." : "Confirm Complete" }}
        </button>
      </div>
    </div>
  </div>

  <!-- Cancel Project Modal -->
  <div
    v-if="showCancelModal"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
  >
    <div class="bg-white rounded-[20px] max-w-md w-full p-6 space-y-4 shadow-xl">
      <div class="flex items-center justify-between">
        <h3 class="text-lg font-bold text-red-700 flex items-center gap-2">
          <AlertTriangle class="w-5 h-5" /> Cancel Project
        </h3>
        <button type="button" @click="showCancelModal = false" class="text-gray-400 hover:text-gray-600">&times;</button>
      </div>

      <p class="text-xs text-gray-600">
        Cancelling this project will mark it as read-only. Please provide a clear reason (minimum 10 characters).
      </p>

      <div v-if="cancelError" class="p-3 rounded-[12px] bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
        {{ cancelError }}
      </div>

      <div>
        <label class="block text-xs font-semibold text-brand-dark mb-1">Cancellation Reason *</label>
        <textarea
          v-model="cancelReason"
          rows="3"
          placeholder="Explain why this project is being cancelled..."
          class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm focus:border-red-500 focus:outline-none"
        ></textarea>
      </div>

      <div class="flex justify-end gap-2 pt-2">
        <button
          type="button"
          @click="showCancelModal = false"
          class="px-4 py-2 rounded-[8px] border border-[#DCDEDD] text-sm font-semibold text-gray-700 hover:bg-gray-50"
        >
          Back
        </button>
        <button
          type="button"
          :disabled="actionLoading"
          @click="submitCancelProject"
          class="px-4 py-2 rounded-[8px] bg-red-600 hover:bg-red-700 text-white text-sm font-semibold disabled:opacity-50"
        >
          {{ actionLoading ? "Cancelling..." : "Confirm Cancel" }}
        </button>
      </div>
    </div>
  </div>
</template>

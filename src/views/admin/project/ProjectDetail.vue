<script setup>
import { useProjectStore } from "@/stores/project";
import { useTaskStore } from "@/stores/task";
import { FEATURES } from "@/config/features";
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
  Trash2,
} from "lucide-vue-next";
import { useRoute } from "vue-router";
import router from "@/router";
import { onMounted, ref, computed } from "vue";
import { formatDateOnly, calculateDuration } from "@/utils/dateUtils";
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
const {
  fetchProject,
  updateProject,
  markProjectFinished,
  cancelProject,
  deleteProject,
} = projectStore;
const toast = useToastStore();

const taskStore = useTaskStore();
const { tasks } = storeToRefs(taskStore);

const project = ref({});
const actionLoading = ref(false);

// Finish modal state
const showFinishModal = ref(false);
const finishError = ref("");

// Delete modal state
const showDeleteModal = ref(false);
const deleteError = ref("");

// Cancel modal state (optional reason)
const showCancelModal = ref(false);
const cancelReason = ref("");
const cancelError = ref("");

// Inline description edit for Finished / Cancelled projects (owner only)
const editingDescription = ref(false);
const descriptionDraft = ref("");

const openEditDescription = () => {
  descriptionDraft.value = project.value?.description || "";
  editingDescription.value = true;
};

const saveDescriptionOnly = async () => {
  actionLoading.value = true;
  try {
    const updated = await updateProject(id, { description: descriptionDraft.value });
    if (updated) {
      project.value = updated;
      editingDescription.value = false;
      toast.success("Project description updated.");
    }
  } catch (err) {
    toast.error(err?.response?.data?.message || "Failed to update description.");
  } finally {
    actionLoading.value = false;
  }
};

const openFinishModal = () => {
  finishError.value = "";
  showFinishModal.value = true;
};

const submitMarkFinished = async () => {
  finishError.value = "";
  actionLoading.value = true;
  try {
    const updated = await markProjectFinished(id);
    if (updated) {
      project.value = updated;
      showFinishModal.value = false;
      toast.success("Project marked as finished.");
    }
  } catch (err) {
    finishError.value =
      err?.response?.data?.message || "Failed to mark project as finished.";
  } finally {
    actionLoading.value = false;
  }
};

const openDeleteModal = () => {
  deleteError.value = "";
  showDeleteModal.value = true;
};

const submitDeleteProject = async () => {
  deleteError.value = "";
  actionLoading.value = true;
  try {
    const ok = await deleteProject(id);
    if (ok) {
      showDeleteModal.value = false;
      toast.success("Project deleted successfully.");
      router.push({ name: "admin.projects" });
    } else {
      deleteError.value =
        projectStore.error?.message ||
        (typeof projectStore.error === "string"
          ? projectStore.error
          : "Failed to delete project.");
    }
  } catch (err) {
    deleteError.value =
      err?.response?.data?.message || "Failed to delete project.";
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

const hasAnyBudgetInfo = computed(
  () =>
    hasBudgetAccess.value &&
    (project.value?.budget != null ||
      (project.value?.supports_sales_target && project.value?.target_sales != null))
);

const hasActiveTasks = computed(() => {
  const sourceTasks =
    tasks.value && tasks.value.length > 0
      ? tasks.value
      : project.value?.tasks || [];
  if (sourceTasks.length > 0) {
    return sourceTasks.some((t) => t.status !== "cancelled");
  }
  return Number(project.value?.tasks_count || 0) > 0;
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
            v-if="project.status"
            class="px-3 py-1 rounded-full text-xs font-semibold"
            :class="getProjectStatusColor(project.status)"
          >
            {{ getProjectStatusLabel(project.status) }}
          </span>
          <button
            v-if="project.can_mark_finished"
            type="button"
            :disabled="actionLoading"
            @click="openFinishModal"
            class="px-3 py-1.5 rounded-[8px] border border-green-300 text-green-700 hover:bg-green-50 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
          >
            <CheckCircle2 class="w-3.5 h-3.5" />
            Mark as Finished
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
          <button
            v-if="project.can_delete"
            type="button"
            :disabled="actionLoading"
            @click="openDeleteModal"
            class="px-3 py-1.5 rounded-[8px] border border-red-300 text-red-600 hover:bg-red-50 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
          >
            <Trash2 class="w-3.5 h-3.5" />
            Delete
          </button>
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
        <div v-if="aboutParagraphs.length > 0 || (project.is_read_only && project.can_edit_description)">
          <div class="flex items-center justify-between mb-2">
            <h5 class="text-brand-dark text-base font-semibold">
              About Project
            </h5>
            <button
              v-if="project.is_read_only && project.can_edit_description && !editingDescription"
              type="button"
              @click="openEditDescription"
              class="text-xs font-semibold text-[#0C51D9] hover:underline"
            >
              Edit Description
            </button>
          </div>
          <div v-if="editingDescription" class="space-y-2">
            <textarea
              v-model="descriptionDraft"
              rows="3"
              class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm focus:border-[#0C51D9] focus:outline-none"
            ></textarea>
            <div class="flex items-center gap-2">
              <button
                type="button"
                :disabled="actionLoading"
                @click="saveDescriptionOnly"
                class="px-3.5 py-1.5 rounded-[8px] bg-[#0C51D9] text-white text-xs font-semibold disabled:opacity-50"
              >
                Save Description
              </button>
              <button
                type="button"
                @click="editingDescription = false"
                class="px-3.5 py-1.5 rounded-[8px] border border-[#DCDEDD] text-xs font-semibold text-gray-600"
              >
                Cancel
              </button>
            </div>
          </div>
          <div v-else-if="aboutParagraphs.length > 0" class="text-brand-light text-sm leading-relaxed space-y-2">
            <p v-for="(paragraph, index) in aboutParagraphs" :key="index">
              {{ paragraph }}
            </p>
          </div>
          <p v-else class="text-xs text-gray-400 italic">No description provided.</p>
        </div>

        <!-- Project Members Table: Name | Job Title | Duty -->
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
          <div v-else class="overflow-x-auto border border-[#DCDEDD] rounded-[14px]">
            <table class="w-full text-sm text-left border-collapse">
              <thead>
                <tr class="bg-gray-50 border-b border-[#DCDEDD] text-xs uppercase text-gray-500">
                  <th class="py-2.5 px-4">Name</th>
                  <th class="py-2.5 px-4">Job Title</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-100">
                <tr v-for="member in project.members" :key="member.id" class="hover:bg-gray-50/60">
                  <td class="py-2.5 px-4">
                    <div class="flex items-center gap-2.5">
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
                        class="w-8 h-8 rounded-full object-cover shrink-0"
                      />
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="font-semibold text-brand-dark">
                          {{ member.employee?.user?.name || "Employee" }}
                        </span>
                        <span
                          v-if="member.role === 'PIC'"
                          class="px-1.5 py-0.5 rounded bg-green-100 text-green-700 text-[10px] font-bold"
                        >
                          PIC
                        </span>
                      </div>
                    </div>
                  </td>
                  <td class="py-2.5 px-4 text-gray-600">
                    {{ member.employee?.job_information?.job_title || "—" }}
                  </td>
                </tr>
              </tbody>
            </table>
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

      <!-- Progress Card (only shown when project has tasks) -->
      <div
        v-if="FEATURES.projectTasks && hasActiveTasks"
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

      <!-- Budget & Target Sales Info Card (ONLY shown if filled and user is authorized) -->
      <div
        v-if="hasAnyBudgetInfo"
        class="bg-white border border-[#DCDEDD] rounded-[20px] p-5 space-y-3"
      >
        <div class="flex items-center justify-between">
          <p class="text-brand-dark text-sm font-bold">Budget &amp; Target</p>
          <div
            class="w-9 h-9 bg-green-50 rounded-[10px] flex items-center justify-center"
          >
            <DollarSign class="w-4 h-4 text-green-600" />
          </div>
        </div>
        <div class="space-y-2 text-sm border-t border-gray-100 pt-3">
          <div v-if="project.budget != null" class="flex items-center justify-between">
            <span class="text-gray-500">Budget</span>
            <span class="font-bold text-brand-dark">
              {{ formatRupiah(project.budget) }}
            </span>
          </div>
          <div
            v-if="project.supports_sales_target && project.target_sales != null"
            class="flex items-center justify-between"
          >
            <span class="text-gray-500">Target Sales</span>
            <span class="font-bold text-brand-dark">
              {{ formatRupiah(project.target_sales) }}
            </span>
          </div>
        </div>
      </div>

      <!-- Schedule Card -->
      <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-5 space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <p class="text-brand-dark text-xs font-medium text-gray-500">Start Date</p>
            <p class="text-brand-dark text-base font-bold mt-0.5">
              {{ formatDateOnly(project.start_date) }}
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
              {{ formatDateOnly(project.end_date) }}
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
  <TaskBoard v-if="FEATURES.projectTasks" :project="project" @updated="handleFetchProject" />

  <!-- Mark as Finished Modal -->
  <div
    v-if="showFinishModal"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
  >
    <div class="bg-white rounded-[20px] max-w-md w-full p-6 space-y-4 shadow-xl">
      <div class="flex items-center justify-between">
        <h3 class="text-lg font-bold text-green-700 flex items-center gap-2">
          <CheckCircle2 class="w-5 h-5" /> Mark Project as Finished
        </h3>
        <button type="button" @click="showFinishModal = false" class="text-gray-400 hover:text-gray-600">&times;</button>
      </div>

      <p class="text-sm text-gray-600">
        Mark <strong>{{ project.name }}</strong> as Finished? Once finished, this project and its tasks will become read-only.
      </p>

      <div v-if="finishError" class="p-3 rounded-[12px] bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
        {{ finishError }}
      </div>

      <div class="flex justify-end gap-2 pt-2">
        <button
          type="button"
          @click="showFinishModal = false"
          class="px-4 py-2 rounded-[8px] border border-[#DCDEDD] text-sm font-semibold text-gray-700 hover:bg-gray-50"
        >
          Back
        </button>
        <button
          type="button"
          :disabled="actionLoading"
          @click="submitMarkFinished"
          class="px-4 py-2 rounded-[8px] bg-green-600 hover:bg-green-700 text-white text-sm font-semibold disabled:opacity-50"
        >
          {{ actionLoading ? "Saving..." : "Confirm Finish" }}
        </button>
      </div>
    </div>
  </div>

  <!-- Delete Project Modal -->
  <div
    v-if="showDeleteModal"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
  >
    <div class="bg-white rounded-[20px] max-w-md w-full p-6 space-y-4 shadow-xl">
      <div class="flex items-center justify-between">
        <h3 class="text-lg font-bold text-red-700 flex items-center gap-2">
          <Trash2 class="w-5 h-5" /> Delete Project
        </h3>
        <button type="button" @click="showDeleteModal = false" class="text-gray-400 hover:text-gray-600">&times;</button>
      </div>

      <p class="text-sm text-gray-600">
        Are you sure you want to delete <strong>{{ project.name }}</strong>? This project will be removed from lists, dashboards, and reports.
      </p>

      <div v-if="deleteError" class="p-3 rounded-[12px] bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
        {{ deleteError }}
      </div>

      <div class="flex justify-end gap-2 pt-2">
        <button
          type="button"
          @click="showDeleteModal = false"
          class="px-4 py-2 rounded-[8px] border border-[#DCDEDD] text-sm font-semibold text-gray-700 hover:bg-gray-50"
        >
          Cancel
        </button>
        <button
          type="button"
          :disabled="actionLoading"
          @click="submitDeleteProject"
          class="px-4 py-2 rounded-[8px] bg-red-600 hover:bg-red-700 text-white text-sm font-semibold disabled:opacity-50"
        >
          {{ actionLoading ? "Deleting..." : "Confirm Delete" }}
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
        Are you sure you want to cancel this project? You may optionally provide a reason.
      </p>

      <div v-if="cancelError" class="p-3 rounded-[12px] bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
        {{ cancelError }}
      </div>

      <div>
        <label class="block text-xs font-semibold text-brand-dark mb-1">Cancellation Reason (Optional)</label>
        <textarea
          v-model="cancelReason"
          rows="3"
          placeholder="Optional reason for cancellation..."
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

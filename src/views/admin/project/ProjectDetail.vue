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
} from "lucide-vue-next";
import { useRoute } from "vue-router";
import router from "@/router";
import { onMounted, ref, computed } from "vue";
import { formatDate, calculateDuration } from "@/utils/dateUtils";
import { formatRupiah } from "@/utils/formatUtils";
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
const { fetchProject } = projectStore;

const taskStore = useTaskStore();
const { tasks } = storeToRefs(taskStore);

const project = ref({});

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
  () => project.value && Object.prototype.hasOwnProperty.call(project.value, "budget")
);

const projectProgress = computed(() => {
  if (tasks.value && tasks.value.length > 0) {
    const totalTasks = tasks.value.length;
    const completedTasks = tasks.value.filter(
      (task) => task.status === "done"
    ).length;
    return Math.round((completedTasks / totalTasks) * 100);
  }
  if (project.value?.tasks && project.value.tasks.length > 0) {
    const totalTasks = project.value.tasks.length;
    const completedTasks = project.value.tasks.filter(
      (task) => task.status === "done"
    ).length;
    return Math.round((completedTasks / totalTasks) * 100);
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
    class="mb-4 p-4 rounded-[16px] bg-amber-50 border border-amber-200 flex items-center gap-3 text-amber-800 text-sm font-medium"
  >
    <Lock class="w-4 h-4 shrink-0" />
    <span>
      This project is marked as <strong>{{ getProjectStatusLabel(project.status) }}</strong>. Tasks are read-only (only Super Admin / Admin can modify tasks).
    </span>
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
          <span
            v-if="project.priority"
            class="px-3 py-1 rounded-full text-xs font-semibold"
            :class="getPriorityColor(project.priority)"
          >
            {{ _.capitalize(project.priority) }}
          </span>
          <RouterLink
            v-if="can('project-edit') && project.id"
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

      <!-- Budget Card (ONLY shown if API returned budget for authorized roles) -->
      <div
        v-if="hasBudgetAccess"
        class="bg-white border border-[#DCDEDD] rounded-[20px] p-5"
      >
        <div class="flex items-center justify-between">
          <div>
            <p class="text-brand-dark text-sm font-medium">Budget</p>
            <p class="text-brand-dark text-xl font-extrabold leading-none my-2">
              {{ project.budget ? formatRupiah(project.budget) : "-" }}
            </p>
            <p class="text-success text-xs font-medium">Authorized budget view</p>
          </div>
          <div
            class="w-12 h-12 bg-green-50 rounded-[14px] flex items-center justify-center"
          >
            <DollarSign class="w-6 h-6 text-green-600" />
          </div>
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
  <TaskBoard :project="project" />
</template>

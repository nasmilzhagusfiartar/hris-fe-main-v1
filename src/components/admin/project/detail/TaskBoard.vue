<script setup>
import { ref, computed, onMounted } from "vue";
import { ListChecks, Plus, Search, Lock } from "lucide-vue-next";
import { VueDraggableNext } from "vue-draggable-next";
import { useTaskStore } from "@/stores/task";
import { useAuthStore } from "@/stores/auth";
import { useToastStore } from "@/stores/toast";
import { storeToRefs } from "pinia";
import { useRoute } from "vue-router";
import { can } from "@/helpers/permissionHelper";
import TaskCard from "./TaskCard.vue";
import TaskDetailModal from "./TaskDetailModal.vue";
import TaskCreateModal from "./TaskCreateModal.vue";
import SearchInput from "@/components/common/SearchInput.vue";

const props = defineProps({
  project: {
    type: Object,
    default: () => ({}),
  },
});

const route = useRoute();
const toast = useToastStore();
const authStore = useAuthStore();
const { user } = storeToRefs(authStore);

const taskStore = useTaskStore();
const { tasks } = storeToRefs(taskStore);
const { fetchProjectTasks, updateTaskStatus, createTask, deleteTask } =
  taskStore;

const searchQuery = ref("");
const isModalOpen = ref(false);
const selectedTaskId = ref(null);
const isCreateModalOpen = ref(false);

const isProjectLocked = computed(() => Boolean(props.project?.is_read_only));

const isReviewer = computed(
  () => Boolean(props.project?.is_owner || props.project?.is_pic) && !isProjectLocked.value
);

const currentEmployeeId = computed(() => user.value?.employee_profile?.id ?? null);

const canCreateTask = computed(
  () => isReviewer.value && (can("task-create") || Boolean(props.project?.is_pic))
);

const canManageTasks = computed(() => isReviewer.value);

const showReturnModal = ref(false);
const returnTargetTask = ref(null);
const returnNote = ref("");

const openReturnModal = (task) => {
  returnTargetTask.value = task;
  returnNote.value = "";
  showReturnModal.value = true;
};

const confirmReturnTask = async () => {
  if (!returnTargetTask.value) return;
  try {
    await updateTaskStatus(
      returnTargetTask.value.id,
      "in_progress",
      returnNote.value.trim() || null
    );
    showReturnModal.value = false;
    returnTargetTask.value = null;
    toast.success("Task returned to In Progress.");
  } catch (error) {
    toast.error(error?.response?.data?.message || "Failed to return task.");
    await fetchProjectTasks(route.params.id);
  }
};

const projectMembers = computed(() => props.project?.members || []);

const filteredTasks = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return tasks.value;
  return tasks.value.filter(
    (t) =>
      (t.name || "").toLowerCase().includes(q) ||
      (t.description || "").toLowerCase().includes(q) ||
      (t.assignee?.user?.name || "").toLowerCase().includes(q)
  );
});

const selectedTask = computed(() => {
  if (!selectedTaskId.value) return null;
  return tasks.value.find((task) => task.id === selectedTaskId.value) || null;
});

const openTaskDetail = (task) => {
  selectedTaskId.value = task.id;
  isModalOpen.value = true;
};

const closeTaskDetail = () => {
  isModalOpen.value = false;
  selectedTaskId.value = null;
};

const openCreateModal = () => {
  if (!canCreateTask.value) return;
  isCreateModalOpen.value = true;
};

const closeCreateModal = () => {
  isCreateModalOpen.value = false;
};

const handleCreateTask = async (taskData) => {
  try {
    const created = await createTask(taskData);
    if (created) {
      toast.success("Task created successfully");
      await fetchProjectTasks(route.params.id);
    } else if (taskStore.error) {
      const msg =
        typeof taskStore.error === "string"
          ? taskStore.error
          : Object.values(taskStore.error).flat()[0] || "Failed to create task";
      toast.error(msg);
    }
  } catch (error) {
    toast.error("Failed to create task");
  }
};

const handleDeleteTask = async (taskId) => {
  try {
    await deleteTask(taskId);
    await fetchProjectTasks(route.params.id);
  } catch (error) {
    toast.error("Failed to delete task");
  }
};

const moveTaskToStatus = async (task, newStatus) => {
  if (!task || task.status === newStatus) return;
  try {
    await updateTaskStatus(task.id, newStatus);
  } catch (error) {
    const msg =
      error?.response?.data?.message ||
      "You do not have permission to change this task's status.";
    toast.error(msg);
    await fetchProjectTasks(route.params.id);
  }
};

const todoTask = computed({
  get: () => filteredTasks.value.filter((task) => task.status === "todo"),
  set: (value) => {
    const movedTask = value.find((task) => task.status !== "todo");
    if (movedTask) moveTaskToStatus(movedTask, "todo");
  },
});

const inProgressTasks = computed({
  get: () =>
    filteredTasks.value.filter((task) => task.status === "in_progress"),
  set: (value) => {
    const movedTask = value.find((task) => task.status !== "in_progress");
    if (movedTask) moveTaskToStatus(movedTask, "in_progress");
  },
});

const reviewTasks = computed({
  get: () => filteredTasks.value.filter((task) => task.status === "review"),
  set: (value) => {
    const movedTask = value.find((task) => task.status !== "review");
    if (movedTask) moveTaskToStatus(movedTask, "review");
  },
});

const doneTasks = computed({
  get: () => filteredTasks.value.filter((task) => task.status === "done"),
  set: (value) => {
    const movedTask = value.find((task) => task.status !== "done");
    if (movedTask) moveTaskToStatus(movedTask, "done");
  },
});

onMounted(async () => {
  const projectId = route.params.id;
  if (projectId) {
    await fetchProjectTasks(projectId);
  }
});
</script>

<template>
  <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6">
    <div class="flex flex-wrap items-center justify-between gap-4 mb-6">
      <div class="flex items-center gap-3">
        <div
          class="w-12 h-12 bg-purple-50 rounded-[12px] flex items-center justify-center"
        >
          <ListChecks class="w-6 h-6 text-purple-600" />
        </div>
        <div>
          <h3 class="text-brand-dark text-xl font-bold">Project Tasks</h3>
          <p class="text-brand-light text-sm font-normal">
            Manage and track all event/project tasks
          </p>
        </div>
      </div>

      <div v-if="isProjectLocked" class="flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50 px-3 py-2 rounded-lg border border-amber-200">
        <Lock class="w-3.5 h-3.5" />
        Tasks Read-Only
      </div>
      <button
        v-else-if="canCreateTask"
        @click="openCreateModal"
        class="btn-primary rounded-[8px] border border-[#2151A0] hover:brightness-110 focus:ring-2 focus:ring-[#0C51D9] transition-all duration-300 blue-gradient blue-btn-shadow px-4 py-3 flex items-center gap-2"
      >
        <Plus class="w-4 h-4 text-white" />
        <span class="text-brand-white text-sm font-semibold"
          >Create New Task</span
        >
      </button>
    </div>

    <!-- Tasks Filter -->
    <div class="mb-6">
      <SearchInput
        v-model="searchQuery"
        placeholder="Search tasks by title, description, or assignee..."
        aria-label="Search project tasks"
      />
    </div>

    <!-- Task Management Columns -->
    <div
      class="flex gap-4 overflow-x-auto pb-4 snap-x snap-mandatory scrollbar-thin scrollbar-thumb-gray-400 scrollbar-track-gray-100"
    >
      <!-- To Do Column -->
      <div class="bg-gray-50 rounded-[16px] p-4 flex-shrink-0 w-[82vw] sm:w-72 snap-start">
        <div class="flex items-center justify-between mb-4">
          <div class="flex items-center gap-2">
            <div class="w-3 h-3 bg-gray-400 rounded-full"></div>
            <h4 class="text-brand-dark text-base font-semibold">To Do</h4>
          </div>
          <span
            class="bg-gray-200 text-gray-700 px-2 py-1 rounded-full text-xs font-medium"
          >
            {{ todoTask.length }}
          </span>
        </div>
        <VueDraggableNext
          v-model="todoTask"
          group="tasks"
          :disabled="isProjectLocked"
          class="space-y-3 min-h-[400px] max-h-[600px] overflow-y-auto scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-transparent pr-2"
          :animation="200"
        >
          <TaskCard
            v-for="task in todoTask"
            :key="task.id"
            :task="task"
            :is-reviewer="isReviewer"
            :current-employee-id="currentEmployeeId"
            :is-locked="isProjectLocked"
            @click="openTaskDetail(task)"
            @transition="(st) => moveTaskToStatus(task, st)"
            @return-task="openReturnModal(task)"
          />
        </VueDraggableNext>
      </div>

      <!-- In Progress Column -->
      <div class="bg-blue-50 rounded-[16px] p-4 flex-shrink-0 w-[82vw] sm:w-72 snap-start">
        <div class="flex items-center justify-between mb-4">
          <div class="flex items-center gap-2">
            <div class="w-3 h-3 bg-blue-500 rounded-full"></div>
            <h4 class="text-brand-dark text-base font-semibold">In Progress</h4>
          </div>
          <span
            class="bg-blue-200 text-blue-700 px-2 py-1 rounded-full text-xs font-medium"
          >
            {{ inProgressTasks.length }}
          </span>
        </div>
        <VueDraggableNext
          v-model="inProgressTasks"
          group="tasks"
          :disabled="isProjectLocked"
          class="space-y-3 min-h-[400px] max-h-[600px] overflow-y-auto scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-transparent pr-2"
          :animation="200"
        >
          <TaskCard
            v-for="task in inProgressTasks"
            :key="task.id"
            :task="task"
            :is-reviewer="isReviewer"
            :current-employee-id="currentEmployeeId"
            :is-locked="isProjectLocked"
            @click="openTaskDetail(task)"
            @transition="(st) => moveTaskToStatus(task, st)"
            @return-task="openReturnModal(task)"
          />
        </VueDraggableNext>
      </div>

      <!-- Review Column -->
      <div class="bg-yellow-50 rounded-[16px] p-4 flex-shrink-0 w-[82vw] sm:w-72 snap-start">
        <div class="flex items-center justify-between mb-4">
          <div class="flex items-center gap-2">
            <div class="w-3 h-3 bg-yellow-500 rounded-full"></div>
            <h4 class="text-brand-dark text-base font-semibold">Review</h4>
          </div>
          <span
            class="bg-yellow-200 text-yellow-700 px-2 py-1 rounded-full text-xs font-medium"
          >
            {{ reviewTasks.length }}
          </span>
        </div>
        <VueDraggableNext
          v-model="reviewTasks"
          group="tasks"
          :disabled="isProjectLocked"
          class="space-y-3 min-h-[400px] max-h-[600px] overflow-y-auto scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-transparent pr-2"
          :animation="200"
        >
          <TaskCard
            v-for="task in reviewTasks"
            :key="task.id"
            :task="task"
            :is-reviewer="isReviewer"
            :current-employee-id="currentEmployeeId"
            :is-locked="isProjectLocked"
            @click="openTaskDetail(task)"
            @transition="(st) => moveTaskToStatus(task, st)"
            @return-task="openReturnModal(task)"
          />
        </VueDraggableNext>
      </div>

      <!-- Done Column -->
      <div class="bg-green-50 rounded-[16px] p-4 flex-shrink-0 w-[82vw] sm:w-72 snap-start">
        <div class="flex items-center justify-between mb-4">
          <div class="flex items-center gap-2">
            <div class="w-3 h-3 bg-green-500 rounded-full"></div>
            <h4 class="text-brand-dark text-base font-semibold">Done</h4>
          </div>
          <span
            class="bg-green-200 text-green-700 px-2 py-1 rounded-full text-xs font-medium"
          >
            {{ doneTasks.length }}
          </span>
        </div>
        <VueDraggableNext
          v-model="doneTasks"
          group="tasks"
          :disabled="isProjectLocked"
          class="space-y-3 min-h-[400px] max-h-[600px] overflow-y-auto scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-transparent pr-2"
          :animation="200"
        >
          <TaskCard
            v-for="task in doneTasks"
            :key="task.id"
            :task="task"
            :is-reviewer="isReviewer"
            :current-employee-id="currentEmployeeId"
            :is-locked="isProjectLocked"
            @click="openTaskDetail(task)"
            @transition="(st) => moveTaskToStatus(task, st)"
            @return-task="openReturnModal(task)"
          />
        </VueDraggableNext>
      </div>
    </div>

    <!-- Task Detail Modal -->
    <TaskDetailModal
      :task="selectedTask"
      :is-open="isModalOpen"
      :project-id="parseInt(route.params.id)"
      :members="projectMembers"
      :read-only="!canManageTasks"
      :is-project-locked="isProjectLocked"
      @close="closeTaskDetail"
      @deleted="handleDeleteTask"
    />

    <!-- Task Create Modal -->
    <TaskCreateModal
      :is-open="isCreateModalOpen"
      :project-id="route.params.id"
      :members="projectMembers"
      @close="closeCreateModal"
      @created="handleCreateTask"
    />

    <!-- Return Task Modal (PIC/Owner) -->
    <div
      v-if="showReturnModal"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div class="bg-white rounded-[20px] max-w-md w-full p-6 space-y-4 shadow-xl">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-bold text-brand-dark">Return Task to In Progress</h3>
          <button type="button" @click="showReturnModal = false" class="text-gray-400 hover:text-gray-600">&times;</button>
        </div>
        <p class="text-xs text-gray-600">
          Task: <strong>{{ returnTargetTask?.name }}</strong>
        </p>
        <div>
          <label class="block text-xs font-semibold text-brand-dark mb-1">Review Note (Optional)</label>
          <textarea
            v-model="returnNote"
            rows="3"
            placeholder="Add feedback or what needs to be revised..."
            class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm focus:border-[#0C51D9] focus:outline-none"
          ></textarea>
        </div>
        <div class="flex justify-end gap-2">
          <button
            type="button"
            @click="showReturnModal = false"
            class="px-4 py-2 rounded-[8px] border border-[#DCDEDD] text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="button"
            @click="confirmReturnTask"
            class="px-4 py-2 rounded-[8px] bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold"
          >
            Return Task
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

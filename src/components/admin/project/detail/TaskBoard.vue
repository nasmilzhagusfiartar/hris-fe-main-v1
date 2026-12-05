<script setup>
import { ref, computed, onMounted } from "vue";
import { ListChecks, Plus, Lock } from "lucide-vue-next";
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
const activeMobileColumn = ref("todo");

const isProjectLocked = computed(() => Boolean(props.project?.is_read_only));

const isReviewer = computed(
  () =>
    Boolean(props.project?.is_owner || props.project?.is_pic) &&
    !isProjectLocked.value
);

const currentEmployeeId = computed(
  () => user.value?.employee_profile?.id ?? null
);

const canCreateTask = computed(
  () => isReviewer.value && (can("task-create") || Boolean(props.project?.is_pic))
);

const canManageTasks = computed(() => isReviewer.value);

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
    filteredTasks.value.filter(
      (task) => task.status === "in_progress" || task.status === "review"
    ),
  set: (value) => {
    const movedTask = value.find(
      (task) => task.status !== "in_progress" && task.status !== "review"
    );
    if (movedTask) moveTaskToStatus(movedTask, "in_progress");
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
            Drag cards or use the card menu to move tasks
          </p>
        </div>
      </div>

      <div
        v-if="isProjectLocked"
        class="flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50 px-3 py-2 rounded-lg border border-amber-200"
      >
        <Lock class="w-3.5 h-3.5" />
        Tasks Read-Only
      </div>
      <div v-else-if="canCreateTask" class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          @click="openCreateModal"
          class="btn-primary rounded-[8px] border border-[#2151A0] hover:brightness-110 focus:ring-2 focus:ring-[#0C51D9] transition-all duration-300 blue-gradient blue-btn-shadow px-4 py-2.5 flex items-center gap-2"
        >
          <Plus class="w-4 h-4 text-white" />
          <span class="text-brand-white text-sm font-semibold">Add Task</span>
        </button>
      </div>
    </div>

    <!-- Empty State when no tasks yet -->
    <div
      v-if="tasks.length === 0"
      class="py-10 px-4 text-center bg-gray-50 border border-dashed border-gray-200 rounded-[16px]"
    >
      <p class="text-sm text-gray-600">
        No tasks yet. Add tasks if this project needs them.
      </p>
    </div>

    <!-- Tasks Filter & 3-Column Board (To Do, In Progress, Done) -->
    <template v-else>
      <div class="mb-4">
        <SearchInput
          v-model="searchQuery"
          placeholder="Search tasks by title, notes, or assignee..."
          aria-label="Search project tasks"
        />
      </div>

      <!-- Mobile Column Tabs (shown only on small screens) -->
      <div class="grid grid-cols-3 gap-2 mb-4 md:hidden">
        <button
          type="button"
          @click="activeMobileColumn = 'todo'"
          :class="
            activeMobileColumn === 'todo'
              ? 'bg-gray-800 text-white border-gray-800'
              : 'bg-gray-50 text-gray-700 border-gray-200'
          "
          class="px-2 py-2 rounded-xl border text-xs font-semibold text-center transition-colors"
        >
          To Do ({{ todoTask.length }})
        </button>
        <button
          type="button"
          @click="activeMobileColumn = 'in_progress'"
          :class="
            activeMobileColumn === 'in_progress'
              ? 'bg-blue-600 text-white border-blue-600'
              : 'bg-blue-50 text-blue-700 border-blue-200'
          "
          class="px-2 py-2 rounded-xl border text-xs font-semibold text-center transition-colors"
        >
          In Progress ({{ inProgressTasks.length }})
        </button>
        <button
          type="button"
          @click="activeMobileColumn = 'done'"
          :class="
            activeMobileColumn === 'done'
              ? 'bg-green-600 text-white border-green-600'
              : 'bg-green-50 text-green-700 border-green-200'
          "
          class="px-2 py-2 rounded-xl border text-xs font-semibold text-center transition-colors"
        >
          Done ({{ doneTasks.length }})
        </button>
      </div>

      <!-- Task Management Columns -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 pb-2">
        <!-- To Do Column -->
        <div
          :class="[
            'bg-gray-50 rounded-[16px] p-4',
            activeMobileColumn === 'todo' ? 'block' : 'hidden md:block',
          ]"
        >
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
            filter=".task-locked"
            :prevent-on-filter="false"
            :delay="150"
            :delay-on-touch-only="true"
            :touch-start-threshold="5"
            :disabled="isProjectLocked"
            class="space-y-3 min-h-[260px] max-h-[600px] overflow-y-auto scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-transparent pr-1"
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
            />
          </VueDraggableNext>
        </div>

        <!-- In Progress Column -->
        <div
          :class="[
            'bg-blue-50 rounded-[16px] p-4',
            activeMobileColumn === 'in_progress' ? 'block' : 'hidden md:block',
          ]"
        >
          <div class="flex items-center justify-between mb-4">
            <div class="flex items-center gap-2">
              <div class="w-3 h-3 bg-blue-500 rounded-full"></div>
              <h4 class="text-brand-dark text-base font-semibold">
                In Progress
              </h4>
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
            filter=".task-locked"
            :prevent-on-filter="false"
            :delay="150"
            :delay-on-touch-only="true"
            :touch-start-threshold="5"
            :disabled="isProjectLocked"
            class="space-y-3 min-h-[260px] max-h-[600px] overflow-y-auto scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-transparent pr-1"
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
            />
          </VueDraggableNext>
        </div>

        <!-- Done Column -->
        <div
          :class="[
            'bg-green-50 rounded-[16px] p-4',
            activeMobileColumn === 'done' ? 'block' : 'hidden md:block',
          ]"
        >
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
            filter=".task-locked"
            :prevent-on-filter="false"
            :delay="150"
            :delay-on-touch-only="true"
            :touch-start-threshold="5"
            :disabled="isProjectLocked"
            class="space-y-3 min-h-[260px] max-h-[600px] overflow-y-auto scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-transparent pr-1"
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
            />
          </VueDraggableNext>
        </div>
      </div>
    </template>

    <!-- Task Detail Modal -->
    <TaskDetailModal
      :task="selectedTask"
      :is-open="isModalOpen"
      :project-id="parseInt(route.params.id)"
      :members="projectMembers"
      :read-only="!canManageTasks"
      :is-project-locked="isProjectLocked"
      :current-employee-id="currentEmployeeId"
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
  </div>
</template>

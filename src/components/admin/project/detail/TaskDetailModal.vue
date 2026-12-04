<script setup>
import { ref, computed, watch } from "vue";
import {
  X,
  User,
  Calendar,
  Tag,
  AlignLeft,
  Search,
  SearchX,
  UserCheck,
  ChevronDown,
  Pencil,
  Check,
} from "lucide-vue-next";
import { getPriorityColor } from "@/utils/styleHelpers";
import { formatDate } from "@/utils/dateUtils";
import { useTaskStore } from "@/stores/task";
import { useToastStore } from "@/stores/toast";
import { getImageUrl, handleImageError } from "@/helpers/imageHelper";
import { can } from "@/helpers/permissionHelper";
import ConfirmationModal from "@/components/common/ConfirmationModal.vue";

const props = defineProps({
  task: {
    type: Object,
    default: null,
  },
  isOpen: {
    type: Boolean,
    default: false,
  },
  projectId: {
    type: Number,
    required: true,
  },
  members: {
    type: Array,
    default: () => [],
  },
  readOnly: {
    type: Boolean,
    default: false,
  },
  isProjectLocked: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(["close", "deleted", "assigneeChanged", "updated"]);

const toast = useToastStore();
const taskStore = useTaskStore();
const { updateTask, updateTaskStatus, fetchProjectTasks } = taskStore;

const assigneeDropdown = ref(false);
const dueDateEditing = ref(false);
const searchAssignee = ref("");
const selectedAssignee = ref(null);
const editedDueDate = ref("");
const showDeleteConfirmModal = ref(false);

const canDeleteTask = computed(
  () => can("task-delete") && !props.readOnly && !props.isProjectLocked
);

const filteredMembers = computed(() => {
  const q = searchAssignee.value.trim().toLowerCase();
  const list = (props.members || []).map((m) => m.employee || m).filter(Boolean);
  if (!q) return list;
  return list.filter((emp) => {
    const name = (emp.user?.name || "").toLowerCase();
    const title = (emp.job_information?.job_title || "").toLowerCase();
    return name.includes(q) || title.includes(q);
  });
});

const closeModal = () => {
  showDeleteConfirmModal.value = false;
  assigneeDropdown.value = false;
  dueDateEditing.value = false;
  emit("close");
};

const handleDelete = () => {
  showDeleteConfirmModal.value = true;
};

const confirmDeleteTask = () => {
  showDeleteConfirmModal.value = false;
  emit("deleted", props.task.id);
  closeModal();
};

const toggleAssigneeDropdown = () => {
  if (props.readOnly) return;
  assigneeDropdown.value = !assigneeDropdown.value;
  if (assigneeDropdown.value) {
    searchAssignee.value = "";
  }
};

const handleSelectAssignee = async (employee) => {
  try {
    await updateTask(props.task.id, { assignee_id: employee.id });
    selectedAssignee.value = employee;
    await fetchProjectTasks(props.projectId);
    emit("assigneeChanged", employee);
    emit("updated");
    assigneeDropdown.value = false;
  } catch (error) {
    toast.error("Failed to update assignee.");
    assigneeDropdown.value = false;
  }
};

const handleRemoveAssignee = async () => {
  try {
    await updateTask(props.task.id, { assignee_id: "" });
    selectedAssignee.value = null;
    await fetchProjectTasks(props.projectId);
    emit("assigneeChanged", null);
    emit("updated");
  } catch (error) {
    toast.error("Failed to remove assignee.");
  }
};

const toggleDueDateEdit = () => {
  if (props.readOnly) return;
  dueDateEditing.value = !dueDateEditing.value;
  if (dueDateEditing.value && props.task?.due_date) {
    editedDueDate.value = String(props.task.due_date).slice(0, 10);
  }
};

const handleUpdateDueDate = async () => {
  try {
    await updateTask(props.task.id, { due_date: editedDueDate.value });
    await fetchProjectTasks(props.projectId);
    emit("updated");
    dueDateEditing.value = false;
  } catch (error) {
    toast.error("Failed to update due date.");
    dueDateEditing.value = false;
  }
};

const handleStatusChange = async (event) => {
  const newStatus = event.target.value;
  if (!props.task || newStatus === props.task.status) return;
  try {
    await updateTaskStatus(props.task.id, newStatus);
    await fetchProjectTasks(props.projectId);
    emit("updated");
  } catch (error) {
    const msg =
      error?.response?.data?.message ||
      "You do not have permission to change this task's status.";
    toast.error(msg);
    await fetchProjectTasks(props.projectId);
  }
};

const cancelDueDateEdit = () => {
  dueDateEditing.value = false;
  editedDueDate.value = props.task?.due_date || "";
};

watch(
  () => props.task,
  (newTask) => {
    if (newTask) {
      selectedAssignee.value = newTask.assignee || null;
      if (newTask.due_date && !dueDateEditing.value) {
        editedDueDate.value = String(newTask.due_date).slice(0, 10);
      }
    }
  },
  { deep: true, immediate: true }
);
</script>

<template>
  <Transition name="modal">
    <div
      v-if="isOpen && task"
      class="fixed inset-0 z-50 overflow-y-auto"
      @click.self="closeModal"
    >
      <div
        class="fixed inset-0 bg-black bg-opacity-50 transition-opacity"
      ></div>

      <div class="flex min-h-screen items-center justify-center p-4">
        <div
          class="relative bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col"
          @click.stop
        >
          <!-- Modal Header -->
          <div
            class="flex items-start justify-between p-6 border-b border-gray-200"
          >
            <div class="flex-1">
              <div class="flex items-center gap-3 mb-2">
                <Tag class="w-5 h-5 text-gray-400" />
                <h2 class="text-2xl font-bold text-gray-900">
                  {{ task.name }}
                </h2>
              </div>
              <p class="text-sm text-gray-500">
                in list
                <span class="font-semibold capitalize">{{
                  task.status.replace("_", " ")
                }}</span>
              </p>
            </div>
            <button
              type="button"
              @click="closeModal"
              class="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X class="w-5 h-5 text-gray-500" />
            </button>
          </div>

          <!-- Modal Body -->
          <div class="flex-1 overflow-y-auto p-6">
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <!-- Main Content -->
              <div class="lg:col-span-2 space-y-6">
                <div>
                  <div class="flex items-center gap-2 mb-3">
                    <Tag class="w-4 h-4 text-gray-500" />
                    <h3 class="text-sm font-semibold text-gray-700">
                      Priority
                    </h3>
                  </div>
                  <span
                    :class="getPriorityColor(task.priority)"
                    class="px-3 py-1.5 rounded-lg text-sm font-semibold capitalize"
                  >
                    {{ task.priority }}
                  </span>
                </div>

                <div>
                  <div class="flex items-center gap-2 mb-3">
                    <AlignLeft class="w-4 h-4 text-gray-500" />
                    <h3 class="text-sm font-semibold text-gray-700">
                      Description
                    </h3>
                  </div>
                  <div
                    class="bg-gray-50 rounded-lg p-4 text-sm text-gray-600 leading-relaxed min-h-[100px]"
                  >
                    <p v-if="task.description">{{ task.description }}</p>
                    <p v-else class="text-gray-400 italic">
                      No description added
                    </p>
                  </div>
                </div>
              </div>

              <!-- Sidebar -->
              <div class="space-y-6">
                <!-- Assignee -->
                <div class="relative">
                  <h3
                    class="text-xs font-semibold text-gray-500 uppercase mb-3"
                  >
                    Assignee
                  </h3>

                  <div
                    class="p-3 bg-gray-50 rounded-lg border border-gray-200 mb-2"
                    v-if="selectedAssignee"
                  >
                    <div class="flex items-center gap-3">
                      <img
                        :src="getImageUrl(selectedAssignee?.user?.profile_photo, selectedAssignee?.user?.name || 'User')"
                        :alt="selectedAssignee?.user?.name"
                        @error="handleImageError($event, selectedAssignee?.user?.name || 'User')"
                        class="w-10 h-10 rounded-full object-cover"
                        v-if="selectedAssignee?.user?.profile_photo"
                      />
                      <div
                        class="w-10 h-10 rounded-full flex items-center justify-center bg-gray-100"
                        v-else
                      >
                        <User class="w-4 h-4 text-gray-400" />
                      </div>
                      <div class="flex-1 min-w-0">
                        <h4 class="text-sm font-semibold text-gray-900 truncate">
                          {{ selectedAssignee?.user?.name }}
                        </h4>
                        <p class="text-xs text-gray-500 truncate">
                          {{ selectedAssignee?.job_information?.job_title }}
                        </p>
                      </div>
                      <button
                        v-if="!readOnly"
                        type="button"
                        @click="handleRemoveAssignee"
                        class="text-gray-400 hover:text-red-600 transition-colors"
                      >
                        <X class="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <p v-else-if="readOnly" class="text-sm text-gray-400 italic">
                    Unassigned
                  </p>

                  <button
                    v-if="!readOnly"
                    type="button"
                    class="w-full border border-gray-200 rounded-lg hover:border-[#0C51D9] hover:bg-gray-50 transition-all px-3 py-2 flex items-center gap-3 text-left"
                    @click="toggleAssigneeDropdown"
                  >
                    <UserCheck class="w-4 h-4 text-gray-400" />
                    <span class="text-sm font-medium text-gray-700 flex-1">
                      {{
                        selectedAssignee ? "Change assignee" : "Select assignee"
                      }}
                    </span>
                    <ChevronDown
                      class="w-4 h-4 text-gray-400 transition-transform"
                      :class="{ 'rotate-180': assigneeDropdown }"
                    />
                  </button>

                  <div
                    v-if="assigneeDropdown && !readOnly"
                    class="absolute top-full left-0 right-0 mt-2 bg-white border border-gray-200 rounded-lg shadow-lg z-10 max-h-80 overflow-hidden flex flex-col"
                  >
                    <div class="p-3 border-b border-gray-200">
                      <div class="relative flex items-center">
                        <Search
                          class="w-4 h-4 text-gray-400 absolute left-3 pointer-events-none"
                        />
                        <input
                          type="text"
                          v-model="searchAssignee"
                          placeholder="Search project members..."
                          class="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:border-[#0C51D9] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div class="overflow-y-auto max-h-64">
                      <button
                        v-for="employee in filteredMembers"
                        :key="employee.id"
                        type="button"
                        @click="handleSelectAssignee(employee)"
                        class="w-full p-3 hover:bg-gray-50 transition-colors flex items-center gap-3 text-left"
                      >
                        <img
                          :src="getImageUrl(employee.user?.profile_photo, employee.user?.name || 'User')"
                          :alt="employee.user?.name"
                          @error="handleImageError($event, employee.user?.name || 'User')"
                          class="w-8 h-8 rounded-full object-cover"
                          v-if="employee.user?.profile_photo"
                        />
                        <div
                          class="w-8 h-8 rounded-full flex items-center justify-center bg-gray-100"
                          v-else
                        >
                          <User class="w-3 h-3 text-gray-400" />
                        </div>
                        <div class="flex-1 min-w-0">
                          <p class="text-sm font-medium text-gray-900 truncate">
                            {{ employee.user?.name }}
                          </p>
                          <p class="text-xs text-gray-500 truncate">
                            {{ employee.job_information?.job_title }}
                          </p>
                        </div>
                      </button>

                      <div
                        v-if="filteredMembers.length === 0"
                        class="p-4 text-center"
                      >
                        <SearchX class="w-8 h-8 text-gray-400 mx-auto mb-2" />
                        <p class="text-sm text-gray-500">
                          No active project members found
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Due Date -->
                <div>
                  <div class="flex items-center justify-between mb-3">
                    <h3 class="text-xs font-semibold text-gray-500 uppercase">
                      Due Date
                    </h3>
                    <button
                      v-if="!dueDateEditing && !readOnly"
                      type="button"
                      @click="toggleDueDateEdit"
                      class="text-gray-400 hover:text-[#0C51D9]"
                    >
                      <Pencil class="w-3 h-3" />
                    </button>
                  </div>

                  <div v-if="!dueDateEditing" class="flex items-center gap-2">
                    <div class="p-2 bg-gray-100 rounded-lg">
                      <Calendar class="w-4 h-4 text-gray-600" />
                    </div>
                    <p class="text-sm font-medium text-gray-900">
                      {{ task.due_date ? formatDate(task.due_date) : "Not set" }}
                    </p>
                  </div>

                  <div v-else class="space-y-2">
                    <input
                      type="date"
                      v-model="editedDueDate"
                      class="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:border-[#0C51D9] focus:outline-none"
                    />
                    <div class="flex gap-2">
                      <button
                        type="button"
                        @click="handleUpdateDueDate"
                        class="flex-1 px-3 py-1.5 bg-[#0C51D9] text-white rounded-lg text-xs font-medium hover:bg-[#0a42b3] flex items-center justify-center gap-1"
                      >
                        <Check class="w-3 h-3" />
                        Save
                      </button>
                      <button
                        type="button"
                        @click="cancelDueDateEdit"
                        class="flex-1 px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg text-xs font-medium hover:bg-gray-200"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>

                <!-- Status -->
                <div>
                  <h3
                    class="text-xs font-semibold text-gray-500 uppercase mb-3"
                  >
                    Status
                  </h3>
                  <select
                    v-if="!isProjectLocked"
                    :value="task.status"
                    @change="handleStatusChange"
                    class="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-medium text-gray-700"
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="review">Review</option>
                    <option value="done">Done</option>
                  </select>
                  <div
                    v-else
                    class="px-3 py-2 bg-gray-100 rounded-lg text-sm font-medium text-gray-700 capitalize"
                  >
                    {{ task.status.replace("_", " ") }}
                  </div>
                </div>

                <!-- Actions -->
                <div v-if="canDeleteTask">
                  <h3
                    class="text-xs font-semibold text-gray-500 uppercase mb-3"
                  >
                    Actions
                  </h3>
                  <button
                    type="button"
                    @click="handleDelete"
                    class="w-full px-4 py-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-sm font-medium transition-colors"
                  >
                    Delete Task
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Transition>

  <ConfirmationModal
    :show="showDeleteConfirmModal"
    title="Delete Task"
    message="Are you sure you want to delete this task?"
    confirmText="Delete Task"
    cancelText="Cancel"
    type="danger"
    @confirm="confirmDeleteTask"
    @cancel="showDeleteConfirmModal = false"
  />
</template>

<style scoped>
.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.3s ease;
}
.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}
</style>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from "vue";
import { Clock, User, MoreVertical } from "lucide-vue-next";
import { formatDateOnly } from "@/utils/dateUtils";
import { getImageUrl, handleImageError } from "@/helpers/imageHelper";

const props = defineProps({
  task: {
    type: Object,
    required: true,
  },
  isReviewer: {
    type: Boolean,
    default: false,
  },
  currentEmployeeId: {
    type: [Number, String, null],
    default: null,
  },
  isLocked: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(["click", "transition"]);

const menuOpen = ref(false);
const menuRef = ref(null);

const isAssignee = computed(
  () =>
    props.currentEmployeeId !== null &&
    props.task.assignee_id !== null &&
    Number(props.task.assignee_id) === Number(props.currentEmployeeId)
);

const canUpdateStatus = computed(
  () => !props.isLocked && (props.isReviewer || isAssignee.value)
);

const normalizedStatus = computed(() =>
  props.task.status === "review" ? "in_progress" : props.task.status
);

const moveTargets = computed(() => {
  const all = [
    { value: "todo", label: "Move to To Do" },
    { value: "in_progress", label: "Move to In Progress" },
    { value: "done", label: "Move to Done" },
  ];
  return all.filter((opt) => opt.value !== normalizedStatus.value);
});

const toggleMenu = () => {
  menuOpen.value = !menuOpen.value;
};

const selectMove = (targetStatus) => {
  menuOpen.value = false;
  emit("transition", targetStatus);
};

const handleOutsideClick = (event) => {
  if (menuOpen.value && menuRef.value && !menuRef.value.contains(event.target)) {
    menuOpen.value = false;
  }
};

onMounted(() => {
  document.addEventListener("click", handleOutsideClick);
});

onBeforeUnmount(() => {
  document.removeEventListener("click", handleOutsideClick);
});

const handleClick = () => {
  emit("click");
};
</script>

<template>
  <div
    @click="handleClick"
    :class="[
      'bg-white rounded-xl shadow-sm hover:shadow-md transition-all duration-200 p-4 group border border-gray-100 hover:border-[#0C51D9] relative',
      canUpdateStatus ? 'cursor-grab active:cursor-grabbing' : 'task-locked cursor-pointer',
    ]"
  >
    <!-- Header: Task Title + 3-dot Move Menu -->
    <div class="flex items-start justify-between gap-2 mb-3">
      <h5
        class="text-sm font-semibold text-gray-900 leading-snug group-hover:text-[#0C51D9] transition-colors flex-1 min-w-0 break-words"
      >
        {{ task.name }}
      </h5>

      <div
        v-if="canUpdateStatus"
        ref="menuRef"
        class="relative shrink-0"
        @click.stop
      >
        <button
          type="button"
          @click="toggleMenu"
          aria-label="Move task"
          class="p-1 -mr-1 -mt-1 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
        >
          <MoreVertical class="w-4 h-4" />
        </button>

        <div
          v-if="menuOpen"
          class="absolute right-0 mt-1 w-44 bg-white border border-gray-200 rounded-xl shadow-lg py-1 z-30"
        >
          <button
            v-for="opt in moveTargets"
            :key="opt.value"
            type="button"
            @click="selectMove(opt.value)"
            class="w-full text-left px-3 py-2 text-xs font-medium text-gray-700 hover:bg-blue-50 hover:text-[#0C51D9] transition-colors"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>
    </div>

    <!-- Footer with Assignee and Due Date -->
    <div
      class="flex items-center justify-between pt-3 border-t border-gray-100 gap-2"
    >
      <!-- Assignee Avatar + Name -->
      <div class="flex items-center gap-2 min-w-0">
        <template v-if="task.assignee">
          <img
            :src="getImageUrl(task.assignee.user?.profile_photo, task.assignee.user?.name || 'Assignee')"
            :alt="task.assignee.user?.name"
            @error="handleImageError($event, task.assignee.user?.name || 'Assignee')"
            class="w-7 h-7 rounded-full object-cover ring-2 ring-white shrink-0"
            :title="task.assignee.user?.name || task.assignee.name"
          />
          <span class="text-xs text-gray-600 truncate">
            {{ task.assignee.user?.name || task.assignee.name }}
          </span>
        </template>
        <template v-else>
          <div
            class="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center shrink-0"
            title="Unassigned"
          >
            <User class="w-3.5 h-3.5 text-gray-400" />
          </div>
          <span class="text-xs text-gray-400">Unassigned</span>
        </template>
      </div>

      <!-- Due Date (only shown if set) -->
      <div
        v-if="task.due_date"
        class="flex items-center gap-1 px-2 py-1 bg-gray-50 rounded-md shrink-0"
      >
        <Clock class="w-3.5 h-3.5 text-gray-500" />
        <span class="text-xs font-medium text-gray-600">{{
          formatDateOnly(task.due_date)
        }}</span>
      </div>
    </div>
  </div>
</template>

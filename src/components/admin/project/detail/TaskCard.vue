<script setup>
import { computed } from "vue";
import { Clock, User, Play, Check } from "lucide-vue-next";
import { getPriorityColor } from "@/utils/styleHelpers";
import { formatDate } from "@/utils/dateUtils";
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

const isAssignee = computed(
  () =>
    props.currentEmployeeId !== null &&
    props.task.assignee_id !== null &&
    Number(props.task.assignee_id) === Number(props.currentEmployeeId)
);

const canUpdateStatus = computed(
  () => !props.isLocked && (props.isReviewer || isAssignee.value)
);

const handleClick = () => {
  emit("click");
};
</script>

<template>
  <div
    @click="handleClick"
    class="bg-white rounded-xl shadow-sm hover:shadow-lg transition-all duration-300 p-4 cursor-pointer group border border-gray-100 hover:border-[#0C51D9]"
  >
    <!-- Task Title -->
    <h5
      class="text-sm font-semibold text-gray-900 mb-2 leading-snug group-hover:text-[#0C51D9] transition-colors"
    >
      {{ task.name }}
    </h5>

    <!-- Labels/Tags Row -->
    <div class="flex items-center gap-2 mb-3">
      <span
        :class="getPriorityColor(task.priority)"
        class="px-2.5 py-1 rounded-md text-xs font-semibold"
      >
        {{ task.priority }}
      </span>
    </div>

    <!-- Simple Action Buttons (To Do -> In Progress / Done) -->
    <div
      v-if="canUpdateStatus && (task.status === 'todo' || task.status === 'in_progress' || task.status === 'review')"
      class="flex flex-wrap items-center gap-1.5 mb-3"
      @click.stop
    >
      <button
        v-if="task.status === 'todo'"
        type="button"
        @click="emit('transition', 'in_progress')"
        class="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1"
      >
        <Play class="w-3 h-3" />
        Start
      </button>

      <button
        type="button"
        @click="emit('transition', 'done')"
        class="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1"
      >
        <Check class="w-3 h-3" />
        Done
      </button>
    </div>

    <!-- Footer with Assignee and Due Date -->
    <div
      class="flex items-center justify-between pt-3 border-t border-gray-100"
    >
      <!-- Assignee Avatar -->
      <div class="flex items-center gap-2">
        <template v-if="task.assignee">
          <img
            :src="getImageUrl(task.assignee.user?.profile_photo, task.assignee.user?.name || 'Assignee')"
            :alt="task.assignee.user?.name"
            @error="handleImageError($event, task.assignee.user?.name || 'Assignee')"
            class="w-7 h-7 rounded-full object-cover ring-2 ring-white"
            :title="task.assignee.user?.name || task.assignee.name"
          />
        </template>
        <template v-else>
          <div
            class="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center"
            title="Unassigned"
          >
            <User class="w-3.5 h-3.5 text-gray-400" />
          </div>
        </template>
      </div>

      <!-- Due Date -->
      <div class="flex items-center gap-1.5 px-2 py-1 bg-gray-50 rounded-md">
        <Clock class="w-3.5 h-3.5 text-gray-500" />
        <span class="text-xs font-medium text-gray-600">{{
          formatDate(task.due_date)
        }}</span>
      </div>
    </div>
  </div>
</template>

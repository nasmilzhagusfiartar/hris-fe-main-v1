<script setup>
import { computed } from "vue";
import { Clock, User, Play, Send, Check, RotateCcw } from "lucide-vue-next";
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

const emit = defineEmits(["click", "transition", "return-task"]);

const isAssignee = computed(
  () =>
    props.currentEmployeeId !== null &&
    props.task.assignee_id !== null &&
    Number(props.task.assignee_id) === Number(props.currentEmployeeId)
);

const canMoveForward = computed(
  () => !props.isLocked && (props.isReviewer || isAssignee.value)
);

const canReviewAction = computed(
  () => !props.isLocked && props.isReviewer && props.task.status === "review"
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

    <!-- Returned Review Note -->
    <div
      v-if="task.review_note && task.status === 'in_progress'"
      class="mb-3 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800"
    >
      <span class="font-semibold">Return note:</span> {{ task.review_note }}
    </div>

    <!-- Labels/Tags Row -->
    <div class="flex items-center gap-2 mb-3">
      <span
        :class="getPriorityColor(task.priority)"
        class="px-2.5 py-1 rounded-md text-xs font-semibold"
      >
        {{ task.priority }}
      </span>
    </div>

    <!-- Role-aware Action Buttons -->
    <div
      v-if="(canMoveForward && (task.status === 'todo' || task.status === 'in_progress')) || canReviewAction"
      class="flex flex-wrap items-center gap-1.5 mb-3"
      @click.stop
    >
      <button
        v-if="canMoveForward && task.status === 'todo'"
        type="button"
        @click="emit('transition', 'in_progress')"
        class="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1"
      >
        <Play class="w-3 h-3" />
        Start
      </button>

      <button
        v-if="canMoveForward && task.status === 'in_progress'"
        type="button"
        @click="emit('transition', 'review')"
        class="px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold inline-flex items-center gap-1"
      >
        <Send class="w-3 h-3" />
        Submit for Review
      </button>

      <button
        v-if="canReviewAction"
        type="button"
        @click="emit('transition', 'done')"
        class="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1"
      >
        <Check class="w-3 h-3" />
        Approve
      </button>

      <button
        v-if="canReviewAction"
        type="button"
        @click="emit('return-task', task)"
        class="px-2.5 py-1 rounded-md border border-orange-300 text-orange-700 hover:bg-orange-50 text-xs font-semibold inline-flex items-center gap-1"
      >
        <RotateCcw class="w-3 h-3" />
        Return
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

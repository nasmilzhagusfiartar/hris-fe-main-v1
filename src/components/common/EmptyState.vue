<script setup>
import { computed } from "vue";
import { Inbox, AlertCircle, RotateCcw, RefreshCw } from "lucide-vue-next";

const props = defineProps({
  icon: {
    type: [Object, Function],
    default: null,
  },
  title: {
    type: String,
    default: "No data found",
  },
  description: {
    type: String,
    default: "",
  },
  hasActiveFilters: {
    type: Boolean,
    default: false,
  },
  error: {
    type: [String, Object, Boolean],
    default: null,
  },
  compact: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(["reset-filters", "retry"]);

const isError = computed(() => Boolean(props.error));

const resolvedIcon = computed(() => {
  if (isError.value) return AlertCircle;
  return props.icon || Inbox;
});

const resolvedTitle = computed(() => {
  if (isError.value) return "Failed to load data";
  return props.title;
});

const resolvedDescription = computed(() => {
  if (isError.value) {
    if (typeof props.error === "string" && props.error.trim()) {
      return props.error;
    }
    return "Something went wrong while loading this list. Please try again.";
  }
  return props.description;
});
</script>

<template>
  <div
    class="flex flex-col items-center justify-center text-center"
    :class="compact ? 'py-8 px-4' : 'py-12 px-4'"
  >
    <div
      class="rounded-2xl flex items-center justify-center mb-3"
      :class="[
        compact ? 'w-12 h-12' : 'w-14 h-14',
        isError ? 'bg-red-50 dark:bg-red-950/60 text-red-500 dark:text-red-400' : 'bg-gray-100 dark:bg-slate-800 text-gray-400 dark:text-slate-400',
      ]"
    >
      <component :is="resolvedIcon" :class="compact ? 'w-6 h-6' : 'w-7 h-7'" />
    </div>

    <h4
      class="text-brand-dark dark:text-slate-100 font-semibold"
      :class="compact ? 'text-base' : 'text-lg'"
    >
      {{ resolvedTitle }}
    </h4>

    <p
      v-if="resolvedDescription"
      class="text-brand-light dark:text-slate-400 text-sm mt-1 max-w-md"
    >
      {{ resolvedDescription }}
    </p>

    <div class="mt-4 flex flex-wrap items-center justify-center gap-2">
      <button
        v-if="isError"
        type="button"
        @click="emit('retry')"
        class="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] border border-[#DCDEDD] dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#0C51D9] hover:text-[#0C51D9] dark:hover:text-blue-400 text-sm font-semibold text-gray-700 dark:text-slate-200 transition-colors cursor-pointer"
      >
        <RefreshCw class="w-4 h-4" />
        Retry
      </button>

      <button
        v-else-if="hasActiveFilters"
        type="button"
        @click="emit('reset-filters')"
        class="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] border border-[#DCDEDD] dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#0C51D9] hover:text-[#0C51D9] dark:hover:text-blue-400 text-sm font-semibold text-gray-700 dark:text-slate-200 transition-colors cursor-pointer"
      >
        <RotateCcw class="w-4 h-4" />
        Reset filters
      </button>

      <slot name="action" />
    </div>
  </div>
</template>

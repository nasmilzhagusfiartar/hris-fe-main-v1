<script setup>
import { computed } from "vue";
import { ChevronLeft, ChevronRight, ChevronDown } from "lucide-vue-next";

const props = defineProps({
  meta: {
    type: Object,
    required: true,
    default: () => ({
      current_page: 1,
      last_page: 1,
      per_page: 10,
      total: 0,
      from: 0,
      to: 0,
    }),
  },
  loading: {
    type: Boolean,
    default: false,
  },
  perPageOptions: {
    type: Array,
    default: () => [10, 15, 25, 50, 100],
  },
  itemLabel: {
    type: String,
    default: "items",
  },
  showPerPage: {
    type: Boolean,
    default: true,
  },
});

const emit = defineEmits(["page-change", "per-page-change"]);

const currentPage = computed(() => Math.max(1, Number(props.meta?.current_page) || 1));
const lastPage = computed(() => Math.max(1, Number(props.meta?.last_page) || 1));
const perPage = computed(() => Math.max(1, Number(props.meta?.per_page) || 10));
const total = computed(() => Math.max(0, Number(props.meta?.total) || 0));

const displayFrom = computed(() => {
  if (total.value === 0) return 0;
  if (props.meta?.from !== undefined && props.meta?.from !== null && Number(props.meta.from) > 0) {
    return Number(props.meta.from);
  }
  return (currentPage.value - 1) * perPage.value + 1;
});

const displayTo = computed(() => {
  if (total.value === 0) return 0;
  if (props.meta?.to !== undefined && props.meta?.to !== null && Number(props.meta.to) > 0) {
    return Number(props.meta.to);
  }
  return Math.min(currentPage.value * perPage.value, total.value);
});

const resolvedPerPageOptions = computed(() => {
  const set = new Set((props.perPageOptions || [10, 15, 25, 50]).map(Number));
  set.add(perPage.value);
  return Array.from(set).sort((a, b) => a - b);
});

// Visible page items with unique keys (e.g., 1 ... 4 5 6 ... 20)
const visiblePages = computed(() => {
  const items = [];
  const current = currentPage.value;
  const last = lastPage.value;

  if (last <= 7) {
    for (let i = 1; i <= last; i++) {
      items.push({ type: "page", value: i, key: `p-${i}` });
    }
    return items;
  }

  items.push({ type: "page", value: 1, key: "p-1" });

  if (current > 4) {
    items.push({ type: "ellipsis", value: "…", key: "e-left" });
  }

  const start = Math.max(2, current - 1);
  const end = Math.min(last - 1, current + 1);

  if (current <= 4) {
    for (let i = 2; i <= 5; i++) {
      items.push({ type: "page", value: i, key: `p-${i}` });
    }
  } else if (current >= last - 3) {
    for (let i = last - 4; i <= last - 1; i++) {
      items.push({ type: "page", value: i, key: `p-${i}` });
    }
  } else {
    for (let i = start; i <= end; i++) {
      items.push({ type: "page", value: i, key: `p-${i}` });
    }
  }

  if (current < last - 3) {
    items.push({ type: "ellipsis", value: "…", key: "e-right" });
  }

  items.push({ type: "page", value: last, key: `p-${last}` });
  return items;
});

const handlePageChange = (page) => {
  if (page >= 1 && page <= lastPage.value && page !== currentPage.value && !props.loading) {
    emit("page-change", page);
  }
};

const handlePerPageChange = (event) => {
  const next = parseInt(event.target.value, 10);
  if (next && next !== perPage.value && !props.loading) {
    emit("per-page-change", next);
  }
};
</script>

<template>
  <div
    v-if="total > 0"
    class="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pt-2"
    role="navigation"
    aria-label="Pagination"
  >
    <!-- Showing X–Y of Z & Per Page Selector -->
    <div class="flex flex-wrap items-center justify-between md:justify-start gap-3">
      <p class="text-sm text-gray-600 dark:text-slate-300 font-medium">
        Showing
        <span class="font-bold text-gray-900 dark:text-slate-100">{{ displayFrom }}–{{ displayTo }}</span>
        of
        <span class="font-bold text-gray-900 dark:text-slate-100">{{ total }}</span>
        {{ itemLabel }}
      </p>

      <div v-if="showPerPage" class="flex items-center gap-2">
        <span class="text-xs sm:text-sm text-gray-500 dark:text-slate-400">Show</span>
        <div class="relative">
          <select
            :value="perPage"
            :disabled="loading"
            aria-label="Rows per page"
            @change="handlePerPageChange"
            class="appearance-none bg-white dark:bg-slate-800 text-gray-800 dark:text-slate-100 dark:[color-scheme:dark] font-semibold text-xs sm:text-sm pl-3 pr-8 py-2 min-h-[38px] border border-[#DCDEDD] dark:border-slate-700 rounded-lg hover:border-[#0C51D9] focus:border-[#0C51D9] focus:outline-none disabled:opacity-50 cursor-pointer"
            style="appearance: none; -webkit-appearance: none; -moz-appearance: none;"
          >
            <option v-for="opt in resolvedPerPageOptions" :key="opt" :value="opt">
              {{ opt }}
            </option>
          </select>
          <ChevronDown
            class="w-4 h-4 text-gray-400 dark:text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none"
          />
        </div>
        <span class="text-xs sm:text-sm text-gray-500 dark:text-slate-400">per page</span>
      </div>
    </div>

    <!-- Desktop / Tablet Page Numbers -->
    <div class="hidden sm:flex items-center gap-1.5 flex-wrap justify-end">
      <button
        type="button"
        @click="handlePageChange(currentPage - 1)"
        :disabled="currentPage <= 1 || loading"
        aria-label="Previous page"
        class="inline-flex items-center justify-center min-w-[40px] min-h-[40px] px-2.5 border border-[#DCDEDD] dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-200 hover:border-[#0C51D9] hover:text-[#0C51D9] dark:hover:text-blue-400 hover:bg-blue-50/40 dark:hover:bg-slate-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
      >
        <ChevronLeft class="w-4 h-4" />
      </button>

      <template v-for="item in visiblePages" :key="item.key">
        <button
          v-if="item.type === 'page'"
          type="button"
          @click="handlePageChange(item.value)"
          :disabled="loading"
          :aria-current="item.value === currentPage ? 'page' : undefined"
          :class="[
            'inline-flex items-center justify-center min-w-[40px] min-h-[40px] px-3 border rounded-lg text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer',
            item.value === currentPage
              ? 'bg-[#0C51D9] border-[#0C51D9] text-white shadow-sm'
              : 'bg-white dark:bg-slate-800 border-[#DCDEDD] dark:border-slate-700 text-gray-700 dark:text-slate-200 hover:border-[#0C51D9] hover:text-[#0C51D9] dark:hover:text-blue-400 hover:bg-blue-50/40 dark:hover:bg-slate-700',
          ]"
        >
          {{ item.value }}
        </button>
        <span
          v-else
          class="inline-flex items-center justify-center min-w-[32px] min-h-[40px] text-sm font-semibold text-gray-400 dark:text-slate-500 select-none"
        >
          {{ item.value }}
        </span>
      </template>

      <button
        type="button"
        @click="handlePageChange(currentPage + 1)"
        :disabled="currentPage >= lastPage || loading"
        aria-label="Next page"
        class="inline-flex items-center justify-center min-w-[40px] min-h-[40px] px-2.5 border border-[#DCDEDD] dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-200 hover:border-[#0C51D9] hover:text-[#0C51D9] dark:hover:text-blue-400 hover:bg-blue-50/40 dark:hover:bg-slate-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
      >
        <ChevronRight class="w-4 h-4" />
      </button>
    </div>

    <!-- Compact Mobile Pagination: Prev | 3 / 10 | Next -->
    <div class="flex sm:hidden items-center justify-between gap-2 w-full">
      <button
        type="button"
        @click="handlePageChange(currentPage - 1)"
        :disabled="currentPage <= 1 || loading"
        class="inline-flex items-center justify-center gap-1 min-h-[40px] px-3.5 border border-[#DCDEDD] dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-200 text-sm font-semibold disabled:opacity-40 cursor-pointer"
      >
        <ChevronLeft class="w-4 h-4" />
        <span>Prev</span>
      </button>

      <span class="text-sm font-bold text-gray-800 dark:text-slate-100 px-3 py-2 bg-gray-100 dark:bg-slate-800 rounded-lg">
        {{ currentPage }} / {{ lastPage }}
      </span>

      <button
        type="button"
        @click="handlePageChange(currentPage + 1)"
        :disabled="currentPage >= lastPage || loading"
        class="inline-flex items-center justify-center gap-1 min-h-[40px] px-3.5 border border-[#DCDEDD] dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-200 text-sm font-semibold disabled:opacity-40 cursor-pointer"
      >
        <span>Next</span>
        <ChevronRight class="w-4 h-4" />
      </button>
    </div>
  </div>
</template>

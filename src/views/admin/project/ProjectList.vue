<script setup>
import CardList from "@/components/admin/project/list/CardList.vue";
import Statistics from "@/components/admin/project/list/Statistics.vue";
import SearchInput from "@/components/common/SearchInput.vue";
import FilterSelect from "@/components/common/FilterSelect.vue";
import { useProjectStore } from "@/stores/project";
import { useStoreStore } from "@/stores/store";
import { storeToRefs } from "pinia";
import { Plus, Briefcase, RotateCcw } from "lucide-vue-next";
import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { useRoute } from "vue-router";
import Pagination from "@/components/common/Pagination.vue";
import EmptyState from "@/components/common/EmptyState.vue";
import { debounce } from "lodash";
import { can, canOneOf } from "@/helpers/permissionHelper";
import { useToastStore } from "@/stores/toast";
import {
  PROJECT_TYPE_OPTIONS,
  PROJECT_STATUS_OPTIONS,
} from "@/utils/badgeUtils";

const route = useRoute();
const projectStore = useProjectStore();
const { projects, meta, loading, error, success } = storeToRefs(projectStore);
const { fetchProjectsPaginated } = projectStore;
const toast = useToastStore();

watch(
  success,
  (val) => {
    if (val) {
      toast.success(val);
      projectStore.success = null;
    }
  },
  { immediate: true }
);

onUnmounted(() => {
  projectStore.success = null;
  projectStore.error = null;
});

const storeStore = useStoreStore();
const { stores } = storeToRefs(storeStore);
const { fetchStores } = storeStore;

const serverOptions = ref({
  page: 1,
  row_per_page: 10,
});

const validStatuses = new Set(["upcoming", "ongoing", "finished", "cancelled"]);
const initialStatus = typeof route.query.status === "string" && validStatuses.has(route.query.status)
  ? route.query.status
  : "";

const filters = ref({
  search: "",
  store_id: "",
  type: "",
  status: initialStatus,
  start_date: "",
  end_date: "",
});

const storeOptions = computed(() =>
  (stores.value || []).map((s) => ({
    value: String(s.id),
    label: s.name,
  }))
);

const activeFilterCount = computed(() => {
  let count = 0;
  if (filters.value.search?.trim()) count++;
  if (filters.value.store_id) count++;
  if (filters.value.type) count++;
  if (filters.value.status) count++;
  if (filters.value.start_date) count++;
  if (filters.value.end_date) count++;
  return count;
});

const fetchData = async () => {
  await fetchProjectsPaginated({
    ...serverOptions.value,
    ...filters.value,
  });
};

const resetFilters = () => {
  filters.value = {
    search: "",
    store_id: "",
    type: "",
    status: "",
    start_date: "",
    end_date: "",
  };
};

const canListStores = computed(() =>
  canOneOf([
    "store-list",
    "store-create",
    "store-edit",
    "store-delete",
    "payroll-list",
    "team-list",
  ])
);

onMounted(async () => {
  const tasks = [fetchData()];
  if (canListStores.value) {
    tasks.push(fetchStores({ is_active: 1 }));
  }
  await Promise.all(tasks);
});

watch(
  filters,
  debounce(() => {
    serverOptions.value.page = 1;
    fetchData();
  }, 300),
  { deep: true }
);

const handlePageChange = (page) => {
  serverOptions.value.page = page;
  fetchData();
};

const handlePerPageChange = (perPage) => {
  serverOptions.value.row_per_page = perPage;
  serverOptions.value.page = 1;
  fetchData();
};
</script>

<template>
  <Statistics v-if="can('project-statistic')" />

  <!-- Projects Grid Section -->
  <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6">
    <div class="flex flex-wrap items-center justify-between gap-4 mb-6">
      <div class="flex items-center gap-3">
        <div
          class="w-12 h-12 bg-blue-50 rounded-[12px] flex items-center justify-center"
        >
          <Briefcase class="w-6 h-6 text-blue-600" />
        </div>
        <div>
          <h3 class="text-brand-dark text-xl font-bold">
            Store Events &amp; Projects
          </h3>
          <p class="text-brand-light text-sm font-normal">
            {{
              can("project-create") || can("project-edit")
                ? "View and manage location-based store events, exhibitions, and operational projects"
                : "View store events, exhibitions, and projects assigned to you"
            }}
          </p>
        </div>
      </div>
      <div class="flex items-center gap-4" v-if="can('project-create')">
        <RouterLink
          class="btn-primary rounded-[8px] border border-[#2151A0] hover:brightness-110 focus:ring-2 focus:ring-[#0C51D9] transition-all duration-300 blue-gradient blue-btn-shadow px-4 py-3 flex items-center gap-2"
          :to="{ name: 'admin.projects.create' }"
        >
          <Plus class="w-4 h-4 text-white" />
          <span class="text-brand-white text-sm font-semibold"
            >Add Project</span
          >
        </RouterLink>
      </div>
    </div>

    <!-- Search and Filter Section -->
    <div class="mb-6 space-y-3">
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
        <div class="lg:col-span-5">
          <SearchInput
            v-model="filters.search"
            placeholder="Search projects or venue..."
            aria-label="Search projects"
          />
        </div>

        <div class="lg:col-span-3">
          <FilterSelect
            v-model="filters.store_id"
            :options="storeOptions"
            placeholder="All Locations"
            aria-label="Filter by location"
          />
        </div>

        <div class="lg:col-span-2">
          <FilterSelect
            v-model="filters.type"
            :options="PROJECT_TYPE_OPTIONS"
            placeholder="All Event Types"
            aria-label="Filter by event type"
          />
        </div>

        <div class="lg:col-span-2">
          <FilterSelect
            v-model="filters.status"
            :options="PROJECT_STATUS_OPTIONS"
            placeholder="All Status"
            aria-label="Filter by status"
          />
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
        <div class="lg:col-span-4 flex items-center gap-2">
          <span class="text-xs text-gray-500 font-medium whitespace-nowrap">From:</span>
          <input
            type="date"
            v-model="filters.start_date"
            class="w-full px-3 py-2.5 border border-[#DCDEDD] rounded-[14px] hover:border-[#0C51D9] focus:border-[#0C51D9] text-sm font-medium"
          />
        </div>

        <div class="lg:col-span-4 flex items-center gap-2">
          <span class="text-xs text-gray-500 font-medium whitespace-nowrap">To:</span>
          <input
            type="date"
            v-model="filters.end_date"
            :min="filters.start_date || undefined"
            class="w-full px-3 py-2.5 border border-[#DCDEDD] rounded-[14px] hover:border-[#0C51D9] focus:border-[#0C51D9] text-sm font-medium"
          />
        </div>

        <div class="lg:col-span-4 flex justify-end" v-if="activeFilterCount > 1">
          <button
            type="button"
            @click="resetFilters"
            class="px-4 py-2.5 border border-[#DCDEDD] rounded-[14px] hover:bg-gray-50 text-sm font-semibold text-gray-700 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw class="w-4 h-4" />
            Reset Filters
          </button>
        </div>
      </div>
    </div>

    <div v-if="loading" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <div v-for="i in 6" :key="i" class="h-44 rounded-[16px] bg-gray-100 animate-pulse" />
    </div>

    <EmptyState
      v-else-if="error"
      :error="error"
      @retry="fetchData"
    />

    <EmptyState
      v-else-if="projects.length === 0"
      :icon="Briefcase"
      title="No projects found"
      :description="activeFilterCount > 0 ? 'No projects match the selected filters.' : 'No store events or projects have been created yet.'"
      :has-active-filters="activeFilterCount > 0"
      @reset-filters="resetFilters"
    />

    <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <CardList v-for="project in projects" :key="project.id" :data="project" />
    </div>
  </div>

  <Pagination
    v-if="!loading && !error && (meta.total || 0) > 0"
    :meta="meta"
    :loading="loading"
    item-label="projects"
    @page-change="handlePageChange"
    @per-page-change="handlePerPageChange"
  />
</template>

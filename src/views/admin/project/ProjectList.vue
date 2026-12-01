<script setup>
import CardList from "@/components/admin/project/list/CardList.vue";
import Statistics from "@/components/admin/project/list/Statistics.vue";
import { useProjectStore } from "@/stores/project";
import { useStoreStore } from "@/stores/store";
import { storeToRefs } from "pinia";
import { Plus, Briefcase, Search, SearchX, RotateCcw } from "lucide-vue-next";
import { ref, onMounted, watch } from "vue";
import Pagination from "@/components/admin/team/Pagination.vue";
import { debounce } from "lodash";
import { can } from "@/helpers/permissionHelper";
import Alert from "@/components/common/Alert.vue";
import {
  PROJECT_TYPE_OPTIONS,
  PROJECT_STATUS_OPTIONS,
} from "@/utils/badgeUtils";

const projectStore = useProjectStore();
const { projects, meta, loading, success } = storeToRefs(projectStore);
const { fetchProjectsPaginated } = projectStore;

const storeStore = useStoreStore();
const { stores } = storeToRefs(storeStore);
const { fetchStores } = storeStore;

const serverOptions = ref({
  page: 1,
  row_per_page: 10,
});

const filters = ref({
  search: "",
  store_id: "",
  type: "",
  status: "",
  start_date: "",
  end_date: "",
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

onMounted(async () => {
  await Promise.all([fetchStores({ is_active: 1 }), fetchData()]);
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

  <Alert type="success" :title="success" :show="success" />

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
            View and manage location-based store events, exhibitions, and operational projects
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
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        <div class="relative lg:col-span-2">
          <div
            class="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none"
          >
            <Search class="h-5 w-5 text-gray-400" />
          </div>
          <input
            type="text"
            class="w-full pl-12 pr-4 py-3 border border-[#DCDEDD] rounded-[16px] hover:border-[#0C51D9] focus:border-[#0C51D9] focus:bg-white transition-all duration-300 font-semibold text-sm"
            placeholder="Search projects, venue, or description..."
            v-model="filters.search"
          />
        </div>

        <select
          v-model="filters.store_id"
          class="px-4 py-3 border border-[#DCDEDD] rounded-[16px] hover:border-[#0C51D9] focus:border-[#0C51D9] bg-white transition-all duration-300 font-semibold text-sm"
        >
          <option value="">All Locations</option>
          <option v-for="store in stores" :key="store.id" :value="store.id">
            {{ store.name }}
          </option>
        </select>

        <select
          v-model="filters.type"
          class="px-4 py-3 border border-[#DCDEDD] rounded-[16px] hover:border-[#0C51D9] focus:border-[#0C51D9] bg-white transition-all duration-300 font-semibold text-sm"
        >
          <option value="">All Event Types</option>
          <option
            v-for="opt in PROJECT_TYPE_OPTIONS"
            :key="opt.value"
            :value="opt.value"
          >
            {{ opt.label }}
          </option>
        </select>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center">
        <select
          v-model="filters.status"
          class="px-4 py-2.5 border border-[#DCDEDD] rounded-[14px] hover:border-[#0C51D9] focus:border-[#0C51D9] bg-white transition-all duration-300 font-semibold text-sm"
        >
          <option value="">All Status</option>
          <option
            v-for="opt in PROJECT_STATUS_OPTIONS"
            :key="opt.value"
            :value="opt.value"
          >
            {{ opt.label }}
          </option>
        </select>

        <div class="flex items-center gap-2">
          <span class="text-xs text-gray-500 font-medium whitespace-nowrap">From:</span>
          <input
            type="date"
            v-model="filters.start_date"
            class="w-full px-3 py-2.5 border border-[#DCDEDD] rounded-[14px] hover:border-[#0C51D9] focus:border-[#0C51D9] text-sm font-medium"
          />
        </div>

        <div class="flex items-center gap-2">
          <span class="text-xs text-gray-500 font-medium whitespace-nowrap">To:</span>
          <input
            type="date"
            v-model="filters.end_date"
            :min="filters.start_date || undefined"
            class="w-full px-3 py-2.5 border border-[#DCDEDD] rounded-[14px] hover:border-[#0C51D9] focus:border-[#0C51D9] text-sm font-medium"
          />
        </div>

        <button
          type="button"
          @click="resetFilters"
          class="px-4 py-2.5 border border-[#DCDEDD] rounded-[14px] hover:bg-gray-50 text-sm font-semibold text-gray-700 flex items-center justify-center gap-2 transition-colors"
        >
          <RotateCcw class="w-4 h-4" />
          Reset Filters
        </button>
      </div>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <CardList v-for="project in projects" :key="project.id" :data="project" />
    </div>

    <div class="text-center py-12" v-if="!loading && projects.length === 0">
      <SearchX class="w-16 h-16 text-gray-400 mx-auto mb-4" />
      <h4 class="text-brand-dark text-lg font-semibold mb-2">
        No projects found
      </h4>
      <p class="text-brand-light text-sm">
        Try adjusting your search terms or filters
      </p>
    </div>
  </div>

  <Pagination
    :meta="meta"
    :loading="loading"
    @page-change="handlePageChange"
    @per-page-change="handlePerPageChange"
  />
</template>

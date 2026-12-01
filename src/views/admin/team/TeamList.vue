<script setup>
import Statistic from "@/components/admin/team/Statistic.vue";
import CardList from "@/components/admin/team/CardList.vue";
import Pagination from "@/components/admin/team/Pagination.vue";
import SearchInput from "@/components/common/SearchInput.vue";
import FilterSelect from "@/components/common/FilterSelect.vue";
import { useTeamStore } from "@/stores/team";
import { useOptionStore } from "@/stores/option";
import { useStoreStore } from "@/stores/store";
import { storeToRefs } from "pinia";
import { computed, onMounted, ref, watch } from "vue";
import { debounce } from "lodash";
import { RotateCcw } from "lucide-vue-next";
import Alert from "@/components/common/Alert.vue";

const teamStore = useTeamStore();
const { teams, meta, loading, success } = storeToRefs(teamStore);
const { fetchTeamsPaginated } = teamStore;

const optionStore = useOptionStore();
const { departments } = storeToRefs(optionStore);
const { fetchDepartments } = optionStore;

const storeStore = useStoreStore();
const { stores } = storeToRefs(storeStore);

const serverOptions = ref({
  page: 1,
  row_per_page: 10,
});

const filters = ref({
  search: "",
  store_id: "",
  status: "",
  department: "",
});

const storeOptions = computed(() =>
  (stores.value || []).map((s) => ({
    value: String(s.id),
    label: s.name,
  }))
);

const statusOptions = [
  { value: "active", label: "Active" },
  { value: "forming", label: "Forming" },
  { value: "planning", label: "Planning" },
  { value: "dormant", label: "Dormant" },
];

const activeFilterCount = computed(() => {
  let count = 0;
  if (filters.value.search?.trim()) count++;
  if (filters.value.store_id) count++;
  if (filters.value.status) count++;
  if (filters.value.department) count++;
  return count;
});

const resetFilters = () => {
  filters.value = {
    search: "",
    store_id: "",
    status: "",
    department: "",
  };
};

const fetchData = async () => {
  const params = Object.fromEntries(
    Object.entries({
      ...serverOptions.value,
      ...filters.value,
    }).filter(([, v]) => v !== "" && v !== null && v !== undefined)
  );
  await fetchTeamsPaginated(params);
};

onMounted(async () => {
  await Promise.all([
    fetchDepartments(),
    storeStore.fetchStores({ is_active: 1 }).catch(() => {}),
  ]);
  fetchData();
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
  <Statistic />

  <!-- Search & Filter Section -->
  <div class="bg-white border border-[#DCDEDD] rounded-[20px] mb-6 p-4">
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
      <div class="lg:col-span-4">
        <SearchInput
          v-model="filters.search"
          placeholder="Search teams by name, lead..."
          aria-label="Search teams"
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
          v-model="filters.status"
          :options="statusOptions"
          placeholder="All Status"
          aria-label="Filter by status"
        />
      </div>

      <div class="lg:col-span-3 flex items-center gap-2">
        <FilterSelect
          v-model="filters.department"
          :options="departments"
          placeholder="All Departments"
          aria-label="Filter by department"
        />
        <button
          v-if="activeFilterCount > 1"
          type="button"
          @click="resetFilters"
          title="Reset Filters"
          class="px-3 py-2.5 border border-[#DCDEDD] rounded-[14px] hover:bg-gray-50 text-sm font-semibold text-gray-700 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <RotateCcw class="w-4 h-4" />
        </button>
      </div>
    </div>
  </div>

  <Alert type="success" :title="success" :show="success" />

  <!-- Team List Section -->
  <div class="bg-white border border-[#DCDEDD] rounded-[20px] mb-6 p-4 sm:p-5">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
      <div>
        <h3 class="text-brand-dark text-xl font-bold">All Teams</h3>
        <p class="text-brand-light text-sm font-normal mt-1">
          Showing {{ meta.from }} - {{ meta.to }} of {{ meta.total }} teams
        </p>
      </div>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
      <CardList v-for="team in teams" :key="team.id" :data="team" />
    </div>

    <Pagination
      :meta="meta"
      :loading="loading"
      @page-change="handlePageChange"
      @per-page-change="handlePerPageChange"
    />
  </div>
</template>

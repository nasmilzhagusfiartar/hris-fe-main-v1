<script setup>
import Statisctics from "@/components/admin/employee/list/Statisctics.vue";
import CardList from "@/components/admin/employee/list/CardList.vue";
import SearchInput from "@/components/common/SearchInput.vue";
import FilterSelect from "@/components/common/FilterSelect.vue";
import { useEmployeeStore } from "@/stores/employee";
import { useOptionStore } from "@/stores/option";
import { useStoreStore } from "@/stores/store";
import { storeToRefs } from "pinia";
import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { debounce } from "lodash";
import { UserPlus, RotateCcw, Upload, Users } from "lucide-vue-next";
import Pagination from "@/components/common/Pagination.vue";
import EmptyState from "@/components/common/EmptyState.vue";
import EmployeeImportModal from "@/components/admin/employee/EmployeeImportModal.vue";
import { can } from "@/helpers/permissionHelper";
import { useToastStore } from "@/stores/toast";

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const parseStoreIdQuery = (raw) => {
  const val = Array.isArray(raw) ? raw[0] : raw;
  const trimmed = String(val ?? "").trim();
  return /^[1-9]\d*$/.test(trimmed) ? trimmed : "";
};

const syncStoreIdToUrl = (storeId) => {
  const currentQueryVal = parseStoreIdQuery(route.query.store_id);
  const nextVal = storeId ? String(storeId) : "";
  if (currentQueryVal === nextVal && (nextVal !== "" || !("store_id" in route.query))) {
    return;
  }
  const nextQuery = { ...route.query };
  if (nextVal) {
    nextQuery.store_id = nextVal;
  } else {
    delete nextQuery.store_id;
  }
  router.replace({ query: nextQuery });
};

const employeeStore = useEmployeeStore();
const { employees, meta, loading, error, success } = storeToRefs(employeeStore);
const { fetchEmployeesPaginated } = employeeStore;
const toast = useToastStore();

watch(
  success,
  (val) => {
    if (val) {
      toast.success(val);
      employeeStore.success = null;
    }
  },
  { immediate: true }
);

onUnmounted(() => {
  employeeStore.success = null;
  employeeStore.error = null;
});

const optionStore = useOptionStore();
const { employmentTypes, jobStatuses, workLocations } =
  storeToRefs(optionStore);
const {
  fetchEmploymentTypes,
  fetchJobStatuses,
  fetchWorkLocations,
} = optionStore;

const storeStore = useStoreStore();
const { stores } = storeToRefs(storeStore);

const serverOptions = ref({
  page: 1,
  row_per_page: 10,
});
const showImportModal = ref(false);

const filters = ref({
  search: "",
  store_id: parseStoreIdQuery(route.query.store_id),
  type: "",
  work_location: "",
  vendor_name: "",
  status: "active",
});

const storeOptions = computed(() =>
  (stores.value || []).map((s) => ({
    value: String(s.id),
    label: s.name,
  }))
);

const selectedStoreName = computed(() => {
  if (!filters.value.store_id) return "";
  const match = (stores.value || []).find(
    (s) => String(s.id) === String(filters.value.store_id)
  );
  return match?.name || "";
});

const emptyStateDescription = computed(() => {
  if (
    selectedStoreName.value &&
    !filters.value.search?.trim() &&
    !filters.value.type &&
    !filters.value.work_location &&
    !filters.value.vendor_name?.trim() &&
    filters.value.status === "active"
  ) {
    return `No active employees at ${selectedStoreName.value} yet.`;
  }
  return "No employees match the selected filters.";
});

const showingText = computed(() => {
  const total = Number(meta.value?.total) || 0;
  if (total === 0) return "Showing 0 of 0 employees";
  const from = Number(meta.value?.from) || 1;
  const to = Number(meta.value?.to) || total;
  return `Showing ${from}–${to} of ${total} employees`;
});

const activeFilterCount = computed(() => {
  let count = 0;
  if (filters.value.search?.trim()) count++;
  if (filters.value.store_id) count++;
  if (filters.value.type) count++;
  if (filters.value.work_location) count++;
  if (filters.value.vendor_name?.trim()) count++;
  if (filters.value.status && filters.value.status !== "active") count++;
  return count;
});

const resetFilters = () => {
  filters.value = {
    search: "",
    store_id: "",
    type: "",
    work_location: "",
    vendor_name: "",
    status: "active",
  };
};

const fetchData = async () => {
  await fetchEmployeesPaginated({
    ...serverOptions.value,
    ...filters.value,
  });
};

onMounted(async () => {
  // Clean malformed store_id from URL immediately if present
  if ("store_id" in route.query && !filters.value.store_id) {
    syncStoreIdToUrl("");
  }

  await Promise.all([
    fetchData(),
    fetchEmploymentTypes(),
    fetchJobStatuses(),
    fetchWorkLocations ? fetchWorkLocations() : Promise.resolve(),
    storeStore.fetchStores({ is_active: 1 }).catch(() => {}),
  ]);

  // Ignore store_id that is invalid or outside the user's visible store scope
  if (filters.value.store_id && Array.isArray(stores.value) && stores.value.length > 0) {
    const allowedIds = new Set(stores.value.map((s) => String(s.id)));
    if (!allowedIds.has(String(filters.value.store_id))) {
      filters.value.store_id = "";
      syncStoreIdToUrl("");
    }
  }
});

watch(
  () => filters.value.store_id,
  (newStoreId) => {
    syncStoreIdToUrl(newStoreId);
    employeeStore.fetchStatistics(newStoreId ? { store_id: newStoreId } : {});
  }
);

watch(
  () => route.query.store_id,
  (queryStoreId) => {
    const parsed = parseStoreIdQuery(queryStoreId);
    if (parsed !== filters.value.store_id) {
      if (
        parsed &&
        Array.isArray(stores.value) &&
        stores.value.length > 0 &&
        !stores.value.some((s) => String(s.id) === parsed)
      ) {
        filters.value.store_id = "";
        syncStoreIdToUrl("");
        return;
      }
      filters.value.store_id = parsed;
    }
  }
);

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
  <Statisctics :store-id="filters.store_id" :store-name="selectedStoreName" />

  <!-- Search & Filter Section -->
  <div class="bg-white border border-[#DCDEDD] rounded-[20px] mb-6 p-4 space-y-3">
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
      <div class="lg:col-span-4">
        <SearchInput
          v-model="filters.search"
          placeholder="Search employees by name, email, role..."
          aria-label="Search employees"
        />
      </div>

      <div class="lg:col-span-2">
        <FilterSelect
          v-model="filters.store_id"
          :options="storeOptions"
          :placeholder="t('employee.allStores')"
          aria-label="Filter by location"
        />
      </div>

      <div class="lg:col-span-2">
        <FilterSelect
          v-model="filters.type"
          :options="employmentTypes"
          placeholder="All Types"
          aria-label="Filter by employment type"
        />
      </div>

      <div class="lg:col-span-2">
        <FilterSelect
          v-model="filters.status"
          :options="jobStatuses"
          placeholder="All Status"
          aria-label="Filter by status"
        />
      </div>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
      <div class="lg:col-span-3">
        <FilterSelect
          v-model="filters.work_location"
          :options="
            workLocations && workLocations.length
              ? workLocations
              : [
                  { value: 'office', label: 'Office' },
                  { value: 'store', label: 'Store' },
                  { value: 'event', label: 'Event' },
                  { value: 'remote', label: 'Remote' },
                ]
          "
          placeholder="All Work Locations"
          aria-label="Filter by work location"
        />
      </div>

      <div class="lg:col-span-3">
        <SearchInput
          v-model="filters.vendor_name"
          :placeholder="t('employee.filterVendor')"
          aria-label="Filter by vendor name"
        />
      </div>

      <div class="lg:col-span-6 flex justify-end" v-if="activeFilterCount > 1">
        <button
          type="button"
          @click="resetFilters"
          class="px-4 py-2.5 border border-[#DCDEDD] rounded-[14px] hover:bg-gray-50 text-sm font-semibold text-gray-700 inline-flex items-center gap-2 transition-colors cursor-pointer"
        >
          <RotateCcw class="w-4 h-4" />
          Reset Filters
        </button>
      </div>
    </div>
  </div>

  <div class="bg-white border border-[#DCDEDD] rounded-[20px] mb-6 p-5">
    <div class="flex items-center justify-between mb-6">
      <div>
        <h3
          class="text-[#0C1C3C] font-['Plus_Jakarta_Sans'] text-[20px] font-bold"
        >
          All Employees
        </h3>
        <p
          class="text-[#6B7280] font-['Plus_Jakarta_Sans'] text-[14px] font-normal mt-1"
        >
          {{ showingText }}
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-[10px]">
        <button
          v-if="can('employee-create')"
          type="button"
          @click="showImportModal = true"
          class="inline-flex items-center gap-2 rounded-[8px] border border-[#DCDEDD] bg-white hover:border-[#0C51D9] hover:text-[#0C51D9] text-brand-dark px-4 py-3 text-sm font-semibold transition-colors cursor-pointer"
        >
          <Upload class="w-4 h-4" />
          <span>Import Excel/CSV</span>
        </button>
        <RouterLink
          :to="{ name: 'admin.employees.create' }"
          class="btn-primary rounded-[8px] border border-[#2151A0] hover:brightness-110 focus:ring-2 focus:ring-[#0C51D9] transition-all duration-300 blue-gradient blue-btn-shadow px-4 py-3"
          v-if="can('employee-create')"
        >
          <UserPlus class="w-4 h-4 text-white" />
          <span class="text-brand-white text-sm font-semibold"
            >Add Employee</span
          >
        </RouterLink>
      </div>
    </div>

    <!-- Loading State -->
    <div
      v-if="loading"
      class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mb-6"
    >
      <div
        v-for="i in 8"
        :key="i"
        class="h-48 rounded-[16px] bg-gray-100 animate-pulse"
      />
    </div>

    <!-- Error State -->
    <EmptyState
      v-else-if="error"
      :error="error"
      @retry="fetchData"
    />

    <!-- Empty State -->
    <EmptyState
      v-else-if="employees.length === 0"
      :icon="Users"
      title="No employees found"
      :description="emptyStateDescription"
      :has-active-filters="activeFilterCount > 0"
      @reset-filters="resetFilters"
    />

    <!-- Employee Grid -->
    <div
      v-else
      class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mb-6"
    >
      <CardList
        v-for="employee in employees"
        :key="employee.id"
        :data="employee"
      />
    </div>

    <!-- Pagination -->
    <Pagination
      v-if="!loading && !error && (meta.total || 0) > 0"
      :meta="meta"
      :loading="loading"
      item-label="employees"
      @page-change="handlePageChange"
      @per-page-change="handlePerPageChange"
    />
  </div>

  <EmployeeImportModal
    :open="showImportModal"
    @close="showImportModal = false"
    @imported="fetchData"
  />
</template>

<script setup>
import { ref, onMounted, watch } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { storeToRefs } from "pinia";
import { debounce } from "lodash";
import {
  Store as StoreIcon,
  Building2,
  Plus,
  Search,
  Edit,
  Trash2,
  MapPin,
  Users,
  X,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  UserCheck,
} from "lucide-vue-next";
import { useStoreStore } from "@/stores/store";
import { useTeamStore } from "@/stores/team";
import { useEmployeeStore } from "@/stores/employee";
import { useToastStore } from "@/stores/toast";
import { can } from "@/helpers/permissionHelper";
import { FEATURES } from "@/config/features";
import { translateApiMessage } from "@/utils/apiMessage";
import { useDismissibleModal } from "@/composables/useDismissibleModal";
import Pagination from "@/components/common/Pagination.vue";
import PhoneInput from "@/components/common/form/PhoneInput.vue";
import { formatIndonesianPhone } from "@/utils/phoneFormat";
import SearchInput from "@/components/common/SearchInput.vue";
import FilterSelect from "@/components/common/FilterSelect.vue";

const router = useRouter();
const { t } = useI18n();
const storeStore = useStoreStore();
const teamStore = useTeamStore();
const employeeStore = useEmployeeStore();
const toast = useToastStore();
const { stores, meta, loading } = storeToRefs(storeStore);
const { teams: allTeams, meta: teamMeta, loading: loadingTeams } = storeToRefs(teamStore);
const { employees: headCandidates } = storeToRefs(employeeStore);

const activeTab = ref("locations");
const teamServerOptions = ref({
  page: 1,
  row_per_page: 15,
});
const teamFilters = ref({
  search: "",
  store_id: "",
  status: "",
});

const loadAllTeams = async () => {
  if (!FEATURES.teams) return;
  await teamStore.fetchTeamsPaginated({
    ...teamServerOptions.value,
    search: teamFilters.value.search || undefined,
    store_id: teamFilters.value.store_id || undefined,
    status: teamFilters.value.status || undefined,
  });
};

const handleTeamPageChange = (page) => {
  if (!FEATURES.teams) return;
  teamServerOptions.value.page = page;
  loadAllTeams();
};

const handleTeamPerPageChange = (perPage) => {
  if (!FEATURES.teams) return;
  teamServerOptions.value.row_per_page = perPage;
  teamServerOptions.value.page = 1;
  loadAllTeams();
};

watch(
  teamFilters,
  debounce(() => {
    if (!FEATURES.teams) return;
    if (activeTab.value === "teams") {
      teamServerOptions.value.page = 1;
      loadAllTeams();
    }
  }, 300),
  { deep: true }
);

watch(activeTab, (tab) => {
  if (!FEATURES.teams) {
    activeTab.value = "locations";
    return;
  }
  if (tab === "teams") {
    loadAllTeams();
  }
});

const BRANDS = ["Toys City", "Intex Indonesia"];
const expandedStoreId = ref(null);

const toggleExpandStore = (storeId) => {
  if (!FEATURES.teams) return;
  expandedStoreId.value = expandedStoreId.value === storeId ? null : storeId;
};

const serverOptions = ref({
  page: 1,
  row_per_page: 15,
});

const filters = ref({
  search: "",
  brand: "",
  city: "",
  is_active: "",
});

const showModal = ref(false);
const editingStore = ref(null);
const saving = ref(false);
const formErrors = ref({});
const form = ref({
  code: "",
  type: "store",
  name: "",
  brand: "Toys City",
  city: "",
  address: "",
  phone: "",
  head_user_id: "",
  is_active: true,
});

const loadStores = async () => {
  await storeStore.fetchStoresPaginated({
    ...serverOptions.value,
    search: filters.value.search || undefined,
    brand: filters.value.brand || undefined,
    city: filters.value.city || undefined,
    is_active: filters.value.is_active !== "" ? filters.value.is_active : undefined,
  });
};

const openCreateModal = () => {
  editingStore.value = null;
  formErrors.value = {};
  form.value = {
    code: "",
    type: "store",
    name: "",
    brand: "Toys City",
    city: "",
    address: "",
    head_user_id: "",
    is_active: true,
  };
  showModal.value = true;
};

const openEditModal = (item) => {
  editingStore.value = item;
  formErrors.value = {};
  form.value = {
    code: item.code || "",
    type: item.type || "store",
    name: item.name || "",
    brand: item.brand || (item.type === "head_office" ? "PT Toys City" : "Toys City"),
    city: item.city || "",
    address: item.address || "",
    phone: item.phone || "",
    head_user_id: item.head_user_id ? String(item.head_user_id) : "",
    is_active: Boolean(item.is_active),
  };
  showModal.value = true;
};

const closeModal = () => {
  showModal.value = false;
  editingStore.value = null;
  formErrors.value = {};
};

const deleteTarget = ref(null);
const deleting = ref(false);

const openDeleteModal = (item) => {
  deleteTarget.value = item;
};

const closeDeleteModal = () => {
  deleteTarget.value = null;
};

const closeAllOverlays = () => {
  closeModal();
  closeDeleteModal();
};

useDismissibleModal(
  () => showModal.value || Boolean(deleteTarget.value),
  closeAllOverlays
);

const handleSubmit = async () => {
  saving.value = true;
  formErrors.value = {};
  try {
    const payload = {
      code: form.value.code || null,
      type: form.value.type || "store",
      name: form.value.name,
      brand: form.value.brand,
      city: form.value.city,
      address: form.value.address || null,
      phone: form.value.phone || null,
      head_user_id: form.value.type === "store" && form.value.head_user_id ? Number(form.value.head_user_id) : null,
      is_active: Boolean(form.value.is_active),
    };
    if (editingStore.value) {
      await storeStore.updateStore(editingStore.value.id, payload);
      toast.success(t("store.updatedSuccess"));
    } else {
      await storeStore.createStore(payload);
      toast.success(t("store.createdSuccess"));
    }
    closeModal();
    await loadStores();
  } catch (err) {
    if (err?.response?.status === 422 && err?.response?.data?.errors) {
      formErrors.value = err.response.data.errors;
      const firstError = Object.values(err.response.data.errors).flat()[0];
      toast.error(translateApiMessage(firstError) || t("store.saveFailed"));
    } else {
      toast.error(translateApiMessage(err?.response?.data?.message) || t("store.saveFailed"));
    }
  } finally {
    saving.value = false;
  }
};

const handleDelete = async (item) => {
  openDeleteModal(item);
};

const confirmDelete = async () => {
  if (!deleteTarget.value) return;
  deleting.value = true;
  try {
    await storeStore.deleteStore(deleteTarget.value.id);
    toast.success(t("store.deletedSuccess"));
    closeDeleteModal();
    await loadStores();
  } catch (err) {
    toast.error(translateApiMessage(err?.response?.data?.message) || t("store.deleteFailed"));
  } finally {
    deleting.value = false;
  }
};

const handlePageChange = (page) => {
  serverOptions.value.page = page;
  loadStores();
};

const handlePerPageChange = (perPage) => {
  serverOptions.value.row_per_page = perPage;
  serverOptions.value.page = 1;
  loadStores();
};

watch(
  filters,
  debounce(() => {
    serverOptions.value.page = 1;
    loadStores();
  }, 300),
  { deep: true }
);

onMounted(async () => {
  await Promise.allSettled([
    loadStores(),
    employeeStore.fetchEmployees({ limit: 100, status: "active" }),
  ]);
});
</script>

<template>
  <div class="space-y-6">
    <!-- Tabs: Locations | All Teams (only shown when Teams feature is enabled) -->
    <div v-if="FEATURES.teams && can('team-list')" class="flex items-center gap-2 border-b border-[#DCDEDD] pb-3">
      <button
        type="button"
        @click="activeTab = 'locations'"
        :class="
          activeTab === 'locations'
            ? 'bg-[#0C51D9] text-white border-[#0C51D9]'
            : 'bg-white text-gray-700 border-[#DCDEDD] hover:border-[#0C51D9]'
        "
        class="px-4 py-2 rounded-xl border text-sm font-semibold transition-colors cursor-pointer"
      >
        Locations
      </button>
      <button
        type="button"
        @click="activeTab = 'teams'"
        :class="
          activeTab === 'teams'
            ? 'bg-[#0C51D9] text-white border-[#0C51D9]'
            : 'bg-white text-gray-700 border-[#DCDEDD] hover:border-[#0C51D9]'
        "
        class="px-4 py-2 rounded-xl border text-sm font-semibold transition-colors cursor-pointer"
      >
        All Teams
      </button>
    </div>

    <!-- TAB 1: LOCATIONS -->
    <template v-if="!FEATURES.teams || activeTab === 'locations'">
    <!-- Toolbar / Filters -->
    <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-4 sm:p-5 space-y-4">
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
        <div class="lg:col-span-4">
          <SearchInput
            v-model="filters.search"
            :placeholder="t('store.searchPlaceholder')"
            aria-label="Search locations"
          />
        </div>

        <div class="lg:col-span-2">
          <FilterSelect
            v-model="filters.brand"
            :options="BRANDS"
            :placeholder="t('store.allBrands')"
            aria-label="Filter by brand"
          />
        </div>

        <div class="lg:col-span-2">
          <SearchInput
            v-model="filters.city"
            :placeholder="t('store.filterCity')"
            aria-label="Filter by city"
          />
        </div>

        <div class="lg:col-span-2">
          <FilterSelect
            v-model="filters.is_active"
            :options="[
              { value: '1', label: t('enums.active') },
              { value: '0', label: t('enums.inactive') },
            ]"
            :placeholder="t('store.allStatus')"
            aria-label="Filter by status"
          />
        </div>

        <div class="lg:col-span-2 flex justify-end">
          <button
            v-if="can('store-create')"
            type="button"
            @click="openCreateModal"
            class="w-full lg:w-auto btn-primary rounded-[12px] border border-[#2151A0] blue-gradient blue-btn-shadow hover:brightness-110 px-4 py-2.5 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus class="w-4 h-4" />
            <span>{{ t("store.addStore") }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Stores List Table -->
    <div class="bg-white border border-[#DCDEDD] rounded-[20px] overflow-hidden">
      <div v-if="loading" class="p-10 text-center text-sm text-gray-500">
        {{ t("common.loading") }}
      </div>

      <div v-else-if="stores.length === 0" class="p-12 text-center space-y-3">
        <StoreIcon class="w-12 h-12 text-gray-300 mx-auto" />
        <h3 class="text-base font-bold text-gray-800">{{ t("store.emptyTitle") }}</h3>
        <p class="text-xs text-gray-500">{{ t("store.emptySub") }}</p>
        <button
          v-if="can('store-create')"
          type="button"
          @click="openCreateModal"
          class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0C51D9] text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
        >
          <Plus class="w-4 h-4" />
          <span>{{ t("store.addStore") }}</span>
        </button>
      </div>

      <div v-else class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-gray-50 border-b border-[#DCDEDD] text-xs uppercase tracking-wider text-gray-600">
              <th class="p-4 font-bold">{{ t("store.code") }}</th>
              <th class="p-4 font-bold">Location</th>
              <th class="p-4 font-bold">Type / Brand</th>
              <th class="p-4 font-bold">{{ t("store.city") }}</th>
              <th class="p-4 font-bold">{{ FEATURES.teams ? "Head / Teams" : "Head" }}</th>
              <th class="p-4 font-bold">{{ t("store.activeEmployees") }}</th>
              <th class="p-4 font-bold">{{ t("store.status") }}</th>
              <th class="p-4 font-bold text-right">{{ t("store.actions") }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 text-sm">
            <template v-for="item in stores" :key="item.id">
              <tr class="hover:bg-blue-50/30">
                <td class="p-4 font-mono text-xs text-gray-600">{{ item.code || "-" }}</td>
                <td class="p-4">
                  <div
                    @click="router.push({ name: 'admin.locations.detail', params: { id: item.id } })"
                    class="flex items-center gap-2 cursor-pointer group"
                  >
                    <Building2 v-if="item.type === 'head_office'" class="w-4 h-4 text-indigo-600 shrink-0" />
                    <StoreIcon v-else class="w-4 h-4 text-blue-600 shrink-0" />
                    <div>
                      <p class="font-semibold text-brand-dark group-hover:text-[#0C51D9] group-hover:underline">
                        {{ item.name }}
                      </p>
                      <p v-if="item.address" class="text-xs text-gray-500 mt-0.5 line-clamp-1">
                        {{ item.address }}
                      </p>
                      <p v-if="item.phone" class="text-xs text-gray-500 mt-0.5">
                        {{ formatIndonesianPhone(item.phone) }}
                      </p>
                    </div>
                  </div>
                </td>
                <td class="p-4">
                  <div class="flex flex-col gap-1 items-start">
                    <span
                      :class="item.type === 'head_office' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'bg-blue-50 text-[#0C51D9] border-blue-100'"
                      class="px-2 py-0.5 rounded-md text-[11px] font-bold border"
                    >
                      {{ item.type === 'head_office' ? 'Head Office' : 'Store' }}
                    </span>
                    <span class="text-xs text-gray-600 font-medium">{{ item.brand }}</span>
                  </div>
                </td>
                <td class="p-4 text-gray-700">
                  <span class="inline-flex items-center gap-1">
                    <MapPin class="w-3.5 h-3.5 text-gray-400" />
                    {{ item.city }}
                  </span>
                </td>
                <td class="p-4">
                  <div class="space-y-1">
                    <p v-if="item.head" class="text-xs font-semibold text-brand-dark inline-flex items-center gap-1">
                      <UserCheck class="w-3.5 h-3.5 text-emerald-600" />
                      {{ item.head.name }}
                    </p>
                    <p v-else class="text-xs text-gray-400">
                      {{ FEATURES.teams ? (item.type === 'head_office' ? 'Central Office' : 'No Head assigned') : '-' }}
                    </p>
                    <div v-if="FEATURES.teams">
                      <button
                        type="button"
                        @click="toggleExpandStore(item.id)"
                        class="inline-flex items-center gap-1 text-xs font-semibold text-[#0C51D9] hover:underline cursor-pointer"
                      >
                        <span>{{ item.teams_count ?? (item.teams?.length || 0) }} Teams</span>
                        <ChevronUp v-if="expandedStoreId === item.id" class="w-3.5 h-3.5" />
                        <ChevronDown v-else class="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </td>
                <td class="p-4">
                  <span class="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-700">
                    <Users class="w-3.5 h-3.5 text-gray-400" />
                    {{ item.active_employees_count }}
                  </span>
                </td>
                <td class="p-4">
                  <span
                    v-if="item.is_active"
                    class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"
                  >
                    <CheckCircle2 class="w-3.5 h-3.5" />
                    {{ t("enums.active") }}
                  </span>
                  <span
                    v-else
                    class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-gray-100 text-gray-600 border border-gray-200"
                  >
                    <XCircle class="w-3.5 h-3.5" />
                    {{ t("enums.inactive") }}
                  </span>
                </td>
                <td class="p-4 text-right">
                  <div class="inline-flex items-center gap-2">
                    <button
                      v-if="can('store-edit')"
                      type="button"
                      @click="openEditModal(item)"
                      :title="t('common.edit')"
                      class="p-2 rounded-lg border border-[#DCDEDD] text-gray-600 hover:border-[#0C51D9] hover:text-[#0C51D9] cursor-pointer"
                    >
                      <Edit class="w-4 h-4" />
                    </button>
                    <button
                      v-if="can('store-delete')"
                      type="button"
                      @click="handleDelete(item)"
                      :title="t('common.delete')"
                      class="p-2 rounded-lg border border-[#DCDEDD] text-gray-600 hover:border-red-500 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 class="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>

              <!-- Expanded Teams Row for Location -->
              <tr v-if="FEATURES.teams && expandedStoreId === item.id" class="bg-blue-50/20">
                <td colspan="8" class="px-6 py-4">
                  <div class="flex items-center justify-between mb-3">
                    <p class="text-xs font-bold uppercase tracking-wider text-gray-600">
                      Teams in {{ item.name }}
                    </p>
                    <button
                      v-if="can('team-create')"
                      type="button"
                      @click="router.push({ name: 'admin.team.create', query: { store_id: item.id } })"
                      class="px-3 py-1.5 rounded-lg bg-[#0C51D9] text-white text-xs font-semibold hover:bg-blue-700 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus class="w-3.5 h-3.5" />
                      <span>Add Team</span>
                    </button>
                  </div>
                  <div v-if="item.teams && item.teams.length > 0" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div
                      v-for="tm in item.teams"
                      :key="tm.id"
                      @click="router.push({ name: 'admin.team.detail', params: { id: tm.id } })"
                      class="p-3 bg-white rounded-xl border border-[#DCDEDD] hover:border-[#0C51D9] transition-colors cursor-pointer flex items-center justify-between gap-2"
                    >
                      <div>
                        <p class="text-sm font-bold text-brand-dark">{{ tm.name }}</p>
                        <p v-if="tm.description" class="text-xs text-gray-500 line-clamp-1">{{ tm.description }}</p>
                      </div>
                      <span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-700 shrink-0">
                        {{ tm.members_count ?? 0 }} members
                      </span>
                    </div>
                  </div>
                  <p v-else class="text-xs text-gray-500 italic">No teams created in this location yet.</p>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>

      <div v-if="meta && meta.total > 0" class="p-4 border-t border-gray-200">
        <Pagination
          :meta="meta"
          :loading="loading"
          item-label="locations"
          @page-change="handlePageChange"
          @per-page-change="handlePerPageChange"
        />
      </div>
    </div>
    </template>

    <!-- TAB 2: ALL TEAMS -->
    <template v-else-if="FEATURES.teams">
      <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-4 sm:p-5">
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
          <div class="lg:col-span-5">
            <SearchInput
              v-model="teamFilters.search"
              placeholder="Search team name..."
              aria-label="Search teams"
            />
          </div>
          <div class="lg:col-span-3">
            <FilterSelect
              v-model="teamFilters.store_id"
              :options="stores.map((loc) => ({ value: String(loc.id), label: loc.name }))"
              placeholder="All Locations"
              aria-label="Filter teams by location"
            />
          </div>
          <div class="lg:col-span-2">
            <FilterSelect
              v-model="teamFilters.status"
              :options="[
                { value: 'active', label: 'Active' },
                { value: 'forming', label: 'Forming' },
                { value: 'planning', label: 'Planning' },
                { value: 'dormant', label: 'Dormant' },
              ]"
              placeholder="All Status"
              aria-label="Filter teams by status"
            />
          </div>
          <div class="lg:col-span-2 flex justify-end">
            <button
              v-if="can('team-create')"
              type="button"
              @click="router.push({ name: 'admin.team.create' })"
              class="w-full lg:w-auto btn-primary rounded-[12px] border border-[#2151A0] blue-gradient blue-btn-shadow hover:brightness-110 px-4 py-2.5 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus class="w-4 h-4" />
              <span>Add Team</span>
            </button>
          </div>
        </div>
      </div>

      <div class="bg-white border border-[#DCDEDD] rounded-[20px] overflow-hidden">
        <div v-if="loadingTeams" class="p-10 text-center text-sm text-gray-500">
          {{ t("common.loading") }}
        </div>
        <div v-else-if="!allTeams || allTeams.length === 0" class="p-12 text-center text-sm text-gray-500">
          No teams found matching your filters.
        </div>
        <div v-else class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="bg-gray-50 border-b border-[#DCDEDD] text-xs uppercase tracking-wider text-gray-600">
                <th class="p-4 font-bold">Team</th>
                <th class="p-4 font-bold">Location</th>
                <th class="p-4 font-bold">Team Lead</th>
                <th class="p-4 font-bold">Members</th>
                <th class="p-4 font-bold">Status</th>
                <th class="p-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-100 text-sm">
              <tr
                v-for="tm in allTeams"
                :key="tm.id"
                class="hover:bg-blue-50/30 cursor-pointer"
                @click="router.push({ name: 'admin.team.detail', params: { id: tm.id } })"
              >
                <td class="p-4">
                  <p class="font-semibold text-brand-dark">{{ tm.name }}</p>
                  <p v-if="tm.description" class="text-xs text-gray-500 line-clamp-1">{{ tm.description }}</p>
                </td>
                <td class="p-4 text-gray-700 font-medium">
                  {{ tm.store?.name || "-" }}
                </td>
                <td class="p-4 text-gray-700">
                  {{ tm.leader?.name || "Unassigned" }}
                </td>
                <td class="p-4 text-gray-700 font-semibold">
                  {{ tm.members_count ?? 0 }}
                </td>
                <td class="p-4">
                  <span class="px-2.5 py-1 rounded-md text-xs font-semibold bg-gray-100 text-gray-700 capitalize">
                    {{ tm.status || "active" }}
                  </span>
                </td>
                <td class="p-4 text-right" @click.stop>
                  <button
                    type="button"
                    @click="router.push({ name: 'admin.team.detail', params: { id: tm.id } })"
                    class="px-3 py-1.5 rounded-lg border border-[#DCDEDD] text-xs font-semibold text-[#0C51D9] hover:border-[#0C51D9] cursor-pointer"
                  >
                    View
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-if="teamMeta && teamMeta.total > 0" class="p-4 border-t border-gray-200">
          <Pagination
            :meta="teamMeta"
            :loading="loadingTeams"
            item-label="teams"
            @page-change="handleTeamPageChange"
            @per-page-change="handleTeamPerPageChange"
          />
        </div>
      </div>
    </template>

    <!-- Create / Edit Store Modal -->
    <div
      v-if="showModal"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      @click.self="closeModal"
    >
      <div class="bg-white rounded-2xl border border-[#DCDEDD] shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div class="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h3 class="text-lg font-bold text-brand-dark">
            {{ editingStore ? t("store.editStore") : t("store.addStore") }}
          </h3>
          <button
            type="button"
            @click="closeModal"
            class="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500 cursor-pointer"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <form @submit.prevent="handleSubmit" class="p-6 space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-semibold text-gray-700 mb-1">
                Location Type *
              </label>
              <select
                v-model="form.type"
                @change="form.brand = form.type === 'head_office' ? 'PT Toys City' : 'Toys City'"
                required
                class="w-full px-3.5 py-2.5 text-sm border border-[#DCDEDD] rounded-xl bg-white focus:outline-none focus:border-[#0C51D9]"
              >
                <option value="store">Store (Retail Branch)</option>
                <option value="head_office">Head Office</option>
              </select>
              <p v-if="formErrors.type" class="text-xs text-red-600 mt-1">{{ formErrors.type[0] }}</p>
            </div>

            <div>
              <label class="block text-xs font-semibold text-gray-700 mb-1">
                {{ t("store.code") }}
              </label>
              <input
                v-model="form.code"
                type="text"
                placeholder="TC-JKT-01"
                class="w-full px-3.5 py-2.5 text-sm border border-[#DCDEDD] rounded-xl focus:outline-none focus:border-[#0C51D9]"
              />
              <p v-if="formErrors.code" class="text-xs text-red-600 mt-1">{{ formErrors.code[0] }}</p>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-semibold text-gray-700 mb-1">
                {{ t("store.brand") }} *
              </label>
              <select
                v-if="form.type === 'store'"
                v-model="form.brand"
                required
                class="w-full px-3.5 py-2.5 text-sm border border-[#DCDEDD] rounded-xl bg-white focus:outline-none focus:border-[#0C51D9]"
              >
                <option v-for="b in BRANDS" :key="b" :value="b">{{ b }}</option>
              </select>
              <input
                v-else
                v-model="form.brand"
                type="text"
                required
                placeholder="e.g. PT Toys City"
                class="w-full px-3.5 py-2.5 text-sm border border-[#DCDEDD] rounded-xl focus:outline-none focus:border-[#0C51D9]"
              />
              <p v-if="formErrors.brand" class="text-xs text-red-600 mt-1">{{ formErrors.brand[0] }}</p>
            </div>

            <div v-if="form.type === 'store'">
              <label class="block text-xs font-semibold text-gray-700 mb-1">
                Head of Store (Kepala Toko)
              </label>
              <select
                v-model="form.head_user_id"
                class="w-full px-3.5 py-2.5 text-sm border border-[#DCDEDD] rounded-xl bg-white focus:outline-none focus:border-[#0C51D9]"
              >
                <option value="">-- Not assigned --</option>
                <option
                  v-for="emp in headCandidates"
                  :key="emp.id"
                  :value="String(emp.user?.id || '')"
                >
                  {{ emp.user?.name }} ({{ emp.job_information?.job_title || "Staff" }})
                </option>
              </select>
              <p v-if="formErrors.head_user_id" class="text-xs text-red-600 mt-1">{{ formErrors.head_user_id[0] }}</p>
            </div>
          </div>

          <div>
            <label class="block text-xs font-semibold text-gray-700 mb-1">
              {{ t("store.name") }} *
            </label>
            <input
              v-model="form.name"
              type="text"
              required
              :placeholder="t('store.namePlaceholder')"
              class="w-full px-3.5 py-2.5 text-sm border border-[#DCDEDD] rounded-xl focus:outline-none focus:border-[#0C51D9]"
            />
            <p v-if="formErrors.name" class="text-xs text-red-600 mt-1">{{ formErrors.name[0] }}</p>
          </div>

          <div>
            <label class="block text-xs font-semibold text-gray-700 mb-1">
              {{ t("store.city") }} *
            </label>
            <input
              v-model="form.city"
              type="text"
              required
              :placeholder="t('store.cityPlaceholder')"
              class="w-full px-3.5 py-2.5 text-sm border border-[#DCDEDD] rounded-xl focus:outline-none focus:border-[#0C51D9]"
            />
            <p v-if="formErrors.city" class="text-xs text-red-600 mt-1">{{ formErrors.city[0] }}</p>
          </div>

          <div>
            <label class="block text-xs font-semibold text-gray-700 mb-1">
              {{ t("store.address") }}
            </label>
            <textarea
              v-model="form.address"
              rows="3"
              :placeholder="t('store.addressPlaceholder')"
              class="w-full px-3.5 py-2.5 text-sm border border-[#DCDEDD] rounded-xl focus:outline-none focus:border-[#0C51D9]"
            ></textarea>
            <p v-if="formErrors.address" class="text-xs text-red-600 mt-1">{{ formErrors.address[0] }}</p>
          </div>

          <div>
            <PhoneInput
              id="store_phone"
              name="phone"
              v-model="form.phone"
              label="Store Phone Number (Optional)"
              placeholder="081234567890"
              :error="formErrors.phone?.[0] || ''"
              hint="Format: 08xxxxxxxxxx (10–13 digits)"
            />
          </div>

          <div>
            <label class="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <input
                v-model="form.is_active"
                type="checkbox"
                class="w-4 h-4 rounded border-gray-300 text-[#0C51D9] focus:ring-[#0C51D9]"
              />
              <span class="text-sm font-medium text-gray-700">{{ t("store.isActiveLabel") }}</span>
            </label>
            <p v-if="formErrors.is_active" class="text-xs text-red-600 mt-1">{{ formErrors.is_active[0] }}</p>
          </div>

          <div class="flex items-center justify-end gap-2.5 pt-2 border-t border-gray-100">
            <button
              type="button"
              @click="closeModal"
              class="px-4 py-2 rounded-xl border border-[#DCDEDD] text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              {{ t("common.cancel") }}
            </button>
            <button
              type="submit"
              :disabled="saving"
              class="px-5 py-2 rounded-xl bg-[#0C51D9] text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              {{ saving ? t("common.saving") : t("common.save") }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Delete Confirmation Modal -->
    <div
      v-if="deleteTarget"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      @click.self="closeDeleteModal"
    >
      <div class="bg-white rounded-2xl border border-[#DCDEDD] shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div class="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h3 class="text-base font-bold text-brand-dark">Confirm Delete</h3>
          <button
            type="button"
            @click="closeDeleteModal"
            class="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500 cursor-pointer"
          >
            <X class="w-4 h-4" />
          </button>
        </div>
        <div class="p-6 space-y-4">
          <p class="text-sm text-gray-600">
            {{ t("store.confirmDelete", { name: deleteTarget.name }) }}
          </p>
          <div class="flex items-center justify-end gap-2.5 pt-2 border-t border-gray-100">
            <button
              type="button"
              @click="closeDeleteModal"
              class="px-4 py-2 rounded-xl border border-[#DCDEDD] text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              {{ t("common.cancel") }}
            </button>
            <button
              type="button"
              :disabled="deleting"
              @click="confirmDelete"
              class="px-5 py-2 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-50 cursor-pointer"
            >
              {{ deleting ? t("common.saving") : t("common.delete") }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from "vue";
import { useRoute, useRouter, RouterLink } from "vue-router";
import { storeToRefs } from "pinia";
import {
  Building2,
  Store as StoreIcon,
  MapPin,
  Users,
  UserCheck,
  Briefcase,
  Plus,
  ChevronRight,
  Crown,
  X,
  CheckCircle2,
  XCircle,
  ShieldAlert,
  Calendar,
  Sparkles,
  Phone,
} from "lucide-vue-next";
import ConfirmationModal from "@/components/common/ConfirmationModal.vue";
import Pagination from "@/components/common/Pagination.vue";
import { axiosInstance } from "@/plugins/axios";
import { useStoreStore } from "@/stores/store";
import { useProjectStore } from "@/stores/project";
import { useEmployeeStore } from "@/stores/employee";
import { useAuthStore } from "@/stores/auth";
import { useToastStore } from "@/stores/toast";
import { can } from "@/helpers/permissionHelper";
import { FEATURES } from "@/config/features";
import { getImageUrl, handleImageError } from "@/helpers/imageHelper";
import { formatIndonesianPhone } from "@/utils/phoneFormat";
import { useDismissibleModal } from "@/composables/useDismissibleModal";
import {
  getProjectStatusColor,
  getProjectStatusLabel,
  getProjectTypeColor,
  getProjectTypeLabel,
} from "@/utils/badgeUtils";
import { formatDate } from "@/utils/dateUtils";

const route = useRoute();
const router = useRouter();
const storeStore = useStoreStore();
const projectStore = useProjectStore();
const employeeStore = useEmployeeStore();
const authStore = useAuthStore();
const toast = useToastStore();

const { employees } = storeToRefs(employeeStore);

const location = ref(null);
const locationProjects = ref([]);
const projectsMeta = ref({ current_page: 1, last_page: 1, per_page: 10, total: 0, from: 0, to: 0 });
const loadingProjects = ref(false);
const locationVendors = ref([]);
const vendorsMeta = ref({ current_page: 1, last_page: 1, per_page: 10, total: 0, from: 0, to: 0 });
const totalVendorsCount = ref(0);
const totalVendorEmployees = ref(0);
const loadingVendors = ref(false);
const activeTab = ref(FEATURES.teams ? "teams" : "projects");
const loading = ref(true);
const forbidden = ref(false);
const showAssignHeadModal = ref(false);
const savingHead = ref(false);
const selectedHeadUserId = ref("");
const showGenerateTeamsModal = ref(false);
const generatingTeams = ref(false);

const isStoreHeadUser = computed(() => Boolean(authStore.user?.is_store_head));
const canAssignHead = computed(() => can("store-edit"));

useDismissibleModal(
  () => showAssignHeadModal.value,
  () => {
    showAssignHeadModal.value = false;
  }
);

const managerCandidates = computed(() => {
  const locId = location.value?.id;
  return (employees.value || []).filter((emp) => {
    const roles = (emp.user?.roles || []).map((r) =>
      typeof r === "string" ? r.toLowerCase() : (r?.name || "").toLowerCase()
    );
    const isManager = roles.includes("manager");
    const sameStore = !locId || !emp.job_information?.store_id || Number(emp.job_information.store_id) === Number(locId);
    return isManager && sameStore;
  });
});

const loadLocationProjects = async (storeId, page = 1) => {
  if (!storeId || !can("project-list")) return;
  loadingProjects.value = true;
  try {
    const res = await axiosInstance.get("/projects/all/paginated", {
      params: { store_id: storeId, page, row_per_page: 10 },
    });
    const payload = res.data?.data || {};
    locationProjects.value = Array.isArray(payload.data) ? payload.data : [];
    projectsMeta.value = payload.meta || {
      current_page: page,
      last_page: 1,
      per_page: 10,
      total: locationProjects.value.length,
      from: locationProjects.value.length ? 1 : 0,
      to: locationProjects.value.length,
    };
  } catch (err) {
    locationProjects.value = [];
  } finally {
    loadingProjects.value = false;
  }
};

const loadLocationVendors = async (storeId, page = 1) => {
  if (!storeId) return;
  loadingVendors.value = true;
  try {
    const res = await axiosInstance.get(`/stores/${storeId}/vendors`, {
      params: { page, row_per_page: 10 },
    });
    const payload = res.data?.data || {};
    locationVendors.value = Array.isArray(payload.vendors) ? payload.vendors : [];
    totalVendorsCount.value = Number(payload.total_vendors || locationVendors.value.length);
    totalVendorEmployees.value = Number(payload.total_vendor_employees || 0);
    vendorsMeta.value = payload.meta || {
      current_page: page,
      last_page: 1,
      per_page: 10,
      total: totalVendorsCount.value,
      from: locationVendors.value.length ? 1 : 0,
      to: locationVendors.value.length,
    };
  } catch {
    locationVendors.value = [];
    totalVendorsCount.value = 0;
    totalVendorEmployees.value = 0;
  } finally {
    loadingVendors.value = false;
  }
};

const loadLocation = async () => {
  loading.value = true;
  forbidden.value = false;
  try {
    const data = await storeStore.fetchStore(route.params.id);
    location.value = data;
    selectedHeadUserId.value = data?.head_user_id ? String(data.head_user_id) : "";
    if (data?.id) {
      await Promise.all([
        loadLocationProjects(data.id),
        loadLocationVendors(data.id),
      ]);
    }
  } catch (err) {
    if (err?.response?.status === 403) {
      forbidden.value = true;
      toast.error("You do not have permission to access this location.");
    } else {
      toast.error("Failed to load location details.");
    }
  } finally {
    loading.value = false;
  }
};

const openAssignHeadModal = async () => {
  selectedHeadUserId.value = location.value?.head_user_id ? String(location.value.head_user_id) : "";
  showAssignHeadModal.value = true;
  await employeeStore.fetchEmployeesPaginated({
    page: 1,
    row_per_page: 25,
    status: "active",
    store_id: location.value?.id,
  });
};

const handleSaveHead = async () => {
  if (!location.value) return;
  savingHead.value = true;
  try {
    await storeStore.updateStore(location.value.id, {
      head_user_id: selectedHeadUserId.value ? Number(selectedHeadUserId.value) : null,
    });
    toast.success("Store head updated successfully.");
    showAssignHeadModal.value = false;
    await loadLocation();
  } catch (err) {
    toast.error(err?.response?.data?.message || "Failed to update store head.");
  } finally {
    savingHead.value = false;
  }
};

const handleGenerateDefaultTeams = async () => {
  if (!location.value) return;
  generatingTeams.value = true;
  try {
    const res = await storeStore.generateDefaultTeams(location.value.id);
    const createdCount = Number(res?.data?.created_count || 0);
    if (createdCount > 0) {
      toast.success(`${createdCount} ${createdCount === 1 ? "team" : "teams"} created.`);
    } else {
      toast.info("All default teams already exist (0 teams created).");
    }
    showGenerateTeamsModal.value = false;
    await loadLocation();
  } catch (err) {
    toast.error(err?.response?.data?.message || "Failed to generate default teams.");
  } finally {
    generatingTeams.value = false;
  }
};

watch(() => route.params.id, () => {
  if (route.params.id) {
    loadLocation();
  }
});

onMounted(loadLocation);
</script>

<template>
  <div class="space-y-6">
    <!-- Breadcrumb -->
    <nav class="flex items-center gap-2 text-sm text-gray-500">
      <RouterLink
        v-if="!isStoreHeadUser"
        :to="{ name: 'admin.stores' }"
        class="hover:text-[#0C51D9] font-medium"
      >
        Locations
      </RouterLink>
      <span v-else class="font-medium text-gray-600">My Store</span>
      <ChevronRight class="w-4 h-4 text-gray-400" />
      <span class="text-brand-dark font-semibold">{{ location?.name || "Location Detail" }}</span>
    </nav>

    <!-- Loading -->
    <div v-if="loading" class="bg-white border border-[#DCDEDD] rounded-[20px] p-10 text-center text-sm text-gray-500">
      Loading location details...
    </div>

    <!-- Forbidden (403) -->
    <div
      v-else-if="forbidden"
      class="bg-white border border-red-200 rounded-[20px] p-10 text-center space-y-3"
    >
      <ShieldAlert class="w-12 h-12 text-red-500 mx-auto" />
      <h3 class="text-lg font-bold text-gray-900">Access Denied (403)</h3>
      <p class="text-sm text-gray-600">
        You do not have permission to view this location.
      </p>
      <button
        type="button"
        @click="router.push({ name: 'admin.dashboard' })"
        class="px-4 py-2 rounded-xl bg-[#0C51D9] text-white text-sm font-semibold hover:bg-blue-700 cursor-pointer"
      >
        Back to Dashboard
      </button>
    </div>

    <template v-else-if="location">
      <!-- Location Info Card -->
      <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6">
        <div class="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div class="flex items-start gap-4">
            <div
              :class="location.type === 'head_office' ? 'bg-indigo-50 text-indigo-600' : 'bg-blue-50 text-[#0C51D9]'"
              class="w-14 h-14 rounded-[16px] flex items-center justify-center shrink-0"
            >
              <Building2 v-if="location.type === 'head_office'" class="w-7 h-7" />
              <StoreIcon v-else class="w-7 h-7" />
            </div>
            <div class="space-y-1.5">
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="text-2xl font-extrabold text-brand-dark">{{ location.name }}</h2>
                <span
                  :class="location.type === 'head_office' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'bg-blue-50 text-[#0C51D9] border-blue-200'"
                  class="px-2.5 py-0.5 rounded-md text-xs font-bold border"
                >
                  {{ location.type === "head_office" ? "Head Office" : "Store" }}
                </span>
                <span
                  v-if="location.is_active"
                  class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"
                >
                  <CheckCircle2 class="w-3.5 h-3.5" /> Active
                </span>
                <span
                  v-else
                  class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-gray-100 text-gray-600 border border-gray-200"
                >
                  <XCircle class="w-3.5 h-3.5" /> Inactive
                </span>
              </div>
              <div class="flex flex-wrap items-center gap-4 text-sm text-gray-600">
                <span v-if="location.code" class="font-mono text-xs bg-gray-100 px-2 py-0.5 rounded">{{ location.code }}</span>
                <span class="font-semibold">{{ location.brand }}</span>
                <span class="inline-flex items-center gap-1">
                  <MapPin class="w-4 h-4 text-gray-400" />
                  {{ location.city }}
                </span>
              </div>
              <p v-if="location.address" class="text-sm text-gray-500">
                {{ location.address }}
              </p>
              <p v-if="location.phone" class="text-sm text-gray-600 flex items-center gap-1.5 mt-1">
                <Phone class="w-3.5 h-3.5 text-gray-400" />
                <span>{{ formatIndonesianPhone(location.phone) }}</span>
              </p>
            </div>
          </div>

          <!-- Store Head (Kepala Toko) -->
          <div
            v-if="location.type === 'store'"
            class="bg-gray-50 border border-[#DCDEDD] rounded-2xl p-4 min-w-[240px] space-y-2"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold uppercase tracking-wider text-gray-500">
                Store Head (Kepala Toko)
              </span>
              <Crown class="w-4 h-4 text-amber-500" />
            </div>
            <div v-if="location.head">
              <p class="text-sm font-bold text-brand-dark">{{ location.head.name }}</p>
              <p class="text-xs text-gray-500">{{ location.head.email }}</p>
            </div>
            <p v-else class="text-xs text-gray-400 italic">Not assigned yet</p>
            <button
              v-if="canAssignHead"
              type="button"
              @click="openAssignHeadModal"
              class="w-full mt-1 px-3 py-1.5 rounded-xl border border-[#0C51D9] text-[#0C51D9] hover:bg-blue-50 text-xs font-semibold transition-colors cursor-pointer"
            >
              Assign Store Head
            </button>
          </div>
        </div>
      </div>

      <!-- Summary Stats Cards -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div v-if="FEATURES.teams" class="bg-white border border-[#DCDEDD] rounded-[20px] p-5 flex items-center justify-between">
          <div>
            <p class="text-xs font-semibold text-gray-500 uppercase">Active Employees</p>
            <p class="text-3xl font-extrabold text-brand-dark mt-1">
              {{ location.active_employees_count ?? 0 }}
            </p>
            <p class="text-xs text-gray-500 mt-1">
              Internal: <strong>{{ location.internal_employees_count ?? 0 }}</strong> • Vendor: <strong>{{ location.vendor_employees_count ?? 0 }}</strong>
            </p>
          </div>
          <div class="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center text-[#0C51D9]">
            <Users class="w-6 h-6" />
          </div>
        </div>

        <div v-if="FEATURES.teams" class="bg-white border border-[#DCDEDD] rounded-[20px] p-5 flex items-center justify-between">
          <div>
            <p class="text-xs font-semibold text-gray-500 uppercase">Teams in Location</p>
            <p class="text-3xl font-extrabold text-brand-dark mt-1">
              {{ location.teams_count ?? (location.teams?.length || 0) }}
            </p>
            <p class="text-xs text-gray-500 mt-1">Active operational units</p>
          </div>
          <div class="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
            <UserCheck class="w-6 h-6" />
          </div>
        </div>

        <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-5">
          <div class="flex items-center justify-between mb-2">
            <p class="text-xs font-semibold text-gray-500 uppercase">By Job Title</p>
            <Briefcase class="w-4 h-4 text-gray-400" />
          </div>
          <div
            v-if="location.job_title_breakdown && location.job_title_breakdown.length > 0"
            class="flex flex-wrap gap-1.5"
          >
            <span
              v-for="item in location.job_title_breakdown"
              :key="item.job_title"
              class="px-2 py-0.5 rounded-md bg-gray-100 text-xs font-semibold text-gray-700"
            >
              {{ item.job_title }}: {{ item.count }}
            </span>
          </div>
          <p v-else class="text-xs text-gray-400 italic">No active employees assigned yet.</p>
        </div>
      </div>

      <!-- Tabs: Teams & Projects in Location -->
      <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-4 mb-5">
          <div class="flex items-center gap-2">
            <button
              v-if="FEATURES.teams"
              type="button"
              @click="activeTab = 'teams'"
              :class="
                activeTab === 'teams'
                  ? 'bg-[#0C51D9] text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              "
              class="px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer"
            >
              Teams ({{ location.teams?.length || 0 }})
            </button>
            <button
              v-if="can('project-list')"
              type="button"
              @click="activeTab = 'projects'"
              :class="
                activeTab === 'projects'
                  ? 'bg-[#0C51D9] text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              "
              class="px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer"
            >
              Projects &amp; Events ({{ locationProjects.length }})
            </button>
            <button
              type="button"
              @click="activeTab = 'vendors'"
              :class="
                activeTab === 'vendors'
                  ? 'bg-[#0C51D9] text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              "
              class="px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer"
            >
              Vendors ({{ locationVendors.length }})
            </button>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button
              v-if="FEATURES.teams && activeTab === 'teams' && location.type === 'store' && can('team-create')"
              type="button"
              :disabled="generatingTeams"
              @click="showGenerateTeamsModal = true"
              class="rounded-[12px] border border-[#0C51D9] bg-blue-50/60 hover:bg-blue-50 px-4 py-2.5 text-[#0C51D9] text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Sparkles class="w-4 h-4" />
              <span>Generate Default Teams</span>
            </button>
            <button
              v-if="FEATURES.teams && activeTab === 'teams' && can('team-create')"
              type="button"
              @click="router.push({ name: 'admin.team.create', query: { store_id: location.id } })"
              class="btn-primary rounded-[12px] border border-[#2151A0] blue-gradient blue-btn-shadow hover:brightness-110 px-4 py-2.5 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus class="w-4 h-4" />
              <span>Add Team</span>
            </button>
            <button
              v-if="activeTab === 'projects' && can('project-create')"
              type="button"
              @click="router.push({ name: 'admin.projects.create', query: { store_id: location.id } })"
              class="btn-primary rounded-[12px] border border-[#2151A0] blue-gradient blue-btn-shadow hover:brightness-110 px-4 py-2.5 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus class="w-4 h-4" />
              <span>Add Project</span>
            </button>
          </div>
        </div>

        <!-- Teams Tab Content -->
        <template v-if="activeTab === 'teams'">
          <div class="mb-4">
            <h3 class="text-lg font-bold text-brand-dark">Teams in {{ location.name }}</h3>
            <p class="text-sm text-gray-500">Click a team to manage its team lead and members</p>
          </div>

          <div
            v-if="location.teams && location.teams.length > 0"
            class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            <div
              v-for="team in location.teams"
              :key="team.id"
              @click="router.push({ name: 'admin.team.detail', params: { id: team.id } })"
              class="p-5 rounded-2xl border border-[#DCDEDD] hover:border-[#0C51D9] hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-4"
            >
              <div class="space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <h4 class="text-base font-bold text-brand-dark">{{ team.name }}</h4>
                  <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-[#0C51D9]">
                    {{ team.members_count ?? 0 }} members
                  </span>
                </div>
                <p v-if="team.description" class="text-xs text-gray-500 line-clamp-2">
                  {{ team.description }}
                </p>
              </div>

              <div class="pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
                <span class="text-gray-500">
                  Lead: <strong class="text-brand-dark">{{ team.leader?.name || "Unassigned" }}</strong>
                </span>
                <span class="text-[#0C51D9] font-semibold inline-flex items-center gap-0.5">
                  View <ChevronRight class="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          </div>
          <p v-else class="text-sm text-gray-500 italic py-6 text-center">
            No teams created in this location yet.
          </p>
        </template>

        <!-- Vendors Tab Content -->
        <template v-else-if="activeTab === 'vendors'">
          <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="text-lg font-bold text-brand-dark">
                Vendors in {{ location.name }}
              </h3>
              <p class="text-sm text-gray-500">
                Active vendor / brand sales counters assigned to this location ({{ totalVendorEmployees }} staff across {{ totalVendorsCount }} vendors)
              </p>
            </div>
          </div>

          <div v-if="loadingVendors" class="py-8 text-center text-sm text-gray-500">
            Loading vendors...
          </div>

          <div
            v-else-if="locationVendors.length > 0"
            class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            <div
              v-for="vendor in locationVendors"
              :key="vendor.vendor_name"
              class="p-5 rounded-2xl border border-[#DCDEDD] bg-white space-y-3"
            >
              <div class="flex items-center justify-between gap-2 pb-3 border-b border-gray-100">
                <h4 class="text-base font-bold text-brand-dark truncate">{{ vendor.vendor_name }}</h4>
                <span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                  {{ vendor.count }} {{ vendor.count === 1 ? "Sales Counter" : "Sales Counters" }}
                </span>
              </div>

              <ul class="space-y-2">
                <li
                  v-for="emp in vendor.employees"
                  :key="emp.id"
                  class="flex items-center justify-between gap-2 text-sm"
                >
                  <RouterLink
                    :to="{ name: 'admin.employees.detail', params: { id: emp.id } }"
                    class="flex items-center gap-2.5 min-w-0 font-medium text-brand-dark hover:text-[#0C51D9]"
                  >
                    <img
                      :src="getImageUrl(emp.profile_photo, emp.name || 'Employee')"
                      :alt="emp.name"
                      @error="handleImageError($event, emp.name || 'Employee')"
                      class="w-7 h-7 rounded-full object-cover border border-[#DCDEDD] shrink-0"
                    />
                    <span class="truncate">{{ emp.name }}</span>
                  </RouterLink>
                  <span class="text-xs text-gray-400 font-mono shrink-0">{{ emp.code }}</span>
                </li>
              </ul>
            </div>
          </div>
          <p v-else class="text-sm text-gray-500 italic py-6 text-center">
            No active vendor sales counters assigned to this location yet.
          </p>

          <div v-if="vendorsMeta.last_page > 1" class="mt-5">
            <Pagination
              :meta="vendorsMeta"
              :loading="loadingVendors"
              item-label="vendors"
              @page-change="(p) => loadLocationVendors(location.id, p)"
            />
          </div>
        </template>

        <!-- Projects Tab Content -->
        <template v-else>
          <div class="mb-4">
            <h3 class="text-lg font-bold text-brand-dark">
              Projects &amp; Events in {{ location.name }}
            </h3>
            <p class="text-sm text-gray-500">
              Store events, exhibitions, stock opname, and operational projects for this location
            </p>
          </div>

          <div v-if="loadingProjects" class="py-8 text-center text-sm text-gray-500">
            Loading location projects...
          </div>

          <div
            v-else-if="locationProjects.length > 0"
            class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            <div
              v-for="proj in locationProjects"
              :key="proj.id"
              @click="router.push({ name: 'admin.projects.detail', params: { id: proj.id } })"
              class="p-5 rounded-2xl border border-[#DCDEDD] hover:border-[#0C51D9] hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-3"
            >
              <div class="space-y-2">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <span
                    class="px-2 py-0.5 rounded-md text-xs font-semibold"
                    :class="getProjectTypeColor(proj.type)"
                  >
                    {{ getProjectTypeLabel(proj.type) }}
                  </span>
                  <span
                    class="px-2 py-0.5 rounded-md text-xs font-semibold"
                    :class="getProjectStatusColor(proj.status)"
                  >
                    {{ getProjectStatusLabel(proj.status) }}
                  </span>
                </div>
                <h4 class="text-base font-bold text-brand-dark line-clamp-1">
                  {{ proj.name }}
                </h4>
                <p v-if="proj.venue" class="text-xs text-gray-600 inline-flex items-center gap-1">
                  <MapPin class="w-3.5 h-3.5 text-purple-500 shrink-0" />
                  {{ proj.venue }}
                </p>
                <p class="text-xs text-gray-500 inline-flex items-center gap-1">
                  <Calendar class="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  {{ formatDate(proj.start_date) }}
                  <template v-if="proj.end_date"> - {{ formatDate(proj.end_date) }}</template>
                </p>
              </div>

              <div class="pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
                <span class="text-gray-500">
                  {{ proj.members_count ?? proj.members?.length ?? 0 }} members • {{ proj.progress || 0 }}%
                </span>
                <span class="text-[#0C51D9] font-semibold inline-flex items-center gap-0.5">
                  View <ChevronRight class="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          </div>

          <p v-else class="text-sm text-gray-500 italic py-6 text-center">
            No projects or events scheduled for this location yet.
          </p>

          <div v-if="projectsMeta.last_page > 1" class="mt-5">
            <Pagination
              :meta="projectsMeta"
              :loading="loadingProjects"
              item-label="projects"
              @page-change="(p) => loadLocationProjects(location.id, p)"
            />
          </div>
        </template>
      </div>
    </template>

    <!-- Assign Store Head Modal -->
    <div
      v-if="showAssignHeadModal"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      @click.self="showAssignHeadModal = false"
    >
      <div class="bg-white rounded-2xl border border-[#DCDEDD] shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div class="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h3 class="text-base font-bold text-brand-dark">Assign Store Head (Kepala Toko)</h3>
          <button
            type="button"
            @click="showAssignHeadModal = false"
            class="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500 cursor-pointer"
          >
            <X class="w-4 h-4" />
          </button>
        </div>
        <div class="p-6 space-y-4">
          <p class="text-xs text-gray-500">
            Select an active employee with the Manager role assigned to this store.
          </p>
          <select
            v-model="selectedHeadUserId"
            class="w-full px-3.5 py-2.5 text-sm border border-[#DCDEDD] rounded-xl bg-white focus:outline-none focus:border-[#0C51D9]"
          >
            <option value="">-- Unassign Store Head --</option>
            <option
              v-for="emp in managerCandidates"
              :key="emp.id"
              :value="String(emp.user?.id || '')"
            >
              {{ emp.user?.name }} ({{ emp.job_information?.job_title || "Manager" }})
            </option>
          </select>
          <p v-if="managerCandidates.length === 0" class="text-xs text-amber-600">
            No active Manager found for this location. Assign an employee with the Manager role to this store first.
          </p>
          <div class="flex items-center justify-end gap-2.5 pt-2 border-t border-gray-100">
            <button
              type="button"
              @click="showAssignHeadModal = false"
              class="px-4 py-2 rounded-xl border border-[#DCDEDD] text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              :disabled="savingHead"
              @click="handleSaveHead"
              class="px-5 py-2 rounded-xl bg-[#0C51D9] text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              {{ savingHead ? "Saving..." : "Save" }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <ConfirmationModal
      :show="showGenerateTeamsModal"
      title="Generate Default Teams"
      :message="`Generate missing default teams (Store Management, Cashier, Warehouse, E-Commerce, IT Support, Sales Counter) for '${location?.name || ''}'? Existing teams will not be duplicated.`"
      confirmText="Generate Teams"
      cancelText="Cancel"
      type="info"
      :loading="generatingTeams"
      @confirm="handleGenerateDefaultTeams"
      @cancel="showGenerateTeamsModal = false"
    />
  </div>
</template>

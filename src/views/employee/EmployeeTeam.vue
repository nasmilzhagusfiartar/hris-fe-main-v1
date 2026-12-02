<script setup>
import { ref, computed, onMounted } from "vue";
import {
  Users,
  Building,
  Calendar,
  Folder,
  TrendingUp,
  User,
  FileText,
  Clock,
  CheckCircle,
  Store,
  AlertCircle,
  RefreshCw,
} from "lucide-vue-next";
import { useEmployeeStore } from "@/stores/employee";
import CardList from "@/components/admin/project/list/CardList.vue";
import { formatDate as formatDateUtil } from "@/utils/dateUtils.js";
import { getImageUrl, handleImageError } from "@/helpers/imageHelper";

const employeeStore = useEmployeeStore();
const team = ref(null);
const members = ref([]);
const projects = ref([]);
const activeTab = ref("members");

const loadingTeam = ref(true);
const loadingMembers = ref(false);
const loadingProjects = ref(false);
const loadError = ref(null);

const activeMembersList = computed(() =>
  (members.value || []).filter((m) => !m.left_at)
);

const activeMembersCount = computed(() => activeMembersList.value.length);

const activeMembersStatus = computed(() => {
  const expected = team.value?.expected_size || 0;
  const active = activeMembersCount.value;
  if (expected > 0 && active >= expected) return "Full capacity";
  if (expected > 0 && active >= expected * 0.8) return "Nearly full";
  return "Growing";
});

const loadAll = async () => {
  loadingTeam.value = true;
  loadingMembers.value = true;
  loadingProjects.value = true;
  loadError.value = null;

  try {
    const [teamResult, membersResult, projectsResult] =
      await Promise.allSettled([
        employeeStore.fetchMyTeam(),
        employeeStore.fetchMyTeamMembers(),
        employeeStore.fetchMyTeamProjects(),
      ]);

    if (teamResult.status === "fulfilled") {
      team.value = teamResult.value || null;
    } else {
      const err = teamResult.reason;
      loadError.value =
        err?.response?.data?.message ||
        "Failed to load your team information. Please try again.";
      team.value = null;
    }

    if (membersResult.status === "fulfilled") {
      members.value = Array.isArray(membersResult.value)
        ? membersResult.value
        : [];
    } else {
      members.value = [];
    }

    if (projectsResult.status === "fulfilled") {
      projects.value = Array.isArray(projectsResult.value)
        ? projectsResult.value
        : [];
    } else {
      projects.value = [];
    }
  } finally {
    loadingTeam.value = false;
    loadingMembers.value = false;
    loadingProjects.value = false;
  }
};

const getStatusClass = (status) => {
  const statusMap = {
    active: "bg-[#F0FDF4] text-[#166534]",
    inactive: "bg-[#FEE2E2] text-[#991B1B]",
    archived: "bg-[#F3F4F6] text-[#374151]",
  };
  return statusMap[status?.toLowerCase()] || "bg-[#EBF8FF] text-[#1E40AF]";
};

const getMemberStatus = (member) => {
  if (member.left_at) return "Left";
  const isLeader =
    team.value?.leader?.id &&
    member.employee?.user?.id === team.value?.leader?.id;
  return isLeader ? "Lead" : "Active";
};

const getMemberStatusClass = (member) => {
  if (member.left_at) return "bg-[#F3F4F6] text-[#374151]";
  const isLeader =
    team.value?.leader?.id &&
    member.employee?.user?.id === team.value?.leader?.id;
  return isLeader
    ? "bg-[#FEF3C7] text-[#92400E]"
    : "bg-[#F0FDF4] text-[#166534]";
};

const getMemberJobTitle = (member) =>
  member.employee?.job_information?.job_title ||
  member.employee?.jobInformation?.job_title ||
  "Staff";

const getMemberTenure = (member) =>
  member.employee?.job_information?.tenure_at_hip ||
  member.employee?.jobInformation?.tenure_at_hip ||
  "-";

onMounted(() => {
  loadAll();
});
</script>

<template>
  <div class="flex-1 flex flex-col overflow-hidden">
    <main class="main-content flex-1 overflow-auto p-5">
      <!-- Initial Loading State -->
      <div
        v-if="loadingTeam"
        class="bg-white border border-[#DCDEDD] rounded-[20px] p-12 text-center"
      >
        <div
          class="w-10 h-10 border-4 border-blue-200 border-t-[#0C51D9] rounded-full animate-spin mx-auto mb-4"
        ></div>
        <p class="text-brand-dark text-base font-semibold">
          Loading your team information...
        </p>
      </div>

      <!-- Error State with Retry -->
      <div
        v-else-if="loadError"
        class="bg-white border border-red-200 rounded-[20px] p-10 text-center space-y-4"
      >
        <AlertCircle class="w-12 h-12 text-red-500 mx-auto" />
        <div>
          <h3 class="text-lg font-bold text-brand-dark">
            Unable to Load Team
          </h3>
          <p class="text-sm text-gray-600 mt-1">{{ loadError }}</p>
        </div>
        <button
          type="button"
          @click="loadAll"
          class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0C51D9] text-white text-sm font-semibold hover:bg-blue-700 transition-colors cursor-pointer"
        >
          <RefreshCw class="w-4 h-4" />
          Retry
        </button>
      </div>

      <!-- Empty State: Employee not assigned to any team -->
      <div
        v-else-if="!team"
        class="bg-white border border-[#DCDEDD] rounded-[20px] p-12 text-center space-y-4"
      >
        <div
          class="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto"
        >
          <Users class="w-8 h-8 text-blue-600" />
        </div>
        <div>
          <h3 class="text-xl font-bold text-brand-dark">No Team Assigned</h3>
          <p class="text-sm text-gray-600 mt-1">
            You are not assigned to any team yet. Please contact HR.
          </p>
        </div>

        <!-- Still show active projects if employee participates in any project/event -->
        <div v-if="projects.length > 0" class="pt-6 border-t border-gray-200 text-left">
          <h4 class="text-brand-dark text-lg font-bold mb-4">
            Your Active Projects &amp; Events ({{ projects.length }})
          </h4>
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <CardList
              v-for="project in projects"
              :key="project.id"
              :data="project"
            />
          </div>
        </div>
      </div>

      <!-- Team Content -->
      <template v-else>
        <!-- Team Header -->
        <div class="bg-white border border-[#DCDEDD] rounded-[20px] mb-6 p-6">
          <div class="flex flex-col sm:flex-row sm:items-center gap-6">
            <div class="relative shrink-0">
              <div
                class="w-24 h-24 sm:w-28 sm:h-28 relative flex items-center justify-center rounded-full overflow-hidden"
              >
                <div
                  class="w-full h-full absolute bg-gradient-to-br from-primary-500 to-primary-600 rounded-full"
                ></div>
                <Users class="w-12 h-12 text-white relative z-10" />
              </div>
            </div>
            <div class="flex-1 min-w-0">
              <div class="flex flex-wrap items-center gap-3 mb-3">
                <h1 class="text-brand-dark text-2xl sm:text-3xl font-extrabold">
                  {{ team.name }}
                </h1>
                <span
                  v-if="team.status"
                  class="px-3 py-1 rounded-md text-xs font-semibold capitalize"
                  :class="getStatusClass(team.status)"
                >
                  {{ team.status }}
                </span>
              </div>
              <div class="flex flex-wrap items-center gap-4 sm:gap-6 text-sm sm:text-base text-gray-600">
                <div v-if="team.store?.name" class="flex items-center gap-2 font-medium text-brand-dark">
                  <Store class="w-4 h-4 text-blue-600" />
                  <span>{{ team.store.name }}</span>
                </div>
                <div class="flex items-center gap-2">
                  <Users class="w-4 h-4" />
                  <span>{{ activeMembersCount }} active members</span>
                </div>
                <div v-if="team.department" class="flex items-center gap-2">
                  <Building class="w-4 h-4" />
                  <span class="capitalize">{{ team.department }}</span>
                </div>
                <div class="flex items-center gap-2">
                  <Calendar class="w-4 h-4" />
                  <span>{{ team.created_at ? formatDateUtil(team.created_at) : "N/A" }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Team Statistics -->
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div
            class="bg-white border border-[#DCDEDD] rounded-[20px] p-5"
          >
            <div class="flex items-center justify-between">
              <div>
                <p class="text-brand-dark text-sm font-medium">Active Members</p>
                <p class="text-brand-dark text-3xl font-extrabold leading-tight my-2">
                  {{ activeMembersCount }}
                </p>
                <p class="text-success text-sm font-medium">
                  {{ activeMembersStatus }}
                </p>
              </div>
              <div class="w-12 h-12 bg-blue-50 rounded-[16px] flex items-center justify-center">
                <Users class="w-6 h-6 text-blue-600" />
              </div>
            </div>
          </div>

          <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-5">
            <div class="flex items-center justify-between">
              <div>
                <p class="text-brand-dark text-sm font-medium">
                  Active Projects / Events
                </p>
                <p class="text-brand-dark text-3xl font-extrabold leading-tight my-2">
                  {{ projects.length }}
                </p>
                <p class="text-success text-sm font-medium">Assigned to you</p>
              </div>
              <div class="w-12 h-12 bg-green-50 rounded-[16px] flex items-center justify-center">
                <Folder class="w-6 h-6 text-green-600" />
              </div>
            </div>
          </div>

          <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-5">
            <div class="flex items-center justify-between">
              <div>
                <p class="text-brand-dark text-sm font-medium">Expected Size</p>
                <p class="text-brand-dark text-3xl font-extrabold leading-tight my-2">
                  {{ team.expected_size || 0 }}
                </p>
                <p class="text-success text-sm font-medium">Team capacity</p>
              </div>
              <div class="w-12 h-12 bg-purple-50 rounded-[16px] flex items-center justify-center">
                <TrendingUp class="w-6 h-6 text-purple-600" />
              </div>
            </div>
          </div>

          <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-5">
            <div class="flex items-center justify-between">
              <div class="min-w-0">
                <p class="text-brand-dark text-sm font-medium">Team Lead</p>
                <p class="text-brand-dark text-xl font-extrabold leading-tight my-2 truncate">
                  {{ team.leader?.name || "Unassigned" }}
                </p>
                <p class="text-success text-sm font-medium">Leader</p>
              </div>
              <div class="w-12 h-12 bg-orange-50 rounded-[16px] flex items-center justify-center shrink-0">
                <User class="w-6 h-6 text-orange-600" />
              </div>
            </div>
          </div>
        </div>

        <!-- Tab Navigation -->
        <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-4 mb-6">
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              @click="activeTab = 'members'"
              :class="
                activeTab === 'members'
                  ? 'px-5 py-2.5 rounded-[12px] bg-gradient-to-r from-primary-500 to-primary-600 text-white font-semibold text-sm'
                  : 'px-5 py-2.5 rounded-[12px] border border-[#DCDEDD] bg-white text-brand-dark font-medium text-sm hover:border-[#0C51D9]'
              "
              class="cursor-pointer transition-all"
            >
              <Users class="w-4 h-4 inline mr-2" />
              Members ({{ activeMembersCount }})
            </button>
            <button
              type="button"
              @click="activeTab = 'projects'"
              :class="
                activeTab === 'projects'
                  ? 'px-5 py-2.5 rounded-[12px] bg-gradient-to-r from-primary-500 to-primary-600 text-white font-semibold text-sm'
                  : 'px-5 py-2.5 rounded-[12px] border border-[#DCDEDD] bg-white text-brand-dark font-medium text-sm hover:border-[#0C51D9]'
              "
              class="cursor-pointer transition-all"
            >
              <Folder class="w-4 h-4 inline mr-2" />
              Active Projects ({{ projects.length }})
            </button>
            <button
              type="button"
              @click="activeTab = 'description'"
              :class="
                activeTab === 'description'
                  ? 'px-5 py-2.5 rounded-[12px] bg-gradient-to-r from-primary-500 to-primary-600 text-white font-semibold text-sm'
                  : 'px-5 py-2.5 rounded-[12px] border border-[#DCDEDD] bg-white text-brand-dark font-medium text-sm hover:border-[#0C51D9]'
              "
              class="cursor-pointer transition-all"
            >
              <FileText class="w-4 h-4 inline mr-2" />
              Description
            </button>
          </div>
        </div>

        <!-- Team Members Section -->
        <div
          v-if="activeTab === 'members'"
          class="bg-white border border-[#DCDEDD] rounded-[16px] p-6 mb-6"
        >
          <div class="flex items-center gap-3 mb-6">
            <div class="w-12 h-12 bg-blue-50 rounded-[12px] flex items-center justify-center">
              <Users class="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h3 class="text-brand-dark text-lg font-bold">Active Team Members</h3>
              <p class="text-brand-light text-sm">Current active members in {{ team.name }}</p>
            </div>
          </div>

          <div v-if="loadingMembers" class="text-center py-12">
            <p class="text-gray-500 text-base font-medium">Loading members...</p>
          </div>
          <div
            v-else-if="activeMembersList.length > 0"
            class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
          >
            <div
              v-for="member in activeMembersList"
              :key="member.id"
              class="border border-[#DCDEDD] rounded-[16px] hover:border-[#0C51D9] hover:shadow-md transition-all p-4"
            >
              <div class="flex flex-col items-center mb-3">
                <div class="relative">
                  <img
                    :src="
                      getImageUrl(
                        member.employee?.user?.profile_photo,
                        member.employee?.user?.name || 'Member'
                      )
                    "
                    :alt="member.employee?.user?.name"
                    @error="
                      handleImageError(
                        $event,
                        member.employee?.user?.name || 'Member'
                      )
                    "
                    class="w-24 h-24 rounded-full object-cover mb-3"
                  />
                  <span
                    class="absolute bottom-2 left-1/2 transform -translate-x-1/2 px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap"
                    :class="getMemberStatusClass(member)"
                  >
                    {{ getMemberStatus(member) }}
                  </span>
                </div>
              </div>
              <div class="text-center mb-3">
                <h4 class="text-brand-dark text-base font-bold truncate">
                  {{ member.employee?.user?.name || "N/A" }}
                </h4>
                <p class="text-brand-light text-sm truncate">
                  {{ getMemberJobTitle(member) }}
                </p>
              </div>
              <div class="space-y-1 text-xs text-gray-500">
                <div class="flex items-center gap-2">
                  <Calendar class="w-3.5 h-3.5 shrink-0" />
                  <span>{{ member.joined_at ? `Joined ${formatDateUtil(member.joined_at)}` : "N/A" }}</span>
                </div>
                <div class="flex items-center gap-2">
                  <Clock class="w-3.5 h-3.5 shrink-0" />
                  <span>{{ getMemberTenure(member) }}</span>
                </div>
              </div>
            </div>
          </div>

          <div v-else class="text-center py-12">
            <Users class="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p class="text-gray-500 text-base font-medium">No active team members</p>
          </div>
        </div>

        <!-- Projects Section -->
        <div
          v-if="activeTab === 'projects'"
          class="bg-white border border-[#DCDEDD] rounded-[16px] p-6 mb-6"
        >
          <div class="flex items-center justify-between mb-6">
            <div class="flex items-center gap-3">
              <div class="w-12 h-12 bg-purple-50 rounded-[12px] flex items-center justify-center">
                <Folder class="w-6 h-6 text-purple-600" />
              </div>
              <div>
                <h3 class="text-brand-dark text-lg font-bold">
                  Your Active Projects &amp; Events
                </h3>
                <p class="text-brand-light text-sm">
                  Ongoing and planned projects you participate in
                </p>
              </div>
            </div>
            <span class="px-3 py-1 rounded-md text-sm font-semibold bg-[#EBF8FF] text-[#1E40AF]">
              {{ projects.length }} Projects
            </span>
          </div>

          <div v-if="loadingProjects" class="text-center py-12">
            <p class="text-gray-500 text-base font-medium">Loading projects...</p>
          </div>
          <div
            v-else-if="projects.length > 0"
            class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            <CardList
              v-for="project in projects"
              :key="project.id"
              :data="project"
            />
          </div>
          <div v-else class="text-center py-12">
            <Folder class="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p class="text-gray-500 text-base font-medium">No active projects assigned</p>
            <p class="text-gray-400 text-sm">
              Active store events or projects you join will appear here
            </p>
          </div>
        </div>

        <!-- Description Section -->
        <div
          v-if="activeTab === 'description'"
          class="bg-white border border-[#DCDEDD] rounded-[16px] p-6 mb-6"
        >
          <div class="flex items-center gap-3 mb-6">
            <div class="w-12 h-12 bg-orange-50 rounded-[12px] flex items-center justify-center">
              <FileText class="w-6 h-6 text-orange-600" />
            </div>
            <div>
              <h3 class="text-brand-dark text-lg font-bold">Team Description</h3>
              <p class="text-brand-light text-sm">Team overview and details</p>
            </div>
          </div>

          <div class="space-y-4">
            <div>
              <h4 class="text-brand-dark text-base font-semibold mb-2">Description</h4>
              <p class="text-gray-600 text-sm leading-relaxed">
                {{ team.description || "No description available" }}
              </p>
            </div>

            <div v-if="team.responsibilities?.length">
              <h4 class="text-brand-dark text-base font-semibold mb-2">Responsibilities</h4>
              <ul class="space-y-2">
                <li
                  v-for="(responsibility, index) in team.responsibilities"
                  :key="index"
                  class="flex items-start gap-2 text-gray-600 text-sm"
                >
                  <CheckCircle class="w-4 h-4 text-green-600 mt-0.5 shrink-0" />
                  <span>{{ responsibility }}</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </template>
    </main>
  </div>
</template>

<script setup>
import { computed, onMounted } from "vue";
import { storeToRefs } from "pinia";
import { useProjectStore } from "@/stores/project";
import {
  Calendar,
  MapPin,
  Store,
  ChevronRight,
  Sparkles,
} from "lucide-vue-next";
import {
  getProjectStatusColor,
  getProjectStatusLabel,
  getProjectTypeColor,
  getProjectTypeLabel,
} from "@/utils/badgeUtils";
import { formatDateOnly } from "@/utils/dateUtils";
import EmptyState from "@/components/common/EmptyState.vue";

const projectStore = useProjectStore();
const { upcomingProjects, loadingUpcoming } = storeToRefs(projectStore);

const totalUpcomingCount = computed(() => (upcomingProjects.value || []).length);

const prioritizedProjects = computed(() => {
  const list = [...(upcomingProjects.value || [])];
  list.sort((a, b) => {
    const aStatus = String(a?.status || "").toLowerCase();
    const bStatus = String(b?.status || "").toLowerCase();
    const aRank = aStatus === "ongoing" ? 0 : 1;
    const bRank = bStatus === "ongoing" ? 0 : 1;
    if (aRank !== bRank) return aRank - bRank;
    return String(a?.start_date || "").localeCompare(String(b?.start_date || ""));
  });
  return list.slice(0, 3);
});

const shouldShowVenue = (item) => {
  const venue = String(item?.venue || "").trim();
  const storeName = String(item?.store?.name || "").trim();
  if (!venue) return false;
  return venue.toLowerCase() !== storeName.toLowerCase();
};

onMounted(() => {
  projectStore.fetchUpcomingProjects(30);
});
</script>

<template>
  <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-5 sm:p-6">
    <div class="flex items-center justify-between gap-3 mb-4">
      <div class="flex items-center gap-3 min-w-0">
        <div
          class="w-10 h-10 bg-purple-50 rounded-[12px] flex items-center justify-center shrink-0"
        >
          <Sparkles class="w-5 h-5 text-purple-600" />
        </div>
        <div class="min-w-0">
          <h3 class="text-brand-dark text-base sm:text-lg font-bold truncate">
            Upcoming Events &amp; Projects (30 Days)
          </h3>
          <p class="text-brand-light text-xs truncate">
            Ongoing and scheduled store events &amp; projects
          </p>
        </div>
      </div>
      <RouterLink
        :to="{ name: 'admin.projects' }"
        class="text-xs font-semibold text-[#0C51D9] hover:underline inline-flex items-center gap-1 shrink-0"
      >
        View All ({{ totalUpcomingCount }})
        <ChevronRight class="w-3.5 h-3.5" />
      </RouterLink>
    </div>

    <div v-if="loadingUpcoming" class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div v-for="i in 3" :key="i" class="h-32 rounded-[16px] bg-gray-100 animate-pulse" />
    </div>

    <EmptyState
      v-else-if="prioritizedProjects.length === 0"
      :icon="Sparkles"
      title="No upcoming events or projects"
      description="No scheduled or ongoing events in the next 30 days."
      compact
    />

    <div v-else class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <RouterLink
        v-for="item in prioritizedProjects"
        :key="item.id"
        :to="{ name: 'admin.projects.detail', params: { id: item.id } }"
        class="p-4 rounded-[16px] border border-[#DCDEDD] hover:border-[#0C51D9] hover:shadow-md transition-all flex flex-col justify-between gap-2.5"
      >
        <div class="space-y-2">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <span
              class="px-2 py-0.5 rounded-md text-[11px] font-semibold"
              :class="getProjectTypeColor(item.type)"
            >
              {{ getProjectTypeLabel(item.type) }}
            </span>
            <span
              class="px-2 py-0.5 rounded-md text-[11px] font-semibold"
              :class="getProjectStatusColor(item.status)"
            >
              {{ getProjectStatusLabel(item.status) }}
            </span>
          </div>

          <h4 class="text-brand-dark text-sm font-bold line-clamp-1" :title="item.name">
            {{ item.name }}
          </h4>
        </div>

        <div class="space-y-1 text-xs text-gray-600 pt-1">
          <div v-if="item.store" class="flex items-center gap-1.5">
            <Store class="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span class="truncate">{{ item.store.name }}</span>
          </div>
          <div v-if="shouldShowVenue(item)" class="flex items-center gap-1.5">
            <MapPin class="w-3.5 h-3.5 text-purple-500 shrink-0" />
            <span class="truncate">{{ item.venue }}</span>
          </div>
          <div class="flex items-center gap-1.5">
            <Calendar class="w-3.5 h-3.5 text-gray-400 shrink-0" />
            <span class="truncate">
              {{ formatDateOnly(item.start_date) }}
              <template v-if="item.end_date">
                – {{ formatDateOnly(item.end_date) }}
              </template>
            </span>
          </div>
        </div>
      </RouterLink>
    </div>
  </div>
</template>

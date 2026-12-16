<script setup>
import { onMounted } from "vue";
import { storeToRefs } from "pinia";
import { useProjectStore } from "@/stores/project";
import {
  Calendar,
  MapPin,
  Store,
  Users,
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
import { FEATURES } from "@/config/features";
import EmptyState from "@/components/common/EmptyState.vue";

const projectStore = useProjectStore();
const { upcomingProjects, loadingUpcoming } = storeToRefs(projectStore);

onMounted(() => {
  projectStore.fetchUpcomingProjects(30);
});
</script>

<template>
  <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6">
    <div class="flex items-center justify-between mb-4">
      <div class="flex items-center gap-3">
        <div
          class="w-10 h-10 bg-purple-50 rounded-[12px] flex items-center justify-center"
        >
          <Sparkles class="w-5 h-5 text-purple-600" />
        </div>
        <div>
          <h3 class="text-brand-dark text-lg font-bold">
            Upcoming Events &amp; Projects (30 Days)
          </h3>
          <p class="text-brand-light text-xs">
            Scheduled store events, exhibitions, and operational projects
          </p>
        </div>
      </div>
      <RouterLink
        :to="{ name: 'admin.projects' }"
        class="text-xs font-semibold text-[#0C51D9] hover:underline inline-flex items-center gap-1"
      >
        View All
        <ChevronRight class="w-3.5 h-3.5" />
      </RouterLink>
    </div>

    <div v-if="loadingUpcoming" class="py-6 text-center text-sm text-gray-500">
      Loading upcoming events...
    </div>

    <EmptyState
      v-else-if="upcomingProjects.length === 0"
      :icon="Sparkles"
      title="No upcoming events or projects"
      description="No scheduled or ongoing events in the next 30 days."
      compact
    />

    <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      <RouterLink
        v-for="item in upcomingProjects"
        :key="item.id"
        :to="{ name: 'admin.projects.detail', params: { id: item.id } }"
        class="p-4 rounded-[16px] border border-[#DCDEDD] hover:border-[#0C51D9] hover:shadow-md transition-all flex flex-col justify-between gap-3"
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

          <h4 class="text-brand-dark text-sm font-bold line-clamp-1">
            {{ item.name }}
          </h4>

          <div class="space-y-1 text-xs text-gray-600">
            <div v-if="item.store" class="flex items-center gap-1.5">
              <Store class="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span class="truncate">{{ item.store.name }}</span>
            </div>
            <div v-if="item.venue" class="flex items-center gap-1.5">
              <MapPin class="w-3.5 h-3.5 text-purple-500 shrink-0" />
              <span class="truncate">{{ item.venue }}</span>
            </div>
            <div class="flex items-center gap-1.5">
              <Calendar class="w-3.5 h-3.5 text-gray-400 shrink-0" />
              <span>
                {{ formatDateOnly(item.start_date) }}
                <template v-if="item.end_date">
                  – {{ formatDateOnly(item.end_date) }}
                </template>
              </span>
            </div>
          </div>
        </div>

        <div
          class="pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs"
        >
          <span class="text-gray-500 inline-flex items-center gap-1">
            <Users class="w-3.5 h-3.5" />
            {{ item.members_count ?? item.members?.length ?? 0 }} members
          </span>
          <span v-if="FEATURES.projectTasks" class="text-[#0C51D9] font-semibold">
            {{ item.progress || 0 }}% done
          </span>
        </div>
      </RouterLink>
    </div>
  </div>
</template>

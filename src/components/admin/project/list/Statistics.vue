<script setup lang="ts">
import { computed, onMounted } from "vue";
import { Briefcase, PlayCircle, Clock } from "lucide-vue-next";
import { useProjectStore } from "@/stores/project";
import { storeToRefs } from "pinia";

const projectStore = useProjectStore();
const { loadingStatistics } = storeToRefs(projectStore);

const total = computed(() => projectStore.statistics?.total ?? 0);
const ongoing = computed(() => projectStore.statistics?.ongoing ?? 0);
const upcoming = computed(() => projectStore.statistics?.upcoming ?? 0);

onMounted(() => {
  projectStore.fetchStatistics();
});
</script>

<template>
  <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 lg:gap-6 mb-6">
    <!-- Total Projects Card -->
    <div
      class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:shadow-md transition-all duration-300 p-5 flex flex-col min-h-[140px] group"
    >
      <div class="flex items-center justify-between mb-3">
        <p class="text-brand-dark text-sm font-medium">Total Projects</p>
        <div
          class="w-11 h-11 bg-blue-50 rounded-[14px] flex items-center justify-center group-hover:bg-blue-100 transition-colors duration-300"
        >
          <Briefcase class="w-5 h-5 text-blue-600" />
        </div>
      </div>
      <div class="mt-auto">
        <p
          id="totalProjects"
          class="text-brand-dark text-3xl font-extrabold leading-tight mb-1"
        >
          {{ loadingStatistics ? "-" : total }}
        </p>
        <p class="text-brand-light text-xs font-medium">All projects in scope</p>
      </div>
    </div>

    <!-- Ongoing Projects Card -->
    <div
      class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:shadow-md transition-all duration-300 p-5 flex flex-col min-h-[140px] group"
    >
      <div class="flex items-center justify-between mb-3">
        <p class="text-brand-dark text-sm font-medium">Ongoing</p>
        <div
          class="w-11 h-11 bg-green-50 rounded-[14px] flex items-center justify-center group-hover:bg-green-100 transition-colors duration-300"
        >
          <PlayCircle class="w-5 h-5 text-green-600" />
        </div>
      </div>
      <div class="mt-auto">
        <p
          id="ongoingProjects"
          class="text-brand-dark text-3xl font-extrabold leading-tight mb-1"
        >
          {{ loadingStatistics ? "-" : ongoing }}
        </p>
        <p class="text-brand-light text-xs font-medium">Currently running</p>
      </div>
    </div>

    <!-- Upcoming Projects Card -->
    <div
      class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:shadow-md transition-all duration-300 p-5 flex flex-col min-h-[140px] group"
    >
      <div class="flex items-center justify-between mb-3">
        <p class="text-brand-dark text-sm font-medium">Upcoming</p>
        <div
          class="w-11 h-11 bg-indigo-50 rounded-[14px] flex items-center justify-center group-hover:bg-indigo-100 transition-colors duration-300"
        >
          <Clock class="w-5 h-5 text-indigo-600" />
        </div>
      </div>
      <div class="mt-auto">
        <p
          id="upcomingProjects"
          class="text-brand-dark text-3xl font-extrabold leading-tight mb-1"
        >
          {{ loadingStatistics ? "-" : upcoming }}
        </p>
        <p class="text-brand-light text-xs font-medium">Scheduled ahead</p>
      </div>
    </div>
  </div>
</template>

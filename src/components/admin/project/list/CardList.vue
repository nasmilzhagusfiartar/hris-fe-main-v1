<script setup>
import { formatDateOnly } from "@/utils/dateUtils";
import { can } from "@/helpers/permissionHelper";
import { getImageUrl, handleImageError } from "@/helpers/imageHelper";
import {
  getPriorityColor,
  getProjectStatusColor,
  getProjectStatusLabel,
  getProjectTypeColor,
  getProjectTypeLabel,
  getProgressColor,
} from "@/utils/badgeUtils";
import _ from "lodash";
import {
  Calendar,
  Crown,
  Edit,
  Eye,
  MapPin,
  Store,
  Users,
} from "lucide-vue-next";

defineProps({
  data: {
    type: Object,
    required: true,
  },
});
</script>

<template>
  <div
    class="border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] hover:border-2 hover:shadow-lg transition-all duration-300 p-4 flex flex-col"
  >
    <!-- Project Image -->
    <div
      class="w-full h-32 bg-gradient-to-br from-blue-100 to-purple-100 relative overflow-hidden rounded-[12px] mb-4"
    >
      <img
        class="w-full h-full object-cover rounded-[12px]"
        :src="getImageUrl(data.photo, data.name)"
        :alt="data.name || 'Project'"
        @error="(e) => handleImageError(e, data.name)"
      />
      <!-- Event Type Badge Overlay -->
      <div
        class="absolute top-2 left-2 px-2.5 py-1 rounded-md text-xs font-semibold shadow-sm"
        :class="getProjectTypeColor(data.type)"
      >
        {{ getProjectTypeLabel(data.type) }}
      </div>
      <!-- Status Badge Overlay -->
      <div class="absolute bottom-2 right-2 flex items-center gap-1.5">
        <span
          class="px-2 py-1 rounded-md text-xs font-semibold"
          :class="getProjectStatusColor(data.status)"
        >
          {{ getProjectStatusLabel(data.status) }}
        </span>
      </div>
    </div>

    <div class="flex items-start justify-between mb-3">
      <div class="flex-1 min-w-0">
        <h4 class="text-brand-dark text-lg font-bold mb-1 truncate">
          {{ data.name }}
        </h4>
        <p class="text-brand-light text-sm line-clamp-2">
          {{ data.description || "No description provided" }}
        </p>
      </div>
    </div>

    <div class="border-t border-[#DCDEDD] pt-3 mb-3">
      <div v-if="data.leader" class="flex items-center gap-3">
        <img
          :src="
            getImageUrl(
              data.leader?.user?.profile_photo,
              data.leader?.user?.name
            )
          "
          :alt="data.leader?.user?.name || 'PIC'"
          class="w-9 h-9 rounded-full object-cover"
          @error="(e) => handleImageError(e, data.leader?.user?.name)"
        />

        <div class="flex-1 min-w-0">
          <h5 class="text-brand-dark text-sm font-semibold truncate">
            {{ data.leader?.user?.name }}
          </h5>
          <p class="text-brand-light text-xs truncate">
            {{ data.leader?.job_information?.job_title || "Project PIC" }}
          </p>
        </div>
        <div
          class="px-2 py-1 bg-green-50 border border-green-200 rounded-[6px] flex items-center gap-1 shrink-0"
        >
          <Crown class="w-3 h-3 text-green-600" />
          <span class="text-green-700 text-xs font-medium">PIC</span>
        </div>
      </div>
      <div v-else class="flex items-center gap-2 text-xs text-gray-400 italic py-1">
        <Crown class="w-3.5 h-3.5 text-gray-300 shrink-0" />
        <span>No PIC assigned</span>
      </div>
    </div>

    <div v-if="data.tasks_count > 0" class="mb-3">
      <div class="flex items-center justify-between text-sm mb-1.5">
        <span class="text-brand-light">Progress</span>
        <span class="text-brand-dark font-semibold">
          {{ data.progress || 0 }}%
          <span class="text-xs font-normal text-gray-500">
            ({{ data.completed_tasks_count ?? 0 }}/{{ data.tasks_count }})
          </span>
        </span>
      </div>
      <div class="w-full bg-gray-200 rounded-full h-2">
        <div
          class="h-2 rounded-full transition-all duration-300"
          :class="getProgressColor(data.progress || 0)"
          :style="{ width: `${data.progress || 0}%` }"
        ></div>
      </div>
    </div>

    <div class="space-y-1.5 mb-4 text-sm text-gray-600 flex-1">
      <div class="flex items-center gap-2" v-if="data.store">
        <Store class="w-4 h-4 text-blue-600 shrink-0" />
        <span class="truncate font-medium text-gray-800">{{
          data.store.name
        }}</span>
      </div>
      <div class="flex items-center gap-2" v-if="data.venue">
        <MapPin class="w-4 h-4 text-purple-500 shrink-0" />
        <span class="truncate">{{ data.venue }}</span>
      </div>
      <div class="flex items-center gap-2">
        <Users class="w-4 h-4 text-gray-500 shrink-0" />
        <span>
          {{ data.members_count ?? data.members?.length ?? 0 }} Members
        </span>
      </div>
      <div class="flex items-center gap-2">
        <Calendar class="w-4 h-4 text-gray-500 shrink-0" />
        <span>
          {{ formatDateOnly(data.start_date) }}
          <template v-if="data.end_date">
            – {{ formatDateOnly(data.end_date) }}
          </template>
        </span>
      </div>
    </div>

    <div class="flex gap-2 mt-auto">
      <RouterLink
        :to="{ name: 'admin.projects.detail', params: { id: data.id } }"
        class="flex-1 border border-[#DCDEDD] rounded-[8px] hover:border-[#0C51D9] hover:border-2 hover:bg-gray-50 transition-all duration-300 px-3 py-2 flex items-center justify-center gap-2"
      >
        <Eye class="w-4 h-4 text-gray-600" />
        <span class="text-brand-dark text-sm font-semibold">View</span>
      </RouterLink>
      <RouterLink
        :to="{ name: 'admin.projects.edit', params: { id: data.id } }"
        class="flex-1 border border-[#DCDEDD] rounded-[8px] hover:border-[#0C51D9] hover:border-2 hover:bg-gray-50 transition-all duration-300 px-3 py-2 flex items-center justify-center gap-2"
        v-if="can('project-edit') && !data.is_read_only"
      >
        <Edit class="w-4 h-4 text-gray-600" />
        <span class="text-brand-dark text-sm font-semibold">Edit</span>
      </RouterLink>
    </div>
  </div>
</template>

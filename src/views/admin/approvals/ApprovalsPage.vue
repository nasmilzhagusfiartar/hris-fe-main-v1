<script setup>
import { ref, computed, onMounted, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { storeToRefs } from "pinia";
import { CalendarClock, FileCheck2 } from "lucide-vue-next";
import { can, canOneOf } from "@/helpers/permissionHelper";
import { useLeaveRequestStore } from "@/stores/leaveRequest";
import { useProfileChangeRequestStore } from "@/stores/profileChangeRequest";
import LeaveRequestList from "@/views/admin/leave/LeaveRequestList.vue";
import ProfileChangeRequests from "@/views/admin/employee/ProfileChangeRequests.vue";

const route = useRoute();
const router = useRouter();
const leaveRequestStore = useLeaveRequestStore();
const pcrStore = useProfileChangeRequestStore();

const { pendingCount: pendingLeaveCount } = storeToRefs(leaveRequestStore);
const { pendingCount: pendingChangeCount } = storeToRefs(pcrStore);

const canLeave = computed(() =>
  canOneOf(["leave-request-list", "leave-request-approve"])
);
const canChanges = computed(() => can("profile-change-review"));

const availableTabs = computed(() => {
  const tabs = [];
  if (canLeave.value) {
    tabs.push({
      key: "leave",
      label: "Leave Requests",
      icon: CalendarClock,
      count: pendingLeaveCount.value || 0,
    });
  }
  if (canChanges.value) {
    tabs.push({
      key: "changes",
      label: "Change Requests",
      icon: FileCheck2,
      count: pendingChangeCount.value || 0,
    });
  }
  return tabs;
});

const parseQueryTab = (raw) => {
  const val = Array.isArray(raw) ? raw[0] : raw;
  const lower = String(val || "").toLowerCase().trim();
  if (lower === "leave" && canLeave.value) return "leave";
  if (lower === "changes" && canChanges.value) return "changes";
  return null;
};

const activeTab = ref(
  parseQueryTab(route.query.tab) || (canLeave.value ? "leave" : "changes")
);

const selectTab = (tabKey) => {
  if (tabKey === activeTab.value) return;
  activeTab.value = tabKey;
  router.replace({
    query: {
      tab: tabKey,
      status: "pending",
    },
  });
};

watch(
  () => route.query.tab,
  (nextTab) => {
    const parsed = parseQueryTab(nextTab);
    if (parsed && parsed !== activeTab.value) {
      activeTab.value = parsed;
    }
  }
);

onMounted(async () => {
  const tasks = [];
  if (canLeave.value) tasks.push(leaveRequestStore.fetchPendingCount());
  if (canChanges.value) tasks.push(pcrStore.fetchPendingCount());
  await Promise.allSettled(tasks);

  // If no explicit ?tab= was provided and both tabs are available, pick the tab with more pending items
  if (!parseQueryTab(route.query.tab) && canLeave.value && canChanges.value) {
    const leaves = pendingLeaveCount.value || 0;
    const changes = pendingChangeCount.value || 0;
    if (changes > leaves) {
      activeTab.value = "changes";
    } else {
      activeTab.value = "leave";
    }
  }
});
</script>

<template>
  <div class="space-y-5">
    <!-- Multi-tab bar (only when user has access to both tabs) -->
    <div
      v-if="availableTabs.length > 1"
      class="flex flex-wrap items-center gap-2 border-b border-[#DCDEDD] pb-3"
      role="tablist"
    >
      <button
        v-for="tab in availableTabs"
        :key="tab.key"
        type="button"
        role="tab"
        :aria-selected="activeTab === tab.key"
        @click="selectTab(tab.key)"
        :class="
          activeTab === tab.key
            ? 'bg-[#0C51D9] text-white border-[#0C51D9]'
            : 'bg-white text-gray-700 border-[#DCDEDD] hover:border-[#0C51D9]'
        "
        class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-colors cursor-pointer"
      >
        <component :is="tab.icon" class="w-4 h-4" />
        <span>{{ tab.label }}</span>
        <span
          v-if="tab.count > 0"
          class="px-2 py-0.5 rounded-full text-xs font-bold"
          :class="
            activeTab === tab.key
              ? 'bg-white text-[#0C51D9]'
              : 'bg-amber-100 text-amber-800'
          "
        >
          {{ tab.count }}
        </span>
      </button>
    </div>

    <!-- Single-tab header (e.g., Manager who only sees Leave Requests) -->
    <div
      v-else-if="availableTabs.length === 1"
      class="flex items-center justify-between gap-3"
    >
      <div class="flex items-center gap-2.5">
        <component :is="availableTabs[0].icon" class="w-5 h-5 text-[#0C51D9]" />
        <h2 class="text-lg font-bold text-brand-dark">
          {{ availableTabs[0].label }}
        </h2>
        <span
          v-if="availableTabs[0].count > 0"
          class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800"
        >
          {{ availableTabs[0].count }} pending
        </span>
      </div>
    </div>

    <!-- Tab Content -->
    <LeaveRequestList v-if="activeTab === 'leave' && canLeave" />
    <ProfileChangeRequests v-else-if="activeTab === 'changes' && canChanges" />
  </div>
</template>

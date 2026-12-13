<script setup>
import { ref, computed, onMounted } from "vue";
import { ChevronLeft, ChevronRight, CalendarDays, Search } from "lucide-vue-next";
import { axiosInstance } from "@/plugins/axios";

const props = defineProps({
  mode: {
    type: String,
    default: "self", // 'self' | 'team'
  },
});

const loading = ref(false);
const error = ref("");
const weekStart = ref("");
const weekEnd = ref("");
const days = ref([]);
const rows = ref([]);
const search = ref("");

let searchTimer = null;

const statusMeta = {
  present: {
    label: "Present",
    short: "P",
    badge: "bg-emerald-100 text-emerald-800 border-emerald-200",
  },
  permission: {
    label: "Permission",
    short: "I",
    badge: "bg-indigo-100 text-indigo-800 border-indigo-200",
  },
  sick: {
    label: "Sick",
    short: "S",
    badge: "bg-amber-100 text-amber-800 border-amber-200",
  },
  leave: {
    label: "Leave",
    short: "L",
    badge: "bg-blue-100 text-blue-800 border-blue-200",
  },
  absent: {
    label: "Absent",
    short: "A",
    badge: "bg-red-100 text-red-700 border-red-200",
  },
  non_working: {
    label: "Off Day",
    short: "Off",
    badge: "bg-gray-100 text-gray-500 border-gray-200",
  },
  off_or_absent: {
    label: "Off / Not checked in",
    short: "Off",
    badge: "bg-slate-100 text-slate-600 border-slate-200",
  },
  upcoming: {
    label: "—",
    short: "—",
    badge: "bg-white text-gray-400 border-gray-200",
  },
};

const formatShortDate = (iso) => {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  });
};

const weekRangeLabel = computed(() => {
  if (!weekStart.value || !weekEnd.value) return "This Week";
  const year = weekEnd.value.slice(0, 4);
  return `${formatShortDate(weekStart.value)} – ${formatShortDate(weekEnd.value)} ${year}`;
});

const shiftWeek = (offsetDays) => {
  if (!weekStart.value) return;
  const [y, m, d] = weekStart.value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  const nextStart = dt.toISOString().slice(0, 10);
  fetchWeekly(nextStart);
};

const fetchWeekly = async (targetWeekStart = null) => {
  loading.value = true;
  error.value = "";
  try {
    const endpoint =
      props.mode === "team" ? "/attendances/weekly" : "/my-attendances/weekly";
    const params = {};
    if (targetWeekStart) params.week_start = targetWeekStart;
    if (props.mode === "team" && search.value.trim()) {
      params.search = search.value.trim();
    }

    const res = await axiosInstance.get(endpoint, { params });
    const data = res.data?.data || {};
    weekStart.value = data.week_start || "";
    weekEnd.value = data.week_end || "";
    days.value = Array.isArray(data.days) ? data.days : [];
    rows.value = Array.isArray(data.rows) ? data.rows : [];
  } catch (err) {
    error.value =
      err?.response?.data?.message || "Failed to load weekly attendance.";
  } finally {
    loading.value = false;
  }
};

const onSearchInput = () => {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    fetchWeekly(weekStart.value || null);
  }, 300);
};

onMounted(() => {
  fetchWeekly();
});
</script>

<template>
  <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-4 sm:p-6 mb-6">
    <!-- Header & Week Navigation -->
    <div
      class="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-4"
    >
      <div class="flex items-center gap-3">
        <div
          class="w-10 h-10 bg-blue-50 rounded-[12px] flex items-center justify-center shrink-0"
        >
          <CalendarDays class="w-5 h-5 text-[#0C51D9]" />
        </div>
        <div>
          <h3 class="text-brand-dark text-base sm:text-lg font-bold">
            {{ mode === "team" ? "Weekly Attendance Matrix" : "Weekly Attendance" }}
          </h3>
          <p class="text-xs text-brand-light">{{ weekRangeLabel }}</p>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <div v-if="mode === 'team'" class="relative">
          <Search
            class="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          />
          <input
            v-model="search"
            type="text"
            placeholder="Search employee..."
            @input="onSearchInput"
            class="pl-8 pr-3 py-1.5 text-xs border border-[#DCDEDD] rounded-[10px] focus:outline-none focus:border-[#0C51D9] w-44"
          />
        </div>

        <button
          type="button"
          @click="shiftWeek(-7)"
          :disabled="loading"
          class="inline-flex items-center gap-1 px-3 py-1.5 rounded-[10px] border border-[#DCDEDD] text-xs font-semibold text-brand-dark hover:border-[#0C51D9] cursor-pointer disabled:opacity-50"
        >
          <ChevronLeft class="w-3.5 h-3.5" />
          <span>Prev</span>
        </button>
        <button
          type="button"
          @click="fetchWeekly(null)"
          :disabled="loading"
          class="px-3 py-1.5 rounded-[10px] border border-[#DCDEDD] text-xs font-semibold text-brand-dark hover:border-[#0C51D9] cursor-pointer disabled:opacity-50"
        >
          This Week
        </button>
        <button
          type="button"
          @click="shiftWeek(7)"
          :disabled="loading"
          class="inline-flex items-center gap-1 px-3 py-1.5 rounded-[10px] border border-[#DCDEDD] text-xs font-semibold text-brand-dark hover:border-[#0C51D9] cursor-pointer disabled:opacity-50"
        >
          <span>Next</span>
          <ChevronRight class="w-3.5 h-3.5" />
        </button>
      </div>
    </div>

    <!-- Legend & Shift Summary -->
    <div class="flex flex-wrap items-center justify-between gap-2 mb-4 text-[11px]">
      <div class="flex flex-wrap items-center gap-2">
        <span
          v-for="key in (rows[0]?.schedule_type === 'shift' ? ['present', 'permission', 'sick', 'leave', 'off_or_absent'] : ['present', 'permission', 'sick', 'leave', 'absent', 'non_working'])"
          :key="key"
          :class="statusMeta[key].badge"
          class="px-2 py-0.5 rounded-full border font-semibold"
        >
          {{ statusMeta[key].label }}
        </span>
      </div>
      <div
        v-if="mode === 'self' && rows.length && rows[0]?.schedule_type === 'shift'"
        class="text-xs font-semibold text-brand-dark bg-blue-50 border border-blue-200 text-blue-800 px-2.5 py-1 rounded-full"
      >
        Present {{ rows[0]?.summary?.present ?? 0 }} of {{ rows[0]?.expected_working_days ?? 6 }} days
      </div>
    </div>

    <p v-if="error" class="text-xs text-red-600 mb-3">{{ error }}</p>

    <div v-if="loading" class="py-8 text-center text-sm text-gray-500">
      Loading weekly attendance...
    </div>

    <!-- Self Mode: 7-Day Grid -->
    <template v-else-if="mode === 'self'">
      <div
        v-if="!rows.length"
        class="py-6 text-center text-sm text-gray-500"
      >
        No weekly attendance data available.
      </div>
      <div
        v-else
        class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5"
      >
        <div
          v-for="day in rows[0].days"
          :key="day.date"
          class="rounded-[14px] border p-3 flex flex-col justify-between gap-2"
          :class="
            day.status === 'non_working'
              ? 'bg-gray-50 border-gray-200'
              : 'bg-white border-[#DCDEDD]'
          "
        >
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-brand-dark">{{ day.day_short }}</span>
            <span class="text-[11px] text-gray-500">{{ formatShortDate(day.date) }}</span>
          </div>
          <div>
            <span
              :class="(statusMeta[day.status] || statusMeta.upcoming).badge"
              class="inline-flex px-2 py-0.5 rounded-md border text-[11px] font-semibold"
            >
              {{ (statusMeta[day.status] || statusMeta.upcoming).label }}
            </span>
          </div>
          <div v-if="day.check_in" class="text-[11px] text-gray-600 font-mono">
            {{ day.check_in }} – {{ day.check_out || "..." }}
          </div>
          <div v-else class="text-[11px] text-gray-400">
            {{
              rows[0]?.schedule_type === "shift"
                ? "Shift schedule (6d/wk)"
                : day.is_working_day
                  ? "Working day"
                  : "Non-working"
            }}
          </div>
        </div>
      </div>
    </template>

    <!-- Team Mode: Scrollable Matrix Table -->
    <template v-else>
      <div
        v-if="!rows.length"
        class="py-6 text-center text-sm text-gray-500"
      >
        No employees found for this week.
      </div>
      <div v-else class="overflow-x-auto">
        <table class="w-full text-left border-collapse min-w-[680px]">
          <thead>
            <tr class="border-b border-[#DCDEDD] text-xs text-gray-500">
              <th class="py-2.5 pr-4 font-semibold">Employee</th>
              <th
                v-for="d in days"
                :key="d.date"
                class="py-2.5 px-2 text-center font-semibold"
                :class="d.is_today ? 'text-[#0C51D9]' : ''"
              >
                <div>{{ d.day_short }}</div>
                <div class="text-[10px] font-normal">{{ formatShortDate(d.date) }}</div>
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 text-xs">
            <tr v-for="row in rows" :key="row.employee_id" class="hover:bg-gray-50/70">
              <td class="py-2.5 pr-4">
                <p class="font-semibold text-brand-dark">{{ row.employee_name }}</p>
                <p class="text-[11px] text-gray-500">{{ row.location }}</p>
              </td>
              <td
                v-for="cell in row.days"
                :key="cell.date"
                class="py-2.5 px-2 text-center"
              >
                <span
                  :class="(statusMeta[cell.status] || statusMeta.upcoming).badge"
                  :title="
                    cell.check_in
                      ? `${(statusMeta[cell.status] || statusMeta.upcoming).label} (${cell.check_in}–${cell.check_out || '...'})`
                      : (statusMeta[cell.status] || statusMeta.upcoming).label
                  "
                  class="inline-flex items-center justify-center min-w-[44px] px-2 py-0.5 rounded-md border text-[11px] font-semibold"
                >
                  {{ (statusMeta[cell.status] || statusMeta.upcoming).label }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { usePayrollStore } from "@/stores/payroll";
import { useToastStore } from "@/stores/toast";
import { useRouter } from "vue-router";
import { storeToRefs } from "pinia";
import {
  DollarSign,
  UserCheck,
  Clock,
  Plus,
  Download,
  TrendingUp,
  Star,
  Calendar,
  Users,
} from "lucide-vue-next";
import { can } from "@/helpers/permissionHelper";
import { formatRupiah, formatRupiahCompact } from "@/utils/formatUtils";
import EmptyState from "@/components/common/EmptyState.vue";

const { t, locale } = useI18n();
const router = useRouter();
const toast = useToastStore();
const payrollStore = usePayrollStore();
const { payrolls, statistics, loading, error, success } = storeToRefs(payrollStore);

const reloadPayrolls = async () => {
  await payrollStore.fetchStatistics();
  await payrollStore.fetchPayrolls({ page: 1, row_per_page: 10 });
};

watch(
  success,
  (val) => {
    if (val) {
      toast.success(val);
      payrollStore.success = null;
    }
  },
  { immediate: true }
);

onUnmounted(() => {
  payrollStore.success = null;
  payrollStore.error = null;
});

onMounted(async () => {
  await payrollStore.fetchStatistics();
  await payrollStore.fetchPayrolls({ page: 1, row_per_page: 10 });
});

const dateLocale = computed(() => (locale.value === "id" ? "id-ID" : "en-US"));

const formatDate = (date) => {
  if (!date) return "-";
  return new Date(date).toLocaleDateString(dateLocale.value, {
    year: "numeric",
    month: "long",
  });
};

const formatPeriodRange = (payroll) => {
  if (payroll?.period_start && payroll?.period_end) {
    const start = new Date(payroll.period_start);
    const end = new Date(payroll.period_end);
    const sameYear = start.getFullYear() === end.getFullYear();
    const startStr = start.toLocaleDateString(dateLocale.value, {
      day: "numeric",
      month: "short",
      ...(sameYear ? {} : { year: "numeric" }),
    });
    const endStr = end.toLocaleDateString(dateLocale.value, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    return `${startStr} – ${endStr}`;
  }
  return formatDate(payroll?.period || payroll?.salary_month);
};

const formatProcessedDate = (date) => {
  if (!date) return "-";
  return new Date(date).toLocaleDateString(dateLocale.value, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const filterDraftOnly = ref(false);
const displayedPayrolls = computed(() => {
  if (!filterDraftOnly.value) return payrolls.value || [];
  return (payrolls.value || []).filter((p) => String(p.status).toLowerCase() === "draft");
});

const toggleDraftFilter = () => {
  filterDraftOnly.value = !filterDraftOnly.value;
};

const openLatestPayroll = () => {
  const id = statistics.value?.latest_payroll?.id;
  if (id) {
    viewDetails(id);
  }
};

const getStatusColor = (status) => {
  const colors = {
    draft: "bg-amber-100 text-amber-800",
    pending: "bg-yellow-100 text-yellow-800",
    processing: "bg-blue-100 text-blue-800",
    paid: "bg-emerald-100 text-emerald-800",
    finalized: "bg-green-100 text-green-800",
    cancelled: "bg-red-100 text-red-800",
  };
  return colors[String(status || "").toLowerCase()] || colors.draft;
};

const viewDetails = (id) => {
  router.push({ name: "admin.payroll.detail", params: { id } });
};
</script>

<template>
  <div>
    <!-- Page Header -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
      <div>
        <h1 class="text-brand-dark text-2xl font-bold">Payroll Management</h1>
        <p class="text-brand-light text-sm mt-0.5">Manage monthly payroll periods and salary disbursements</p>
      </div>
      <RouterLink
        v-if="can('payroll-create')"
        :to="{ name: 'admin.payroll.create' }"
        class="btn-primary inline-flex items-center justify-center gap-2 rounded-[12px] border border-[#2151A0] blue-gradient blue-btn-shadow hover:brightness-110 transition-all duration-300 px-4 py-2.5 text-sm font-semibold text-white"
      >
        <Plus class="w-4 h-4 text-white" />
        <span>Create Payroll</span>
      </RouterLink>
    </div>

    <!-- 3 Accurate Payroll Stat Cards -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
      <!-- 1. Latest Payroll -->
      <div
        @click="openLatestPayroll"
        :class="statistics.latest_payroll?.id ? 'cursor-pointer hover:brightness-105' : ''"
        class="main-card rounded-[20px] border border-[#0B1042] relative overflow-hidden p-5 flex flex-col justify-between transition-all duration-300"
      >
        <div class="flex items-start justify-between gap-3 relative z-10">
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <p class="text-brand-white-90 text-sm font-medium">Latest Payroll</p>
              <span
                v-if="statistics.latest_payroll?.status"
                class="px-2 py-0.5 rounded-full text-[11px] font-bold uppercase bg-white/20 text-white"
              >
                {{ statistics.latest_payroll.status }}
              </span>
            </div>
            <p class="text-brand-white text-3xl font-extrabold leading-tight my-2">
              {{ loading ? "..." : formatRupiahCompact(statistics.latest_payroll?.total_amount ?? 0) }}
            </p>
          </div>
          <div class="w-11 h-11 bg-white/20 rounded-[14px] flex items-center justify-center shrink-0">
            <DollarSign class="w-5 h-5 text-white" />
          </div>
        </div>
        <div class="space-y-0.5 mt-2 relative z-10 text-xs text-brand-white-80">
          <p class="font-semibold">
            {{ statistics.latest_payroll?.period_label || "No payroll period yet" }}
          </p>
          <p v-if="statistics.latest_payroll">
            {{ statistics.latest_payroll.employee_count ?? 0 }}
            {{ (statistics.latest_payroll.employee_count ?? 0) === 1 ? "employee" : "employees" }}
          </p>
        </div>
      </div>

      <!-- 2. Draft Payrolls -->
      <button
        type="button"
        @click="toggleDraftFilter"
        :class="
          filterDraftOnly
            ? 'border-[#0C51D9] border-2 bg-blue-50/40'
            : 'border-[#DCDEDD] bg-white hover:border-[#0C51D9]'
        "
        class="text-left w-full border rounded-[20px] transition-all duration-300 p-5 flex flex-col justify-between cursor-pointer"
      >
        <div class="flex items-start justify-between gap-3">
          <div>
            <p class="text-brand-dark text-sm font-medium">Draft Payrolls</p>
            <p class="text-brand-dark text-3xl font-extrabold leading-tight my-2">
              {{ loading ? "..." : (statistics.draft_payrolls ?? 0) }}
            </p>
          </div>
          <div class="w-11 h-11 bg-amber-50 rounded-[14px] flex items-center justify-center shrink-0">
            <Clock class="w-5 h-5 text-amber-600" />
          </div>
        </div>
        <p class="text-xs font-medium text-amber-700 mt-2">
          {{ filterDraftOnly ? "Showing draft only (click to reset)" : "Need processing — click to filter" }}
        </p>
      </button>

      <!-- 3. Paid This Year -->
      <div
        class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#0C51D9] transition-all duration-300 p-5 flex flex-col justify-between"
      >
        <div class="flex items-start justify-between gap-3">
          <div>
            <p class="text-brand-dark text-sm font-medium">
              Paid This Year ({{ statistics.paid_this_year?.year || new Date().getFullYear() }})
            </p>
            <p class="text-brand-dark text-3xl font-extrabold leading-tight my-2">
              {{ loading ? "..." : (statistics.paid_this_year?.count ?? 0) }}
            </p>
          </div>
          <div class="w-11 h-11 bg-emerald-50 rounded-[14px] flex items-center justify-center shrink-0">
            <UserCheck class="w-5 h-5 text-emerald-600" />
          </div>
        </div>
        <p class="text-xs font-semibold text-emerald-700 mt-2">
          Total paid: {{ loading ? "..." : formatRupiahCompact(statistics.paid_this_year?.total_amount ?? 0) }}
        </p>
      </div>
    </div>

    <!-- Monthly Payroll Periods -->
    <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-5">
      <div class="flex items-center justify-between mb-4">
        <h3 class="text-brand-dark text-lg font-bold">
          Monthly Payroll Periods
          <span v-if="filterDraftOnly" class="text-xs font-semibold text-[#0C51D9] ml-2">(Draft only)</span>
        </h3>
        <button
          v-if="filterDraftOnly"
          type="button"
          @click="filterDraftOnly = false"
          class="text-xs font-semibold text-[#0C51D9] hover:underline cursor-pointer"
        >
          Show all periods
        </button>
      </div>
      <div v-if="loading" class="space-y-3 py-4">
        <div v-for="i in 3" :key="i" class="h-24 rounded-[16px] bg-gray-100 animate-pulse" />
      </div>
      <EmptyState
        v-else-if="error"
        :error="error"
        @retry="reloadPayrolls"
      />
      <EmptyState
        v-else-if="displayedPayrolls.length === 0"
        :icon="Calendar"
        :title="filterDraftOnly ? 'No draft payrolls' : 'No payroll periods yet'"
        :description="filterDraftOnly ? 'There are no draft payroll periods waiting to be processed.' : 'Create your first payroll period to start managing employee disbursements.'"
        :has-active-filters="filterDraftOnly"
        @reset-filters="filterDraftOnly = false"
      >
        <template #action>
          <RouterLink
            v-if="!filterDraftOnly && can('payroll-create')"
            :to="{ name: 'admin.payroll.create' }"
            class="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#0C51D9] text-white text-sm font-semibold hover:bg-blue-700"
          >
            <Plus class="w-4 h-4" />
            <span>Create New Payroll</span>
          </RouterLink>
        </template>
      </EmptyState>
      <div v-else class="space-y-4">
        <div v-for="payroll in displayedPayrolls" :key="payroll.id"
          class="flex flex-col sm:flex-row sm:items-center gap-4 p-4 border border-[#DCDEDD] rounded-[16px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300">
          <div class="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
          <div class="w-14 h-14 sm:w-16 sm:h-16 relative flex items-center justify-center rounded-[12px] overflow-hidden shrink-0">
            <!-- Background -->
            <div class="w-full h-full absolute bg-gradient-to-br from-primary-500 to-primary-600 rounded-[12px]"></div>
            <!-- Icon -->
            <Calendar class="w-7 h-7 sm:w-8 sm:h-8 text-white relative z-10" />
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-2 mb-1 flex-wrap">
              <p class="text-brand-dark text-base sm:text-lg font-bold">
                {{ formatPeriodRange(payroll) }}
              </p>
              <span class="text-xs font-medium text-gray-500">
                ({{ formatDate(payroll.period || payroll.salary_month) }})
              </span>
            </div>
            <div class="flex items-center gap-2">
              <Users class="w-4 h-4 text-gray-600 shrink-0" />
              <p class="text-brand-dark text-sm font-normal">
                {{ payroll.employee_count || 0 }} {{ t("payroll.employeesLabel") }}
              </p>
            </div>
            <p class="text-brand-light text-xs font-normal mt-1">
              {{ t("payroll.payDate") }}: {{ formatProcessedDate(payroll.payment_date || payroll.pay_date || payroll.created_at) }}
            </p>
          </div>
          </div>
          <div class="flex items-center justify-between sm:justify-end gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100">
          <div class="flex flex-col justify-center items-start sm:items-center">
            <span :class="[
              'px-2 py-1 rounded-md text-xs font-semibold',
              getStatusColor(payroll.status),
            ]">
              {{ payroll.status }}
            </span>
          </div>
          <div class="flex flex-col justify-center items-end sm:items-center">
            <div class="text-right sm:text-left">
              <p class="text-brand-dark text-base sm:text-lg font-bold">
                {{ formatRupiahCompact(payroll.total_amount) }}
              </p>
              <p class="text-brand-light text-xs sm:text-sm font-normal">Total payroll</p>
            </div>
          </div>
          </div>
          <button @click="viewDetails(payroll.id)"
            class="btn-details w-full sm:w-auto border border-[#DCDEDD] rounded-xl hover:ring-2 hover:ring-[#0C51D9] hover:text-[#0C51D9] transition-all duration-300 py-3 sm:py-[14px] px-5 flex items-center justify-center shrink-0">
            <span class="text-brand-dark text-base font-medium">Details</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, watch, computed } from "vue";
import { useI18n } from "vue-i18n";
import { usePayrollStore } from "@/stores/payroll";
import { storeToRefs } from "pinia";
import { useRouter } from "vue-router";
import { debounce } from "lodash";
import {
  Search,
  Download,
  Eye,
  Calendar,
  DollarSign,
  FileText,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-vue-next";
import Pagination from "@/components/common/Pagination.vue";
import EmptyState from "@/components/common/EmptyState.vue";
import SearchInput from "@/components/common/SearchInput.vue";
import FilterSelect from "@/components/common/FilterSelect.vue";
import { downloadFile } from "@/utils/downloadFile";

const { t, locale } = useI18n();
const router = useRouter();
const dateLocale = computed(() => (locale.value === "id" ? "id-ID" : "en-US"));
const payrollStore = usePayrollStore();
const { payslips, meta, loading, error } = storeToRefs(payrollStore);
const { fetchMyPayslips, downloadPayslip } = payrollStore;

const serverOptions = ref({
  page: 1,
  row_per_page: 12,
});

const defaultYear = new Date().getFullYear();
const filters = ref({
  search: null,
  year: defaultYear,
});

const hasActiveFilters = computed(
  () => Boolean(filters.value.search?.trim()) || filters.value.year !== defaultYear
);

const resetFilters = () => {
  filters.value = { search: null, year: defaultYear };
};

const showingText = computed(() => {
  const total = Number(meta.value?.total) || 0;
  if (total === 0) return "Showing 0 of 0 payslips";
  const from = Number(meta.value?.from) || 1;
  const to = Number(meta.value?.to) || total;
  return `Showing ${from}–${to} of ${total} payslips`;
});

const fetchData = async () => {
  await fetchMyPayslips({
    ...serverOptions.value,
    ...filters.value,
  });
};

onMounted(async () => {
  await fetchData();
});

watch(
  filters,
  debounce(() => {
    serverOptions.value.page = 1;
    fetchData();
  }, 300),
  { deep: true }
);

const handlePageChange = (page) => {
  serverOptions.value.page = page;
  fetchData();
};

const handlePerPageChange = (perPage) => {
  serverOptions.value.row_per_page = perPage;
  serverOptions.value.page = 1;
  fetchData();
};

const handleDownload = async (id) => {
  try {
    await downloadFile(`/my-payslips/${id}/download`, {
      defaultFilename: `payslip-${id}.pdf`,
      mimeType: "application/pdf",
    });
  } catch (error) {
    console.error("Error downloading payslip:", error);
  }
};

const viewDetails = (id) => {
  router.push({ name: "employee.payslips.detail", params: { id } });
};

const formatCurrency = (value) => {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(value);
};

const formatDate = (date) => {
  if (!date) return "-";
  return new Date(date).toLocaleDateString(dateLocale.value, {
    year: "numeric",
    month: "long",
  });
};

const formatPeriodRange = (slip) => {
  if (slip?.period_start && slip?.period_end) {
    const start = new Date(slip.period_start);
    const end = new Date(slip.period_end);
    const sameYear = start.getFullYear() === end.getFullYear();
    const s = start.toLocaleDateString(dateLocale.value, {
      day: "numeric",
      month: "short",
      ...(sameYear ? {} : { year: "numeric" }),
    });
    const e = end.toLocaleDateString(dateLocale.value, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    return `${s} – ${e}`;
  }
  return formatDate(slip?.period);
};

const formatPayDate = (slip) => {
  const raw = slip?.payment_date || slip?.pay_date;
  if (!raw) return "-";
  return new Date(raw).toLocaleDateString(dateLocale.value, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const totalEarnings = computed(() => {
  return payslips.value.reduce((sum, slip) => sum + (slip.gross_salary || 0), 0);
});

const totalDeductions = computed(() => {
  return payslips.value.reduce(
    (sum, slip) => sum + (slip.total_deductions || 0),
    0
  );
});
</script>

<template>
  <div>
    <!-- Header Section -->
    <div class="mb-6">
      <h2 class="text-[#0C1C3C] font-bold text-2xl mb-2">My Payslips</h2>
      <p class="text-gray-600">View and download your salary payslips</p>
    </div>

    <!-- Statistics Cards -->
    <div class="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4 mb-6">
      <div
        class="col-span-2 md:col-span-1 bg-gradient-to-br from-blue-600 to-blue-700 rounded-[20px] p-5 sm:p-6 text-white"
      >
        <div class="flex items-center justify-between mb-3">
          <div
            class="w-12 h-12 bg-white/20 rounded-[16px] flex items-center justify-center backdrop-blur-sm"
          >
            <FileText class="w-6 h-6" />
          </div>
        </div>
        <p class="text-white/80 text-sm font-medium mb-2">Total Payslips</p>
        <p class="text-3xl font-extrabold">{{ meta.total || 0 }}</p>
      </div>

      <div
        class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#10B981] hover:border-2 transition-all duration-300 p-6"
      >
        <div class="flex items-center justify-between mb-3">
          <div
            class="w-12 h-12 bg-green-50 rounded-[16px] flex items-center justify-center"
          >
            <ArrowUpRight class="w-6 h-6 text-green-600" />
          </div>
        </div>
        <p class="text-brand-dark text-sm font-medium mb-2">Total Earnings</p>
        <p class="text-brand-dark text-xl font-extrabold">
          {{ formatCurrency(totalEarnings) }}
        </p>
        <p class="text-success text-sm font-medium mt-1">This year</p>
      </div>

      <div
        class="bg-white border border-[#DCDEDD] rounded-[20px] hover:border-[#EF4444] hover:border-2 transition-all duration-300 p-6"
      >
        <div class="flex items-center justify-between mb-3">
          <div
            class="w-12 h-12 bg-red-50 rounded-[16px] flex items-center justify-center"
          >
            <ArrowDownRight class="w-6 h-6 text-red-600" />
          </div>
        </div>
        <p class="text-brand-dark text-sm font-medium mb-2">Total Deductions</p>
        <p class="text-brand-dark text-xl font-extrabold">
          {{ formatCurrency(totalDeductions) }}
        </p>
        <p class="text-danger text-sm font-medium mt-1">This year</p>
      </div>
    </div>

    <!-- Search Section -->
    <div class="bg-white border border-[#DCDEDD] rounded-[20px] mb-6 p-4">
      <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        <div class="md:col-span-9">
          <SearchInput
            v-model="filters.search"
            placeholder="Search payslips by month or year..."
            aria-label="Search payslips"
          />
        </div>
        <div class="md:col-span-3">
          <FilterSelect
            v-model="filters.year"
            :options="[
              { value: new Date().getFullYear(), label: String(new Date().getFullYear()) },
              { value: new Date().getFullYear() - 1, label: String(new Date().getFullYear() - 1) },
              { value: new Date().getFullYear() - 2, label: String(new Date().getFullYear() - 2) },
            ]"
            placeholder="All Years"
            aria-label="Filter payslips by year"
          />
        </div>
      </div>
    </div>

    <!-- Payslips Grid -->
    <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-5 mb-6">
      <div class="mb-6">
        <h3 class="text-[#0C1C3C] font-bold text-xl">All Payslips</h3>
        <p class="text-gray-600 text-sm mt-1">
          {{ showingText }}
        </p>
      </div>

      <div
        v-if="loading"
        class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mb-6"
      >
        <div v-for="i in 4" :key="i" class="h-44 rounded-[16px] bg-gray-100 animate-pulse" />
      </div>

      <EmptyState
        v-else-if="error"
        :error="error"
        @retry="fetchData"
      />

      <EmptyState
        v-else-if="payslips.length === 0"
        :icon="FileText"
        title="No payslips found"
        :description="hasActiveFilters ? 'No payslips match the selected filters.' : 'Your payslips will appear here once they are processed.'"
        :has-active-filters="hasActiveFilters"
        @reset-filters="resetFilters"
      />

      <div
        v-else
        class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mb-6"
      >
        <div
          v-for="payslip in payslips"
          :key="payslip.id"
          class="border border-[#DCDEDD] rounded-[16px] p-5 hover:border-[#0C51D9] hover:border-2 hover:shadow-lg transition-all duration-300 cursor-pointer group"
          @click="viewDetails(payslip.id)"
        >
          <div class="flex items-start justify-between mb-4">
            <div
              class="w-12 h-12 bg-blue-50 rounded-[12px] flex items-center justify-center group-hover:bg-blue-100 transition-all duration-300"
            >
              <FileText class="w-6 h-6 text-blue-600" />
            </div>
            <span
              class="px-3 py-1 bg-green-100 text-green-800 text-xs font-semibold rounded-full"
            >
              Paid
            </span>
          </div>

          <div class="mb-4">
            <div class="flex items-center gap-2 mb-1">
              <Calendar class="w-4 h-4 text-gray-400" />
              <p class="text-brand-dark font-bold text-sm">{{ formatPeriodRange(payslip) }}</p>
            </div>
            <p class="text-xs text-gray-500 mb-2">
              {{ t("payroll.payDate") }}: {{ formatPayDate(payslip) }}
            </p>
            <div class="flex items-center gap-2">
              <DollarSign class="w-4 h-4 text-gray-400" />
              <p class="text-brand-dark text-xl font-extrabold">
                {{ formatCurrency(payslip.net_salary) }}
              </p>
            </div>
          </div>

          <div class="pt-4 border-t border-gray-200 flex items-center gap-2">
            <button
              @click.stop="viewDetails(payslip.id)"
              class="flex-1 px-3 py-2 border border-[#DCDEDD] rounded-[8px] hover:border-[#0C51D9] hover:border-2 transition-all duration-300 flex items-center justify-center gap-2 text-sm font-semibold"
            >
              <Eye class="w-4 h-4" />
              View
            </button>
            <button
              @click.stop="handleDownload(payslip.id)"
              class="flex-1 px-3 py-2 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-[8px] hover:brightness-110 transition-all duration-300 flex items-center justify-center gap-2 text-sm font-semibold"
            >
              <Download class="w-4 h-4" />
              PDF
            </button>
          </div>
        </div>
      </div>

      <!-- Pagination -->
      <Pagination
        v-if="!loading && !error && (meta.total || 0) > 0"
        :meta="meta"
        :loading="loading"
        item-label="payslips"
        @page-change="handlePageChange"
        @per-page-change="handlePerPageChange"
      />
    </div>
  </div>
</template>

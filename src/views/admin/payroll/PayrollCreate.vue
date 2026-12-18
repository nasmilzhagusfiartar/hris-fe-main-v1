<script setup>
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { usePayrollStore } from "@/stores/payroll";
import { useSettingsStore } from "@/stores/settings";
import { useToastStore } from "@/stores/toast";
import { handleError } from "@/helpers/errorHelper";
import { useRouter } from "vue-router";
import { storeToRefs } from "pinia";
import { MonthYearPicker } from "@/components/common/form";
import {
  Calendar,
  Calculator,
  Plus,
  ArrowLeft,
  AlertCircle,
} from "lucide-vue-next";

const { t, locale } = useI18n();
const router = useRouter();
const toast = useToastStore();
const payrollStore = usePayrollStore();
const settingsStore = useSettingsStore();
const { loading } = storeToRefs(payrollStore);
const { company } = storeToRefs(settingsStore);
const formError = ref(null);

const form = ref({
  salary_month: new Date().toISOString().slice(0, 7),
});

onMounted(() => {
  settingsStore.fetchSettings().catch(() => {});
});

const dateLocale = computed(() => (locale.value === "id" ? "id-ID" : "en-US"));

const periodPreview = computed(() => {
  if (!form.value.salary_month) return { range: "-", payDate: "-" };
  const [y, m] = form.value.salary_month.split("-").map(Number);
  const cutoff = Number(company.value?.payroll_cutoff_day || 15);
  const payDay = Number(company.value?.payroll_pay_day || 28);

  const endDate = new Date(y, m - 1, Math.min(cutoff, new Date(y, m, 0).getDate()));
  const prevMonthLast = new Date(y, m - 1, 0).getDate();
  const prevCutoff = new Date(y, m - 2, Math.min(cutoff, prevMonthLast));
  const startDate = new Date(prevCutoff.getFullYear(), prevCutoff.getMonth(), prevCutoff.getDate() + 1);
  const payDateObj = new Date(y, m - 1, Math.min(payDay, new Date(y, m, 0).getDate()));

  const sameYear = startDate.getFullYear() === endDate.getFullYear();
  const startStr = startDate.toLocaleDateString(dateLocale.value, {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  });
  const endStr = endDate.toLocaleDateString(dateLocale.value, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const payStr = payDateObj.toLocaleDateString(dateLocale.value, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const endMid = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
  const isEarly = today < endMid;

  return { range: `${startStr} – ${endStr}`, payDate: payStr, isEarly };
});

const handleSubmit = async () => {
  formError.value = null;
  try {
    const res = await payrollStore.generatePayroll(form.value);
    const data = res?.data || res || {};
    const skippedCount = Number(data?.skipped_zero_salary_count || 0);

    toast.success("Payroll generated successfully.");
    if (skippedCount > 0) {
      toast.warning(
        `${skippedCount} ${skippedCount === 1 ? "employee was" : "employees were"} skipped because salary is not set.`
      );
    }

    await Promise.all([
      payrollStore.fetchPayrollsPaginated({ page: 1, row_per_page: 10 }).catch(() => {}),
      payrollStore.fetchStatistics().catch(() => {}),
    ]);

    if (data?.id) {
      router.push({ name: "admin.payroll.detail", params: { id: data.id } });
    } else {
      router.push({ name: "admin.payroll.dashboard" });
    }
  } catch (err) {
    const parsed = handleError(err);
    const msg =
      typeof parsed === "string"
        ? parsed
        : parsed && typeof parsed === "object"
          ? Object.values(parsed).flat()[0] || "Failed to generate payroll."
          : "Failed to generate payroll.";
    formError.value = msg;
    toast.error(msg);
  }
};

const formatMonth = (month) => {
  if (!month) return "-";
  const [year, monthNum] = month.split("-");
  const date = new Date(year, monthNum - 1);
  return date.toLocaleDateString("id-ID", { year: "numeric", month: "long" });
};
</script>

<template>
  <div class="flex flex-col lg:flex-row gap-6 items-start">
    <!-- Form Section -->
    <div class="flex-1 w-full min-w-0">
      <form @submit.prevent="handleSubmit" class="space-y-6">
        <!-- Payroll Period Section -->
        <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6">
          <div class="flex items-center gap-3 mb-6">
            <div
              class="w-12 h-12 bg-blue-50 rounded-[12px] flex items-center justify-center"
            >
              <Calendar class="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h3 class="text-brand-dark text-xl font-bold">Generate Payroll</h3>
              <p class="text-brand-light text-sm font-normal">
                Select the salary month to generate payroll for all active employees
              </p>
            </div>
          </div>

          <div class="mb-4">
            <label class="block text-brand-dark text-base font-semibold mb-1.5"
              >Salary Month *</label
            >
            <MonthYearPicker
              v-model="form.salary_month"
              :allow-future="true"
              :min-year="2020"
              aria-label-prefix="Salary"
            />
          </div>

          <!-- Early Generation Warning -->
          <div
            v-if="periodPreview.isEarly"
            class="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-[12px] flex items-start gap-3"
          >
            <AlertCircle class="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <h4 class="text-amber-900 text-sm font-semibold mb-1">Cut-off Period Not Ended Yet</h4>
              <p class="text-amber-800 text-sm">
                The payroll cut-off period ({{ periodPreview.range }}) has not ended yet. Absence deductions will be calculated partially up to today. You may still proceed if intended.
              </p>
            </div>
          </div>

          <!-- Info Box -->
          <div class="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-[12px] flex items-start gap-3">
            <AlertCircle class="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div>
              <h4 class="text-blue-900 text-sm font-semibold mb-1">Automatic Generation</h4>
              <p class="text-blue-800 text-sm">
                Payroll will be automatically generated for all active employees based on their attendance records for the selected month. Salaries will be calculated based on attendance, sick days, and absences.
              </p>
            </div>
          </div>
        </div>

        <!-- Error Display -->
        <div v-if="formError" class="bg-red-50 border border-red-200 rounded-[16px] p-4 flex items-start gap-3">
          <AlertCircle class="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <div>
            <h4 class="text-red-900 text-sm font-semibold mb-1">Error</h4>
            <p class="text-red-800 text-sm">{{ formError }}</p>
          </div>
        </div>
      </form>
    </div>

    <!-- Right Sidebar -->
    <div class="w-full lg:w-96 flex-shrink-0">
      <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-5 sm:p-6 lg:sticky lg:top-6">
        <div class="flex items-center gap-3 mb-6">
          <div
            class="w-12 h-12 bg-blue-50 rounded-[12px] flex items-center justify-center"
          >
            <Calculator class="w-6 h-6 text-blue-600" />
          </div>
          <div>
            <h3 class="text-brand-dark text-xl font-bold">Payroll Summary</h3>
            <p class="text-brand-light text-sm font-normal">Generation details</p>
          </div>
        </div>

        <div class="space-y-4">
          <div
            class="flex justify-between items-center py-2 bg-blue-50 px-3 rounded-[8px]"
          >
            <span class="text-blue-700 text-sm font-semibold"
              >{{ t("payroll.periodRange") }}:</span
            >
            <span class="text-blue-700 text-sm font-bold">{{
              periodPreview.range
            }}</span>
          </div>
          <div
            class="flex justify-between items-center py-2 bg-emerald-50 px-3 rounded-[8px] mb-4"
          >
            <span class="text-emerald-700 text-sm font-semibold"
              >{{ t("payroll.payDate") }}:</span
            >
            <span class="text-emerald-700 text-sm font-bold">{{
              periodPreview.payDate
            }}</span>
          </div>

          <!-- Form Actions -->
          <div class="space-y-3 pt-4 border-t border-gray-100">
            <button
              type="submit"
              @click="handleSubmit"
              :disabled="loading || !form.salary_month"
              class="btn-primary w-full rounded-[8px] border border-[#2151A0] hover:brightness-110 focus:ring-2 focus:ring-[#0C51D9] transition-all duration-300 blue-gradient blue-btn-shadow px-6 py-3 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span class="text-brand-white text-base font-semibold">{{
                loading ? "Generating..." : "Generate Payroll"
              }}</span>
              <Plus class="w-4 h-4 text-white" />
            </button>
            <button
              type="button"
              @click="router.back()"
              :disabled="loading"
              class="w-full border border-[#DCDEDD] rounded-[8px] hover:border-[#0C51D9] hover:border-2 hover:bg-gray-50 transition-all duration-300 px-6 py-3 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ArrowLeft class="w-4 h-4 text-gray-600" />
              <span class="text-brand-dark text-base font-semibold">Cancel</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<template>
  <div>
    <div class="grid grid-cols-2 gap-2">
      <select
        :value="selectedMonth"
        :disabled="disabled"
        :data-field="dataField || undefined"
        :aria-label="`${ariaLabelPrefix} month`"
        @change="onMonthChange($event.target.value)"
        :class="[
          'w-full px-3 py-2.5 border rounded-[10px] bg-white text-sm focus:border-[#0C51D9] focus:outline-none transition-colors',
          disabled ? 'opacity-60 cursor-not-allowed bg-gray-100' : 'cursor-pointer',
          error ? 'border-red-500' : 'border-[#DCDEDD]',
        ]"
      >
        <option value="">Month</option>
        <option
          v-for="m in MONTH_OPTIONS"
          :key="m.value"
          :value="m.value"
          :disabled="isMonthDisabled(m.value)"
        >
          {{ m.label }}
        </option>
      </select>

      <select
        :value="selectedYear"
        :disabled="disabled"
        :aria-label="`${ariaLabelPrefix} year`"
        @change="onYearChange($event.target.value)"
        :class="[
          'w-full px-3 py-2.5 border rounded-[10px] bg-white text-sm focus:border-[#0C51D9] focus:outline-none transition-colors',
          disabled ? 'opacity-60 cursor-not-allowed bg-gray-100' : 'cursor-pointer',
          error ? 'border-red-500' : 'border-[#DCDEDD]',
        ]"
      >
        <option value="">Year</option>
        <option v-for="y in yearOptions" :key="y" :value="y">
          {{ y }}
        </option>
      </select>
    </div>
    <p v-if="error" class="text-red-500 text-xs mt-1 font-medium">
      {{ error }}
    </p>
  </div>
</template>

<script setup>
import { ref, computed, watch } from "vue";

const MONTH_OPTIONS = [
  { value: "01", label: "January" },
  { value: "02", label: "February" },
  { value: "03", label: "March" },
  { value: "04", label: "April" },
  { value: "05", label: "May" },
  { value: "06", label: "June" },
  { value: "07", label: "July" },
  { value: "08", label: "August" },
  { value: "09", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];

const props = defineProps({
  modelValue: { type: String, default: "" },
  disabled: { type: Boolean, default: false },
  allowFuture: { type: Boolean, default: false },
  minYear: { type: Number, default: 1970 },
  maxYear: { type: Number, default: null },
  dataField: { type: String, default: "" },
  ariaLabelPrefix: { type: String, default: "Date" },
  error: { type: String, default: "" },
});

const emit = defineEmits(["update:modelValue"]);

const now = new Date();
const currentYear = now.getFullYear();
const currentMonth = now.getMonth() + 1;

const resolvedMaxYear = computed(() => {
  if (props.maxYear) return props.maxYear;
  return props.allowFuture ? currentYear + 1 : currentYear;
});

const yearOptions = computed(() => {
  const years = [];
  for (let y = resolvedMaxYear.value; y >= props.minYear; y--) {
    years.push(String(y));
  }
  return years;
});

const parseYm = (val) => {
  const m = String(val || "").trim().match(/^(\d{4})-(0[1-9]|1[0-2])$/);
  return m ? { year: m[1], month: m[2] } : { year: "", month: "" };
};

const initial = parseYm(props.modelValue);
const selectedYear = ref(initial.year);
const selectedMonth = ref(initial.month);

watch(
  () => props.modelValue,
  (val) => {
    if (!val) {
      // Only clear local refs if both were previously valid (so partial selection isn't wiped)
      if (selectedYear.value && selectedMonth.value) {
        selectedYear.value = "";
        selectedMonth.value = "";
      }
      return;
    }
    const parsed = parseYm(val);
    if (parsed.year && parsed.month) {
      selectedYear.value = parsed.year;
      selectedMonth.value = parsed.month;
    }
  }
);

watch(
  () => props.disabled,
  (isDisabled) => {
    if (isDisabled && !props.modelValue) {
      selectedYear.value = "";
      selectedMonth.value = "";
    }
  }
);

const isMonthDisabled = (monthStr) => {
  if (props.allowFuture) return false;
  if (Number(selectedYear.value) !== currentYear) return false;
  return Number(monthStr) > currentMonth;
};

const emitCombined = () => {
  if (selectedYear.value && selectedMonth.value) {
    if (!props.allowFuture && Number(selectedYear.value) === currentYear && Number(selectedMonth.value) > currentMonth) {
      selectedMonth.value = String(currentMonth).padStart(2, "0");
    }
    emit("update:modelValue", `${selectedYear.value}-${selectedMonth.value}`);
  } else {
    emit("update:modelValue", "");
  }
};

const onMonthChange = (val) => {
  selectedMonth.value = val;
  emitCombined();
};

const onYearChange = (val) => {
  selectedYear.value = val;
  emitCombined();
};
</script>

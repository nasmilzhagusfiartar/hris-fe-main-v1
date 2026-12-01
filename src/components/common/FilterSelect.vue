<script setup lang="ts">
import { computed } from "vue";
import { ChevronDown } from "lucide-vue-next";

export interface FilterOption {
  value: string | number;
  label: string;
  disabled?: boolean;
}

interface Props {
  modelValue?: string | number | null;
  options: Array<FilterOption | string>;
  placeholder?: string;
  disabled?: boolean;
  selectClass?: string;
  ariaLabel?: string;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: "",
  options: () => [],
  placeholder: "",
  disabled: false,
  selectClass:
    "py-2.5 border border-[#DCDEDD] rounded-[14px] text-sm font-medium bg-white hover:border-[#0C51D9] focus:border-[#0C51D9] focus:ring-2 focus:ring-blue-100 focus:outline-none transition-all duration-200",
  ariaLabel: "Filter select",
});

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void;
  (e: "change", value: string): void;
}>();

const normalizedOptions = computed<FilterOption[]>(() =>
  (props.options || []).map((opt) =>
    typeof opt === "string"
      ? { value: opt, label: opt }
      : {
          value: opt.value,
          label: opt.label,
          disabled: Boolean(opt.disabled),
        }
  )
);

const currentValue = computed(() =>
  props.modelValue === null || props.modelValue === undefined
    ? ""
    : String(props.modelValue)
);

const onChange = (event: Event) => {
  const value = (event.target as HTMLSelectElement).value;
  emit("update:modelValue", value);
  emit("change", value);
};
</script>

<template>
  <div class="relative w-full">
    <select
      :value="currentValue"
      :disabled="props.disabled"
      :aria-label="props.ariaLabel || props.placeholder || 'Filter'"
      :class="[
        'w-full appearance-none pl-3.5 pr-10 text-brand-dark truncate disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed cursor-pointer',
        props.selectClass,
      ]"
      style="appearance: none; -webkit-appearance: none; -moz-appearance: none; padding-right: 2.5rem;"
      @change="onChange"
    >
      <option v-if="props.placeholder" value="">
        {{ props.placeholder }}
      </option>
      <option
        v-for="opt in normalizedOptions"
        :key="String(opt.value)"
        :value="String(opt.value)"
        :disabled="opt.disabled"
      >
        {{ opt.label }}
      </option>
    </select>

    <span
      class="absolute right-3 top-1/2 -translate-y-1/2 flex items-center justify-center pointer-events-none text-gray-400"
      style="top: 50%; transform: translateY(-50%); right: 12px; pointer-events: none;"
      aria-hidden="true"
    >
      <ChevronDown class="w-4 h-4 shrink-0" />
    </span>
  </div>
</template>

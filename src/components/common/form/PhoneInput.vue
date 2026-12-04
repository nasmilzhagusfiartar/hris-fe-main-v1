<template>
  <div>
    <label
      v-if="label"
      :for="id"
      class="block text-brand-dark text-sm font-semibold mb-2"
    >
      {{ label }}
      <span v-if="required" class="text-danger">*</span>
    </label>

    <input
      :id="id"
      :name="name"
      type="tel"
      inputmode="numeric"
      :value="displayValue"
      :placeholder="placeholder"
      :required="required"
      :disabled="disabled"
      maxlength="13"
      :class="[
        'w-full px-3.5 py-3 border rounded-[16px] bg-white text-brand-dark font-medium text-sm transition-all duration-300 focus:outline-none placeholder:text-gray-400',
        error
          ? 'border-[#DC2626] ring-2 ring-[#DC2626]/20'
          : 'border-[#DCDEDD] hover:border-[#0C51D9] focus:border-[#0C51D9] focus:ring-2 focus:ring-[#0C51D9]/15',
        disabled ? 'bg-gray-50 opacity-75 cursor-not-allowed' : '',
      ]"
      @input="onInput"
    />

    <p v-if="error" class="mt-1.5 text-xs text-danger font-medium">
      {{ error }}
    </p>
    <p v-else-if="hint" class="mt-1 text-xs text-gray-500">
      {{ hint }}
    </p>
  </div>
</template>

<script setup>
import { computed } from "vue";
import { normalizeToLocalIndonesianPhone } from "@/utils/phoneFormat";

const props = defineProps({
  modelValue: {
    type: [String, Number],
    default: "",
  },
  id: {
    type: String,
    default: "",
  },
  name: {
    type: String,
    default: "",
  },
  label: {
    type: String,
    default: "",
  },
  placeholder: {
    type: String,
    default: "081234567890",
  },
  required: {
    type: Boolean,
    default: false,
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  error: {
    type: String,
    default: "",
  },
  hint: {
    type: String,
    default: "",
  },
});

const emit = defineEmits(["update:modelValue"]);

const displayValue = computed(() =>
  normalizeToLocalIndonesianPhone(props.modelValue)
);

const onInput = (event) => {
  const normalized = normalizeToLocalIndonesianPhone(event.target.value);
  event.target.value = normalized;
  emit("update:modelValue", normalized);
};
</script>

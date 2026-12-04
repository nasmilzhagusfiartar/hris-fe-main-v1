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

    <div
      :class="[
        'flex items-center w-full border rounded-[16px] overflow-hidden transition-all duration-300 bg-white',
        error
          ? 'border-[#DC2626] ring-2 ring-[#DC2626]/20'
          : 'border-[#DCDEDD] hover:border-[#0C51D9] focus-within:border-[#0C51D9] focus-within:ring-2 focus-within:ring-[#0C51D9]/15',
        disabled ? 'bg-gray-50 opacity-75 cursor-not-allowed' : '',
      ]"
    >
      <span
        class="inline-flex items-center px-3.5 py-3 text-sm font-semibold text-gray-700 bg-gray-50 border-r border-[#DCDEDD] select-none shrink-0"
      >
        +62
      </span>
      <input
        :id="id"
        :name="name"
        type="tel"
        inputmode="numeric"
        :value="localDigits"
        :placeholder="placeholder"
        :required="required"
        :disabled="disabled"
        maxlength="12"
        class="w-full px-3.5 py-3 bg-transparent text-brand-dark font-medium text-sm focus:outline-none placeholder:text-gray-400"
        @input="onInput"
      />
    </div>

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
import {
  stripToLocalIndonesianDigits,
  toIndonesianE164,
} from "@/utils/phoneFormat";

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
    default: "81234567890",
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

const localDigits = computed(() =>
  stripToLocalIndonesianDigits(props.modelValue)
);

const onInput = (event) => {
  const cleaned = stripToLocalIndonesianDigits(event.target.value);
  event.target.value = cleaned;
  emit("update:modelValue", cleaned ? toIndonesianE164(cleaned) : "");
};
</script>

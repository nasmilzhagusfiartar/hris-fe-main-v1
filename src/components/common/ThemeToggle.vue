<script setup>
import { ref, onMounted, onUnmounted } from "vue";
import { SunIcon, MoonIcon, MonitorIcon, CheckIcon } from "lucide-vue-next";
import { useTheme } from "@/composables/useTheme";

const { theme, setTheme } = useTheme();
const isOpen = ref(false);
const triggerRef = ref(null);
const panelStyle = ref({});

const options = [
  { value: "light", label: "Light", icon: SunIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
  { value: "system", label: "System", icon: MonitorIcon },
];

const toggle = () => {
  if (isOpen.value) {
    isOpen.value = false;
    return;
  }
  if (triggerRef.value) {
    const rect = triggerRef.value.getBoundingClientRect();
    const rightOffset = Math.max(12, window.innerWidth - rect.right);
    panelStyle.value = {
      top: `${Math.min(window.innerHeight - 170, rect.bottom + 8)}px`,
      right: `${rightOffset}px`,
    };
  }
  isOpen.value = true;
};

const selectTheme = (val) => {
  setTheme(val);
  isOpen.value = false;
};

const onKeydown = (e) => {
  if (e.key === "Escape" && isOpen.value) {
    isOpen.value = false;
  }
};

onMounted(() => document.addEventListener("keydown", onKeydown));
onUnmounted(() => document.removeEventListener("keydown", onKeydown));
</script>

<template>
  <button
    ref="triggerRef"
    type="button"
    @click="toggle"
    :aria-expanded="isOpen"
    aria-haspopup="menu"
    aria-label="Toggle color theme"
    title="Theme (Light / Dark / System)"
    class="w-10 h-10 rounded-full border border-[#DCDEDD] dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center hover:border-[#0C51D9] hover:border-2 transition-all duration-200 cursor-pointer shrink-0"
  >
    <SunIcon v-if="theme === 'light'" class="w-5 h-5 text-amber-500" />
    <MoonIcon v-else-if="theme === 'dark'" class="w-5 h-5 text-blue-400" />
    <MonitorIcon v-else class="w-5 h-5 text-gray-600 dark:text-slate-300" />
  </button>

  <Teleport to="body">
    <div
      v-if="isOpen"
      class="fixed inset-0 z-[49] bg-black/20 sm:bg-transparent"
      @click="isOpen = false"
      aria-hidden="true"
    ></div>
    <div
      v-if="isOpen"
      :style="panelStyle"
      class="fixed w-44 bg-white dark:bg-slate-900 border border-[#DCDEDD] dark:border-slate-700 rounded-[14px] shadow-2xl py-1.5 z-50 overflow-hidden"
      role="menu"
    >
      <button
        v-for="opt in options"
        :key="opt.value"
        type="button"
        @click="selectTheme(opt.value)"
        class="w-full flex items-center justify-between px-3.5 min-h-[40px] text-sm font-medium transition-colors cursor-pointer"
        :class="
          theme === opt.value
            ? 'bg-blue-50 dark:bg-blue-950/60 text-[#0C51D9] dark:text-blue-400 font-semibold'
            : 'text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-slate-800'
        "
        role="menuitemradio"
        :aria-checked="theme === opt.value"
      >
        <span class="flex items-center gap-2.5">
          <component :is="opt.icon" class="w-4 h-4 shrink-0" />
          <span>{{ opt.label }}</span>
        </span>
        <CheckIcon v-if="theme === opt.value" class="w-4 h-4 shrink-0" />
      </button>
    </div>
  </Teleport>
</template>

<script setup>
const isDemoMode = String(import.meta.env.VITE_DEMO_MODE || "").toLowerCase() === "true";
</script>

<template>
  <span
    v-if="isDemoMode"
    class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold tracking-wide bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800 select-none whitespace-nowrap"
  >
    <span class="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"></span>
    Thesis Demo &middot; Dummy Data
  </span>
</template>

<script setup lang="ts">
import ThemeToggle from "@/components/common/ThemeToggle.vue";
</script>

<template>
  <div class="auth-page-bg min-h-screen w-full relative flex flex-col items-center justify-center px-4 py-12">
    <!-- Top-Right Theme Toggle -->
    <div class="fixed top-4 right-4 sm:top-6 sm:right-6 z-20">
      <ThemeToggle />
    </div>

    <!-- Centered Auth Card Container -->
    <main class="w-full max-w-[420px] relative z-10">
      <RouterView />
    </main>

    <!-- Footer -->
    <footer class="mt-6 text-center text-xs text-brand-light relative z-10">
      &copy; 2026 PT Hero Intiputra
    </footer>
  </div>
</template>

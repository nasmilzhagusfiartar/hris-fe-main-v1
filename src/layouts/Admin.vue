<script setup>
import Sidebar from "@/components/admin/Sidebar.vue";
import Header from "@/components/admin/Header.vue";
import { ref, watch, onMounted, onUnmounted, onErrorCaptured } from "vue";
import { useRoute } from "vue-router";
import { AlertCircle, RefreshCw } from "lucide-vue-next";

const route = useRoute();
const isSidebarOpen = ref(false);
const sectionError = ref(null);
const renderKey = ref(0);

const toggleSidebar = () => {
  isSidebarOpen.value = !isSidebarOpen.value;
};

const closeSidebar = () => {
  isSidebarOpen.value = false;
};

const retrySection = () => {
  sectionError.value = null;
  renderKey.value += 1;
};

const handleKeydown = (event) => {
  if (event.key === "Escape" && isSidebarOpen.value) {
    closeSidebar();
  }
};

onErrorCaptured((err, instance, info) => {
  console.error("[AdminLayout ErrorBoundary]", info, err);
  sectionError.value = err?.message || "An unexpected error occurred while rendering this page.";
  return false;
});

watch(
  () => route.fullPath,
  () => {
    closeSidebar();
    sectionError.value = null;
  }
);

onMounted(() => {
  document.addEventListener("keydown", handleKeydown);
});

onUnmounted(() => {
  document.removeEventListener("keydown", handleKeydown);
});
</script>

<template>
  <div class="flex h-screen h-[100dvh] w-full max-w-full overflow-hidden">
    <!-- Sidebar Slot - can be replaced with custom content -->
    <slot name="sidebar">
      <Sidebar :isOpen="isSidebarOpen" @navigate="closeSidebar" />
    </slot>

    <!-- Main Content -->
    <div id="main-content" class="flex-1 min-w-0 flex flex-col overflow-hidden">
      <!-- Top Navbar -->
      <Header @toggle-sidebar="toggleSidebar" />
      <!-- Dashboard Content -->
      <main class="main-content relative z-0 flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6 lg:p-8 scroll-pt-6">
        <div
          v-if="sectionError"
          class="bg-white border border-red-200 rounded-[20px] p-8 sm:p-10 text-center max-w-lg mx-auto my-8 space-y-3"
        >
          <div class="w-12 h-12 rounded-2xl bg-red-50 text-red-500 flex items-center justify-center mx-auto">
            <AlertCircle class="w-6 h-6" />
          </div>
          <h3 class="text-lg font-bold text-brand-dark">This section failed to load</h3>
          <p class="text-sm text-brand-light">
            Something went wrong while displaying this page. You can retry or navigate to another menu.
          </p>
          <div class="pt-2">
            <button
              type="button"
              @click="retrySection"
              class="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#0C51D9] text-white text-sm font-semibold hover:bg-blue-700 transition-colors cursor-pointer"
            >
              <RefreshCw class="w-4 h-4" />
              Retry
            </button>
          </div>
        </div>
        <RouterView v-else :key="renderKey" />
      </main>
    </div>
  </div>

  <div
    class="fixed inset-0 bg-black/40 backdrop-blur-[1px] z-[39] lg:hidden"
    v-if="isSidebarOpen"
    @click="closeSidebar"
  ></div>
</template>

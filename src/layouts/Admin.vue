<script setup>
import Sidebar from "@/components/admin/Sidebar.vue";
import Header from "@/components/admin/Header.vue";
import { ref, watch, onMounted, onUnmounted } from "vue";
import { useRoute } from "vue-router";

const route = useRoute();
const isSidebarOpen = ref(false);

const toggleSidebar = () => {
  isSidebarOpen.value = !isSidebarOpen.value;
};

const closeSidebar = () => {
  isSidebarOpen.value = false;
};

const handleKeydown = (event) => {
  if (event.key === "Escape" && isSidebarOpen.value) {
    closeSidebar();
  }
};

watch(
  () => route.fullPath,
  () => {
    closeSidebar();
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
  <div class="flex h-screen w-full max-w-full overflow-hidden">
    <!-- Sidebar Slot - can be replaced with custom content -->
    <slot name="sidebar">
      <Sidebar :isOpen="isSidebarOpen" @navigate="closeSidebar" />
    </slot>

    <!-- Main Content -->
    <div id="main-content" class="flex-1 min-w-0 flex flex-col overflow-hidden">
      <!-- Top Navbar -->
      <Header @toggle-sidebar="toggleSidebar" />
      <!-- Dashboard Content -->
      <main class="main-content flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4 lg:p-5">
        <RouterView />
      </main>
    </div>
  </div>

  <div
    class="fixed inset-0 bg-black/40 backdrop-blur-[1px] z-[39] lg:hidden"
    v-if="isSidebarOpen"
    @click="closeSidebar"
  ></div>
</template>

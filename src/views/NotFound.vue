<script setup>
import { useRouter } from "vue-router";
import { FileQuestion, ArrowLeft, Home } from "lucide-vue-next";

const router = useRouter();
</script>

<template>
  <div class="min-h-screen flex items-center justify-center bg-[#F9FAFB] p-6">
    <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-8 sm:p-10 max-w-md w-full text-center space-y-4">
      <div class="w-14 h-14 rounded-2xl bg-blue-50 text-[#0C51D9] flex items-center justify-center mx-auto">
        <FileQuestion class="w-7 h-7" />
      </div>
      <div>
        <p class="text-xs font-bold uppercase tracking-wider text-[#0C51D9] mb-1">404 Not Found</p>
        <h1 class="text-2xl font-extrabold text-brand-dark">Page not found</h1>
        <p class="text-sm text-brand-light mt-1">
          The page you are looking for does not exist or has been moved.
        </p>
      </div>
      <div class="flex flex-wrap items-center justify-center gap-2 pt-2">
        <button
          type="button"
          @click="router.back()"
          class="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] border border-[#DCDEDD] bg-white hover:border-[#0C51D9] text-sm font-semibold text-gray-700 cursor-pointer"
        >
          <ArrowLeft class="w-4 h-4" />
          Go Back
        </button>
        <RouterLink
          :to="{ name: 'admin.dashboard' }"
          class="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#0C51D9] text-white text-sm font-semibold hover:bg-blue-700"
        >
          <Home class="w-4 h-4" />
          Back to Dashboard
        </RouterLink>
      </div>
    </div>
  </div>
</template>

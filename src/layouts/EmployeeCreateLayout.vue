<script setup>
import Stepper from "@/components/admin/employee/create/Stepper.vue";
import Header from "@/components/admin/Header.vue";
import {
  BellIcon,
  SettingsIcon,
  ChevronDownIcon,
  ArrowLeft,
  UserIcon,
} from "lucide-vue-next";
import { useAuthStore } from "@/stores/auth";
import { storeToRefs } from "pinia";
import { ref, provide, computed, watch } from "vue";
import { useRouter, useRoute } from "vue-router";
import { getImageUrl, handleImageError } from "@/helpers/imageHelper";

const authStore = useAuthStore();
const { user } = storeToRefs(authStore);

const router = useRouter();
const route = useRoute();

// Check if editing or creating
const isEditing = computed(() => route.name === 'admin.employees.edit');

// Main content ref for scrolling
const mainContentRef = ref(null);

// Step management
const currentStep = ref(1);
const totalSteps = 4;

const scrollToTop = () => {
  if (mainContentRef.value) {
    mainContentRef.value.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  }
};

const goToStep = (step) => {
  if (step >= 1 && step <= totalSteps) {
    currentStep.value = step;
    scrollToTop();
  }
};

const nextStep = () => {
  if (currentStep.value < totalSteps) {
    currentStep.value++;
    scrollToTop();
  }
};

const previousStep = () => {
  if (currentStep.value > 1) {
    currentStep.value--;
    scrollToTop();
  } else {
    router.push({ name: "admin.employees" });
  }
};

// Provide step management to child components
provide("currentStep", currentStep);
provide("totalSteps", totalSteps);
provide("goToStep", goToStep);
provide("nextStep", nextStep);
provide("previousStep", previousStep);

const getStepTitle = () => {
  switch (currentStep.value) {
    case 1:
      return "Personal Information";
    case 2:
      return "Job Information";
    case 3:
      return "Emergency Contact";
    case 4:
      return "Review & Submit";
    default:
      return "Personal Information";
  }
};

// Reset step when route changes
watch(() => route.params.id, () => {
  currentStep.value = 1;
  scrollToTop();
});
</script>

<template>
  <div class="flex h-screen h-[100dvh] w-full max-w-full overflow-hidden">
    <Stepper :current-step="currentStep" />

    <!-- Main Content -->
    <div class="flex-1 min-w-0 flex flex-col overflow-hidden">
      <!-- Top Navbar -->
      <header class="page-header relative z-30 bg-white border-b border-[#DCDEDD] px-4 sm:px-6 lg:px-8 py-3 sm:py-4 shrink-0">
        <div class="flex items-center justify-between gap-2 sm:gap-4">
          <div class="flex items-center gap-2.5 sm:gap-4 min-w-0 flex-1">
            <button
              type="button"
              @click="previousStep"
              class="border border-[#DCDEDD] rounded-[8px] hover:border-[#0C51D9] hover:border-2 hover:bg-gray-50 transition-all duration-300 px-3 py-2 min-h-[40px] flex items-center gap-1.5 sm:gap-2 shrink-0"
            >
              <ArrowLeft class="w-4 h-4 text-gray-600" />
              <span class="text-brand-dark text-sm sm:text-base font-semibold">Back</span>
            </button>
            <div class="min-w-0 flex-1">
              <h2 class="text-brand-dark text-lg sm:text-2xl font-extrabold truncate">
                {{ isEditing ? 'Edit Employee' : 'Add New Employee' }}
              </h2>
              <p class="text-brand-light text-xs sm:text-sm font-normal mt-0.5 truncate">
                Step {{ currentStep }} of {{ totalSteps }}: {{ getStepTitle() }}
              </p>
            </div>
          </div>

          <div class="flex items-center gap-2 sm:gap-4 shrink-0">
            <!-- Action Buttons -->
            <div class="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                @click="router.push({ name: 'admin.settings' })"
                aria-label="Settings"
                class="w-10 h-10 sm:w-12 sm:h-12 rounded-full border border-[#DCDEDD] flex items-center justify-center hover:border-[#0C51D9] hover:border-2 transition-all duration-200 cursor-pointer"
              >
                <SettingsIcon class="w-5 h-5 text-gray-600" />
              </button>
            </div>

            <!-- Divider -->
            <div class="hidden md:block w-px h-8 bg-[#DCDEDD] mx-2"></div>

            <!-- User Profile -->
            <div class="flex items-center gap-2 sm:gap-3">
              <img
                :src="getImageUrl(user?.profile_photo, user?.name)"
                :alt="user?.name || 'User Avatar'"
                class="w-9 h-9 sm:w-11 sm:h-11 rounded-full object-cover shrink-0"
                @error="(e) => handleImageError(e, user?.name)"
              />
              <div class="hidden md:block text-left">
                <p class="text-brand-dark text-sm font-semibold">
                  {{ user?.name }}
                </p>
                <p class="text-brand-light text-xs font-normal">
                  {{ user?.roles?.join(", ") }}
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <!-- Mobile, Tablet & Small Laptop (<1280px) Compact Horizontal Stepper Bar -->
      <div class="xl:hidden bg-white border-b border-[#DCDEDD] px-3 sm:px-5 py-2.5 shrink-0">
        <div class="flex items-center justify-between gap-2 mb-1.5">
          <div class="flex items-center gap-1.5">
            <span
              v-for="step in totalSteps"
              :key="step"
              class="w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center transition-colors"
              :class="
                step < currentStep
                  ? 'bg-emerald-600 text-white'
                  : step === currentStep
                  ? 'bg-[#0C51D9] text-white'
                  : 'bg-gray-200 text-gray-500'
              "
            >
              {{ step }}
            </span>
          </div>
          <span class="text-xs font-semibold text-[#0C51D9] truncate">
            {{ getStepTitle() }}
          </span>
        </div>
        <div class="w-full bg-gray-200 rounded-full h-1.5 overflow-hidden">
          <div
            class="bg-[#0C51D9] h-full rounded-full transition-all duration-300"
            :style="{ width: `${(currentStep / totalSteps) * 100}%` }"
          ></div>
        </div>
      </div>

      <!-- Dashboard Content -->
      <main ref="mainContentRef" class="main-content relative z-0 flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6 lg:p-8 scroll-pt-6">
        <RouterView />
      </main>
    </div>
  </div>
</template>

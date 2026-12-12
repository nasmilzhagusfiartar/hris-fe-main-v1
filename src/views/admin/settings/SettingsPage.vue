<script setup>
import { ref, computed, onMounted, reactive, watch } from "vue";
import { useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import { storeToRefs } from "pinia";
import {
  Bell,
  ShieldCheck,
} from "lucide-vue-next";
import { useSettingsStore } from "@/stores/settings";
import { useAuthStore } from "@/stores/auth";
import { useToastStore } from "@/stores/toast";
import PasswordInput from "@/components/common/form/PasswordInput.vue";
import Alert from "@/components/common/Alert.vue";
import MfaSecuritySection from "@/components/employee/MfaSecuritySection.vue";

const route = useRoute();
const { t } = useI18n();
const settingsStore = useSettingsStore();
const authStore = useAuthStore();
const toast = useToastStore();
const { notifications, loading, error, success } = storeToRefs(settingsStore);

const tabs = computed(() => [
  { key: "notifications", label: t("settings.tabs.notifications"), icon: Bell },
  { key: "security", label: t("settings.tabs.security"), icon: ShieldCheck },
]);

const isSecurityLocked = computed(
  () => Boolean(authStore.user?.must_change_password || authStore.user?.mfa_setup_required)
);

const resolveTabFromQuery = (queryTab) => {
  if (isSecurityLocked.value) {
    return "security";
  }
  if (queryTab === "security") return "security";
  return "notifications";
};

const activeTab = ref(resolveTabFromQuery(route.query.tab));

watch(
  () => route.query.tab,
  (tab) => {
    activeTab.value = resolveTabFromQuery(tab);
  }
);

const passwordForm = reactive({
  current_password: "",
  new_password: "",
  new_password_confirmation: "",
});

onMounted(async () => {
  activeTab.value = resolveTabFromQuery(route.query.tab);
  if (isSecurityLocked.value) {
    return;
  }
  await settingsStore.fetchSettings();
});

const toggleNotification = async (key) => {
  try {
    await settingsStore.updateNotificationSettings({
      ...notifications.value,
      [key]: !notifications.value[key],
    });
  } catch (e) {
    // Error handled in store
  }
};

const currentPasswordRef = ref(null);
const newPasswordRef = ref(null);
const confirmPasswordRef = ref(null);

const passwordFieldErrors = reactive({
  current_password: "",
  new_password: "",
  new_password_confirmation: "",
});

const clearPasswordFieldErrors = () => {
  passwordFieldErrors.current_password = "";
  passwordFieldErrors.new_password = "";
  passwordFieldErrors.new_password_confirmation = "";
};

watch(() => passwordForm.current_password, () => {
  passwordFieldErrors.current_password = "";
});
watch(() => passwordForm.new_password, () => {
  passwordFieldErrors.new_password = "";
});
watch(() => passwordForm.new_password_confirmation, () => {
  passwordFieldErrors.new_password_confirmation = "";
});

const passwordRules = computed(() => {
  const pwd = passwordForm.new_password || "";
  return {
    minLength: pwd.length >= 8,
    hasUpper: /[A-Z]/.test(pwd),
    hasLower: /[a-z]/.test(pwd),
    hasNumber: /\d/.test(pwd),
  };
});

const isNewPasswordStrong = computed(
  () =>
    passwordRules.value.minLength &&
    passwordRules.value.hasUpper &&
    passwordRules.value.hasLower &&
    passwordRules.value.hasNumber
);

const confirmPasswordMismatchError = computed(() => {
  if (
    passwordForm.new_password_confirmation &&
    passwordForm.new_password !== passwordForm.new_password_confirmation
  ) {
    return "Passwords do not match";
  }
  return "";
});

const currentPasswordError = computed(() => passwordFieldErrors.current_password);
const newPasswordError = computed(() => {
  if (passwordFieldErrors.new_password) return passwordFieldErrors.new_password;
  if (passwordForm.new_password && !isNewPasswordStrong.value) {
    return "Password must be at least 8 characters and include uppercase, lowercase, and a number.";
  }
  return "";
});
const confirmPasswordError = computed(
  () => passwordFieldErrors.new_password_confirmation || confirmPasswordMismatchError.value
);

const isPasswordFormValid = computed(
  () =>
    Boolean(passwordForm.current_password) &&
    isNewPasswordStrong.value &&
    Boolean(passwordForm.new_password_confirmation) &&
    passwordForm.new_password === passwordForm.new_password_confirmation
);

const submitPasswordChange = async () => {
  clearPasswordFieldErrors();

  if (!passwordForm.current_password) {
    passwordFieldErrors.current_password = "Current password is required.";
    return;
  }
  if (!isNewPasswordStrong.value) {
    passwordFieldErrors.new_password =
      "Password must be at least 8 characters and include uppercase, lowercase, and a number.";
    return;
  }
  if (passwordForm.new_password !== passwordForm.new_password_confirmation) {
    passwordFieldErrors.new_password_confirmation = "Passwords do not match";
    return;
  }

  currentPasswordRef.value?.hide();
  newPasswordRef.value?.hide();
  confirmPasswordRef.value?.hide();
  try {
    await settingsStore.changePassword(passwordForm);
    passwordForm.current_password = "";
    passwordForm.new_password = "";
    passwordForm.new_password_confirmation = "";
    clearPasswordFieldErrors();
    toast.success("Password updated successfully");
    if (authStore.user?.must_change_password) {
      await authStore.checkAuth();
    }
  } catch (e) {
    const respData = e?.response?.data;
    const fieldErrors = respData?.errors;
    if (fieldErrors && typeof fieldErrors === "object") {
      if (fieldErrors.current_password?.length) {
        passwordFieldErrors.current_password = fieldErrors.current_password[0];
      }
      if (fieldErrors.new_password?.length) {
        const msg = fieldErrors.new_password[0];
        if (msg.toLowerCase().includes("confirmation") || msg.toLowerCase().includes("do not match")) {
          passwordFieldErrors.new_password_confirmation = "Passwords do not match";
        } else {
          passwordFieldErrors.new_password = msg;
        }
      }
      if (fieldErrors.new_password_confirmation?.length) {
        passwordFieldErrors.new_password_confirmation = fieldErrors.new_password_confirmation[0];
      }
      const firstErr = Object.values(fieldErrors).flat()[0];
      toast.error(firstErr || respData?.message || "Failed to update password.");
    } else {
      toast.error(respData?.message || "Failed to update password.");
    }
  }
};
</script>

<template>
  <div>
    <div class="mb-6">
      <h1 class="text-brand-dark text-2xl font-bold">{{ t("settings.title") }}</h1>
      <p class="text-brand-light text-sm mt-1">
        {{ t("settings.subtitlePersonal") }}
      </p>
    </div>

    <Alert v-if="success" type="success" :title="t('common.success')" :message="success" :show="!!success" />
    <Alert
      v-if="error && typeof error === 'string'"
      type="danger"
      :title="t('settings.loadErrorTitle')"
      :message="error"
      :show="!!error"
    />

    <!-- Tab Navigation -->
    <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-4 sm:p-6 mb-6">
      <div class="flex items-center gap-2 flex-wrap">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          :disabled="isSecurityLocked && tab.key !== 'security'"
          @click="activeTab = tab.key"
          :class="
            activeTab === tab.key
              ? 'px-4 sm:px-6 py-2.5 sm:py-3 rounded-[12px] bg-gradient-to-r from-primary-500 to-primary-600 text-white font-semibold text-sm sm:text-base transition-all duration-300'
              : 'px-4 sm:px-6 py-2.5 sm:py-3 rounded-[12px] border border-[#DCDEDD] bg-white text-brand-dark font-medium text-sm sm:text-base hover:border-[#0C51D9] hover:border-2 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed'
          "
        >
          <component :is="tab.icon" class="w-4 h-4 sm:w-5 sm:h-5 inline mr-2" />
          {{ tab.label }}
        </button>
      </div>
    </div>

    <!-- Notifications Tab -->
    <div v-if="activeTab === 'notifications'" class="bg-white border border-[#DCDEDD] rounded-[16px] p-6">
      <div class="flex items-center gap-3 mb-6">
        <div class="w-12 h-12 bg-purple-50 rounded-[12px] flex items-center justify-center">
          <Bell class="w-6 h-6 text-purple-600" />
        </div>
        <div>
          <h3 class="text-brand-dark text-lg font-bold">Notification Preferences</h3>
          <p class="text-brand-light text-sm">Choose which notifications you want to receive.</p>
        </div>
      </div>

      <div class="space-y-3">
        <div
          v-for="(item, key) in {
            email_leave_request: 'Email when a new leave request is submitted',
            email_payroll_processed: 'Email when payroll processing is completed',
            email_attendance_alert: 'Email when there is a missing clock-out alert',
            push_task_assigned: 'Notification when a new task is assigned',
            push_task_due_soon: 'Notification when a task is approaching its deadline',
          }"
          :key="key"
          class="flex items-center justify-between p-4 border border-[#DCDEDD] rounded-[12px]"
        >
          <span class="text-brand-dark text-sm font-medium">{{ item }}</span>
          <button
            type="button"
            @click="toggleNotification(key)"
            class="relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-300"
            :class="notifications[key] ? 'bg-[#0C51D9]' : 'bg-gray-300'"
          >
            <span
              class="inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-300"
              :class="notifications[key] ? 'translate-x-6' : 'translate-x-1'"
            />
          </button>
        </div>
      </div>
    </div>

    <!-- Security Tab -->
    <div v-if="activeTab === 'security'" class="space-y-6">
      <!-- Forced Password Change Notice -->
      <div
        v-if="authStore.user?.must_change_password"
        class="p-4 rounded-[16px] bg-amber-50 border border-amber-300 text-amber-900 text-sm font-medium"
      >
        <strong>Password Change Required:</strong> Your account was unlocked by IT Security. Please update your password below before accessing other pages.
      </div>

      <!-- 1. Change Password -->
      <form @submit.prevent="submitPasswordChange" class="bg-white border border-[#DCDEDD] rounded-[16px] p-6">
        <div class="flex items-center gap-3 mb-6">
          <div class="w-12 h-12 bg-red-50 rounded-[12px] flex items-center justify-center shrink-0">
            <ShieldCheck class="w-6 h-6 text-red-600" />
          </div>
          <div>
            <h3 class="text-brand-dark text-lg font-bold">Change Password</h3>
            <p class="text-brand-light text-sm">Use a strong and unique password to keep your account secure.</p>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
          <PasswordInput
            ref="currentPasswordRef"
            id="current_password"
            label="Current Password"
            v-model="passwordForm.current_password"
            autocomplete="current-password"
            :error="currentPasswordError"
            required
          />
          <div class="hidden md:block"></div>
          <div>
            <PasswordInput
              ref="newPasswordRef"
              id="new_password"
              label="New Password"
              v-model="passwordForm.new_password"
              autocomplete="new-password"
              :error="newPasswordError"
              required
            />
            <ul class="mt-2 space-y-1 text-xs">
              <li :class="passwordRules.minLength ? 'text-emerald-600 font-medium' : 'text-gray-500'">
                • At least 8 characters
              </li>
              <li :class="passwordRules.hasUpper && passwordRules.hasLower ? 'text-emerald-600 font-medium' : 'text-gray-500'">
                • Uppercase and lowercase letters
              </li>
              <li :class="passwordRules.hasNumber ? 'text-emerald-600 font-medium' : 'text-gray-500'">
                • At least one number
              </li>
            </ul>
          </div>
          <PasswordInput
            ref="confirmPasswordRef"
            id="new_password_confirmation"
            label="Confirm New Password"
            v-model="passwordForm.new_password_confirmation"
            autocomplete="new-password"
            :error="confirmPasswordError"
            required
          />
        </div>

        <div class="flex justify-end mt-6">
          <button
            type="submit"
            :disabled="loading || !isPasswordFormValid"
            class="btn-primary w-full sm:w-auto rounded-[12px] border border-[#2151A0] blue-gradient blue-btn-shadow hover:brightness-110 transition-all duration-300 px-6 py-3 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span class="text-brand-white text-sm font-semibold">
              {{ loading ? "Updating..." : "Update Password" }}
            </span>
          </button>
        </div>
      </form>

      <!-- 2. Two-Factor Authentication (MFA) -->
      <MfaSecuritySection />
    </div>
  </div>
</template>

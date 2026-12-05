<script setup>
import { ref, computed, onMounted, reactive, watch } from "vue";
import { useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import { storeToRefs } from "pinia";
import {
  Bell,
  ShieldCheck,
  Building,
} from "lucide-vue-next";
import { useSettingsStore } from "@/stores/settings";
import { useAuthStore } from "@/stores/auth";
import { useToastStore } from "@/stores/toast";
import { can } from "@/helpers/permissionHelper";
import Input from "@/components/common/form/Input.vue";
import PasswordInput from "@/components/common/form/PasswordInput.vue";
import Select from "@/components/common/form/Select.vue";
import TextArea from "@/components/common/form/TextArea.vue";
import Alert from "@/components/common/Alert.vue";
import MfaSecuritySection from "@/components/employee/MfaSecuritySection.vue";

const route = useRoute();
const { t } = useI18n();
const settingsStore = useSettingsStore();
const authStore = useAuthStore();
const toast = useToastStore();
const { company, notifications, loading, error, success } = storeToRefs(settingsStore);

const userRoles = computed(() =>
  (authStore.user?.roles || []).map((r) =>
    typeof r === "string" ? r.toLowerCase() : (r?.name || "").toLowerCase()
  )
);

const canEditCompany = computed(() => {
  if (userRoles.value.includes("employee") && !userRoles.value.some((r) => ["super-admin", "admin", "hr", "manager"].includes(r))) {
    return false;
  }
  return can("setting-edit") || userRoles.value.some((r) => ["super-admin", "admin", "hr", "manager"].includes(r));
});

const tabs = computed(() => {
  const list = [];
  if (canEditCompany.value) {
    list.push({ key: "general", label: t("settings.tabs.general"), icon: Building });
  }
  list.push(
    { key: "notifications", label: t("settings.tabs.notifications"), icon: Bell },
    { key: "security", label: t("settings.tabs.security"), icon: ShieldCheck }
  );
  return list;
});

const isSecurityLocked = computed(
  () => Boolean(authStore.user?.must_change_password || authStore.user?.mfa_setup_required)
);

const resolveTabFromQuery = (queryTab) => {
  if (isSecurityLocked.value) {
    return "security";
  }
  if (queryTab === "security") return "security";
  if (queryTab === "notifications") return "notifications";
  if (queryTab === "general" && canEditCompany.value) return "general";
  return canEditCompany.value ? "general" : "notifications";
};

const activeTab = ref(resolveTabFromQuery(route.query.tab));

watch(
  () => route.query.tab,
  (tab) => {
    activeTab.value = resolveTabFromQuery(tab);
  }
);

const timezoneOptions = [
  { value: "Asia/Jakarta", label: "WIB - Asia/Jakarta" },
  { value: "Asia/Makassar", label: "WITA - Asia/Makassar" },
  { value: "Asia/Jayapura", label: "WIT - Asia/Jayapura" },
];

const defaultWorkDaysByLocation = () => ({
  office: [1, 2, 3, 4, 5],
  event: [1, 2, 3, 4, 5, 6, 7],
  remote: [1, 2, 3, 4, 5],
  store: [1, 2, 3, 4, 5, 6],
});

const dayOptions = [
  { value: 1, key: "mon" },
  { value: 2, key: "tue" },
  { value: 3, key: "wed" },
  { value: 4, key: "thu" },
  { value: 5, key: "fri" },
  { value: 6, key: "sat" },
  { value: 7, key: "sun" },
];

const locationKeys = ["office", "event", "remote", "store"];

const companyForm = reactive({
  ...company.value,
  payroll_cutoff_day: company.value?.payroll_cutoff_day ?? 15,
  payroll_pay_day: company.value?.payroll_pay_day ?? 28,
  work_days_by_location: defaultWorkDaysByLocation(),
});
const passwordForm = reactive({
  current_password: "",
  new_password: "",
  new_password_confirmation: "",
});

const toggleWorkDay = (location, dayNum) => {
  const current = companyForm.work_days_by_location[location] || [];
  if (current.includes(dayNum)) {
    if (current.length > 1) {
      companyForm.work_days_by_location[location] = current.filter((d) => d !== dayNum);
    }
  } else {
    companyForm.work_days_by_location[location] = [...current, dayNum].sort((a, b) => a - b);
  }
};

onMounted(async () => {
  activeTab.value = resolveTabFromQuery(route.query.tab);
  if (isSecurityLocked.value) {
    return;
  }
  await settingsStore.fetchSettings();
  Object.assign(companyForm, company.value);
  companyForm.payroll_cutoff_day = company.value?.payroll_cutoff_day ?? 15;
  companyForm.payroll_pay_day = company.value?.payroll_pay_day ?? 28;
  companyForm.work_days_by_location = {
    ...defaultWorkDaysByLocation(),
    ...(company.value?.work_days_by_location || {}),
  };
});

const saveCompanySettings = async () => {
  try {
    await settingsStore.updateCompanySettings(companyForm);
  } catch (e) {
    // Error handled in store
  }
};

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
        {{
          canEditCompany
            ? t("settings.subtitleAdmin")
            : t("settings.subtitlePersonal")
        }}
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

    <!-- General Tab (Admin / HR / Manager only) -->
    <form
      v-if="activeTab === 'general' && canEditCompany"
      @submit.prevent="saveCompanySettings"
      class="bg-white border border-[#DCDEDD] rounded-[16px] p-6"
    >
      <div class="flex items-center gap-3 mb-6">
        <div class="w-12 h-12 bg-blue-50 rounded-[12px] flex items-center justify-center">
          <Building class="w-6 h-6 text-blue-600" />
        </div>
        <div>
          <h3 class="text-brand-dark text-lg font-bold">Company Information</h3>
          <p class="text-brand-light text-sm">This information is used in headers, payslips, and reports.</p>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Input id="company_name" label="Company Name" v-model="companyForm.name" required />
        <Input id="company_email" type="email" label="Company Email" v-model="companyForm.email" required />
        <Input id="company_phone" label="Phone Number" v-model="companyForm.phone" />
        <Select
          id="timezone"
          label="Timezone"
          v-model="companyForm.timezone"
          :options="timezoneOptions"
        />
        <Input
          id="work_days"
          type="number"
          min="1"
          max="7"
          step="1"
          label="Work Days per Week"
          v-model="companyForm.work_days_per_week"
        />
        <Input
          id="payroll_cutoff_day"
          type="number"
          min="1"
          max="28"
          step="1"
          :label="t('settings.payrollCutoffDay')"
          v-model="companyForm.payroll_cutoff_day"
        />
        <Input
          id="payroll_pay_day"
          type="number"
          min="1"
          max="31"
          step="1"
          :label="t('settings.payrollPayDay')"
          v-model="companyForm.payroll_pay_day"
        />
      </div>

      <!-- Working Days per Work Location -->
      <div class="mt-6 pt-5 border-t border-gray-200">
        <h4 class="text-brand-dark text-sm font-bold mb-1">
          {{ t("settings.workDaysByLocationTitle") }}
        </h4>
        <p class="text-brand-light text-xs mb-4">
          {{ t("settings.workDaysByLocationSub") }}
        </p>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div
            v-for="loc in locationKeys"
            :key="loc"
            class="p-4 border border-[#DCDEDD] rounded-[12px] bg-gray-50/50"
          >
            <p class="text-xs font-bold uppercase tracking-wider text-gray-700 mb-2.5">
              {{ t(`enums.${loc}`) }}
            </p>
            <div class="flex flex-wrap gap-1.5">
              <button
                v-for="day in dayOptions"
                :key="day.value"
                type="button"
                @click="toggleWorkDay(loc, day.value)"
                :class="
                  (companyForm.work_days_by_location[loc] || []).includes(day.value)
                    ? 'px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#0C51D9] text-white cursor-pointer'
                    : 'px-2.5 py-1 rounded-lg text-xs font-medium bg-white border border-[#DCDEDD] text-gray-600 hover:border-[#0C51D9] cursor-pointer'
                "
              >
                {{ t(`settings.days.${day.key}`) }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="mt-5">
        <TextArea
          id="company_address"
          label="Company Address"
          v-model="companyForm.address"
          placeholder="Enter full company address"
        />
      </div>

      <div class="flex justify-end mt-6">
        <button
          type="submit"
          :disabled="loading"
          class="btn-primary rounded-[12px] border border-[#2151A0] blue-gradient blue-btn-shadow hover:brightness-110 transition-all duration-300 px-6 py-3 disabled:opacity-60"
        >
          <span class="text-brand-white text-sm font-semibold">
            {{ loading ? "Saving..." : "Save Changes" }}
          </span>
        </button>
      </div>
    </form>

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

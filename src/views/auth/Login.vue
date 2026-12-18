<script setup lang="ts">
import { useAuthStore } from "@/stores/auth";
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import { useI18n } from "vue-i18n";
import Alert from "@/components/common/Alert.vue";
import toysCityLogo from "@/assets/images/toys-city-logo.png";
import Input from "@/components/common/form/Input.vue";
import PasswordInput from "@/components/common/form/PasswordInput.vue";
import {
  AtSign,
  BuildingIcon,
  Lock,
  ShieldCheck,
  KeyRound,
  ArrowLeft,
  AlertTriangle,
} from "lucide-vue-next";
import { storeToRefs } from "pinia";

const { t } = useI18n();
const authStore = useAuthStore();
const {
  loading,
  error,
  lockoutRetryAfter,
  mfaRequired,
  mfaRemainingAttempts,
  mfaLocked,
  mfaLockoutMinutes,
  mfaError,
} = storeToRefs(authStore);
const { login, verifyMfa, cancelMfaChallenge } = authStore;

const LOCKOUT_STORAGE_KEY = "hris_login_lockout_until";
const lockoutSeconds = ref(0);
let lockoutTimer: ReturnType<typeof setInterval> | null = null;

const form = ref({
  email: "",
  password: "",
});

const normalizedEmail = computed(() => form.value.email.trim().toLowerCase());

const readLockoutMap = (): Record<string, number> => {
  try {
    const raw = sessionStorage.getItem(LOCKOUT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

const writeLockoutMap = (map: Record<string, number>) => {
  try {
    const now = Date.now();
    const cleaned: Record<string, number> = {};
    for (const [k, v] of Object.entries(map)) {
      if (typeof v === "number" && v > now) {
        cleaned[k] = v;
      }
    }
    if (Object.keys(cleaned).length === 0) {
      sessionStorage.removeItem(LOCKOUT_STORAGE_KEY);
    } else {
      sessionStorage.setItem(LOCKOUT_STORAGE_KEY, JSON.stringify(cleaned));
    }
  } catch {
    // ignore storage errors
  }
};

const saveEmailLockout = (email: string, seconds: number) => {
  if (!email) return;
  const map = readLockoutMap();
  if (seconds > 0) {
    map[email] = Date.now() + Math.ceil(seconds) * 1000;
  } else {
    delete map[email];
  }
  writeLockoutMap(map);
};

const getSavedRemainingSeconds = (email: string): number => {
  if (!email) return 0;
  const map = readLockoutMap();
  const expiresAt = map[email];
  if (!expiresAt) return 0;
  const remaining = Math.ceil((expiresAt - Date.now()) / 1000);
  if (remaining <= 0) {
    delete map[email];
    writeLockoutMap(map);
    return 0;
  }
  return remaining;
};

const clearLockoutTimer = () => {
  if (lockoutTimer) {
    clearInterval(lockoutTimer);
    lockoutTimer = null;
  }
};

const startLockoutCountdown = (seconds: number, persistEmail?: string) => {
  const nextSecs = Math.max(0, Math.ceil(seconds));
  if (nextSecs <= 0) {
    clearLockoutTimer();
    lockoutSeconds.value = 0;
    return;
  }

  clearLockoutTimer();
  lockoutSeconds.value = nextSecs;
  if (persistEmail) {
    saveEmailLockout(persistEmail, nextSecs);
  }

  const targetEmail = persistEmail || normalizedEmail.value;
  lockoutTimer = setInterval(() => {
    if (lockoutSeconds.value <= 1) {
      lockoutSeconds.value = 0;
      authStore.lockoutRetryAfter = 0;
      if (targetEmail) saveEmailLockout(targetEmail, 0);
      clearLockoutTimer();
    } else {
      lockoutSeconds.value -= 1;
    }
  }, 1000);
};

watch(lockoutRetryAfter, (secs) => {
  if (secs && secs > 0) {
    // Do not overwrite a longer active lockout countdown with a shorter fallback
    if (lockoutSeconds.value > 0 && secs < lockoutSeconds.value) {
      return;
    }
    startLockoutCountdown(secs, normalizedEmail.value);
  }
});

watch(normalizedEmail, (email) => {
  const remaining = getSavedRemainingSeconds(email);
  if (remaining > 0) {
    startLockoutCountdown(remaining);
  } else {
    clearLockoutTimer();
    lockoutSeconds.value = 0;
    authStore.lockoutRetryAfter = 0;
  }
});

onMounted(() => {
  const remaining = getSavedRemainingSeconds(normalizedEmail.value);
  if (remaining > 0) {
    startLockoutCountdown(remaining);
  }
});

onUnmounted(() => {
  clearLockoutTimer();
});

const formattedLockoutCountdown = computed(() => {
  const mins = Math.floor(lockoutSeconds.value / 60);
  const secs = lockoutSeconds.value % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
});

const passwordInputRef = ref<InstanceType<typeof PasswordInput> | null>(null);
const totpCode = ref("");
const recoveryCode = ref("");
const useRecoveryMode = ref(false);

const handleSubmit = async (e?: Event) => {
  if (e) e.preventDefault();
  if (lockoutSeconds.value > 0) return;
  passwordInputRef.value?.hide();
  await login(form.value);

  if (error.value === "Unauthorized") {
    form.value.password = "";
  }
};

// Automatically hide password when transitioning to MFA verification step
watch(mfaRequired, (required) => {
  if (required) {
    passwordInputRef.value?.hide();
  }
});

const handleMfaSubmit = async () => {
  if (loading.value || mfaLocked.value) return;

  if (useRecoveryMode.value) {
    if (!recoveryCode.value.trim()) return;
    await verifyMfa({ recovery_code: recoveryCode.value.trim() });
  } else {
    const clean = totpCode.value.replace(/\D/g, "");
    if (clean.length !== 6) return;
    const ok = await verifyMfa({ code: clean });
    if (!ok) {
      totpCode.value = "";
    }
  }
};

// Auto-submit when 6 numeric digits are entered
watch(totpCode, (val) => {
  if (useRecoveryMode.value || !mfaRequired.value) return;
  const digits = String(val || "").replace(/\D/g, "").slice(0, 6);
  if (digits !== val) {
    totpCode.value = digits;
    return;
  }
  if (digits.length === 6 && !loading.value && !mfaLocked.value) {
    handleMfaSubmit();
  }
});

const toggleRecoveryMode = () => {
  useRecoveryMode.value = !useRecoveryMode.value;
  totpCode.value = "";
  recoveryCode.value = "";
};

const handleBackToLogin = () => {
  totpCode.value = "";
  recoveryCode.value = "";
  useRecoveryMode.value = false;
  cancelMfaChallenge();
};
</script>

<template>
  <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6 sm:p-8 shadow-sm space-y-6">
    <!-- Brand Header -->
    <div class="flex flex-col items-center text-center space-y-3">
      <img
        :src="toysCityLogo"
        alt="PT Toys City"
        class="w-12 h-12 rounded-xl object-contain"
      />
      <div>
        <h1 class="text-brand-dark text-xl font-bold tracking-tight">
          Sign in to TC HRIS
        </h1>
        <p class="text-brand-light text-xs mt-1">
          PT Toys City — Human Resource Information System
        </p>
      </div>
    </div>

    <!-- STEP 1: EMAIL & PASSWORD LOGIN -->
    <template v-if="!mfaRequired">
      <Alert
        type="danger"
        :title="t('auth.invalidCredentialsTitle')"
        :message="t('auth.invalidCredentialsMessage')"
        :show="error === 'Unauthorized'"
      />

      <div
        v-if="lockoutSeconds > 0"
        class="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 flex items-start gap-3"
      >
        <AlertTriangle class="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div>
          <h4 class="font-bold text-sm">Too many failed login attempts</h4>
          <p class="text-xs text-amber-800 dark:text-amber-300 mt-1 leading-relaxed">
            Please wait <span class="font-mono font-bold">{{ formattedLockoutCountdown }}</span> before trying again.
          </p>
        </div>
      </div>

      <div
        v-else-if="mfaLocked && error"
        class="p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 flex items-start gap-3"
      >
        <AlertTriangle class="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
        <div>
          <h4 class="font-bold text-sm">{{ t("auth.accountLockedTitle") }}</h4>
          <p class="text-xs text-red-700 mt-1 leading-relaxed">
            {{ error }}
          </p>
        </div>
      </div>

      <Alert
        v-else-if="error && typeof error === 'string' && error !== 'Unauthorized'"
        type="danger"
        :title="t('auth.signInFailedTitle')"
        :message="error"
        :show="true"
      />

      <form class="space-y-5" @submit.prevent="handleSubmit">
        <Input
          id="email"
          name="email"
          type="email"
          v-model="form.email"
          :label="t('auth.emailLabel')"
          :placeholder="t('auth.emailPlaceholder')"
          :required="true"
          :error="error?.email?.join(', ')"
        >
          <template #icon>
            <AtSign class="h-5 w-5 text-gray-400" />
          </template>
        </Input>

        <PasswordInput
          ref="passwordInputRef"
          id="password"
          name="password"
          v-model="form.password"
          :label="t('auth.passwordLabel')"
          :placeholder="t('auth.passwordPlaceholder')"
          :required="true"
          :error="error?.password?.join(', ')"
        >
          <template #icon>
            <Lock class="h-5 w-5 text-gray-400" />
          </template>
        </PasswordInput>

        <button
          type="submit"
          class="btn-primary rounded-[12px] border border-[#2151A0] hover:brightness-110 focus:ring-2 focus:ring-[#0C51D9] transition-all duration-300 blue-gradient blue-btn-shadow px-4 py-3 flex items-center gap-2 w-full justify-center bg-gradient-to-l from-[#0c51d9] via-[#6f96e3] to-[#0c51d9] shadow-[inset_-2px_2px_1px_0_#6197ff,inset_2px_2px_1px_0_rgba(97,151,255,0.55)] text-white font-plus-jakarta-sans text-sm font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          :disabled="loading || lockoutSeconds > 0"
        >
          <span v-if="lockoutSeconds > 0">Try again in {{ formattedLockoutCountdown }}</span>
          <span v-else>{{ loading ? t("auth.signingIn") : t("auth.signIn") }}</span>
        </button>

        <p class="text-center text-xs text-gray-500 dark:text-slate-400 pt-1">
          Forgot your password? Contact your Admin.
        </p>
      </form>
    </template>

    <!-- STEP 2: MFA VERIFICATION -->
    <template v-else>
      <div class="pt-4 border-t border-gray-100 space-y-5">
        <div class="flex items-start gap-3">
          <div class="w-10 h-10 rounded-[12px] bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0">
            <KeyRound v-if="useRecoveryMode" class="w-5 h-5 text-[#0C51D9]" />
            <ShieldCheck v-else class="w-5 h-5 text-[#0C51D9]" />
          </div>
          <div>
            <h2 class="text-brand-dark text-base font-bold">
              {{ t("auth.mfaTitle") }}
            </h2>
            <p class="text-brand-light text-xs mt-1 leading-relaxed">
              {{
                useRecoveryMode
                  ? t("auth.mfaSubtitleRecovery")
                  : t("auth.mfaSubtitleTotp")
              }}
            </p>
          </div>
        </div>

        <!-- Lockout Banner -->
        <div
          v-if="mfaLocked"
          class="p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 flex items-start gap-3"
        >
          <AlertTriangle class="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <h4 class="font-bold text-sm">{{ t("auth.mfaLockedTitle") }}</h4>
            <p class="text-xs text-red-700 mt-1 leading-relaxed">
              {{ mfaError || `Too many failed attempts. Please try again in ${mfaLockoutMinutes || 15} minutes.` }}
            </p>
          </div>
        </div>

        <!-- Remaining Attempts / Error Banner -->
        <div
          v-else-if="mfaError"
          class="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1"
        >
          <p class="font-bold">{{ mfaError }}</p>
          <p v-if="mfaRemainingAttempts !== null" class="text-amber-700 font-medium">
            {{ t("auth.mfaRemainingAttempts") }} <strong>{{ mfaRemainingAttempts }}</strong>
          </p>
        </div>

        <form class="space-y-4" @submit.prevent="handleMfaSubmit">
          <div v-if="!useRecoveryMode">
            <label
              for="mfa-code"
              class="block text-xs font-semibold text-brand-dark mb-1.5"
            >
              {{ t("auth.mfaCodeLabel") }}
            </label>
            <input
              id="mfa-code"
              v-model="totpCode"
              type="text"
              inputmode="numeric"
              autocomplete="one-time-code"
              maxlength="6"
              placeholder="000000"
              :disabled="loading || mfaLocked"
              class="w-full text-center tracking-[0.5em] font-mono text-2xl font-bold py-3.5 px-4 border border-[#DCDEDD] rounded-[12px] focus:outline-none focus:border-[#0C51D9] focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100"
              autofocus
            />
          </div>

          <div v-else>
            <label
              for="mfa-recovery-code"
              class="block text-xs font-semibold text-brand-dark mb-1.5"
            >
              {{ t("auth.mfaRecoveryLabel") }}
            </label>
            <input
              id="mfa-recovery-code"
              v-model="recoveryCode"
              type="text"
              placeholder="XXXX-XXXX"
              :disabled="loading || mfaLocked"
              class="w-full text-center font-mono text-lg font-bold uppercase py-3 px-4 border border-[#DCDEDD] rounded-[12px] focus:outline-none focus:border-[#0C51D9] focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100"
              autofocus
            />
          </div>

          <button
            type="submit"
            :disabled="
              loading ||
              mfaLocked ||
              (!useRecoveryMode && totpCode.length !== 6) ||
              (useRecoveryMode && !recoveryCode.trim())
            "
            class="btn-primary rounded-[12px] border border-[#2151A0] hover:brightness-110 focus:ring-2 focus:ring-[#0C51D9] transition-all duration-300 blue-gradient blue-btn-shadow px-4 py-3 flex items-center gap-2 w-full justify-center text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            {{ loading ? t("auth.verifying") : t("auth.verifyCode") }}
          </button>
        </form>

        <div class="pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
          <button
            type="button"
            @click="toggleRecoveryMode"
            :disabled="mfaLocked"
            class="text-[#0C51D9] font-semibold hover:underline cursor-pointer disabled:opacity-50"
          >
            {{ useRecoveryMode ? t("auth.useAuthenticatorCode") : t("auth.useRecoveryCode") }}
          </button>

          <button
            type="button"
            @click="handleBackToLogin"
            class="inline-flex items-center gap-1 text-brand-light font-semibold hover:text-brand-dark cursor-pointer"
          >
            <ArrowLeft class="w-3.5 h-3.5" />
            <span>{{ t("auth.backToLogin") }}</span>
          </button>
        </div>
      </div>
    </template>
  </div>
</template>

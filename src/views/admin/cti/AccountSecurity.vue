<script setup>
import { ref, reactive, computed, onMounted, watch } from "vue";
import {
  ShieldAlert,
  Lock,
  Unlock,
  KeyRound,
  Search,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  X,
  Copy,
  Check,
  RotateCcw,
} from "lucide-vue-next";
import { axiosInstance } from "@/plugins/axios";
import { useToastStore } from "@/stores/toast";
import { getImageUrl, handleImageError } from "@/helpers/imageHelper";
import EmptyState from "@/components/common/EmptyState.vue";
import Pagination from "@/components/common/Pagination.vue";
import _ from "lodash";

const toast = useToastStore();

const users = ref([]);
const loading = ref(false);
const error = ref(null);
const actionLoading = ref(false);

const filters = reactive({
  search: "",
  status: "",
  role: "",
  page: 1,
  row_per_page: 15,
});

const hasActiveFilters = computed(
  () => Boolean(filters.search?.trim()) || Boolean(filters.status) || Boolean(filters.role)
);

const resetFilters = () => {
  filters.search = "";
  filters.status = "";
  filters.role = "";
  filters.page = 1;
};

const meta = ref({
  current_page: 1,
  last_page: 1,
  per_page: 15,
  total: 0,
});

const roleOptions = [
  { value: "", label: "All Roles" },
  { value: "admin", label: "Admin" },
  { value: "hr", label: "HR" },
  { value: "finance", label: "Finance" },
  { value: "manager", label: "Manager" },
  { value: "employee", label: "Employee" },
];

// Lock Modal
const lockModal = reactive({
  open: false,
  user: null,
  reason: "",
  error: "",
});

// Unlock Modal
const unlockModal = reactive({
  open: false,
  user: null,
  require_password_change: false,
  reset_mfa: false,
  reason: "",
  error: "",
});

// Reset MFA Modal
const resetMfaModal = reactive({
  open: false,
  user: null,
  reason: "",
  error: "",
});

// Reset Password Modal
const resetPasswordModal = reactive({
  open: false,
  user: null,
  temporaryPassword: "",
  copied: false,
  error: "",
});

const fetchUsers = async () => {
  loading.value = true;
  error.value = null;
  try {
    const params = {
      page: filters.page,
      row_per_page: filters.row_per_page,
    };
    if (filters.search.trim()) params.search = filters.search.trim();
    if (filters.status) params.status = filters.status;
    if (filters.role) params.role = filters.role;

    const res = await axiosInstance.get("/account-security/users", { params });
    const payload = res.data?.data || {};
    users.value = payload.data || [];
    if (payload.meta) {
      meta.value = payload.meta;
    }
  } catch (err) {
    const msg = err?.response?.data?.message || "Failed to load account security list.";
    error.value = msg;
    toast.error(msg);
  } finally {
    loading.value = false;
  }
};

const debouncedFetch = _.debounce(() => {
  filters.page = 1;
  fetchUsers();
}, 300);

watch(() => filters.search, debouncedFetch);
watch(
  () => [filters.status, filters.role],
  () => {
    filters.page = 1;
    fetchUsers();
  }
);

const changePage = (newPage) => {
  if (newPage < 1 || newPage > meta.value.last_page) return;
  filters.page = newPage;
  fetchUsers();
};

const handlePerPageChange = (newPerPage) => {
  filters.row_per_page = Number(newPerPage) || 15;
  filters.page = 1;
  fetchUsers();
};

const formatDateTime = (iso) => {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

// --- Lock ---
const openLockModal = (u) => {
  lockModal.user = u;
  lockModal.reason = "";
  lockModal.error = "";
  lockModal.open = true;
};

const submitLock = async () => {
  lockModal.error = "";
  if (lockModal.reason.trim().length < 10) {
    lockModal.error = "Lock reason must be at least 10 characters.";
    return;
  }
  actionLoading.value = true;
  try {
    await axiosInstance.post(`/account-security/users/${lockModal.user.id}/lock`, {
      reason: lockModal.reason.trim(),
    });
    toast.success(`Account locked for ${lockModal.user.name}.`);
    lockModal.open = false;
    await fetchUsers();
  } catch (err) {
    lockModal.error =
      err?.response?.data?.errors?.reason?.[0] ||
      err?.response?.data?.message ||
      "Failed to lock account.";
  } finally {
    actionLoading.value = false;
  }
};

// --- Unlock ---
const openUnlockModal = (u) => {
  unlockModal.user = u;
  unlockModal.require_password_change = false;
  unlockModal.reset_mfa = false;
  unlockModal.reason = "";
  unlockModal.error = "";
  unlockModal.open = true;
};

const submitUnlock = async () => {
  unlockModal.error = "";
  actionLoading.value = true;
  try {
    await axiosInstance.post(`/account-security/users/${unlockModal.user.id}/unlock`, {
      require_password_change: unlockModal.require_password_change,
      reset_mfa: unlockModal.reset_mfa,
      reason: unlockModal.reason.trim() || null,
    });
    toast.success(`Account unlocked for ${unlockModal.user.name}.`);
    unlockModal.open = false;
    await fetchUsers();
  } catch (err) {
    unlockModal.error = err?.response?.data?.message || "Failed to unlock account.";
  } finally {
    actionLoading.value = false;
  }
};

// --- Reset MFA ---
const openResetMfaModal = (u) => {
  resetMfaModal.user = u;
  resetMfaModal.reason = "";
  resetMfaModal.error = "";
  resetMfaModal.open = true;
};

const submitResetMfa = async () => {
  resetMfaModal.error = "";
  actionLoading.value = true;
  try {
    await axiosInstance.post(`/account-security/users/${resetMfaModal.user.id}/reset-mfa`, {
      reason: resetMfaModal.reason.trim() || null,
    });
    toast.success(`MFA reset for ${resetMfaModal.user.name}.`);
    resetMfaModal.open = false;
    await fetchUsers();
  } catch (err) {
    resetMfaModal.error = err?.response?.data?.message || "Failed to reset MFA.";
  } finally {
    actionLoading.value = false;
  }
};

// --- Reset Password ---
const openResetPasswordModal = (u) => {
  resetPasswordModal.user = u;
  resetPasswordModal.temporaryPassword = "";
  resetPasswordModal.copied = false;
  resetPasswordModal.error = "";
  resetPasswordModal.open = true;
};

const closeResetPasswordModal = () => {
  resetPasswordModal.open = false;
  resetPasswordModal.temporaryPassword = "";
  resetPasswordModal.copied = false;
  resetPasswordModal.error = "";
};

const submitResetPassword = async () => {
  resetPasswordModal.error = "";
  actionLoading.value = true;
  try {
    const res = await axiosInstance.post(
      `/account-security/users/${resetPasswordModal.user.id}/reset-password`
    );
    resetPasswordModal.temporaryPassword = res.data?.data?.temporary_password || "";
    toast.success(`Temporary password generated for ${resetPasswordModal.user.name}.`);
    await fetchUsers();
  } catch (err) {
    resetPasswordModal.error =
      err?.response?.data?.message || "Failed to reset password.";
  } finally {
    actionLoading.value = false;
  }
};

const copyTempPassword = async () => {
  if (!resetPasswordModal.temporaryPassword) return;
  try {
    await navigator.clipboard.writeText(resetPasswordModal.temporaryPassword);
    resetPasswordModal.copied = true;
    toast.success("Temporary password copied to clipboard.");
    setTimeout(() => {
      resetPasswordModal.copied = false;
    }, 2000);
  } catch {
    toast.error("Failed to copy temporary password.");
  }
};

onMounted(fetchUsers);
</script>

<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div class="flex items-center gap-3">
        <div class="w-12 h-12 bg-red-50 rounded-[14px] flex items-center justify-center shrink-0">
          <ShieldAlert class="w-6 h-6 text-red-600" />
        </div>
        <div>
          <h1 class="text-brand-dark text-2xl font-bold">Account Security</h1>
          <p class="text-brand-light text-sm">
            Incident response controls: lock compromised accounts, unlock (optionally force a password change), and reset MFA.
          </p>
        </div>
      </div>

      <button
        type="button"
        @click="fetchUsers"
        :disabled="loading"
        class="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[12px] border border-[#DCDEDD] bg-white hover:border-[#0C51D9] text-sm font-semibold text-brand-dark transition-all cursor-pointer disabled:opacity-50"
      >
        <RefreshCw class="w-4 h-4" :class="{ 'animate-spin': loading }" />
        <span>Refresh</span>
      </button>
    </div>

    <!-- Filters -->
    <div class="bg-white border border-[#DCDEDD] rounded-[16px] p-4 sm:p-5">
      <div class="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div class="md:col-span-2 relative">
          <Search class="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            v-model="filters.search"
            type="text"
            placeholder="Search by name or email..."
            class="w-full pl-10 pr-4 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm bg-white focus:outline-none focus:border-[#0C51D9]"
          />
        </div>

        <select
          v-model="filters.status"
          class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm bg-white focus:outline-none focus:border-[#0C51D9]"
        >
          <option value="">Active &amp; Locked</option>
          <option value="active">Active</option>
          <option value="locked">Locked</option>
          <option value="inactive">Inactive</option>
        </select>

        <select
          v-model="filters.role"
          class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm bg-white focus:outline-none focus:border-[#0C51D9]"
        >
          <option v-for="opt in roleOptions" :key="opt.value" :value="opt.value">
            {{ opt.label }}
          </option>
        </select>
      </div>
    </div>

    <!-- Users Table -->
    <div class="bg-white border border-[#DCDEDD] rounded-[16px] overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-sm text-left border-collapse">
          <thead>
            <tr class="bg-gray-50 border-b border-[#DCDEDD] text-xs uppercase text-gray-500">
              <th class="py-3 px-4">User</th>
              <th class="py-3 px-4">Role</th>
              <th class="py-3 px-4">Location</th>
              <th class="py-3 px-4">Account Status</th>
              <th class="py-3 px-4">MFA</th>
              <th class="py-3 px-4">Last Login</th>
              <th class="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            <tr v-if="loading && users.length === 0">
              <td colspan="7" class="py-10 text-center text-gray-500">
                Loading accounts...
              </td>
            </tr>
            <tr v-else-if="error">
              <td colspan="7">
                <EmptyState
                  :error="error"
                  compact
                  @retry="fetchUsers"
                />
              </td>
            </tr>
            <tr v-else-if="users.length === 0">
              <td colspan="7">
                <EmptyState
                  :icon="ShieldCheck"
                  title="No accounts found"
                  :description="hasActiveFilters ? 'No accounts match the selected filters.' : 'No user accounts available.'"
                  :has-active-filters="hasActiveFilters"
                  compact
                  @reset-filters="resetFilters"
                />
              </td>
            </tr>
            <tr v-for="u in users" :key="u.id" class="hover:bg-gray-50/60">
              <td class="py-3 px-4">
                <div class="flex items-center gap-3 min-w-[200px]">
                  <img
                    :src="getImageUrl(u.profile_photo, u.name || 'User')"
                    :alt="u.name"
                    @error="handleImageError($event, u.name || 'User')"
                    class="w-9 h-9 rounded-full object-cover shrink-0"
                  />
                  <div class="min-w-0">
                    <p class="font-semibold text-brand-dark truncate">{{ u.name }}</p>
                    <p class="text-xs text-brand-light truncate">{{ u.email }}</p>
                  </div>
                </div>
              </td>
              <td class="py-3 px-4">
                <div class="flex flex-wrap gap-1">
                  <span
                    v-for="r in u.roles"
                    :key="r"
                    class="px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 capitalize"
                  >
                    {{ r }}
                  </span>
                </div>
              </td>
              <td class="py-3 px-4 text-gray-600 whitespace-nowrap">
                {{ u.location || "Head Office" }}
              </td>
              <td class="py-3 px-4">
                <div class="space-y-1">
                  <span
                    v-if="u.is_locked"
                    class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-red-100 text-red-700"
                  >
                    <Lock class="w-3 h-3" />
                    Locked
                  </span>
                  <span
                    v-else-if="!u.is_active"
                    class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-slate-300"
                  >
                    Inactive
                  </span>
                  <span
                    v-else
                    class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700"
                  >
                    Active
                  </span>
                  <p v-if="u.is_locked && u.lock_reason" class="text-[11px] text-red-600 max-w-[220px] truncate" :title="u.lock_reason">
                    {{ u.lock_reason }}
                  </p>
                  <p v-if="u.must_change_password" class="text-[11px] text-amber-700 font-semibold">
                    Must change password
                  </p>
                </div>
              </td>
              <td class="py-3 px-4 whitespace-nowrap">
                <span
                  v-if="u.mfa_enabled"
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"
                >
                  <ShieldCheck class="w-3 h-3" />
                  Enabled
                </span>
                <span
                  v-else
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-600"
                >
                  Disabled
                </span>
              </td>
              <td class="py-3 px-4 text-xs text-gray-600 dark:text-slate-300 whitespace-nowrap">
                <div>{{ formatDateTime(u.last_login_at) }}</div>
                <div
                  v-if="u.last_login_ip"
                  :title="u.last_login_ip"
                  class="text-[11px] font-mono text-gray-500 dark:text-slate-400 mt-0.5 max-w-[170px] truncate"
                >
                  {{ u.last_login_ip }}
                </div>
              </td>
              <td class="py-3 px-4">
                <div class="flex items-center justify-end gap-2 whitespace-nowrap">
                  <button
                    v-if="u.can_lock"
                    type="button"
                    @click="openLockModal(u)"
                    class="px-3 py-1.5 rounded-lg border border-red-300 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Lock class="w-3.5 h-3.5" />
                    Lock
                  </button>
                  <button
                    v-if="u.can_unlock"
                    type="button"
                    @click="openUnlockModal(u)"
                    class="px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Unlock class="w-3.5 h-3.5" />
                    Unlock
                  </button>
                  <button
                    v-if="u.can_reset_password"
                    type="button"
                    @click="openResetPasswordModal(u)"
                    class="px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw class="w-3.5 h-3.5" />
                    Reset Password
                  </button>
                  <button
                    v-if="u.can_reset_mfa && !u.is_locked"
                    type="button"
                    @click="openResetMfaModal(u)"
                    class="px-3 py-1.5 rounded-lg border border-[#DCDEDD] bg-white hover:border-[#0C51D9] text-brand-dark text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <KeyRound class="w-3.5 h-3.5" />
                    Reset MFA
                  </button>
                  <span
                    v-if="!u.can_lock && !u.can_unlock && !u.can_reset_password && !(u.can_reset_mfa && !u.is_locked)"
                    class="text-xs text-gray-400 italic"
                  >
                    Protected
                  </span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Standard Pagination -->
      <div
        v-if="meta && meta.total > 0"
        class="px-4 py-3 border-t border-gray-100 dark:border-slate-800"
      >
        <Pagination
          :meta="meta"
          :loading="loading"
          @page-change="changePage"
          @per-page-change="handlePerPageChange"
        />
      </div>
    </div>

    <!-- Lock Modal -->
    <div
      v-if="lockModal.open"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      @click.self="lockModal.open = false"
    >
      <div class="bg-white rounded-[20px] max-w-md w-full p-6 space-y-4 shadow-xl">
        <div class="flex items-center justify-between">
          <h3 class="text-lg font-bold text-red-700 flex items-center gap-2">
            <AlertTriangle class="w-5 h-5" /> Lock Account
          </h3>
          <button type="button" @click="lockModal.open = false" class="text-gray-400 hover:text-gray-600">
            <X class="w-5 h-5" />
          </button>
        </div>

        <p class="text-xs text-gray-600">
          Locking <strong>{{ lockModal.user?.name }}</strong> ({{ lockModal.user?.email }}) will immediately revoke all active sessions and block sign-in without altering HR employment status or payroll data.
        </p>

        <div v-if="lockModal.error" class="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
          {{ lockModal.error }}
        </div>

        <div>
          <label class="block text-xs font-semibold text-brand-dark mb-1">
            Reason <span class="text-red-500">*</span> (min. 10 characters)
          </label>
          <textarea
            v-model="lockModal.reason"
            rows="3"
            placeholder="Describe the security incident or reason for locking..."
            class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm focus:border-red-500 focus:outline-none"
          ></textarea>
          <p class="text-[11px] text-gray-500 mt-1">
            {{ lockModal.reason.trim().length }} / 10 minimum characters
          </p>
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button
            type="button"
            @click="lockModal.open = false"
            class="px-4 py-2 rounded-[8px] border border-[#DCDEDD] text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="button"
            :disabled="actionLoading || lockModal.reason.trim().length < 10"
            @click="submitLock"
            class="px-4 py-2 rounded-[8px] bg-red-600 hover:bg-red-700 text-white text-sm font-semibold disabled:opacity-50"
          >
            {{ actionLoading ? "Locking..." : "Confirm Lock" }}
          </button>
        </div>
      </div>
    </div>

    <!-- Unlock Modal -->
    <div
      v-if="unlockModal.open"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      @click.self="unlockModal.open = false"
    >
      <div class="bg-white rounded-[20px] max-w-md w-full p-6 space-y-4 shadow-xl">
        <div class="flex items-center justify-between">
          <h3 class="text-lg font-bold text-emerald-700 flex items-center gap-2">
            <Unlock class="w-5 h-5" /> Unlock Account
          </h3>
          <button type="button" @click="unlockModal.open = false" class="text-gray-400 hover:text-gray-600">
            <X class="w-5 h-5" />
          </button>
        </div>

        <p class="text-xs text-gray-600">
          Restore login access for <strong>{{ unlockModal.user?.name }}</strong> ({{ unlockModal.user?.email }}).
        </p>

        <div v-if="unlockModal.error" class="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
          {{ unlockModal.error }}
        </div>

        <div class="space-y-3 p-3.5 rounded-xl bg-gray-50 border border-gray-200">
          <label class="flex items-start gap-2.5 cursor-pointer">
            <input
              v-model="unlockModal.require_password_change"
              type="checkbox"
              class="mt-0.5 w-4 h-4 rounded border-gray-300 text-[#0C51D9] focus:ring-[#0C51D9]"
            />
            <span class="text-xs text-brand-dark">
              <strong>Require password change on next login</strong>
              <span class="block text-gray-500 mt-0.5">
                User will be restricted to Settings → Security until they update their password.
              </span>
            </span>
          </label>

          <label class="flex items-start gap-2.5 cursor-pointer">
            <input
              v-model="unlockModal.reset_mfa"
              type="checkbox"
              class="mt-0.5 w-4 h-4 rounded border-gray-300 text-[#0C51D9] focus:ring-[#0C51D9]"
            />
            <span class="text-xs text-brand-dark">
              <strong>Reset MFA</strong>
              <span class="block text-gray-500 mt-0.5">
                Clears authenticator secret and recovery codes. Enforced roles will re-enroll on login.
              </span>
            </span>
          </label>
        </div>

        <div>
          <label class="block text-xs font-semibold text-brand-dark mb-1">
            Notes (Optional)
          </label>
          <input
            v-model="unlockModal.reason"
            type="text"
            placeholder="Optional audit note..."
            class="w-full px-3.5 py-2 border border-[#DCDEDD] rounded-[12px] text-sm focus:border-[#0C51D9] focus:outline-none"
          />
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button
            type="button"
            @click="unlockModal.open = false"
            class="px-4 py-2 rounded-[8px] border border-[#DCDEDD] text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="button"
            :disabled="actionLoading"
            @click="submitUnlock"
            class="px-4 py-2 rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-50"
          >
            {{ actionLoading ? "Unlocking..." : "Confirm Unlock" }}
          </button>
        </div>
      </div>
    </div>

    <!-- Reset MFA Modal -->
    <div
      v-if="resetMfaModal.open"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      @click.self="resetMfaModal.open = false"
    >
      <div class="bg-white rounded-[20px] max-w-md w-full p-6 space-y-4 shadow-xl">
        <div class="flex items-center justify-between">
          <h3 class="text-lg font-bold text-brand-dark flex items-center gap-2">
            <KeyRound class="w-5 h-5 text-[#0C51D9]" /> Reset MFA
          </h3>
          <button type="button" @click="resetMfaModal.open = false" class="text-gray-400 hover:text-gray-600">
            <X class="w-5 h-5" />
          </button>
        </div>

        <p class="text-xs text-gray-600">
          Resetting MFA for <strong>{{ resetMfaModal.user?.name }}</strong> will remove their authenticator secret and recovery codes. If their role requires MFA, they will be prompted to enroll again on next login.
        </p>

        <div v-if="resetMfaModal.error" class="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
          {{ resetMfaModal.error }}
        </div>

        <div>
          <label class="block text-xs font-semibold text-brand-dark mb-1">
            Reason (Optional)
          </label>
          <input
            v-model="resetMfaModal.reason"
            type="text"
            placeholder="e.g., Lost phone / device replacement"
            class="w-full px-3.5 py-2 border border-[#DCDEDD] rounded-[12px] text-sm focus:border-[#0C51D9] focus:outline-none"
          />
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button
            type="button"
            @click="resetMfaModal.open = false"
            class="px-4 py-2 rounded-[8px] border border-[#DCDEDD] text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="button"
            :disabled="actionLoading"
            @click="submitResetMfa"
            class="px-4 py-2 rounded-[8px] bg-[#0C51D9] hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-50"
          >
            {{ actionLoading ? "Resetting..." : "Confirm Reset MFA" }}
          </button>
        </div>
      </div>
    </div>

    <!-- Reset Password Modal -->
    <div
      v-if="resetPasswordModal.open"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      @click.self="closeResetPasswordModal"
    >
      <div class="bg-white dark:bg-slate-900 rounded-[20px] border border-[#DCDEDD] dark:border-slate-700 max-w-md w-full p-6 space-y-4 shadow-xl">
        <div class="flex items-center justify-between">
          <h3 class="text-lg font-bold text-amber-800 dark:text-amber-300 flex items-center gap-2">
            <RotateCcw class="w-5 h-5" /> Reset Password
          </h3>
          <button type="button" @click="closeResetPasswordModal" class="text-gray-400 hover:text-gray-600 dark:hover:text-slate-200">
            <X class="w-5 h-5" />
          </button>
        </div>

        <template v-if="!resetPasswordModal.temporaryPassword">
          <p class="text-xs text-gray-600 dark:text-slate-300 leading-relaxed">
            Generate a one-time temporary password for <strong>{{ resetPasswordModal.user?.name }}</strong> ({{ resetPasswordModal.user?.email }}). All active sessions will be revoked and the user will be required to set a new password on next sign-in.
          </p>

          <div v-if="resetPasswordModal.error" class="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
            {{ resetPasswordModal.error }}
          </div>

          <div class="flex justify-end gap-2 pt-2">
            <button
              type="button"
              @click="closeResetPasswordModal"
              class="px-4 py-2 rounded-[8px] border border-[#DCDEDD] dark:border-slate-600 text-sm font-semibold text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              :disabled="actionLoading"
              @click="submitResetPassword"
              class="px-4 py-2 rounded-[8px] bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold disabled:opacity-50"
            >
              {{ actionLoading ? "Generating..." : "Generate Temporary Password" }}
            </button>
          </div>
        </template>

        <template v-else>
          <div class="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700 space-y-3">
            <p class="text-xs text-amber-900 dark:text-amber-200 font-medium">
              Share this temporary password securely with <strong>{{ resetPasswordModal.user?.name }}</strong>. It is displayed <strong>only once</strong> and cannot be retrieved again.
            </p>
            <div class="flex items-center gap-2">
              <code class="flex-1 bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 rounded-lg px-3.5 py-2.5 font-mono text-sm font-bold text-gray-900 dark:text-slate-100 select-all">
                {{ resetPasswordModal.temporaryPassword }}
              </code>
              <button
                type="button"
                @click="copyTempPassword"
                class="px-3 py-2.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-800 hover:bg-amber-100 dark:hover:bg-slate-700 text-amber-900 dark:text-amber-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check v-if="resetPasswordModal.copied" class="w-4 h-4 text-emerald-600" />
                <Copy v-else class="w-4 h-4" />
                <span>{{ resetPasswordModal.copied ? "Copied" : "Copy" }}</span>
              </button>
            </div>
          </div>

          <div class="flex justify-end pt-1">
            <button
              type="button"
              @click="closeResetPasswordModal"
              class="px-5 py-2 rounded-[8px] bg-[#0C51D9] hover:bg-blue-700 text-white text-sm font-semibold"
            >
              Done
            </button>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

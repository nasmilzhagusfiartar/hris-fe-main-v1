<script setup>
import {
  BellIcon,
  ChevronDownIcon,
  UserIcon,
  SettingsIcon,
  LogOutIcon,
  MenuIcon,
  CheckCheckIcon,
  InboxIcon,
} from "lucide-vue-next";
import { useAuthStore } from "@/stores/auth";
import { useNotificationStore } from "@/stores/notification";
import { storeToRefs } from "pinia";
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import { useRoute, useRouter, RouterLink } from "vue-router";
import { useI18n } from "vue-i18n";
import _ from "lodash";
import { getImageUrl, handleImageError } from "@/helpers/imageHelper";
import { can, canOneOf } from "@/helpers/permissionHelper";
import { getPageTitleOverride, getPageSubtitle } from "@/utils/pageMeta";
import { useClickOutside } from "@/composables/useClickOutside";
import { getTimeAgo } from "@/utils/dateUtils";
import { formatRoleLabel } from "@/plugins/i18n";
import ConfirmationModal from "@/components/common/ConfirmationModal.vue";
import ThemeToggle from "@/components/common/ThemeToggle.vue";
import toysCityLogo from "@/assets/images/toys-city-logo.png";

const { t, te } = useI18n();

const authStore = useAuthStore();
const { user } = storeToRefs(authStore);
const { logout } = authStore;

const notificationStore = useNotificationStore();
const {
  notifications,
  unreadCount,
  loading: loadingNotifications,
} = storeToRefs(notificationStore);

// Only one dropdown can be open at a time: 'notifications' | 'account' | null
const activeDropdown = ref(null);
const notificationDropdownRef = ref(null);
const accountDropdownRef = ref(null);

const emit = defineEmits(["toggle-sidebar"]);

const route = useRoute();
const router = useRouter();

const pageKey = computed(() => {
  const name = (route.name?.toString() || "admin.dashboard").replace(/\./g, "_");
  return te(`header.pages.${name}.title`) ? name : "admin_dashboard";
});

const pageTitle = computed(() => {
  // Touch user.value so computed re-evaluates on login/role switch
  void user.value?.permissions;
  const override = getPageTitleOverride(pageKey.value, can);
  return override || t(`header.pages.${pageKey.value}.title`);
});
const pageSubtitle = computed(() => {
  void user.value?.permissions;
  const override = getPageSubtitle(pageKey.value, can, canOneOf);
  return override || t(`header.pages.${pageKey.value}.subtitle`);
});

const formattedUserRoles = computed(() => {
  const roles = user.value?.roles || [];
  return roles
    .map((r) => formatRoleLabel(typeof r === "string" ? r : r?.name))
    .join(", ");
});

const userPositionLabel = computed(() => {
  const u = user.value;
  if (!u) return "";
  const empType = String(
    u.employment_type || u.employee_profile?.job_information?.employment_type || ""
  ).toLowerCase();
  const isVendor = Boolean(u.is_vendor) || empType === "vendor";
  if (isVendor) {
    const vendorName = String(
      u.vendor_name || u.employee_profile?.job_information?.vendor_name || ""
    ).trim();
    if (vendorName) return vendorName;
  }
  const jobTitle = String(
    u.job_title || u.employee_profile?.job_information?.job_title || ""
  ).trim();
  if (jobTitle) return jobTitle;
  return formattedUserRoles.value;
});

const canAccessSettings = computed(() => {
  const roles = (user.value?.roles || []).map((r) =>
    typeof r === "string" ? r.toLowerCase() : (r?.name || "").toLowerCase()
  );
  return (
    can("setting-menu") ||
    can("setting-view") ||
    roles.length > 0
  );
});

const closeAllDropdowns = () => {
  activeDropdown.value = null;
};

const toggleNotificationsDropdown = async () => {
  if (activeDropdown.value === "notifications") {
    activeDropdown.value = null;
  } else {
    activeDropdown.value = "notifications";
    await notificationStore.fetchNotifications({ row_per_page: 10, page: 1 });
  }
};

const toggleAccountDropdown = () => {
  activeDropdown.value =
    activeDropdown.value === "account" ? null : "account";
};

const goToSettings = () => {
  closeAllDropdowns();
  router.push({ name: "admin.settings" });
};

const handleNotificationClick = async (item) => {
  if (!item.is_read) {
    await notificationStore.markAsRead(item.id);
  }
  closeAllDropdowns();

  const targetRouteName = item.route_name || "admin.dashboard";
  const targetParams = item.route_params || undefined;

  try {
    await router.push({ name: targetRouteName, params: targetParams });
  } catch (err) {
    await router.push({ name: "admin.dashboard" });
  }
};

const handleMarkAllRead = async () => {
  await notificationStore.markAllAsRead();
};

const showLogoutModal = ref(false);

const handleLogout = () => {
  closeAllDropdowns();
  showLogoutModal.value = true;
};

const confirmLogout = async () => {
  showLogoutModal.value = false;
  notificationStore.reset();
  await logout();
};

// Outside clicks are handled by the Teleported backdrop (z-[49])

// Close dropdown on Escape key
const handleKeydown = (event) => {
  if (event.key === "Escape" && activeDropdown.value !== null) {
    closeAllDropdowns();
  }
};

// Close dropdown on route change
watch(
  () => route.fullPath,
  () => {
    closeAllDropdowns();
  }
);

onMounted(() => {
  document.addEventListener("keydown", handleKeydown);
  notificationStore.startPolling(60000);
});

onUnmounted(() => {
  document.removeEventListener("keydown", handleKeydown);
  notificationStore.stopPolling();
});
</script>

<template>
  <header
    class="page-header sticky top-0 z-30 bg-white border-b border-[#DCDEDD] px-3 sm:px-5 py-3 sm:py-4 shrink-0"
  >
    <div class="flex items-center justify-between gap-2 sm:gap-4">
      <div class="flex items-center gap-2.5 sm:gap-4 min-w-0 flex-1">
        <button
          type="button"
          class="lg:hidden w-10 h-10 shrink-0 rounded-full border border-[#DCDEDD] flex items-center justify-center hover:border-[#0C51D9] hover:border-2 transition-all duration-200"
          @click="emit('toggle-sidebar')"
          aria-label="Toggle sidebar"
        >
          <MenuIcon class="w-5 h-5 text-gray-600" />
        </button>
        <RouterLink
          :to="{ name: 'admin.dashboard' }"
          class="lg:hidden flex items-center gap-2 shrink-0"
          aria-label="TC HRIS"
        >
          <img
            :src="toysCityLogo"
            alt="PT Toys City"
            class="w-8 h-8 rounded-md object-contain shrink-0"
          />
          <span class="text-brand-dark text-sm font-bold tracking-tight hidden xs:inline sm:inline">TC HRIS</span>
        </RouterLink>
        <div class="min-w-0 flex-1">
          <h2 class="text-brand-dark text-base sm:text-2xl font-extrabold truncate">
            {{ pageTitle }}
          </h2>
          <p class="hidden sm:block text-brand-light text-sm font-normal mt-1 truncate">
            {{ pageSubtitle }}
          </p>
        </div>
      </div>

      <div class="flex items-center gap-2 sm:gap-4 shrink-0">
        <!-- Action Buttons: Theme, Notifications & Settings -->
        <div class="flex items-center gap-2 sm:gap-3">
          <ThemeToggle />
          <!-- Notification Bell -->
          <div ref="notificationDropdownRef" class="relative">
            <button
              type="button"
              @click="toggleNotificationsDropdown"
              :aria-expanded="activeDropdown === 'notifications'"
              aria-haspopup="true"
              :aria-label="t('header.notifications')"
              class="relative w-10 h-10 rounded-full border border-[#DCDEDD] flex items-center justify-center hover:border-[#0C51D9] hover:border-2 transition-all duration-200 cursor-pointer"
              :class="{
                'border-[#0C51D9] border-2 bg-blue-50/40':
                  activeDropdown === 'notifications',
              }"
            >
              <BellIcon class="w-5 h-5 text-gray-600" />
              <span
                v-if="unreadCount > 0"
                class="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center shadow-xs"
              >
                {{ unreadCount > 99 ? "99+" : unreadCount }}
              </span>
            </button>
          </div>

          <!-- Settings Button -->
          <button
            v-if="canAccessSettings"
            type="button"
            @click="goToSettings"
            aria-label="Settings"
            title="Settings"
            class="w-10 h-10 rounded-full border border-[#DCDEDD] flex items-center justify-center hover:border-[#0C51D9] hover:border-2 transition-all duration-200 cursor-pointer"
            :class="{
              'border-[#0C51D9] border-2 bg-blue-50/40':
                route.name === 'admin.settings',
            }"
          >
            <SettingsIcon class="w-5 h-5 text-gray-600" />
          </button>
        </div>

        <!-- Divider -->
        <div class="hidden sm:block w-px h-8 bg-[#DCDEDD] mx-2"></div>

        <!-- User Account Profile Trigger -->
        <div ref="accountDropdownRef" class="relative">
          <button
            type="button"
            class="flex items-center gap-2 sm:gap-3 min-h-[40px] cursor-pointer focus:outline-none"
            @click="toggleAccountDropdown"
            :aria-expanded="activeDropdown === 'account'"
            aria-haspopup="true"
            aria-label="User Account Menu"
          >
            <img
              :src="getImageUrl(user?.profile_photo, user?.name)"
              :alt="user?.name || 'User Avatar'"
              class="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-cover shrink-0"
              @error="(e) => handleImageError(e, user?.name)"
            />
            <div class="hidden md:block text-left max-w-[160px]">
              <p class="text-brand-dark text-sm sm:text-base font-semibold truncate">
                {{ user?.name }}
              </p>
              <p
                class="text-brand-dark text-xs sm:text-sm font-normal leading-5 text-gray-500 truncate"
                :title="userPositionLabel"
              >
                {{ userPositionLabel }}
              </p>
            </div>
            <ChevronDownIcon
              class="w-4 h-4 text-gray-400 hidden sm:block transition-transform duration-200"
              :class="{ 'rotate-180': activeDropdown === 'account' }"
            />
          </button>
        </div>
      </div>
    </div>
  </header>

  <!-- Teleported Dropdowns (z-50 above topbar z-30 and sidebar z-40, below modals z-60) -->
  <Teleport to="body">
    <div
      v-if="activeDropdown !== null"
      class="fixed inset-0 z-[49] bg-black/30 sm:bg-transparent"
      @click="closeAllDropdowns"
      aria-hidden="true"
    ></div>

    <!-- Notifications Dropdown Panel -->
    <div
      v-if="activeDropdown === 'notifications'"
      class="fixed left-3 right-3 sm:left-auto sm:right-5 top-[68px] sm:top-[76px] sm:w-96 bg-white border border-[#DCDEDD] rounded-[16px] shadow-2xl z-50 overflow-hidden"
      role="menu"
    >
      <div
        class="px-4 py-3 border-b border-[#DCDEDD] flex items-center justify-between bg-gray-50/80"
      >
        <div class="flex items-center gap-2">
          <h3 class="text-sm font-bold text-gray-900">{{ t("header.notifications") }}</h3>
          <span
            v-if="unreadCount > 0"
            class="px-2 py-0.5 text-[11px] font-bold rounded-full bg-blue-100 text-[#0C51D9]"
          >
            {{ t("header.newCount", { count: unreadCount }) }}
          </span>
        </div>
        <button
          v-if="unreadCount > 0"
          type="button"
          @click="handleMarkAllRead"
          class="inline-flex items-center gap-1 min-h-[36px] px-2 text-xs font-semibold text-[#0C51D9] hover:text-blue-800 transition-colors cursor-pointer"
        >
          <CheckCheckIcon class="w-3.5 h-3.5" />
          <span>{{ t("header.markAllRead") }}</span>
        </button>
      </div>

      <div class="max-h-[65vh] sm:max-h-80 overflow-y-auto divide-y divide-gray-100">
        <div
          v-if="loadingNotifications"
          class="py-8 px-4 text-center text-xs text-gray-500"
        >
          {{ t("header.loadingNotifications") }}
        </div>

        <div
          v-else-if="notifications.length === 0"
          class="py-10 px-4 text-center"
        >
          <InboxIcon class="w-9 h-9 text-gray-300 mx-auto mb-2" />
          <p class="text-sm font-semibold text-gray-700">
            {{ t("header.noNotifications") }}
          </p>
          <p class="text-xs text-gray-400 mt-0.5">
            {{ t("header.noNotificationsSub") }}
          </p>
        </div>

        <button
          v-else
          v-for="item in notifications"
          :key="item.id"
          type="button"
          @click="handleNotificationClick(item)"
          class="w-full min-h-[48px] text-left px-4 py-3 hover:bg-blue-50/40 transition-colors flex items-start gap-3 cursor-pointer"
          :class="{ 'bg-blue-50/20': !item.is_read }"
        >
          <span
            class="mt-1.5 w-2 h-2 rounded-full shrink-0"
            :class="item.is_read ? 'bg-gray-300' : 'bg-[#0C51D9]'"
          ></span>
          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-2">
              <p
                class="text-xs font-bold truncate"
                :class="item.is_read ? 'text-gray-700' : 'text-gray-900'"
              >
                {{ item.title }}
              </p>
              <span class="text-[11px] text-gray-400 shrink-0">
                {{ item.time_ago || getTimeAgo(item.created_at) }}
              </span>
            </div>
            <p class="text-xs text-gray-600 mt-0.5 line-clamp-2">
              {{ item.message }}
            </p>
          </div>
        </button>
      </div>
    </div>

    <!-- Account Dropdown Panel -->
    <div
      v-if="activeDropdown === 'account'"
      class="fixed left-3 right-3 sm:left-auto sm:right-5 top-[68px] sm:top-[76px] sm:w-64 bg-white border border-[#DCDEDD] rounded-[16px] shadow-2xl py-2 z-50 overflow-hidden"
      role="menu"
    >
      <div class="px-4 py-3 border-b border-[#DCDEDD] flex items-center gap-3">
        <img
          :src="getImageUrl(user?.profile_photo, user?.name)"
          :alt="user?.name || 'User Avatar'"
          class="w-11 h-11 rounded-full object-cover shrink-0 border border-gray-200"
          @error="(e) => handleImageError(e, user?.name)"
        />
        <div class="min-w-0 flex-1">
          <p class="text-sm font-bold text-gray-900 truncate">
            {{ user?.name }}
          </p>
          <p class="text-xs text-gray-600 truncate">{{ user?.email }}</p>
          <p
            class="text-xs text-[#0C51D9] mt-0.5 font-semibold truncate"
            :title="userPositionLabel"
          >
            {{ userPositionLabel }}
          </p>
        </div>
      </div>

      <div class="py-1">
        <RouterLink
          :to="{ name: 'employee.profile' }"
          class="flex items-center gap-3 px-4 min-h-[44px] text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
          @click="closeAllDropdowns"
        >
          <UserIcon class="w-4 h-4 shrink-0" />
          <span>My Profile</span>
        </RouterLink>
        <RouterLink
          v-if="canAccessSettings"
          :to="{ name: 'admin.settings' }"
          class="flex items-center gap-3 px-4 min-h-[44px] text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
          @click="closeAllDropdowns"
        >
          <SettingsIcon class="w-4 h-4 shrink-0" />
          <span>{{ t("header.systemSettings") }}</span>
        </RouterLink>
      </div>

      <div class="border-t border-[#DCDEDD] py-1">
        <button
          type="button"
          @click="handleLogout"
          class="w-full flex items-center gap-3 px-4 min-h-[44px] text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors cursor-pointer text-left"
        >
          <LogOutIcon class="w-4 h-4 shrink-0" />
          <span>{{ t("header.logout") }}</span>
        </button>
      </div>
    </div>
  </Teleport>

  <ConfirmationModal
    :show="showLogoutModal"
    :title="t('header.logout')"
    :message="t('header.confirmLogout')"
    :confirmText="t('header.logout')"
    cancelText="Cancel"
    type="warning"
    @confirm="confirmLogout"
    @cancel="showLogoutModal = false"
  />
</template>

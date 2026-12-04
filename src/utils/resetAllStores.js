import { useAttendanceStore } from "@/stores/attendance";
import { useCtiStore } from "@/stores/cti";
import { useDashboardStore } from "@/stores/dashboard";
import { useDepartmentStore } from "@/stores/department";
import { useEmployeeStore } from "@/stores/employee";
import { useLeaveRequestStore } from "@/stores/leaveRequest";
import { useNotificationStore } from "@/stores/notification";
import { useOptionStore } from "@/stores/option";
import { usePayrollStore } from "@/stores/payroll";
import { useProfileChangeRequestStore } from "@/stores/profileChangeRequest";
import { useProjectStore } from "@/stores/project";
import { useRbacStore } from "@/stores/rbac";
import { useReportStore } from "@/stores/report";
import { useSettingsStore } from "@/stores/settings";
import { useStoreStore } from "@/stores/store";
import { useTaskStore } from "@/stores/task";
import { useTeamStore } from "@/stores/team";

const PRESERVED_LOCAL_STORAGE_KEYS = new Set(["hip_theme", "hip_locale"]);

/**
 * Reset all non-auth Pinia stores and clear user-scoped browser storage
 * so logging out / switching accounts can NEVER leak previous account data.
 */
export function resetAllUserStores() {
  const storeFactories = [
    useAttendanceStore,
    useCtiStore,
    useDashboardStore,
    useDepartmentStore,
    useEmployeeStore,
    useLeaveRequestStore,
    useNotificationStore,
    useOptionStore,
    usePayrollStore,
    useProfileChangeRequestStore,
    useProjectStore,
    useRbacStore,
    useReportStore,
    useSettingsStore,
    useStoreStore,
    useTaskStore,
    useTeamStore,
  ];

  for (const factory of storeFactories) {
    try {
      const store = factory();
      if (store && typeof store.$reset === "function") {
        store.$reset();
      }
    } catch {
      // Ignore if store is not yet initialized or uses setup syntax
    }
  }

  try {
    sessionStorage.clear();
  } catch {
    // Ignore restricted storage
  }

  try {
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && !PRESERVED_LOCAL_STORAGE_KEYS.has(key)) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore restricted storage
  }
}

import {
  ClockIcon,
  CalendarPlusIcon,
} from "lucide-vue-next";

/**
 * Single source of truth for Dashboard Quick Actions (Employee core shortcuts only).
 */
export const quickActionsConfig = [
  {
    key: "self-clock-in-out",
    label: "Clock In/Clock Out",
    ariaLabel: "Record your daily clock in or clock out",
    icon: ClockIcon,
    route: { name: "employee.attendance.clock" },
    permission: "quick-action.self.clock-in-out",
    primary: true,
  },
  {
    key: "self-leave-create",
    label: "Request Leave",
    ariaLabel: "Submit a new leave request",
    icon: CalendarPlusIcon,
    route: {
      name: "employee.attendance.my-attendances",
      query: { action: "request-leave" },
    },
    permission: "quick-action.self.leave-create",
    badgeKey: "my_pending_leaves",
    badgeColor: "bg-amber-500 text-white",
  },
];

export default quickActionsConfig;

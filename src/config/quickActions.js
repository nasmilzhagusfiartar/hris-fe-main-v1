import {
  UserPlusIcon,
  UsersIcon,
  BanknoteIcon,
  FolderPlusIcon,
  FolderIcon,
  CalendarCheckIcon,
  ShieldAlertIcon,
  GlobeIcon,
  LockIcon,
  FileBarChart2Icon,
  ClockIcon,
  CalendarPlusIcon,
  ReceiptIcon,
  UserCogIcon,
  FileSpreadsheetIcon,
  ShieldCheckIcon,
  UserXIcon,
} from "lucide-vue-next";

/**
 * Single source of truth for Dashboard Quick Actions.
 * Filtered purely by user permissions from authStore (no hardcoded role checks).
 */
export const quickActionsConfig = [
  // =========================================================================
  // 1. ADMIN SHORTCUTS (quick-action.admin.all)
  // =========================================================================
  {
    key: "admin-add-employee",
    label: "Add Employee",
    ariaLabel: "Add a new employee",
    icon: UserPlusIcon,
    route: { name: "admin.employees.create" },
    permission: "quick-action.admin.all",
    primary: true,
  },
  {
    key: "admin-create-team",
    label: "Create Team",
    ariaLabel: "Create a new team",
    icon: UsersIcon,
    route: { name: "admin.team.create" },
    permission: "quick-action.admin.all",
  },
  {
    key: "admin-create-project",
    label: "Create Project",
    ariaLabel: "Create a new project",
    icon: FolderPlusIcon,
    route: { name: "admin.projects.create" },
    permission: "quick-action.admin.all",
  },
  {
    key: "admin-process-payroll",
    label: "Create Payroll",
    ariaLabel: "Process and create monthly payroll",
    icon: BanknoteIcon,
    route: { name: "admin.payroll.create" },
    permission: "quick-action.admin.all",
    badgeKey: "pending_payrolls",
    badgeColor: "bg-amber-500 text-white",
  },
  {
    key: "admin-review-leave",
    label: "Leave & Attendance",
    ariaLabel: "Manage attendance and leave approvals",
    icon: CalendarCheckIcon,
    route: { name: "admin.attendances" },
    permission: "quick-action.admin.all",
    badgeKey: "pending_leave_requests",
    badgeColor: "bg-blue-600 text-white",
  },
  {
    key: "admin-reports",
    label: "Company Reports",
    ariaLabel: "View company analytics reports",
    icon: FileBarChart2Icon,
    route: { name: "admin.reports" },
    permission: "quick-action.admin.all",
  },
  {
    key: "admin-brand-protection",
    label: "Brand Protection",
    ariaLabel: "Open Brand Protection page",
    icon: GlobeIcon,
    route: { name: "admin.cti.brand-protection", query: { tab: "typosquatting" } },
    permission: "quick-action.admin.all",
    badgeKey: "brand_threats_count",
    badgeColor: "bg-red-600 text-white",
  },
  {
    key: "admin-audit-user",
    label: "Audit User",
    ariaLabel: "Open Audit User page",
    icon: ShieldCheckIcon,
    route: { name: "admin.cti.audit-user" },
    permission: "quick-action.admin.all",
  },

  // =========================================================================
  // 2. MANAGER SHORTCUTS (6 items)
  // =========================================================================
  {
    key: "manager-team-view",
    label: "View My Team",
    ariaLabel: "View my team list",
    icon: UsersIcon,
    route: { name: "admin.teams" },
    permission: "quick-action.manager.team-view",
    primary: true,
  },
  {
    key: "manager-leave-approval",
    label: "Team Leave Approval",
    ariaLabel: "Approve team member leave requests",
    icon: CalendarCheckIcon,
    route: { name: "admin.attendances", query: { section: "leave-requests" } },
    permission: "quick-action.manager.leave-approval",
    badgeKey: "pending_leave_requests",
    badgeColor: "bg-blue-600 text-white",
  },
  {
    key: "manager-project-view",
    label: "View Projects",
    ariaLabel: "View team projects list",
    icon: FolderIcon,
    route: { name: "admin.projects" },
    permission: "quick-action.manager.project-view",
  },
  {
    key: "manager-attendance-team",
    label: "Team Attendance",
    ariaLabel: "Monitor team member attendance",
    icon: ClockIcon,
    route: { name: "admin.attendances" },
    permission: "quick-action.manager.attendance-team",
  },
  {
    key: "manager-report-team",
    label: "Team Reports",
    ariaLabel: "View team performance and attendance reports",
    icon: FileBarChart2Icon,
    route: { name: "admin.reports" },
    permission: "quick-action.manager.report-team",
  },

  // =========================================================================
  // 3. HR SHORTCUTS (6 items: 5 HR + Check My Email)
  // =========================================================================
  {
    key: "hr-employee-create",
    label: "Add Employee",
    ariaLabel: "Add new employee record",
    icon: UserPlusIcon,
    route: { name: "admin.employees.create" },
    permission: "quick-action.hr.employee-create",
    primary: true,
  },
  {
    key: "hr-employee-list",
    label: "Employee List",
    ariaLabel: "View all employees",
    icon: UsersIcon,
    route: { name: "admin.employees" },
    permission: "quick-action.hr.employee-list",
  },
  {
    key: "hr-leave-approval",
    label: "Leave Approval",
    ariaLabel: "Approve employee leave requests",
    icon: CalendarCheckIcon,
    route: { name: "admin.attendances", query: { section: "leave-requests" } },
    permission: "quick-action.hr.leave-approval",
    badgeKey: "pending_leave_requests",
    badgeColor: "bg-blue-600 text-white",
  },
  {
    key: "hr-report-view",
    label: "Reports",
    ariaLabel: "View HRIS reports",
    icon: FileBarChart2Icon,
    route: { name: "admin.reports" },
    permission: "quick-action.hr.report-view",
  },

  // =========================================================================
  // 4. FINANCE SHORTCUTS (6 items: 4 Payroll + Clock In/Out + Check My Email)
  // =========================================================================
  {
    key: "finance-payroll-create",
    label: "Create Payroll",
    ariaLabel: "Generate new payroll period",
    icon: BanknoteIcon,
    route: { name: "admin.payroll.create" },
    permission: "quick-action.finance.payroll-create",
    badgeKey: "pending_payrolls",
    badgeColor: "bg-amber-500 text-white",
    primary: true,
  },
  {
    key: "finance-payroll-list",
    label: "Payroll List",
    ariaLabel: "View payroll periods list",
    icon: ReceiptIcon,
    route: { name: "admin.payroll.dashboard" },
    permission: "quick-action.finance.payroll-list",
  },
  {
    key: "finance-payroll-export",
    label: "Export Payroll",
    ariaLabel: "Export payroll report data",
    icon: FileSpreadsheetIcon,
    route: { name: "admin.reports", query: { tab: "payroll" } },
    permission: "quick-action.finance.payroll-export",
  },
  {
    key: "finance-payroll-report",
    label: "Payroll Reports",
    ariaLabel: "View payroll analytics reports",
    icon: FileBarChart2Icon,
    route: { name: "admin.reports", query: { tab: "payroll" } },
    permission: "quick-action.finance.payroll-report",
  },

  // =========================================================================
  // 5. EMPLOYEE / SELF-SERVICE SHORTCUTS
  // =========================================================================
  {
    key: "self-clock-in-out",
    label: "Clock In/Clock Out",
    ariaLabel: "Record your daily clock in or clock out",
    icon: ClockIcon,
    route: { name: "employee.attendance.clock" },
    permission: "quick-action.self.clock-in-out",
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
  {
    key: "self-attendance-history",
    label: "Attendance History",
    ariaLabel: "View my attendance history",
    icon: CalendarCheckIcon,
    route: { name: "employee.attendance.my-attendances" },
    permission: "quick-action.self.attendance-history",
  },
  {
    key: "self-payslips",
    label: "My Payslips",
    ariaLabel: "View my payslips",
    icon: ReceiptIcon,
    route: { name: "employee.payslips" },
    permission: "quick-action.self.payslips",
  },
  {
    key: "self-profile",
    label: "My Profile",
    ariaLabel: "View and manage my profile",
    icon: UserCogIcon,
    route: { name: "employee.profile" },
    permission: "quick-action.self.profile",
  },
  {
    key: "self-check-own-email",
    label: "Check My Email",
    ariaLabel: "Check data breach status for my email",
    icon: ShieldAlertIcon,
    route: { name: "admin.cti.brand-protection", query: { tab: "email" } },
    permission: "quick-action.self.check-own-email",
  },

  // =========================================================================
  // 6. SECURITY SHORTCUTS (6 items)
  // =========================================================================
  {
    key: "security-brand-scan",
    label: "Scan Brand Protection",
    ariaLabel: "Open Brand Protection typosquatting scanner",
    icon: GlobeIcon,
    route: { name: "admin.cti.brand-protection", query: { tab: "typosquatting" } },
    permission: "quick-action.security.brand-scan",
    badgeKey: "brand_threats_count",
    badgeColor: "bg-red-600 text-white",
    primary: true,
  },
  {
    key: "security-suspicious-domain",
    label: "Suspicious Domains",
    ariaLabel: "Monitor suspicious domains and subdomains",
    icon: GlobeIcon,
    route: { name: "admin.cti.brand-protection", query: { tab: "domain" } },
    permission: "quick-action.security.suspicious-domain",
  },
  {
    key: "security-ssl-monitor",
    label: "SSL Monitor",
    ariaLabel: "Monitor domain SSL certificate expiration",
    icon: LockIcon,
    route: { name: "admin.cti.brand-protection", query: { tab: "ssl" } },
    permission: "quick-action.security.ssl-monitor",
    badgeKey: "expiring_ssl_count",
    badgeColor: "bg-amber-500 text-white",
  },
  {
    key: "security-breach-check-all",
    label: "Check All Employee Emails",
    ariaLabel: "Check data breaches for all employee emails",
    icon: ShieldAlertIcon,
    route: { name: "admin.cti.brand-protection", query: { tab: "email" } },
    permission: "quick-action.security.breach-check-all",
    badgeKey: "breached_emails_count",
    badgeColor: "bg-red-600 text-white",
  },
  {
    key: "security-audit-user",
    label: "Audit User",
    ariaLabel: "View user activity and session logs",
    icon: ShieldCheckIcon,
    route: { name: "admin.cti.audit-user" },
    permission: "quick-action.security.audit-user",
  },
  {
    key: "security-failed-logins",
    label: "Failed Logins (24h)",
    ariaLabel: "Monitor failed login attempts in the last 24 hours",
    icon: UserXIcon,
    route: {
      name: "admin.cti.audit-user",
      query: { activity_type: "failed_login" },
    },
    permission: "quick-action.security.failed-logins",
    badgeKey: "failed_logins_24h_count",
    badgeColor: "bg-rose-600 text-white",
  },
];

export default quickActionsConfig;

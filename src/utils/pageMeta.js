/**
 * Centralized permission-based page titles, subtitles, and quick action descriptions.
 * Ensures no role ever sees descriptions of features it cannot access.
 */

import { can as defaultCan, canOneOf as defaultCanOneOf } from "@/helpers/permissionHelper";
import { FEATURES } from "@/config/features";

/**
 * Resolve permission-aware title override (returns null to keep default i18n title).
 */
export function getPageTitleOverride(pageKey, can = defaultCan) {
  if (pageKey === "admin_cti_email-breach" || pageKey === "admin_cti_brand-protection") {
    return FEATURES.brandProtection && can("cti.brand-protection.view")
      ? "Brand Protection"
      : "Email Breach";
  }
  return null;
}

/**
 * Resolve permission-aware page subtitle.
 * Returns null if no permission-based override applies (caller falls back to i18n default).
 */
export function getPageSubtitle(pageKey, can = defaultCan, canOneOf = defaultCanOneOf) {
  const hasBrandProtection = FEATURES.brandProtection && can("cti.brand-protection.view");
  const canManageEmployees = canOneOf(["employee-create", "employee-edit"]);
  const canManageProjects = canOneOf(["project-create", "project-edit"]);
  const canManageTeams = canOneOf(["team-create", "team-edit"]);
  const canManageStores = canOneOf(["store-create", "store-edit"]);
  const canApproveLeave = can("leave-request-approve");
  const canManagePayroll = canOneOf(["payroll-create", "payroll-process", "payroll-edit"]);
  const canReviewProfileChanges = can("profile-change-review");
  const canViewPayrollReports = can("payroll-report-view");
  const canEditSettings = can("setting-edit");

  switch (pageKey) {
    case "admin_dashboard":
      if (hasBrandProtection && canManageEmployees && canManagePayroll) {
        return "Monitor organization performance, operations, and key metrics";
      }
      if (hasBrandProtection) {
        return "Monitor brand protection, email breaches, and security audit logs";
      }
      if (canManagePayroll && !canManageEmployees) {
        return "Monitor payroll runs, disbursements, and financial reports";
      }
      if (canReviewProfileChanges || canManageStores) {
        return "Monitor workforce attendance, employee onboarding, and leave requests";
      }
      if (canApproveLeave) {
        return "Monitor your team attendance, leave approvals, and store operations";
      }
      return "Track your daily attendance, leave requests, and personal tasks";

    case "admin_cti_email-breach":
    case "admin_cti_brand-protection":
      return hasBrandProtection
        ? "Monitor domains, SSL, DNS, and Email Breach"
        : "Check whether your email appears in known data breaches";

    case "admin_cti_audit-user":
      return "Monitor user sessions and security activity";

    case "admin_projects":
      return canManageProjects
        ? "Manage store events and projects"
        : "View store events and projects assigned to you";

    case "admin_projects_detail":
      return canManageProjects
        ? "Manage project details and assigned tasks"
        : "View project details and assigned tasks";

    case "admin_teams":
      return canManageTeams
        ? "Manage teams and organization units"
        : "View teams and organization units";

    case "employee_team":
      return "View your team members and collaboration details";

    case "admin_employees":
      if (canManageEmployees) {
        return "Manage employee records";
      }
      if (canApproveLeave) {
        return "View employees at your store";
      }
      return "View employee directory and profiles";

    case "admin_attendances":
      return canApproveLeave
        ? "Review daily attendance records and monitor team presence"
        : "View daily attendance records";

    case "admin_approvals":
      return "Review and approve pending employee requests";

    case "admin_leave-requests":
      return canApproveLeave
        ? "Review and approve employee leave requests"
        : "View employee leave requests";

    case "employee_attendance_my-attendances":
      return can("leave-request-create")
        ? "Track your attendance records and leave requests"
        : "Track your attendance records";

    case "employee_attendance_clock":
      return "Record your daily clock-in and clock-out";

    case "admin_payroll_dashboard":
      return canManagePayroll
        ? "Manage payroll runs and salary disbursements"
        : "View payroll summaries and history";

    case "employee_payslips":
      return "View and download your monthly payslips";

    case "admin_locations":
      if (!FEATURES.teams) {
        return canManageStores
          ? "Manage Head Office and retail store locations"
          : "View your assigned location and active staff";
      }
      return canManageStores
        ? "Manage Head Office, retail stores, and teams"
        : "View your assigned location, teams, and active staff";

    case "admin_stores":
      if (!FEATURES.teams) {
        return canManageStores
          ? "Manage Head Office and retail store locations"
          : "View your assigned store location and active staff";
      }
      return canManageStores
        ? "Manage Head Office and retail store locations"
        : "View your assigned store location and teams";

    case "admin_locations_detail":
      if (!FEATURES.teams) {
        return "Location information, store head, and active staff";
      }
      return canManageStores
        ? "Manage location teams, store head, and active staff"
        : "View location teams, store head, and active staff summary";

    case "admin_reports":
      if (canManagePayroll && canManageEmployees) {
        return "Analyze company attendance, payroll, and employee metrics";
      }
      if (canManagePayroll) {
        return "Analyze payroll disbursements and financial summaries";
      }
      if (canReviewProfileChanges || (canManageEmployees && canViewPayrollReports)) {
        return "Analyze workforce attendance, employee, and payroll summary metrics";
      }
      if (canApproveLeave || can("attendance-list")) {
        return "Analyze your team attendance and operational metrics";
      }
      return "View operational reports and summaries";

    case "admin_settings":
      return canEditSettings
        ? "Manage system and account preferences"
        : "Manage your personal display and account preferences";

    case "employee_profile":
      return "View your profile and request biodata updates";

    default:
      return null;
  }
}

/**
 * Permission-based subtitle for the Dashboard Quick Actions card.
 */
export function getQuickActionsSubtitle(can = defaultCan, canOneOf = defaultCanOneOf) {
  const hasBrandProtection = can("cti.brand-protection.view");
  const canManageEmployees = canOneOf(["employee-create", "employee-edit"]);
  const canManagePayroll = canOneOf(["payroll-create", "payroll-process", "payroll-edit"]);
  const canReviewProfileChanges = can("profile-change-review");
  const canManageStores = canOneOf(["store-create", "store-edit"]);
  const canApproveLeave = can("leave-request-approve");

  if (hasBrandProtection && canManageEmployees) {
    return "Administrative shortcuts across HRIS and security modules";
  }
  if (hasBrandProtection) {
    return "Security monitoring, threat intelligence, and audit shortcuts";
  }
  if (canManagePayroll && !canManageEmployees) {
    return "Payroll processing and financial reporting shortcuts";
  }
  if (canReviewProfileChanges || canManageStores) {
    return "Employee management, attendance, and HR workflow shortcuts";
  }
  if (canApproveLeave) {
    return "Team attendance, leave approvals, and store operations shortcuts";
  }
  return "Your daily personal workspace shortcuts";
}

import { createI18n } from "vue-i18n";
import en from "@/locales/en.json";

export const i18n = createI18n({
  legacy: false,
  globalInjection: true,
  locale: "en",
  fallbackLocale: "en",
  missingWarn: import.meta.env.DEV,
  fallbackWarn: import.meta.env.DEV,
  messages: {
    en,
  },
});

export function getLocale() {
  return "en";
}

export function updateDocumentTitle(routeName) {
  if (typeof document === "undefined") return;
  const key = (routeName || "").toString().replace(/\./g, "_");
  if (key && i18n.global.te(`header.pages.${key}.title`)) {
    document.title = `${i18n.global.t(`header.pages.${key}.title`)} — HIP HRIS`;
  } else if (routeName === "login") {
    document.title = `${i18n.global.t("auth.signIn")} — HIP HRIS`;
  } else {
    document.title = "HIP HRIS";
  }
}

export function getIntlLocale() {
  return "en-US";
}

export function formatRoleLabel(role) {
  if (!role) return "-";
  const key = String(role).toLowerCase().trim();
  const path = `roles.${key}`;
  if (i18n.global.te(path)) {
    return i18n.global.t(path);
  }
  return formatEnumLabel(role);
}

export function formatEnumLabel(val) {
  if (!val || typeof val !== "string") return "";
  const key = val.toLowerCase().trim();
  const enumPath = `enums.${key}`;
  if (i18n.global.te(enumPath)) {
    return i18n.global.t(enumPath);
  }
  const rolePath = `roles.${key}`;
  if (i18n.global.te(rolePath)) {
    return i18n.global.t(rolePath);
  }
  return val
    .split(/[_-\s]+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

if (typeof document !== "undefined") {
  document.documentElement.lang = "en";
}

export default i18n;

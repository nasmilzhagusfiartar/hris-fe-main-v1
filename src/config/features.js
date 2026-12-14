export const FEATURES = {
  brandProtection: import.meta.env.VITE_FEATURE_BRAND_PROTECTION === "true",
  globalSearch: import.meta.env.VITE_FEATURE_GLOBAL_SEARCH === "true",
  departmentsCrud: import.meta.env.VITE_FEATURE_DEPARTMENTS_CRUD === "true",
  teams: import.meta.env.VITE_FEATURE_TEAMS === "true",
  projectTasks: import.meta.env.VITE_FEATURE_PROJECT_TASKS === "true",
};

export default FEATURES;

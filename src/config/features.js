export const FEATURES = {
  brandProtection: import.meta.env.VITE_FEATURE_BRAND_PROTECTION === "true",
  globalSearch: import.meta.env.VITE_FEATURE_GLOBAL_SEARCH === "true",
};

export default FEATURES;

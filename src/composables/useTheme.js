import { ref, computed } from "vue";

const STORAGE_KEY = "hip_theme";
const ALLOWED_THEMES = ["light", "dark", "system"];

const theme = ref("system");
const systemPrefersDark = ref(false);
let initialized = false;

const readStoredTheme = () => {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val && ALLOWED_THEMES.includes(val)) {
      return val;
    }
  } catch {
    // Ignore storage errors (private browsing / restricted storage)
  }
  return "system";
};

const writeStoredTheme = (val) => {
  try {
    localStorage.setItem(STORAGE_KEY, val);
  } catch {
    // Ignore storage errors
  }
};

const applyThemeClass = () => {
  if (typeof document === "undefined") return;
  const shouldBeDark =
    theme.value === "dark" ||
    (theme.value === "system" && systemPrefersDark.value);

  const root = document.documentElement;
  if (shouldBeDark) {
    root.classList.add("dark");
    root.style.colorScheme = "dark";
  } else {
    root.classList.remove("dark");
    root.style.colorScheme = "light";
  }
};

export function initTheme() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  const mq = window.matchMedia
    ? window.matchMedia("(prefers-color-scheme: dark)")
    : null;
  systemPrefersDark.value = Boolean(mq?.matches);
  theme.value = readStoredTheme();
  applyThemeClass();

  if (mq) {
    const onChange = (e) => {
      systemPrefersDark.value = Boolean(e.matches);
      if (theme.value === "system") {
        applyThemeClass();
      }
    };
    if (mq.addEventListener) {
      mq.addEventListener("change", onChange);
    } else if (mq.addListener) {
      mq.addListener(onChange);
    }
  }
}

export function useTheme() {
  initTheme();

  const resolvedTheme = computed(() =>
    theme.value === "dark" ||
    (theme.value === "system" && systemPrefersDark.value)
      ? "dark"
      : "light"
  );

  const isDark = computed(() => resolvedTheme.value === "dark");

  const setTheme = (next) => {
    if (!ALLOWED_THEMES.includes(next)) return;
    theme.value = next;
    writeStoredTheme(next);
    applyThemeClass();
  };

  return {
    theme,
    resolvedTheme,
    isDark,
    setTheme,
  };
}

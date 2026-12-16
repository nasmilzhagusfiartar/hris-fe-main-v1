import { useToastStore } from "@/stores/toast";

export function useToast() {
  const store = useToastStore();

  return {
    toasts: store.toasts,
    show: (opts) => store.addToast(opts),
    success: (message, title = null) => store.success(message, title),
    error: (message, title = null) => store.error(message, title),
    warning: (message, title = null) => store.warning(message, title),
    info: (message, title = null) => store.info(message, title),
    remove: (id) => store.removeToast(id),
    clearAll: () => store.clearAll(),
  };
}

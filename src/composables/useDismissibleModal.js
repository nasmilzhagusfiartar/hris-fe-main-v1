import { watch, onMounted, onUnmounted } from "vue";
import { onBeforeRouteLeave } from "vue-router";

/**
 * Ensures any modal / overlay / dropdown is dismissible via:
 * - Escape key
 * - Route navigation (onBeforeRouteLeave)
 * - Unmount cleanup (always releases body scroll lock)
 *
 * @param {() => boolean} isOpenGetter
 * @param {() => void} onClose
 * @param {{ lockScroll?: boolean }} [options]
 */
export function useDismissibleModal(isOpenGetter, onClose, options = {}) {
  const { lockScroll = true } = options;

  const setBodyScrollLock = (locked) => {
    if (!lockScroll || typeof document === "undefined") return;
    document.body.style.overflow = locked ? "hidden" : "";
  };

  const handleKeydown = (e) => {
    if (e.key === "Escape" && isOpenGetter()) {
      onClose();
    }
  };

  watch(
    isOpenGetter,
    (open) => {
      setBodyScrollLock(Boolean(open));
    },
    { immediate: false }
  );

  onMounted(() => {
    window.addEventListener("keydown", handleKeydown);
  });

  onBeforeRouteLeave(() => {
    if (isOpenGetter()) {
      onClose();
    }
    setBodyScrollLock(false);
  });

  onUnmounted(() => {
    window.removeEventListener("keydown", handleKeydown);
    setBodyScrollLock(false);
  });
}

export default useDismissibleModal;

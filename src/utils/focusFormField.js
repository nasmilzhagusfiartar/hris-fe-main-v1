import { nextTick } from "vue";

/**
 * Scroll to, focus, and temporarily highlight a form field by backend error key.
 */
export async function focusAndHighlightField(fieldKey) {
  if (!fieldKey || typeof document === "undefined") return;

  await nextTick();
  // Allow accordion v-show transition / DOM paint
  await new Promise((resolve) => setTimeout(resolve, 120));

  const selectors = [
    `[data-field="${CSS.escape(fieldKey)}"]`,
    `#${CSS.escape(fieldKey)}`,
    `[name="${CSS.escape(fieldKey)}"]`,
  ];

  // Map common dot-notation keys to bracket notation or fallback ids
  if (fieldKey.includes(".")) {
    const parts = fieldKey.split(".");
    if (parts.length === 3) {
      const [arr, idx, sub] = parts;
      selectors.push(`[name="${arr}[${idx}][${sub}]"]`);
      if (arr === "educations") {
        selectors.push(`#edu_${sub}_${idx}`);
      }
      if (arr === "emergency_contacts" && idx === "0") {
        const ecMap = {
          full_name: "emergency_contact_name",
          relationship: "emergency_contact_relationship",
          phone: "emergency_contact_phone",
          email: "emergency_contact_email",
        };
        if (ecMap[sub]) {
          selectors.push(`[data-field="${ecMap[sub]}"]`, `#${ecMap[sub]}`);
        }
      }
    }
  }

  let el = null;
  for (const sel of selectors) {
    try {
      const found = document.querySelector(sel);
      if (found) {
        el = found;
        break;
      }
    } catch {
      // ignore invalid selector
    }
  }

  if (!el) return;

  el.scrollIntoView({ behavior: "smooth", block: "center" });

  // Focus input/select/textarea inside wrapper if wrapper was matched
  const focusable =
    el.matches("input, select, textarea, button")
      ? el
      : el.querySelector("input, select, textarea, button");

  if (focusable && typeof focusable.focus === "function") {
    try {
      focusable.focus({ preventScroll: true });
    } catch {
      focusable.focus();
    }
  }

  const target = focusable || el;
  const highlightClasses = [
    "ring-2",
    "ring-red-500",
    "border-red-500",
    "bg-red-50/40",
    "transition-all",
  ];
  target.classList.add(...highlightClasses);

  setTimeout(() => {
    target.classList.remove("ring-2", "ring-red-500", "bg-red-50/40");
  }, 2600);
}

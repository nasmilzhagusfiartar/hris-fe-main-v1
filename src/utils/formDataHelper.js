const FILE_FIELD_NAMES = new Set(["photo", "icon", "profile_photo", "avatar", "logo"]);
const IGNORED_PREVIEW_KEYS = new Set(["photo_url", "icon_url", "profile_photo_url"]);

function appendFormDataValue(formData, key, value, isRoot = false) {
  if (value === undefined || value === null) {
    return;
  }

  if (isRoot && IGNORED_PREVIEW_KEYS.has(key)) {
    return;
  }

  if (
    (typeof File !== "undefined" && value instanceof File) ||
    (typeof Blob !== "undefined" && value instanceof Blob)
  ) {
    formData.append(key, value);
    return;
  }

  if (isRoot && FILE_FIELD_NAMES.has(key)) {
    // Skip non-File placeholders (e.g. empty string or existing URL) on root file fields
    return;
  }

  if (value instanceof Date) {
    formData.append(key, value.toISOString());
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      if (item === undefined || item === null) {
        return;
      }
      appendFormDataValue(formData, `${key}[${index}]`, item, false);
    });
    return;
  }

  if (typeof value === "boolean") {
    formData.append(key, value ? "1" : "0");
    return;
  }

  if (typeof value === "object") {
    Object.entries(value).forEach(([subKey, subValue]) => {
      if (subValue === undefined || subValue === null) {
        return;
      }
      appendFormDataValue(formData, `${key}[${subKey}]`, subValue, false);
    });
    return;
  }

  formData.append(key, String(value));
}

/**
 * Convert a plain object (possibly containing nested arrays/objects and File/Blob values)
 * into FormData suitable for Laravel multipart endpoints (including POST + _method=PUT spoofing).
 */
export function toFormData(payload, extraFields = {}) {
  if (payload instanceof FormData) {
    Object.entries(extraFields).forEach(([key, value]) => {
      if (value !== undefined && value !== null && !payload.has(key)) {
        payload.append(key, String(value));
      }
    });
    return payload;
  }

  const formData = new FormData();
  const merged = { ...(payload || {}), ...extraFields };

  Object.entries(merged).forEach(([key, value]) => {
    appendFormDataValue(formData, key, value, true);
  });

  return formData;
}

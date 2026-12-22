const getBackendOrigin = () => {
  const apiBase = import.meta.env.VITE_API_BASE_URL || "";
  if (!apiBase || apiBase.startsWith("/")) {
    return typeof window !== "undefined" ? window.location.origin : "";
  }
  try {
    const url = new URL(apiBase);
    return url.origin;
  } catch {
    return typeof window !== "undefined" ? window.location.origin : "";
  }
};

const VALID_IMAGE_EXT_RE = /\.(jpg|jpeg|png|webp|avif)(\?.*)?$/i;

export const getInitials = (name = "User") => {
  const clean = String(name || "User").trim();
  if (!clean) return "U";
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
};

export const getAvatarFallbackUrl = (name = "User") => {
  const initials = getInitials(name);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><rect width="120" height="120" rx="24" fill="#EFF6FF"/><text x="50%" y="52%" dominant-baseline="middle" text-anchor="middle" fill="#0C51D9" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="44" font-weight="700">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

const fallbackFor = (fallbackName) =>
  getAvatarFallbackUrl(fallbackName || "Image");

export const getImageUrl = (path, fallbackName = "") => {
  if (!path || typeof path !== "string") {
    return fallbackFor(fallbackName);
  }

  const trimmed = path.trim();
  if (
    !trimmed ||
    trimmed.endsWith("/") ||
    trimmed.includes("via.placeholder.com")
  ) {
    return fallbackFor(fallbackName);
  }

  if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) {
    return trimmed;
  }

  const origin = getBackendOrigin();

  // Fix legacy URLs that used http://localhost/storage/... without port :8001
  if (trimmed.startsWith("http://localhost/storage/")) {
    const rel = trimmed.replace("http://localhost/storage/", "");
    if (!rel || rel.endsWith("/") || !VALID_IMAGE_EXT_RE.test(rel)) {
      return fallbackFor(fallbackName);
    }
    return `${origin}/storage/${rel}`;
  }

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    try {
      const parsed = new URL(trimmed);
      // Reject /storage/<bare-folder-or-icon-name> without an image extension
      if (
        parsed.pathname.startsWith("/storage/") &&
        !VALID_IMAGE_EXT_RE.test(parsed.pathname)
      ) {
        return fallbackFor(fallbackName);
      }
    } catch {
      return fallbackFor(fallbackName);
    }
    return trimmed;
  }

  const cleanRel = trimmed
    .replace(/^\/+/, "")
    .replace(/^public\/+/, "")
    .replace(/^storage\/+/, "");

  // Reject bare folder names or icon tokens like "store", "wallet", "users"
  if (!cleanRel || cleanRel.endsWith("/") || !VALID_IMAGE_EXT_RE.test(cleanRel)) {
    return fallbackFor(fallbackName);
  }

  return `${origin}/storage/${cleanRel}`;
};

export const handleImageError = (event, fallbackName = "User") => {
  const target = event?.target;
  if (!target) return;
  target.onerror = null;
  target.src = getAvatarFallbackUrl(fallbackName);
};

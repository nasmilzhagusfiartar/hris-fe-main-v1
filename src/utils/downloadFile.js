import { axiosInstance } from "@/plugins/axios";

/**
 * Parse filename from Content-Disposition header with safe fallback.
 */
function extractFilename(contentDisposition, fallback) {
  if (!contentDisposition || typeof contentDisposition !== "string") {
    return fallback;
  }

  const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match && utf8Match[1]) {
    try {
      return decodeURIComponent(utf8Match[1].replace(/["']/g, "").trim());
    } catch {
      return utf8Match[1].replace(/["']/g, "").trim();
    }
  }

  const basicMatch = contentDisposition.match(/filename="?([^";]+)"?/i);
  if (basicMatch && basicMatch[1]) {
    return basicMatch[1].trim();
  }

  return fallback;
}

/**
 * Extract human-readable error message from Axios error (including Blob error responses).
 */
export async function parseDownloadError(error, fallbackMessage = "Gagal mengunduh file.") {
  const status = error?.response?.status;
  const data = error?.response?.data;

  if (data instanceof Blob) {
    try {
      const text = await data.text();
      const parsed = JSON.parse(text);
      if (parsed?.message) {
        return parsed.message;
      }
    } catch {
      // Non-JSON blob error; fall through to status-based message
    }
  } else if (data?.message) {
    return data.message;
  }

  if (status === 403) {
    return "Anda tidak memiliki izin untuk mengunduh laporan ini.";
  }
  if (status === 422) {
    return "Parameter filter tidak valid atau jumlah data melebihi batas export.";
  }
  if (status === 429) {
    return "Terlalu banyak permintaan export. Silakan coba lagi beberapa saat.";
  }

  return error?.message || fallbackMessage;
}

/**
 * Unified backend file download helper for all PDF / Excel exports.
 *
 * @param {string} url Relative API endpoint (e.g. '/reports/attendance/export')
 * @param {{ params?: Record<string, any>, defaultFilename?: string, mimeType?: string }} options
 * @returns {Promise<{ filename: string, size: number, contentType: string }>}
 */
export async function downloadFile(url, options = {}) {
  const {
    params = {},
    defaultFilename = "export.pdf",
    mimeType,
  } = options;

  // Strip empty params so backend validation receives clean query args
  const cleanParams = {};
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== "" && v !== null && v !== undefined) {
      cleanParams[k] = v;
    }
  });

  try {
    const response = await axiosInstance.get(url, {
      params: cleanParams,
      responseType: "blob",
    });

    const contentType =
      response.headers?.["content-type"] ||
      mimeType ||
      "application/octet-stream";
    const filename = extractFilename(
      response.headers?.["content-disposition"],
      defaultFilename
    );

    const blob = new Blob([response.data], { type: contentType });
    const objectUrl = window.URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = objectUrl;
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => {
      window.URL.revokeObjectURL(objectUrl);
    }, 1000);

    return {
      filename,
      size: blob.size,
      contentType,
    };
  } catch (error) {
    const message = await parseDownloadError(error);
    const wrapped = new Error(message);
    wrapped.status = error?.response?.status;
    wrapped.originalError = error;
    throw wrapped;
  }
}

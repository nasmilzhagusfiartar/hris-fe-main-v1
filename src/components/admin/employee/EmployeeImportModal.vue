<script setup>
import { ref } from "vue";
import {
  X,
  Upload,
  Download,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2,
  Loader2,
  KeyRound,
} from "lucide-vue-next";
import { axiosInstance } from "@/plugins/axios";
import { downloadFile } from "@/utils/downloadFile";
import { useToastStore } from "@/stores/toast";

const props = defineProps({
  open: { type: Boolean, default: false },
});

const emit = defineEmits(["close", "imported"]);

const toast = useToastStore();

const step = ref(1); // 1: upload, 2: preview, 3: done
const fileInputRef = ref(null);
const selectedFile = ref(null);
const uploading = ref(false);
const committing = ref(false);
const downloadingTemplate = ref(false);
const downloadingCredentials = ref(false);
const credentialsDownloaded = ref(false);
const errorMessage = ref("");

const previewData = ref(null);
const commitResult = ref(null);

const resetModal = () => {
  step.value = 1;
  selectedFile.value = null;
  previewData.value = null;
  commitResult.value = null;
  errorMessage.value = "";
  credentialsDownloaded.value = false;
  if (fileInputRef.value) {
    fileInputRef.value.value = "";
  }
};

const closeModal = () => {
  resetModal();
  emit("close");
};

const handleDownloadTemplate = async () => {
  downloadingTemplate.value = true;
  try {
    await downloadFile("/employees/import/template", {
      fallbackFilename: "employee-import-template.xlsx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    toast.success("Template downloaded successfully.");
  } catch (err) {
    toast.error(err?.message || "Failed to download template.");
  } finally {
    downloadingTemplate.value = false;
  }
};

const handleFileSelect = (e) => {
  const file = e.target.files?.[0];
  errorMessage.value = "";
  if (!file) return;

  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  if (!["xlsx", "csv"].includes(ext)) {
    errorMessage.value = "Only .xlsx or .csv files are supported.";
    selectedFile.value = null;
    e.target.value = "";
    return;
  }
  if (file.size > 2 * 1024 * 1024) {
    errorMessage.value = "File size must not exceed 2 MB.";
    selectedFile.value = null;
    e.target.value = "";
    return;
  }

  selectedFile.value = file;
};

const handlePreview = async () => {
  if (!selectedFile.value || uploading.value) return;
  uploading.value = true;
  errorMessage.value = "";

  try {
    const formData = new FormData();
    formData.append("file", selectedFile.value);
    const res = await axiosInstance.post("/employees/import/preview", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    previewData.value = res.data?.data || null;
    step.value = 2;
  } catch (err) {
    errorMessage.value =
      err?.response?.data?.message ||
      err?.response?.data?.errors?.file?.[0] ||
      "Failed to validate import file.";
  } finally {
    uploading.value = false;
  }
};

const handleDownloadErrors = async (token) => {
  if (!token) return;
  try {
    await downloadFile(`/employees/import/${token}/errors`, {
      fallbackFilename: "employee-import-errors.csv",
      mimeType: "text/csv",
    });
  } catch (err) {
    toast.error(err?.message || "Failed to download error report.");
  }
};

const handleCommit = async () => {
  const token = previewData.value?.import_token;
  if (!token || committing.value) return;
  committing.value = true;
  errorMessage.value = "";

  try {
    const res = await axiosInstance.post("/employees/import/commit", {
      import_token: token,
    });
    commitResult.value = res.data?.data || null;
    step.value = 3;
    toast.success(
      `Imported ${commitResult.value?.imported_count || 0} employee(s) successfully.`
    );
    emit("imported");
  } catch (err) {
    errorMessage.value =
      err?.response?.data?.message || "Failed to commit employee import.";
  } finally {
    committing.value = false;
  }
};

const handleDownloadCredentials = async () => {
  const token = commitResult.value?.credentials_token;
  if (!token || credentialsDownloaded.value || downloadingCredentials.value) {
    return;
  }
  downloadingCredentials.value = true;
  try {
    await downloadFile(`/employees/import/${token}/credentials`, {
      fallbackFilename: "employee-temporary-passwords.csv",
      mimeType: "text/csv",
    });
    credentialsDownloaded.value = true;
    toast.success("Temporary passwords downloaded (one-time only).");
  } catch (err) {
    toast.error(
      err?.message ||
        "Temporary passwords file has already been downloaded or expired."
    );
  } finally {
    downloadingCredentials.value = false;
  }
};
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
      @click.self="closeModal"
    >
      <div
        class="bg-white rounded-[20px] border border-[#DCDEDD] w-full max-w-3xl max-h-[90vh] flex flex-col shadow-xl overflow-hidden"
      >
        <!-- Header -->
        <div
          class="flex items-center justify-between px-6 py-4 border-b border-[#DCDEDD] shrink-0"
        >
          <div class="flex items-center gap-3">
            <div
              class="w-10 h-10 rounded-[12px] bg-blue-50 text-[#0C51D9] flex items-center justify-center"
            >
              <FileSpreadsheet class="w-5 h-5" />
            </div>
            <div>
              <h3 class="text-base sm:text-lg font-bold text-brand-dark">
                Import Employees (Excel / CSV)
              </h3>
              <p class="text-xs text-gray-500">
                Max 2 MB • Up to 1,000 rows • Temporary passwords generated automatically
              </p>
            </div>
          </div>
          <button
            type="button"
            @click="closeModal"
            class="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 cursor-pointer"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- Body -->
        <div class="p-6 overflow-y-auto space-y-5 flex-1">
          <div
            v-if="errorMessage"
            class="flex items-start gap-2 rounded-[12px] bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700"
          >
            <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
            <span>{{ errorMessage }}</span>
          </div>

          <!-- Step 1: Download Template & Upload -->
          <template v-if="step === 1">
            <div
              class="rounded-[14px] border border-blue-100 bg-blue-50/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <p class="text-sm font-bold text-brand-dark">
                  Step 1: Download Official Template
                </p>
                <p class="text-xs text-gray-600 mt-0.5">
                  Includes dropdown lists and a Reference sheet with valid location codes &amp; enum values.
                </p>
              </div>
              <button
                type="button"
                @click="handleDownloadTemplate"
                :disabled="downloadingTemplate"
                class="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] border border-[#0C51D9] bg-white text-[#0C51D9] text-xs font-semibold hover:bg-blue-50 shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Loader2 v-if="downloadingTemplate" class="w-4 h-4 animate-spin" />
                <Download v-else class="w-4 h-4" />
                <span>Download Template (.xlsx)</span>
              </button>
            </div>

            <div class="space-y-2">
              <label class="block text-sm font-bold text-brand-dark">
                Step 2: Upload Filled Spreadsheet (.xlsx or .csv)
              </label>
              <input
                ref="fileInputRef"
                type="file"
                accept=".xlsx,.csv"
                class="hidden"
                @change="handleFileSelect"
              />
              <div
                @click="fileInputRef?.click()"
                class="border-2 border-dashed border-[#DCDEDD] hover:border-[#0C51D9] rounded-[16px] p-8 text-center cursor-pointer transition-colors"
              >
                <Upload class="w-8 h-8 text-gray-400 mx-auto mb-2" />
                <p class="text-sm font-semibold text-brand-dark">
                  {{ selectedFile ? selectedFile.name : "Click to select .xlsx or .csv file" }}
                </p>
                <p class="text-xs text-gray-500 mt-1">
                  Sensitive data will be masked during preview.
                </p>
              </div>
            </div>
          </template>

          <!-- Step 2: Preview & Validation Results -->
          <template v-else-if="step === 2 && previewData">
            <div class="grid grid-cols-3 gap-3">
              <div class="rounded-[12px] border border-[#DCDEDD] p-3 text-center">
                <p class="text-xs text-gray-500">Total Rows</p>
                <p class="text-xl font-extrabold text-brand-dark">
                  {{ previewData.summary.total_rows }}
                </p>
              </div>
              <div class="rounded-[12px] border border-emerald-200 bg-emerald-50/50 p-3 text-center">
                <p class="text-xs text-emerald-700">Valid Rows</p>
                <p class="text-xl font-extrabold text-emerald-700">
                  {{ previewData.summary.valid_count }}
                </p>
              </div>
              <div class="rounded-[12px] border border-red-200 bg-red-50/50 p-3 text-center">
                <p class="text-xs text-red-700">Failed Rows</p>
                <p class="text-xl font-extrabold text-red-700">
                  {{ previewData.summary.invalid_count }}
                </p>
              </div>
            </div>

            <!-- Errors List -->
            <div v-if="previewData.errors?.length" class="space-y-2">
              <div class="flex items-center justify-between">
                <h4 class="text-xs font-bold uppercase text-red-700">
                  Failed Rows ({{ previewData.errors.length }})
                </h4>
                <button
                  type="button"
                  @click="handleDownloadErrors(previewData.import_token)"
                  class="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                >
                  <Download class="w-3.5 h-3.5" />
                  <span>Download Error CSV</span>
                </button>
              </div>
              <div class="max-h-40 overflow-y-auto border border-red-200 rounded-[12px] divide-y divide-red-100 text-xs">
                <div
                  v-for="err in previewData.errors"
                  :key="err.row_number"
                  class="p-2.5 bg-red-50/30"
                >
                  <span class="font-bold text-red-800">Row {{ err.row_number }}</span>
                  <span v-if="err.email" class="text-gray-600"> ({{ err.email }})</span>:
                  <span class="text-red-700">{{ err.reasons.join(" ") }}</span>
                </div>
              </div>
            </div>

            <!-- Valid Preview Table -->
            <div v-if="previewData.preview_rows?.length" class="space-y-2">
              <h4 class="text-xs font-bold uppercase text-gray-600">
                Valid Preview (Masked Sensitive Data)
              </h4>
              <div class="overflow-x-auto border border-[#DCDEDD] rounded-[12px] max-h-56">
                <table class="w-full text-left text-xs border-collapse min-w-[600px]">
                  <thead class="bg-gray-50 border-b border-[#DCDEDD] sticky top-0">
                    <tr>
                      <th class="px-3 py-2">Row</th>
                      <th class="px-3 py-2">Name</th>
                      <th class="px-3 py-2">Email</th>
                      <th class="px-3 py-2">Role</th>
                      <th class="px-3 py-2">Location</th>
                      <th class="px-3 py-2">NIK</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-gray-100">
                    <tr v-for="row in previewData.preview_rows" :key="row.row_number">
                      <td class="px-3 py-2 text-gray-500">{{ row.row_number }}</td>
                      <td class="px-3 py-2 font-semibold">{{ row.name }}</td>
                      <td class="px-3 py-2">{{ row.email }}</td>
                      <td class="px-3 py-2 uppercase">{{ row.role }}</td>
                      <td class="px-3 py-2">{{ row.store_code }}</td>
                      <td class="px-3 py-2 font-mono">{{ row.identity_number }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </template>

          <!-- Step 3: Done & One-Time Password Download -->
          <template v-else-if="step === 3 && commitResult">
            <div class="text-center py-4 space-y-3">
              <CheckCircle2 class="w-12 h-12 text-emerald-600 mx-auto" />
              <h4 class="text-lg font-bold text-brand-dark">Import Completed</h4>
              <p class="text-sm text-gray-600">
                Successfully imported <strong>{{ commitResult.imported_count }}</strong> employee(s).
                Failed: <strong>{{ commitResult.failed_count }}</strong>.
              </p>
            </div>

            <div
              v-if="commitResult.credentials_token"
              class="rounded-[14px] border border-amber-200 bg-amber-50 p-4 space-y-2.5"
            >
              <div class="flex items-start gap-2.5">
                <KeyRound class="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div class="text-xs text-amber-900">
                  <p class="font-bold">One-Time Temporary Passwords Download</p>
                  <p class="mt-0.5">
                    Each imported employee was assigned a random temporary password and must change it on first login.
                    This file can only be downloaded <strong>once</strong>.
                  </p>
                </div>
              </div>
              <button
                type="button"
                :disabled="credentialsDownloaded || downloadingCredentials"
                @click="handleDownloadCredentials"
                class="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
              >
                <Loader2 v-if="downloadingCredentials" class="w-4 h-4 animate-spin" />
                <Download v-else class="w-4 h-4" />
                <span>
                  {{
                    credentialsDownloaded
                      ? "Temporary Passwords Downloaded"
                      : "Download Temporary Passwords (.csv)"
                  }}
                </span>
              </button>
            </div>
          </template>
        </div>

        <!-- Footer -->
        <div
          class="px-6 py-4 bg-gray-50 border-t border-[#DCDEDD] flex items-center justify-between gap-2 shrink-0"
        >
          <button
            v-if="step === 2"
            type="button"
            @click="resetModal"
            class="px-4 py-2 rounded-[10px] border border-[#DCDEDD] bg-white text-xs font-semibold text-gray-700 hover:bg-gray-100 cursor-pointer"
          >
            Upload Another File
          </button>
          <span v-else></span>

          <div class="flex items-center gap-2">
            <button
              type="button"
              @click="closeModal"
              class="px-4 py-2 rounded-[10px] border border-[#DCDEDD] bg-white text-sm font-semibold text-brand-dark hover:bg-gray-100 cursor-pointer"
            >
              {{ step === 3 ? "Close" : "Cancel" }}
            </button>

            <button
              v-if="step === 1"
              type="button"
              :disabled="!selectedFile || uploading"
              @click="handlePreview"
              class="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#0C51D9] text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              <Loader2 v-if="uploading" class="w-4 h-4 animate-spin" />
              <span>{{ uploading ? "Validating..." : "Validate & Preview" }}</span>
            </button>

            <button
              v-if="step === 2"
              type="button"
              :disabled="!previewData?.summary?.valid_count || committing"
              @click="handleCommit"
              class="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#0C51D9] text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              <Loader2 v-if="committing" class="w-4 h-4 animate-spin" />
              <span>
                {{
                  committing
                    ? "Importing..."
                    : `Import ${previewData?.summary?.valid_count || 0} Valid Row(s)`
                }}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

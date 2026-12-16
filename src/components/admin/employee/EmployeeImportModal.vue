<script setup>
import { ref, computed } from "vue";
import {
  X,
  Upload,
  Download,
  FileSpreadsheet,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  KeyRound,
  RefreshCw,
} from "lucide-vue-next";
import { axiosInstance } from "@/plugins/axios";
import { downloadFile } from "@/utils/downloadFile";
import { useToastStore } from "@/stores/toast";

const props = defineProps({
  open: { type: Boolean, default: false },
});

const emit = defineEmits(["close", "imported"]);

const toast = useToastStore();

const step = ref(1); // 1: template & upload, 2: preview & edit, 3: done
const fileInputRef = ref(null);
const selectedFile = ref(null);
const uploading = ref(false);
const revalidating = ref(false);
const committing = ref(false);
const downloadingTemplate = ref(false);
const downloadingErrors = ref(false);
const downloadingCredentials = ref(false);
const credentialsDownloaded = ref(false);
const errorMessage = ref("");

const previewData = ref(null);
const editableRows = ref([]);
const hasUnsavedEdits = ref(false);
const rowFilter = ref("all"); // all | error | valid
const commitResult = ref(null);

const locationOptions = computed(
  () => previewData.value?.reference_options?.locations || []
);
const vendorOptions = computed(
  () => previewData.value?.reference_options?.vendors || []
);
const employmentTypeOptions = computed(
  () => previewData.value?.reference_options?.employment_types || ["Internal", "Vendor"]
);

const filteredRows = computed(() => {
  if (rowFilter.value === "error") {
    return editableRows.value.filter((r) => r.status === "error");
  }
  if (rowFilter.value === "valid") {
    return editableRows.value.filter((r) => r.status === "valid");
  }
  return editableRows.value;
});

const syncPreviewState = (data) => {
  previewData.value = data || null;
  editableRows.value = (data?.rows || []).map((row) => ({ ...row }));
  hasUnsavedEdits.value = false;
};

const resetModal = () => {
  step.value = 1;
  selectedFile.value = null;
  previewData.value = null;
  editableRows.value = [];
  hasUnsavedEdits.value = false;
  rowFilter.value = "all";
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

const markEdited = () => {
  hasUnsavedEdits.value = true;
};

const handleDownloadTemplate = async () => {
  downloadingTemplate.value = true;
  try {
    await downloadFile("/employees/import/template", {
      fallbackFilename: "template-import-karyawan.xlsx",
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
    syncPreviewState(res.data?.data);
    rowFilter.value = "all";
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

const handleRevalidate = async () => {
  if (!editableRows.value.length || revalidating.value) return;
  revalidating.value = true;
  errorMessage.value = "";

  try {
    const payloadRows = editableRows.value.map((r) => ({
      row_number: r.row_number,
      name: r.name,
      email: r.email,
      identity_number: r.identity_number,
      phone: r.phone,
      location: r.location,
      job_title: r.job_title,
      start_date: r.start_date,
      employment_type: r.employment_type,
      vendor_name: r.vendor_name,
      monthly_salary: r.monthly_salary,
      account_number: r.account_number,
      place_of_birth: r.place_of_birth,
      address: r.address,
      city: r.city,
      postal_code: r.postal_code,
      work_status: r.work_status,
    }));

    const res = await axiosInstance.post("/employees/import/validate-rows", {
      import_token: previewData.value?.import_token || undefined,
      rows: payloadRows,
    });
    syncPreviewState(res.data?.data);
    toast.success("Rows re-validated.");
  } catch (err) {
    errorMessage.value =
      err?.response?.data?.message || "Failed to re-validate rows.";
  } finally {
    revalidating.value = false;
  }
};

const handleDownloadErrors = async (token) => {
  if (!token || downloadingErrors.value) return;
  downloadingErrors.value = true;
  try {
    await downloadFile(`/employees/import/${token}/errors`, {
      fallbackFilename: "laporan-error-import-karyawan.xlsx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
  } catch (err) {
    toast.error(err?.message || "Failed to download error report.");
  } finally {
    downloadingErrors.value = false;
  }
};

const handleCommit = async () => {
  if (hasUnsavedEdits.value) {
    await handleRevalidate();
    if (errorMessage.value) return;
  }
  const token = previewData.value?.import_token;
  if (!token || !previewData.value?.summary?.valid_count || committing.value) {
    return;
  }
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
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4 overflow-y-auto"
      @click.self="closeModal"
    >
      <div
        class="bg-white dark:bg-slate-900 rounded-[20px] border border-[#DCDEDD] dark:border-slate-700 w-full max-h-[92vh] flex flex-col shadow-xl overflow-hidden transition-all"
        :class="step === 2 ? 'max-w-6xl' : 'max-w-3xl'"
      >
        <!-- Header -->
        <div
          class="flex items-center justify-between px-6 py-4 border-b border-[#DCDEDD] dark:border-slate-700 shrink-0"
        >
          <div class="flex items-center gap-3">
            <div
              class="w-10 h-10 rounded-[12px] bg-blue-50 dark:bg-blue-950/60 text-[#0C51D9] dark:text-blue-400 flex items-center justify-center"
            >
              <FileSpreadsheet class="w-5 h-5" />
            </div>
            <div>
              <h3 class="text-base sm:text-lg font-bold text-brand-dark dark:text-slate-100">
                Import Employees (Excel / CSV)
              </h3>
              <p class="text-xs text-gray-500 dark:text-slate-400">
                Max 2 MB • Up to 1,000 rows • DOB &amp; Gender auto-filled from NIK • Role always Employee
              </p>
            </div>
          </div>
          <button
            type="button"
            @click="closeModal"
            class="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- 3-Step Indicator -->
        <div class="px-6 py-2.5 bg-gray-50/80 dark:bg-slate-800/60 border-b border-[#DCDEDD] dark:border-slate-700 flex items-center gap-3 text-xs shrink-0">
          <div
            class="flex items-center gap-1.5 font-semibold"
            :class="step >= 1 ? 'text-[#0C51D9] dark:text-blue-400' : 'text-gray-400'"
          >
            <span class="w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold" :class="step >= 1 ? 'bg-[#0C51D9] text-white' : 'bg-gray-200 text-gray-500'">1</span>
            <span>Template &amp; Upload</span>
          </div>
          <span class="text-gray-300 dark:text-slate-600">→</span>
          <div
            class="flex items-center gap-1.5 font-semibold"
            :class="step >= 2 ? 'text-[#0C51D9] dark:text-blue-400' : 'text-gray-400'"
          >
            <span class="w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold" :class="step >= 2 ? 'bg-[#0C51D9] text-white' : 'bg-gray-200 text-gray-500'">2</span>
            <span>Preview &amp; Fix</span>
          </div>
          <span class="text-gray-300 dark:text-slate-600">→</span>
          <div
            class="flex items-center gap-1.5 font-semibold"
            :class="step === 3 ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-400'"
          >
            <span class="w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold" :class="step === 3 ? 'bg-emerald-600 text-white' : 'bg-gray-200 text-gray-500'">3</span>
            <span>Completed</span>
          </div>
        </div>

        <!-- Body -->
        <div class="p-6 overflow-y-auto space-y-5 flex-1">
          <div
            v-if="errorMessage"
            class="flex items-start gap-2 rounded-[12px] bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 px-4 py-3 text-xs text-red-700 dark:text-red-300"
          >
            <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
            <span>{{ errorMessage }}</span>
          </div>

          <!-- Step 1: Download Template & Upload -->
          <template v-if="step === 1">
            <div
              class="rounded-[14px] border border-blue-100 dark:border-blue-900 bg-blue-50/60 dark:bg-blue-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <p class="text-sm font-bold text-brand-dark dark:text-slate-100">
                  1. Download Minimal Template (.xlsx)
                </p>
                <p class="text-xs text-gray-600 dark:text-slate-400 mt-0.5">
                  Required columns first (red), optional columns next (gray). NIK, phone, and BCA account columns are pre-formatted as Text.
                </p>
              </div>
              <button
                type="button"
                @click="handleDownloadTemplate"
                :disabled="downloadingTemplate"
                class="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] border border-[#0C51D9] bg-white dark:bg-slate-900 text-[#0C51D9] dark:text-blue-400 text-xs font-semibold hover:bg-blue-50 shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Loader2 v-if="downloadingTemplate" class="w-4 h-4 animate-spin" />
                <Download v-else class="w-4 h-4" />
                <span>Download Template</span>
              </button>
            </div>

            <div class="space-y-2">
              <label class="block text-sm font-bold text-brand-dark dark:text-slate-100">
                2. Upload Filled Spreadsheet (.xlsx or .csv)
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
                class="border-2 border-dashed border-[#DCDEDD] dark:border-slate-700 hover:border-[#0C51D9] rounded-[16px] p-8 text-center cursor-pointer transition-colors"
              >
                <Upload class="w-8 h-8 text-gray-400 mx-auto mb-2" />
                <p class="text-sm font-semibold text-brand-dark dark:text-slate-100">
                  {{ selectedFile ? selectedFile.name : "Click to select .xlsx or .csv file" }}
                </p>
                <p class="text-xs text-gray-500 dark:text-slate-400 mt-1">
                  Example row marked "CONTOH" is skipped automatically. You can fix invalid rows directly in the preview table.
                </p>
              </div>
            </div>
          </template>

          <!-- Step 2: Interactive Editable Preview -->
          <template v-else-if="step === 2 && previewData">
            <div class="grid grid-cols-3 gap-3">
              <div class="rounded-[12px] border border-[#DCDEDD] dark:border-slate-700 p-3 text-center">
                <p class="text-xs text-gray-500 dark:text-slate-400">Total Rows</p>
                <p class="text-xl font-extrabold text-brand-dark dark:text-slate-100">
                  {{ previewData.summary.total_rows }}
                </p>
              </div>
              <div class="rounded-[12px] border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/30 p-3 text-center">
                <p class="text-xs text-emerald-700 dark:text-emerald-300">Valid Rows</p>
                <p class="text-xl font-extrabold text-emerald-700 dark:text-emerald-300">
                  {{ previewData.summary.valid_count }}
                </p>
              </div>
              <div class="rounded-[12px] border border-red-200 dark:border-red-800 bg-red-50/50 dark:bg-red-950/30 p-3 text-center">
                <p class="text-xs text-red-700 dark:text-red-300">Error Rows</p>
                <p class="text-xl font-extrabold text-red-700 dark:text-red-300">
                  {{ previewData.summary.invalid_count }}
                </p>
              </div>
            </div>

            <!-- Warnings (e.g. ignored Peran=admin) -->
            <div
              v-if="previewData.warnings?.length"
              class="rounded-[12px] border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-1"
            >
              <div class="flex items-center gap-1.5 font-bold">
                <AlertTriangle class="w-4 h-4 text-amber-600 shrink-0" />
                <span>Peringatan ({{ previewData.warnings.length }})</span>
              </div>
              <ul class="list-disc pl-5 space-y-0.5">
                <li v-for="(w, i) in previewData.warnings" :key="i">{{ w }}</li>
              </ul>
            </div>

            <!-- Toolbar: Filter + Re-validate + Download Errors -->
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="inline-flex items-center gap-1 bg-gray-100 dark:bg-slate-800 p-1 rounded-[10px] text-xs">
                <button
                  type="button"
                  @click="rowFilter = 'all'"
                  class="px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer"
                  :class="rowFilter === 'all' ? 'bg-white dark:bg-slate-900 text-brand-dark dark:text-slate-100 shadow-xs' : 'text-gray-600 dark:text-slate-400'"
                >
                  All ({{ editableRows.length }})
                </button>
                <button
                  type="button"
                  @click="rowFilter = 'error'"
                  class="px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer"
                  :class="rowFilter === 'error' ? 'bg-white dark:bg-slate-900 text-red-700 dark:text-red-400 shadow-xs' : 'text-gray-600 dark:text-slate-400'"
                >
                  Errors ({{ previewData.summary.invalid_count }})
                </button>
                <button
                  type="button"
                  @click="rowFilter = 'valid'"
                  class="px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer"
                  :class="rowFilter === 'valid' ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs' : 'text-gray-600 dark:text-slate-400'"
                >
                  Valid ({{ previewData.summary.valid_count }})
                </button>
              </div>

              <div class="flex flex-wrap items-center gap-2">
                <button
                  v-if="previewData.summary.invalid_count > 0"
                  type="button"
                  @click="handleDownloadErrors(previewData.import_token)"
                  :disabled="downloadingErrors"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-red-200 dark:border-red-800 bg-red-50/70 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs font-semibold hover:bg-red-100 cursor-pointer disabled:opacity-50"
                >
                  <Loader2 v-if="downloadingErrors" class="w-3.5 h-3.5 animate-spin" />
                  <Download v-else class="w-3.5 h-3.5" />
                  <span>Unduh laporan error (.xlsx)</span>
                </button>

                <button
                  type="button"
                  @click="handleRevalidate"
                  :disabled="revalidating"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  :class="
                    hasUnsavedEdits
                      ? 'bg-amber-600 text-white hover:bg-amber-700'
                      : 'border border-[#DCDEDD] dark:border-slate-700 bg-white dark:bg-slate-900 text-gray-700 dark:text-slate-200 hover:bg-gray-50'
                  "
                >
                  <Loader2 v-if="revalidating" class="w-3.5 h-3.5 animate-spin" />
                  <RefreshCw v-else class="w-3.5 h-3.5" />
                  <span>{{ hasUnsavedEdits ? "Validasi Ulang Perubahan" : "Validasi Ulang" }}</span>
                </button>
              </div>
            </div>

            <!-- Editable Preview Table -->
            <datalist id="import-vendor-datalist">
              <option v-for="v in vendorOptions" :key="v" :value="v" />
            </datalist>

            <div class="overflow-x-auto border border-[#DCDEDD] dark:border-slate-700 rounded-[12px] max-h-[420px]">
              <table class="w-full text-left text-xs border-collapse min-w-[1250px]">
                <thead class="bg-gray-50 dark:bg-slate-800 border-b border-[#DCDEDD] dark:border-slate-700 sticky top-0 z-10">
                  <tr>
                    <th class="px-2.5 py-2 w-12">Row</th>
                    <th class="px-2.5 py-2 w-20">Status</th>
                    <th class="px-2.5 py-2 min-w-[150px]">Nama Lengkap*</th>
                    <th class="px-2.5 py-2 min-w-[170px]">Email*</th>
                    <th class="px-2.5 py-2 min-w-[150px]">NIK*</th>
                    <th class="px-2.5 py-2 min-w-[125px]">No. HP*</th>
                    <th class="px-2.5 py-2 min-w-[165px]">Lokasi*</th>
                    <th class="px-2.5 py-2 min-w-[120px]">Jabatan*</th>
                    <th class="px-2.5 py-2 min-w-[110px]">Tgl Masuk*</th>
                    <th class="px-2.5 py-2 min-w-[100px]">Jenis*</th>
                    <th class="px-2.5 py-2 min-w-[120px]">Vendor / Gaji / BCA</th>
                    <th class="px-2.5 py-2 min-w-[155px]">Auto-filled (NIK / Role)</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-gray-100 dark:divide-slate-800">
                  <tr
                    v-for="row in filteredRows"
                    :key="row.row_number"
                    :class="row.status === 'error' ? 'bg-red-50/40 dark:bg-red-950/20' : 'bg-white dark:bg-slate-900'"
                  >
                    <td class="px-2.5 py-2 font-mono text-gray-500 align-top">{{ row.row_number }}</td>
                    <td class="px-2.5 py-2 align-top">
                      <span
                        v-if="row.status === 'valid'"
                        class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300"
                      >
                        Valid
                      </span>
                      <span
                        v-else
                        class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300"
                      >
                        Error
                      </span>
                    </td>

                    <!-- Nama -->
                    <td class="px-2 py-1.5 align-top">
                      <input
                        v-if="row.status === 'error'"
                        v-model="row.name"
                        @input="markEdited"
                        type="text"
                        class="w-full px-2 py-1 text-xs rounded border bg-white dark:bg-slate-950"
                        :class="row.field_errors?.name ? 'border-red-500 bg-red-50/60' : 'border-gray-300 dark:border-slate-700'"
                      />
                      <span v-else class="font-semibold text-gray-900 dark:text-slate-100">{{ row.name }}</span>
                      <p v-if="row.field_errors?.name" class="text-[10px] text-red-600 mt-0.5">{{ row.field_errors.name }}</p>
                    </td>

                    <!-- Email -->
                    <td class="px-2 py-1.5 align-top">
                      <input
                        v-if="row.status === 'error'"
                        v-model="row.email"
                        @input="markEdited"
                        type="email"
                        class="w-full px-2 py-1 text-xs font-mono rounded border bg-white dark:bg-slate-950"
                        :class="row.field_errors?.email ? 'border-red-500 bg-red-50/60' : 'border-gray-300 dark:border-slate-700'"
                      />
                      <span v-else class="font-mono text-gray-700 dark:text-slate-300">{{ row.email }}</span>
                      <p v-if="row.field_errors?.email" class="text-[10px] text-red-600 mt-0.5">{{ row.field_errors.email }}</p>
                    </td>

                    <!-- NIK -->
                    <td class="px-2 py-1.5 align-top">
                      <input
                        v-if="row.status === 'error'"
                        v-model="row.identity_number"
                        @input="markEdited"
                        type="text"
                        class="w-full px-2 py-1 text-xs font-mono rounded border bg-white dark:bg-slate-950"
                        :class="row.field_errors?.identity_number ? 'border-red-500 bg-red-50/60' : 'border-gray-300 dark:border-slate-700'"
                      />
                      <span v-else class="font-mono text-gray-700 dark:text-slate-300">
                        {{ row.identity_number ? `************${row.identity_number.slice(-4)}` : "—" }}
                      </span>
                      <p v-if="row.field_errors?.identity_number" class="text-[10px] text-red-600 mt-0.5 leading-tight">{{ row.field_errors.identity_number }}</p>
                    </td>

                    <!-- Phone -->
                    <td class="px-2 py-1.5 align-top">
                      <input
                        v-if="row.status === 'error'"
                        v-model="row.phone"
                        @input="markEdited"
                        type="text"
                        class="w-full px-2 py-1 text-xs font-mono rounded border bg-white dark:bg-slate-950"
                        :class="row.field_errors?.phone ? 'border-red-500 bg-red-50/60' : 'border-gray-300 dark:border-slate-700'"
                      />
                      <span v-else class="font-mono text-gray-700 dark:text-slate-300">{{ row.phone }}</span>
                      <p v-if="row.field_errors?.phone" class="text-[10px] text-red-600 mt-0.5">{{ row.field_errors.phone }}</p>
                    </td>

                    <!-- Lokasi -->
                    <td class="px-2 py-1.5 align-top">
                      <select
                        v-if="row.status === 'error'"
                        v-model="row.location"
                        @change="markEdited"
                        class="w-full px-2 py-1 text-xs rounded border bg-white dark:bg-slate-950"
                        :class="row.field_errors?.location ? 'border-red-500 bg-red-50/60' : 'border-gray-300 dark:border-slate-700'"
                      >
                        <option value="">-- Pilih Lokasi --</option>
                        <option v-if="row.location && !locationOptions.includes(row.location)" :value="row.location">
                          {{ row.location }} (tidak valid)
                        </option>
                        <option v-for="loc in locationOptions" :key="loc" :value="loc">{{ loc }}</option>
                      </select>
                      <span v-else class="text-gray-800 dark:text-slate-200">{{ row.location }}</span>
                      <p v-if="row.field_errors?.location" class="text-[10px] text-red-600 mt-0.5">{{ row.field_errors.location }}</p>
                    </td>

                    <!-- Jabatan -->
                    <td class="px-2 py-1.5 align-top">
                      <input
                        v-if="row.status === 'error'"
                        v-model="row.job_title"
                        @input="markEdited"
                        type="text"
                        class="w-full px-2 py-1 text-xs rounded border bg-white dark:bg-slate-950"
                        :class="row.field_errors?.job_title ? 'border-red-500 bg-red-50/60' : 'border-gray-300 dark:border-slate-700'"
                      />
                      <span v-else class="text-gray-800 dark:text-slate-200">{{ row.job_title }}</span>
                      <p v-if="row.field_errors?.job_title" class="text-[10px] text-red-600 mt-0.5">{{ row.field_errors.job_title }}</p>
                    </td>

                    <!-- Tanggal Masuk -->
                    <td class="px-2 py-1.5 align-top">
                      <input
                        v-if="row.status === 'error'"
                        v-model="row.start_date"
                        @input="markEdited"
                        type="text"
                        placeholder="DD/MM/YYYY"
                        class="w-full px-2 py-1 text-xs font-mono rounded border bg-white dark:bg-slate-950"
                        :class="row.field_errors?.start_date ? 'border-red-500 bg-red-50/60' : 'border-gray-300 dark:border-slate-700'"
                      />
                      <span v-else class="font-mono text-gray-700 dark:text-slate-300">{{ row.start_date }}</span>
                      <p v-if="row.field_errors?.start_date" class="text-[10px] text-red-600 mt-0.5">{{ row.field_errors.start_date }}</p>
                    </td>

                    <!-- Jenis Karyawan -->
                    <td class="px-2 py-1.5 align-top">
                      <select
                        v-if="row.status === 'error'"
                        v-model="row.employment_type"
                        @change="markEdited"
                        class="w-full px-2 py-1 text-xs rounded border bg-white dark:bg-slate-950"
                        :class="row.field_errors?.employment_type ? 'border-red-500 bg-red-50/60' : 'border-gray-300 dark:border-slate-700'"
                      >
                        <option value="">-- Pilih --</option>
                        <option v-for="opt in employmentTypeOptions" :key="opt" :value="opt">{{ opt }}</option>
                      </select>
                      <span v-else class="text-gray-800 dark:text-slate-200">{{ row.employment_type }}</span>
                      <p v-if="row.field_errors?.employment_type" class="text-[10px] text-red-600 mt-0.5">{{ row.field_errors.employment_type }}</p>
                    </td>

                    <!-- Conditional Vendor / Salary + BCA -->
                    <td class="px-2 py-1.5 align-top space-y-1">
                      <template v-if="row.status === 'error'">
                        <template v-if="row.employment_type === 'Vendor'">
                          <input
                            v-model="row.vendor_name"
                            @input="markEdited"
                            list="import-vendor-datalist"
                            placeholder="Nama Vendor*"
                            class="w-full px-2 py-1 text-xs rounded border bg-white dark:bg-slate-950"
                            :class="row.field_errors?.vendor_name ? 'border-red-500 bg-red-50/60' : 'border-gray-300 dark:border-slate-700'"
                          />
                          <p v-if="row.field_errors?.vendor_name" class="text-[10px] text-red-600">{{ row.field_errors.vendor_name }}</p>
                        </template>
                        <template v-else>
                          <input
                            v-model="row.monthly_salary"
                            @input="markEdited"
                            type="text"
                            placeholder="Gaji Bulanan*"
                            class="w-full px-2 py-1 text-xs font-mono rounded border bg-white dark:bg-slate-950"
                            :class="row.field_errors?.monthly_salary ? 'border-red-500 bg-red-50/60' : 'border-gray-300 dark:border-slate-700'"
                          />
                          <p v-if="row.field_errors?.monthly_salary" class="text-[10px] text-red-600">{{ row.field_errors.monthly_salary }}</p>
                          <input
                            v-model="row.account_number"
                            @input="markEdited"
                            type="text"
                            placeholder="No. Rek BCA (10 digit)*"
                            class="w-full px-2 py-1 text-xs font-mono rounded border bg-white dark:bg-slate-950"
                            :class="row.field_errors?.account_number ? 'border-red-500 bg-red-50/60' : 'border-gray-300 dark:border-slate-700'"
                          />
                          <p v-if="row.field_errors?.account_number" class="text-[10px] text-red-600">{{ row.field_errors.account_number }}</p>
                        </template>
                      </template>
                      <template v-else>
                        <div v-if="row.employment_type === 'Vendor'" class="text-gray-700 dark:text-slate-300">
                          Vendor: <strong>{{ row.vendor_name }}</strong>
                        </div>
                        <div v-else class="text-[11px] font-mono text-gray-700 dark:text-slate-300">
                          <div>Rp {{ Number(row.monthly_salary || 0).toLocaleString("id-ID") }}</div>
                          <div class="text-gray-500">BCA ******{{ (row.account_number || "").slice(-4) }}</div>
                        </div>
                      </template>
                    </td>

                    <!-- Auto-filled preview (DOB, Gender from NIK, Role=Employee) -->
                    <td class="px-2.5 py-2 align-top text-[11px] text-gray-600 dark:text-slate-300 space-y-0.5">
                      <div>
                        <span class="text-gray-400">DOB:</span>
                        <span class="font-mono ml-1">{{ row.auto_filled?.date_of_birth || "—" }}</span>
                      </div>
                      <div>
                        <span class="text-gray-400">Gender:</span>
                        <span class="ml-1">{{ row.auto_filled?.gender_label || "—" }}</span>
                      </div>
                      <div>
                        <span class="inline-flex px-1.5 py-0.2 rounded bg-blue-50 dark:bg-blue-950/60 text-[#0C51D9] dark:text-blue-300 text-[10px] font-semibold">
                          {{ row.auto_filled?.role || "Employee" }}
                        </span>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>

          <!-- Step 3: Done & One-Time Password Download -->
          <template v-else-if="step === 3 && commitResult">
            <div class="text-center py-4 space-y-3">
              <CheckCircle2 class="w-12 h-12 text-emerald-600 mx-auto" />
              <h4 class="text-lg font-bold text-brand-dark dark:text-slate-100">Import Completed</h4>
              <p class="text-sm text-gray-600 dark:text-slate-300">
                Successfully imported <strong>{{ commitResult.imported_count }}</strong> employee(s).
                Skipped / Failed: <strong>{{ commitResult.failed_count }}</strong>.
              </p>
            </div>

            <div
              v-if="commitResult.credentials_token"
              class="rounded-[14px] border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 space-y-2.5"
            >
              <div class="flex items-start gap-2.5">
                <KeyRound class="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                <div class="text-xs text-amber-900 dark:text-amber-200">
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

            <div
              v-if="commitResult.error_token && commitResult.failed_count > 0"
              class="rounded-[14px] border border-red-200 dark:border-red-800 bg-red-50/50 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3"
            >
              <p class="text-xs text-red-700 dark:text-red-300">
                {{ commitResult.failed_count }} row(s) were skipped because of validation errors.
              </p>
              <button
                type="button"
                @click="handleDownloadErrors(commitResult.error_token)"
                :disabled="downloadingErrors"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-red-300 bg-white dark:bg-slate-900 text-red-700 dark:text-red-300 text-xs font-semibold hover:bg-red-50 cursor-pointer"
              >
                <Download class="w-3.5 h-3.5" />
                <span>Unduh laporan error (.xlsx)</span>
              </button>
            </div>
          </template>
        </div>

        <!-- Footer -->
        <div
          class="px-6 py-4 bg-gray-50 dark:bg-slate-800/60 border-t border-[#DCDEDD] dark:border-slate-700 flex items-center justify-between gap-2 shrink-0"
        >
          <button
            v-if="step === 2"
            type="button"
            @click="resetModal"
            class="px-4 py-2 rounded-[10px] border border-[#DCDEDD] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-gray-700 dark:text-slate-200 hover:bg-gray-100 cursor-pointer"
          >
            Upload Another File
          </button>
          <span v-else></span>

          <div class="flex items-center gap-2">
            <button
              type="button"
              @click="closeModal"
              class="px-4 py-2 rounded-[10px] border border-[#DCDEDD] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-brand-dark dark:text-slate-100 hover:bg-gray-100 cursor-pointer"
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
              :disabled="(!previewData?.summary?.valid_count && !hasUnsavedEdits) || committing || revalidating"
              @click="handleCommit"
              class="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#0C51D9] text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              <Loader2 v-if="committing" class="w-4 h-4 animate-spin" />
              <span>
                {{
                  committing
                    ? "Importing..."
                    : `Import ${previewData?.summary?.valid_count || 0} baris valid`
                }}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

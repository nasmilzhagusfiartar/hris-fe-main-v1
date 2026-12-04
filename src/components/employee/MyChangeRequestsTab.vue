<script setup>
import { ref } from "vue";
import {
  Clock,
  CheckCircle2,
  XCircle,
  Ban,
  Paperclip,
  Download,
  RotateCcw,
  FileText,
  AlertTriangle,
} from "lucide-vue-next";
import { useProfileChangeRequestStore } from "@/stores/profileChangeRequest";
import { useToastStore } from "@/stores/toast";

const props = defineProps({
  requests: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
});

const emit = defineEmits(["resubmit", "refresh"]);

const pcrStore = useProfileChangeRequestStore();
const toast = useToastStore();
const cancellingId = ref(null);

const statusBadge = (status) => {
  switch (status) {
    case "pending":
      return "bg-amber-100 text-amber-800 border border-amber-200";
    case "approved":
      return "bg-emerald-100 text-emerald-800 border border-emerald-200";
    case "rejected":
      return "bg-red-100 text-red-800 border border-red-200";
    case "cancelled":
      return "bg-gray-100 text-gray-600 border border-gray-200";
    default:
      return "bg-gray-100 text-gray-700";
  }
};

const statusIcon = (status) => {
  switch (status) {
    case "pending":
      return Clock;
    case "approved":
      return CheckCircle2;
    case "rejected":
      return XCircle;
    default:
      return Ban;
  }
};

const formatDisplayValue = (val) => {
  if (val === null || val === undefined || val === "") return "—";
  if (Array.isArray(val)) {
    if (val.length === 0) return "None";
    return val
      .map((item) => {
        if (typeof item !== "object" || !item) return String(item);
        return (
          item.name ||
          item.institution ||
          item.company_name ||
          JSON.stringify(item)
        );
      })
      .join(", ");
  }
  if (typeof val === "boolean") return val ? "Yes" : "No";
  return String(val);
};

const handleCancel = async (req) => {
  cancellingId.value = req.id;
  try {
    await pcrStore.cancelMyRequest(req.id);
    toast.success("Change request cancelled.");
    emit("refresh");
  } catch (err) {
    toast.error(err?.response?.data?.message || "Failed to cancel request.");
  } finally {
    cancellingId.value = null;
  }
};

const handleDownload = async (reqId, att) => {
  try {
    await pcrStore.downloadAttachment(reqId, att.id, att.original_name);
  } catch {
    toast.error("Failed to download attachment.");
  }
};
</script>

<template>
  <div class="space-y-4">
    <div v-if="loading" class="bg-white border border-[#DCDEDD] rounded-[20px] p-10 text-center">
      <div class="w-8 h-8 border-4 border-blue-200 border-t-[#0C51D9] rounded-full animate-spin mx-auto mb-3"></div>
      <p class="text-sm text-gray-600">Loading your change requests...</p>
    </div>

    <div
      v-else-if="requests.length === 0"
      class="bg-white border border-[#DCDEDD] rounded-[20px] p-12 text-center space-y-2"
    >
      <FileText class="w-10 h-10 text-gray-300 mx-auto" />
      <h3 class="text-base font-bold text-brand-dark">No Change Requests Yet</h3>
      <p class="text-sm text-gray-500">
        When you request changes to protected profile fields (NIK, NPWP, Bank, Education, etc.), they will appear here.
      </p>
    </div>

    <div
      v-else
      v-for="req in requests"
      :key="req.id"
      class="bg-white border border-[#DCDEDD] rounded-[20px] p-5 space-y-4"
    >
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div class="flex items-center gap-2 flex-wrap">
            <h4 class="text-base font-bold text-brand-dark">
              {{ req.section_label }}
            </h4>
            <span
              class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize"
              :class="statusBadge(req.status)"
            >
              <component :is="statusIcon(req.status)" class="w-3.5 h-3.5" />
              {{ req.status }}
            </span>
          </div>
          <p class="text-xs text-gray-500 mt-1">
            Submitted on {{ req.created_at ? new Date(req.created_at).toLocaleString() : "-" }}
            <span v-if="req.reviewed_at">
              • Reviewed on {{ new Date(req.reviewed_at).toLocaleString() }}
              <span v-if="req.reviewer?.name"> by {{ req.reviewer.name }}</span>
            </span>
          </p>
        </div>

        <div class="flex items-center gap-2">
          <button
            v-if="req.status === 'pending'"
            type="button"
            :disabled="cancellingId === req.id"
            @click="handleCancel(req)"
            class="px-3.5 py-1.5 rounded-[10px] border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 disabled:opacity-60 cursor-pointer"
          >
            {{ cancellingId === req.id ? "Cancelling..." : "Cancel Request" }}
          </button>
          <button
            v-if="req.status === 'rejected'"
            type="button"
            @click="emit('resubmit', req)"
            class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[10px] bg-[#0C51D9] text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
          >
            <RotateCcw class="w-3.5 h-3.5" />
            Submit Again
          </button>
        </div>
      </div>

      <!-- HR Rejection / Review Note -->
      <div
        v-if="req.status === 'rejected' && req.review_note"
        class="p-3.5 rounded-[12px] bg-red-50 border border-red-200 flex items-start gap-2.5"
      >
        <AlertTriangle class="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
        <div>
          <p class="text-xs font-bold text-red-800">HR Rejection Reason</p>
          <p class="text-sm text-red-700 mt-0.5">{{ req.review_note }}</p>
        </div>
      </div>
      <div
        v-else-if="req.status === 'approved' && req.review_note"
        class="p-3 rounded-[12px] bg-emerald-50 border border-emerald-200 text-xs text-emerald-800"
      >
        <span class="font-bold">HR Note:</span> {{ req.review_note }}
      </div>

      <!-- Old -> New Comparison Table -->
      <div class="overflow-x-auto border border-gray-200 rounded-[12px]">
        <table class="w-full text-left text-xs">
          <thead class="bg-gray-50 text-gray-600">
            <tr>
              <th class="px-3.5 py-2.5 font-semibold">Field</th>
              <th class="px-3.5 py-2.5 font-semibold">Previous Value</th>
              <th class="px-3.5 py-2.5 font-semibold">Requested Value</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            <tr v-for="(change, idx) in req.changes" :key="idx">
              <td class="px-3.5 py-2.5 font-semibold text-brand-dark whitespace-nowrap">
                {{ change.label || change.field }}
              </td>
              <td class="px-3.5 py-2.5 text-gray-500">
                {{ formatDisplayValue(change.old_value) }}
              </td>
              <td class="px-3.5 py-2.5 font-semibold text-[#0C51D9]">
                {{ formatDisplayValue(change.new_value) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <p v-if="req.employee_note" class="text-xs text-gray-600">
        <span class="font-semibold text-brand-dark">Your Note:</span> {{ req.employee_note }}
      </p>

      <!-- Attachments -->
      <div v-if="req.attachments && req.attachments.length > 0" class="flex flex-wrap items-center gap-2 pt-1">
        <span class="text-xs font-semibold text-gray-500 inline-flex items-center gap-1">
          <Paperclip class="w-3.5 h-3.5" /> Attachments:
        </span>
        <button
          v-for="att in req.attachments"
          :key="att.id"
          type="button"
          @click="handleDownload(req.id, att)"
          class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-gray-200 bg-gray-50 hover:bg-blue-50 hover:border-blue-300 text-xs font-medium text-brand-dark cursor-pointer"
        >
          <Download class="w-3 h-3 text-[#0C51D9]" />
          <span class="truncate max-w-[180px]">{{ att.original_name }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

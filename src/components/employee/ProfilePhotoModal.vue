<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from "vue";
import { X, Upload, Trash2, Loader2, Camera, AlertCircle } from "lucide-vue-next";
import { useAuthStore } from "@/stores/auth";
import { useToastStore } from "@/stores/toast";
import { getImageUrl, handleImageError } from "@/helpers/imageHelper";

const props = defineProps<{
  open: boolean;
  currentPhoto?: string | null;
  userName?: string;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "updated", newPhotoUrl: string | null): void;
}>();

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

const authStore = useAuthStore();
const toast = useToastStore();

const fileInputRef = ref<HTMLInputElement | null>(null);
const selectedFile = ref<File | null>(null);
const previewObjectUrl = ref<string | null>(null);
const validationError = ref<string | null>(null);
const saving = ref(false);
const removing = ref(false);
const confirmRemove = ref(false);

const revokePreview = () => {
  if (previewObjectUrl.value) {
    URL.revokeObjectURL(previewObjectUrl.value);
    previewObjectUrl.value = null;
  }
};

const resetState = () => {
  revokePreview();
  selectedFile.value = null;
  validationError.value = null;
  confirmRemove.value = false;
  if (fileInputRef.value) {
    fileInputRef.value.value = "";
  }
};

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      resetState();
    }
  }
);

onBeforeUnmount(() => {
  revokePreview();
});

const displayedPhotoUrl = computed(() => {
  if (previewObjectUrl.value) {
    return previewObjectUrl.value;
  }
  return getImageUrl(props.currentPhoto, props.userName || "User");
});

const hasExistingPhoto = computed(() => {
  return Boolean(props.currentPhoto && String(props.currentPhoto).trim() !== "");
});

const handleFileSelect = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  validationError.value = null;
  confirmRemove.value = false;

  if (!file) {
    return;
  }

  if (!ALLOWED_TYPES.includes(file.type)) {
    validationError.value = "Unsupported file format. Please choose a JPG, PNG, or WebP image.";
    selectedFile.value = null;
    revokePreview();
    input.value = "";
    return;
  }

  if (file.size > MAX_SIZE_BYTES) {
    validationError.value = "File size exceeds 2 MB. Please choose a smaller image.";
    selectedFile.value = null;
    revokePreview();
    input.value = "";
    return;
  }

  revokePreview();
  selectedFile.value = file;
  previewObjectUrl.value = URL.createObjectURL(file);
};

const handleSave = async () => {
  if (!selectedFile.value || saving.value) return;

  saving.value = true;
  validationError.value = null;

  try {
    const newUrl = await authStore.uploadProfilePhoto(selectedFile.value);
    toast.success("Profile photo updated successfully.");
    emit("updated", newUrl);
    emit("close");
  } catch (err: any) {
    const serverErrors = err?.response?.data?.errors?.photo;
    const msg =
      (Array.isArray(serverErrors) && serverErrors[0]) ||
      err?.response?.data?.message ||
      "Failed to upload profile photo. Please try again.";
    validationError.value = msg;
    toast.error(msg);
  } finally {
    saving.value = false;
  }
};

const handleRemove = async () => {
  if (removing.value) return;

  removing.value = true;
  validationError.value = null;

  try {
    await authStore.deleteProfilePhoto();
    toast.success("Profile photo removed successfully.");
    emit("updated", null);
    emit("close");
  } catch (err: any) {
    const msg =
      err?.response?.data?.message || "Failed to remove profile photo. Please try again.";
    validationError.value = msg;
    toast.error(msg);
  } finally {
    removing.value = false;
    confirmRemove.value = false;
  }
};
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
      @click.self="emit('close')"
    >
      <div
        class="bg-white rounded-[20px] border border-[#DCDEDD] w-full max-w-md shadow-xl overflow-hidden"
      >
        <!-- Header -->
        <div class="flex items-center justify-between px-6 py-4 border-b border-[#DCDEDD]">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-[10px] bg-blue-50 text-[#0C51D9] flex items-center justify-center">
              <Camera class="w-4 h-4" />
            </div>
            <div>
              <h3 class="text-base font-bold text-brand-dark">Profile Photo</h3>
              <p class="text-xs text-gray-500">JPG, PNG, or WebP • Max 2 MB</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            @click="emit('close')"
            class="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- Body -->
        <div class="p-6 space-y-5">
          <!-- Avatar Preview -->
          <div class="flex flex-col items-center gap-3">
            <img
              :src="displayedPhotoUrl"
              :alt="userName || 'Profile photo'"
              @error="handleImageError($event, userName || 'User')"
              class="w-28 h-28 rounded-full object-cover border-2 border-[#DCDEDD] shadow-sm"
            />
            <p v-if="selectedFile" class="text-xs text-gray-600 truncate max-w-full">
              Selected: <span class="font-semibold">{{ selectedFile.name }}</span>
            </p>
          </div>

          <!-- Hidden File Input -->
          <input
            ref="fileInputRef"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            class="hidden"
            @change="handleFileSelect"
          />

          <!-- Error Alert -->
          <div
            v-if="validationError"
            class="flex items-start gap-2 rounded-[12px] bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700"
          >
            <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
            <span>{{ validationError }}</span>
          </div>

          <!-- Choose File Button -->
          <button
            type="button"
            :disabled="saving || removing"
            @click="fileInputRef?.click()"
            class="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[12px] border border-[#DCDEDD] bg-white text-brand-dark text-sm font-semibold hover:border-[#0C51D9] hover:text-[#0C51D9] transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Upload class="w-4 h-4" />
            <span>{{ selectedFile ? "Choose Another Photo" : "Choose Photo" }}</span>
          </button>

          <!-- Remove Confirmation -->
          <div
            v-if="confirmRemove"
            class="rounded-[12px] bg-amber-50 border border-amber-200 p-3.5 space-y-2.5"
          >
            <p class="text-xs text-amber-900 font-medium">
              Remove your current profile photo? Your avatar will revert to your initials.
            </p>
            <div class="flex items-center justify-end gap-2">
              <button
                type="button"
                :disabled="removing"
                @click="confirmRemove = false"
                class="px-3 py-1.5 rounded-[8px] border border-[#DCDEDD] bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                :disabled="removing"
                @click="handleRemove"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >
                <Loader2 v-if="removing" class="w-3.5 h-3.5 animate-spin" />
                <span>Confirm Remove</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div
          class="px-6 py-4 bg-gray-50 border-t border-[#DCDEDD] flex flex-wrap items-center justify-between gap-2"
        >
          <button
            v-if="hasExistingPhoto && !confirmRemove"
            type="button"
            :disabled="saving || removing"
            @click="confirmRemove = true"
            class="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] text-red-600 text-xs sm:text-sm font-semibold hover:bg-red-50 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Trash2 class="w-4 h-4" />
            <span>Remove Photo</span>
          </button>
          <span v-else></span>

          <div class="flex items-center gap-2">
            <button
              type="button"
              :disabled="saving || removing"
              @click="emit('close')"
              class="px-4 py-2 rounded-[10px] border border-[#DCDEDD] bg-white text-brand-dark text-sm font-semibold hover:bg-gray-100 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              :disabled="!selectedFile || saving || removing"
              @click="handleSave"
              class="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#0C51D9] text-white text-sm font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <Loader2 v-if="saving" class="w-4 h-4 animate-spin" />
              <span>{{ saving ? "Saving..." : "Save Photo" }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

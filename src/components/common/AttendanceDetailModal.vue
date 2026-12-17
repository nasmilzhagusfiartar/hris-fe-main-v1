<script setup>
import { ref, watch, onBeforeUnmount } from "vue";
import { X, Camera, MapPin, Clock, Loader2, ZoomIn } from "lucide-vue-next";
import { axiosInstance } from "@/plugins/axios";
import { formatDateShort, formatTime } from "@/utils/dateUtils";

const props = defineProps({
  open: { type: Boolean, default: false },
  attendance: { type: Object, default: null },
});

const emit = defineEmits(["close"]);

const inPhotoUrl = ref(null);
const outPhotoUrl = ref(null);
const loadingIn = ref(false);
const loadingOut = ref(false);
const errorIn = ref("");
const errorOut = ref("");
const lightboxUrl = ref(null);
const lightboxTitle = ref("");

const revokeUrls = () => {
  if (inPhotoUrl.value) {
    URL.revokeObjectURL(inPhotoUrl.value);
    inPhotoUrl.value = null;
  }
  if (outPhotoUrl.value) {
    URL.revokeObjectURL(outPhotoUrl.value);
    outPhotoUrl.value = null;
  }
  lightboxUrl.value = null;
};

const fetchPhoto = async (attendanceId, type) => {
  const isIn = type === "in";
  if (isIn) {
    loadingIn.value = true;
    errorIn.value = "";
  } else {
    loadingOut.value = true;
    errorOut.value = "";
  }

  try {
    const res = await axiosInstance.get(
      `/attendances/${attendanceId}/photo/${type}`,
      { responseType: "blob" }
    );
    const url = URL.createObjectURL(res.data);
    if (isIn) {
      inPhotoUrl.value = url;
    } else {
      outPhotoUrl.value = url;
    }
  } catch (err) {
    const msg =
      err?.response?.status === 403 || err?.response?.status === 404
        ? "Photo unavailable"
        : "Unable to load photo";
    if (isIn) errorIn.value = msg;
    else errorOut.value = msg;
  } finally {
    if (isIn) loadingIn.value = false;
    else loadingOut.value = false;
  }
};

watch(
  () => [props.open, props.attendance?.id],
  async ([isOpen]) => {
    revokeUrls();
    errorIn.value = "";
    errorOut.value = "";

    if (!isOpen || !props.attendance) return;

    const jobs = [];
    if (props.attendance.has_check_in_photo) {
      jobs.push(fetchPhoto(props.attendance.id, "in"));
    }
    if (props.attendance.has_check_out_photo) {
      jobs.push(fetchPhoto(props.attendance.id, "out"));
    }
    await Promise.all(jobs);
  },
  { immediate: true }
);

const openLightbox = (url, title) => {
  if (!url) return;
  lightboxUrl.value = url;
  lightboxTitle.value = title;
};

const closeModal = () => {
  revokeUrls();
  emit("close");
};

onBeforeUnmount(() => {
  revokeUrls();
});
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open && attendance"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto"
      @click.self="closeModal"
    >
      <div
        class="bg-white dark:bg-slate-900 border border-[#DCDEDD] dark:border-slate-700 rounded-[20px] w-full max-w-2xl shadow-xl overflow-hidden"
      >
        <!-- Header -->
        <div
          class="flex items-center justify-between px-5 py-4 border-b border-[#DCDEDD] dark:border-slate-700"
        >
          <div>
            <h3 class="text-base sm:text-lg font-bold text-brand-dark dark:text-slate-100">
              Attendance Detail &amp; Selfie Proof
            </h3>
            <p class="text-xs text-gray-500 dark:text-slate-400">
              {{ attendance.employee?.user?.name || "Employee" }} •
              {{ attendance.date ? formatDateShort(attendance.date) : "—" }}
            </p>
          </div>
          <button
            type="button"
            @click="closeModal"
            class="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- Body -->
        <div class="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
          <!-- Check-in & Check-out Photos Grid -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <!-- Clock In Card -->
            <div
              class="rounded-[14px] border border-[#DCDEDD] dark:border-slate-700 p-3.5 space-y-2.5 bg-gray-50/50 dark:bg-slate-800/40"
            >
              <div class="flex items-center justify-between text-xs">
                <span class="font-bold text-brand-dark dark:text-slate-100 inline-flex items-center gap-1.5">
                  <Camera class="w-3.5 h-3.5 text-emerald-600" />
                  Clock In Selfie
                </span>
                <span class="font-mono text-gray-600 dark:text-slate-300 inline-flex items-center gap-1">
                  <Clock class="w-3 h-3" />
                  {{ attendance.check_in ? formatTime(attendance.check_in) : "—" }}
                </span>
              </div>

              <div
                class="relative w-full h-44 rounded-[10px] overflow-hidden bg-gray-100 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 flex items-center justify-center"
              >
                <Loader2 v-if="loadingIn" class="w-6 h-6 text-[#0C51D9] animate-spin" />
                <button
                  v-else-if="inPhotoUrl"
                  type="button"
                  @click="openLightbox(inPhotoUrl, 'Clock In Selfie')"
                  class="group relative w-full h-full cursor-pointer"
                >
                  <img
                    :src="inPhotoUrl"
                    alt="Clock In Selfie"
                    class="w-full h-full object-cover"
                  />
                  <span
                    class="absolute bottom-2 right-2 px-2 py-1 rounded-md bg-black/65 text-white text-[11px] font-semibold inline-flex items-center gap-1 opacity-90 group-hover:opacity-100"
                  >
                    <ZoomIn class="w-3 h-3" />
                    Enlarge
                  </span>
                </button>
                <p v-else-if="errorIn" class="text-xs text-red-600 px-3 text-center">
                  {{ errorIn }}
                </p>
                <p
                  v-else-if="attendance.photo_purged || attendance.photo_purged_at"
                  class="text-xs text-amber-700 dark:text-amber-300 px-3 text-center font-medium"
                >
                  Photo removed after 90 days
                </p>
                <p v-else class="text-xs text-gray-400 dark:text-slate-500">
                  No photo
                </p>
              </div>

              <p
                v-if="attendance.check_in_lat && attendance.check_in_long"
                class="text-[11px] font-mono text-gray-500 dark:text-slate-400 inline-flex items-center gap-1"
              >
                <MapPin class="w-3 h-3 shrink-0" />
                {{ Number(attendance.check_in_lat).toFixed(5) }},
                {{ Number(attendance.check_in_long).toFixed(5) }}
              </p>
            </div>

            <!-- Clock Out Card -->
            <div
              class="rounded-[14px] border border-[#DCDEDD] dark:border-slate-700 p-3.5 space-y-2.5 bg-gray-50/50 dark:bg-slate-800/40"
            >
              <div class="flex items-center justify-between text-xs">
                <span class="font-bold text-brand-dark dark:text-slate-100 inline-flex items-center gap-1.5">
                  <Camera class="w-3.5 h-3.5 text-amber-600" />
                  Clock Out Selfie
                </span>
                <span class="font-mono text-gray-600 dark:text-slate-300 inline-flex items-center gap-1">
                  <Clock class="w-3 h-3" />
                  {{ attendance.check_out ? formatTime(attendance.check_out) : "—" }}
                </span>
              </div>

              <div
                class="relative w-full h-44 rounded-[10px] overflow-hidden bg-gray-100 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 flex items-center justify-center"
              >
                <Loader2 v-if="loadingOut" class="w-6 h-6 text-[#0C51D9] animate-spin" />
                <button
                  v-else-if="outPhotoUrl"
                  type="button"
                  @click="openLightbox(outPhotoUrl, 'Clock Out Selfie')"
                  class="group relative w-full h-full cursor-pointer"
                >
                  <img
                    :src="outPhotoUrl"
                    alt="Clock Out Selfie"
                    class="w-full h-full object-cover"
                  />
                  <span
                    class="absolute bottom-2 right-2 px-2 py-1 rounded-md bg-black/65 text-white text-[11px] font-semibold inline-flex items-center gap-1 opacity-90 group-hover:opacity-100"
                  >
                    <ZoomIn class="w-3 h-3" />
                    Enlarge
                  </span>
                </button>
                <p v-else-if="errorOut" class="text-xs text-red-600 px-3 text-center">
                  {{ errorOut }}
                </p>
                <p
                  v-else-if="(attendance.photo_purged || attendance.photo_purged_at) && attendance.check_out"
                  class="text-xs text-amber-700 dark:text-amber-300 px-3 text-center font-medium"
                >
                  Photo removed after 90 days
                </p>
                <p v-else class="text-xs text-gray-400 dark:text-slate-500">
                  No photo
                </p>
              </div>

              <p
                v-if="attendance.check_out_lat && attendance.check_out_long"
                class="text-[11px] font-mono text-gray-500 dark:text-slate-400 inline-flex items-center gap-1"
              >
                <MapPin class="w-3 h-3 shrink-0" />
                {{ Number(attendance.check_out_lat).toFixed(5) }},
                {{ Number(attendance.check_out_long).toFixed(5) }}
              </p>
            </div>
          </div>

          <div
            v-if="attendance.notes"
            class="rounded-[12px] bg-gray-50 dark:bg-slate-800/60 border border-[#DCDEDD] dark:border-slate-700 p-3 text-xs text-gray-700 dark:text-slate-300"
          >
            <span class="font-semibold">Notes: </span>{{ attendance.notes }}
          </div>
        </div>

        <!-- Footer -->
        <div
          class="px-5 py-3.5 bg-gray-50 dark:bg-slate-800/60 border-t border-[#DCDEDD] dark:border-slate-700 flex justify-end"
        >
          <button
            type="button"
            @click="closeModal"
            class="px-4 py-2 rounded-[10px] border border-[#DCDEDD] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-brand-dark dark:text-slate-100 hover:bg-gray-100 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>

      <!-- Full-size Lightbox Overlay -->
      <div
        v-if="lightboxUrl"
        class="fixed inset-0 z-[60] bg-black/85 flex flex-col items-center justify-center p-4"
        @click.self="lightboxUrl = null"
      >
        <div class="w-full max-w-2xl flex items-center justify-between text-white mb-2">
          <span class="text-sm font-bold">{{ lightboxTitle }}</span>
          <button
            type="button"
            @click="lightboxUrl = null"
            class="p-1.5 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
          >
            <X class="w-5 h-5" />
          </button>
        </div>
        <img
          :src="lightboxUrl"
          :alt="lightboxTitle"
          class="max-h-[80vh] max-w-full rounded-[14px] object-contain shadow-2xl"
        />
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch } from "vue";
import { X, Upload, Trash2, Plus, Send, Loader2, Paperclip, ArrowLeft, ArrowRight } from "lucide-vue-next";
import PhoneInput from "@/components/common/form/PhoneInput.vue";
import MonthYearPicker from "@/components/common/form/MonthYearPicker.vue";
import { useProfileChangeRequestStore } from "@/stores/profileChangeRequest";
import { useToastStore } from "@/stores/toast";

const props = defineProps({
  open: { type: Boolean, default: false },
  section: { type: String, default: "" },
  profile: { type: Object, default: null },
  initialPayload: { type: Object, default: null },
  pendingSections: { type: Object, default: () => new Set() },
  isVendor: { type: Boolean, default: false },
});

const emit = defineEmits(["close", "submitted"]);

const pcrStore = useProfileChangeRequestStore();
const toast = useToastStore();

const ALL_SECTIONS = [
  { key: "personal_identity", label: "Personal Identity", desc: "Full name, NIK, birth info, gender, marital status & dependents" },
  { key: "tax_bpjs", label: "Tax & BPJS", desc: "NPWP / Use NIK as NPWP, BPJS Health & Employment" },
  { key: "bank_information", label: "Bank Information", desc: "Bank name, account number & account holder name", hideForVendor: true },
  { key: "family_members", label: "Family Members", desc: "Spouse, children, parents & phone numbers" },
  { key: "educations", label: "Education History", desc: "Degrees, institutions, major & graduation years" },
  { key: "work_experiences", label: "Work Experience", desc: "Previous employers, positions & work periods" },
  { key: "certifications", label: "Certifications", desc: "Certificates, issuers & expiry dates" },
];

const BANK_OPTIONS = [
  { value: "bca", label: "BCA" },
  { value: "bni", label: "BNI" },
  { value: "bri", label: "BRI" },
  { value: "mandiri", label: "Mandiri" },
  { value: "cimb", label: "CIMB Niaga" },
  { value: "permata", label: "Permata" },
  { value: "danamon", label: "Danamon" },
  { value: "bsi", label: "BSI" },
  { value: "btn", label: "BTN" },
  { value: "ocbc", label: "OCBC NISP" },
];

const EDUCATION_LEVELS = [
  { value: "sd", label: "SD (Elementary)" },
  { value: "smp", label: "SMP (Junior High)" },
  { value: "sma_smk", label: "SMA / SMK (High School)" },
  { value: "d3", label: "D3 (Diploma 3)" },
  { value: "d4", label: "D4 (Diploma 4)" },
  { value: "s1", label: "S1 (Bachelor)" },
  { value: "s2", label: "S2 (Master)" },
  { value: "s3", label: "S3 (Doctorate)" },
];

const APPROVAL_SECTION_KEYS = new Set([
  "personal_identity",
  "tax_bpjs",
  "bank_information",
]);

const availableSections = computed(() =>
  ALL_SECTIONS.filter(
    (s) => APPROVAL_SECTION_KEYS.has(s.key) && !(s.hideForVendor && props.isVendor)
  )
);

const step = ref(1); // 1 = choose section, 2 = edit form
const activeSection = ref("personal_identity");
const openedWithPicker = ref(false);

const sectionTitle = computed(() => {
  const found = ALL_SECTIONS.find((s) => s.key === activeSection.value);
  return found ? found.label : activeSection.value;
});

const isSectionPending = (key) => {
  if (!props.pendingSections) return false;
  return props.pendingSections instanceof Set
    ? props.pendingSections.has(key)
    : Array.isArray(props.pendingSections) && props.pendingSections.includes(key);
};

const form = ref({});
const baselineSnapshot = ref({});
const employeeNote = ref("");
const files = ref([]);
const errors = ref({});
const submitting = ref(false);

const SENSITIVE_KEYS = new Set([
  "identity_number",
  "npwp",
  "bpjs_health_number",
  "bpjs_employment_number",
  "account_number",
]);

const maskDisplay = (val) => {
  if (!val) return "Not set";
  const str = String(val);
  if (str.includes("*")) return str;
  if (str.length <= 4) return "*".repeat(str.length);
  return `${"*".repeat(str.length - 4)}${str.slice(-4)}`;
};

const currentMasked = computed(() => {
  const p = props.profile || {};
  const bank = p.bank_information || {};
  return {
    identity_number: maskDisplay(p.identity_number),
    npwp: maskDisplay(p.npwp),
    bpjs_health_number: maskDisplay(p.bpjs_health_number),
    bpjs_employment_number: maskDisplay(p.bpjs_employment_number),
    account_number: maskDisplay(bank.account_number),
  };
});

const sanitizeInitSensitive = (val) => {
  if (!val || typeof val !== "string") return "";
  return val.includes("*") ? "" : val;
};

const maxDateOfBirth = computed(() => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 15);
  return d.toISOString().split("T")[0];
});

const hydrateForm = (secKey) => {
  const p = props.profile || {};
  const init = props.initialPayload && secKey === props.section ? props.initialPayload : null;
  errors.value = {};
  employeeNote.value = "";
  files.value = [];

  if (secKey === "personal_identity") {
    const base = {
      name: p.user?.name ?? "",
      place_of_birth: p.place_of_birth ?? "",
      date_of_birth: p.date_of_birth ? String(p.date_of_birth).slice(0, 10) : "",
      gender: p.gender ?? "male",
      marital_status: p.marital_status ?? "single",
      number_of_dependents: p.number_of_dependents ?? 0,
    };
    baselineSnapshot.value = { ...base };
    form.value = {
      name: init?.name ?? base.name,
      identity_number: sanitizeInitSensitive(init?.identity_number),
      place_of_birth: init?.place_of_birth ?? base.place_of_birth,
      date_of_birth: init?.date_of_birth ?? base.date_of_birth,
      gender: init?.gender ?? base.gender,
      marital_status: init?.marital_status ?? base.marital_status,
      number_of_dependents: init?.number_of_dependents ?? base.number_of_dependents,
    };
  } else if (secKey === "tax_bpjs") {
    baselineSnapshot.value = { use_nik_as_npwp: false };
    form.value = {
      use_nik_as_npwp: Boolean(init?.use_nik_as_npwp ?? false),
      npwp: sanitizeInitSensitive(init?.npwp),
      bpjs_health_number: sanitizeInitSensitive(init?.bpjs_health_number),
      bpjs_employment_number: sanitizeInitSensitive(init?.bpjs_employment_number),
    };
  } else if (secKey === "bank_information") {
    const bank = p.bank_information || {};
    const base = {
      bank_name: bank.bank_name ?? "bca",
      account_holder_name: bank.account_holder_name ?? (p.user?.name || ""),
    };
    baselineSnapshot.value = { ...base };
    form.value = {
      bank_name: init?.bank_name ?? base.bank_name,
      account_number: sanitizeInitSensitive(init?.account_number),
      account_holder_name: init?.account_holder_name ?? base.account_holder_name,
    };
  } else if (secKey === "family_members") {
    const mapFam = (list) =>
      (Array.isArray(list) ? list : []).map((m) => ({
        name: m.name || "",
        relationship: m.relationship || "spouse",
        date_of_birth: m.date_of_birth ? String(m.date_of_birth).slice(0, 10) : "",
        occupation: m.occupation || "",
        phone: m.phone || "",
        is_dependent: Boolean(m.is_dependent),
      }));
    baselineSnapshot.value = { family_members: mapFam(p.family_members) };
    form.value = {
      family_members: mapFam(Array.isArray(init?.family_members) ? init.family_members : p.family_members),
    };
  } else if (secKey === "educations") {
    const mapEdu = (list) =>
      (Array.isArray(list) ? list : []).map((e) => ({
        level: e.level || "s1",
        institution: e.institution || "",
        major: e.major || "",
        start_year: e.start_year || "",
        end_year: e.end_year || "",
        gpa: e.gpa ?? "",
        is_highest: Boolean(e.is_highest),
      }));
    const baseList = mapEdu(p.educations);
    baselineSnapshot.value = { educations: baseList };
    const initList = Array.isArray(init?.educations) ? mapEdu(init.educations) : baseList;
    form.value = {
      educations: initList.length
        ? initList.map((e) => ({ ...e }))
        : [{ level: "s1", institution: "", major: "", start_year: "", end_year: "", gpa: "", is_highest: true }],
    };
  } else if (secKey === "work_experiences") {
    const mapExp = (list) =>
      (Array.isArray(list) ? list : []).map((w) => ({
        company_name: w.company_name || "",
        position: w.position || "",
        start_month_year: w.start_month_year || "",
        end_month_year: w.end_month_year || "",
        currently_working: !w.end_month_year,
        job_description: w.job_description || "",
        reason_for_leaving: w.reason_for_leaving || "",
      }));
    baselineSnapshot.value = { work_experiences: mapExp(p.work_experiences) };
    form.value = {
      work_experiences: mapExp(Array.isArray(init?.work_experiences) ? init.work_experiences : p.work_experiences),
    };
  } else if (secKey === "certifications") {
    const mapCert = (list) =>
      (Array.isArray(list) ? list : []).map((c) => ({
        name: c.name || "",
        issuer: c.issuer || "",
        issued_date: c.issued_date ? String(c.issued_date).slice(0, 10) : "",
        expiry_date: c.expiry_date ? String(c.expiry_date).slice(0, 10) : "",
        certificate_number: c.certificate_number || "",
      }));
    baselineSnapshot.value = { certifications: mapCert(p.certifications) };
    form.value = {
      certifications: mapCert(Array.isArray(init?.certifications) ? init.certifications : p.certifications),
    };
  }
};

const normalizeVal = (val) => {
  if (val === null || val === undefined) return "";
  if (typeof val === "boolean") return val ? "1" : "0";
  return String(val).trim();
};

const changedPayload = computed(() => {
  const sec = activeSection.value;
  const f = form.value || {};
  const base = baselineSnapshot.value || {};
  const out = {};

  if (["family_members", "educations", "certifications"].includes(sec)) {
    const curJson = JSON.stringify(f[sec] || []);
    const baseJson = JSON.stringify(base[sec] || []);
    if (curJson !== baseJson) {
      out[sec] = f[sec] || [];
    }
    return out;
  }

  if (sec === "work_experiences") {
    const strip = (arr) =>
      (arr || []).map((w) => ({
        company_name: (w.company_name || "").trim(),
        position: (w.position || "").trim(),
        start_month_year: w.start_month_year || "",
        end_month_year: w.currently_working ? null : (w.end_month_year || null),
        job_description: w.job_description || null,
        reason_for_leaving: w.reason_for_leaving || null,
      }));
    const cur = strip(f.work_experiences);
    const prev = strip(base.work_experiences);
    if (JSON.stringify(cur) !== JSON.stringify(prev)) {
      out.work_experiences = cur;
    }
    return out;
  }

  for (const [key, val] of Object.entries(f)) {
    if (key === "use_nik_as_npwp") {
      if (Boolean(val)) {
        out.use_nik_as_npwp = true;
      }
      continue;
    }

    if (SENSITIVE_KEYS.has(key)) {
      const trimmed = normalizeVal(val);
      if (trimmed !== "" && !trimmed.includes("*")) {
        out[key] = trimmed;
      }
      continue;
    }

    if (normalizeVal(val) !== normalizeVal(base[key])) {
      out[key] = typeof val === "string" ? val.trim() : val;
    }
  }

  return out;
});

const hasChanges = computed(() => Object.keys(changedPayload.value).length > 0);

watch(
  () => [props.open, props.section, props.initialPayload],
  ([isOpen]) => {
    if (!isOpen) return;
    if (props.section) {
      openedWithPicker.value = false;
      activeSection.value = props.section;
      step.value = 2;
      hydrateForm(props.section);
    } else {
      openedWithPicker.value = true;
      step.value = 1;
      const firstAvailable = availableSections.value.find((s) => !isSectionPending(s.key));
      activeSection.value = firstAvailable ? firstAvailable.key : "";
    }
  }
);

const proceedToStep2 = () => {
  if (!activeSection.value || isSectionPending(activeSection.value)) {
    toast.warning("Please select an available section.");
    return;
  }
  hydrateForm(activeSection.value);
  step.value = 2;
};

const onFileChange = (e) => {
  const selected = Array.from(e.target.files || []);
  const combined = [...files.value, ...selected].slice(0, 3);
  for (const f of combined) {
    if (f.size > 2 * 1024 * 1024) {
      toast.error(`File "${f.name}" exceeds 2MB limit.`);
      return;
    }
  }
  files.value = combined;
  e.target.value = "";
};

const removeFile = (idx) => {
  files.value.splice(idx, 1);
};

const markHighestEducation = (idx) => {
  form.value.educations.forEach((e, i) => {
    e.is_highest = i === idx;
  });
};

const DIRECT_EDIT_SECTIONS = [
  "family_members",
  "educations",
  "work_experiences",
  "certifications",
];

const isDirectEditSection = computed(() =>
  DIRECT_EDIT_SECTIONS.includes(activeSection.value)
);

const submit = async () => {
  if (!hasChanges.value) {
    toast.warning("No changes detected.");
    return;
  }
  submitting.value = true;
  errors.value = {};
  try {
    const payload = { ...changedPayload.value };

    if (isDirectEditSection.value) {
      await pcrStore.updateDirectProfile(payload);
      toast.success("Profile updated successfully.");
    } else {
      await pcrStore.submitRequest(activeSection.value, payload, employeeNote.value, files.value);
      toast.success("Profile change request submitted for HR review.");
    }
    emit("submitted");
    emit("close");
  } catch (err) {
    const errData = err?.response?.data?.data?.errors || err?.response?.data?.errors || {};
    errors.value = errData;
    const firstErr = Object.values(errData)?.[0]?.[0];
    toast.error(firstErr || err?.response?.data?.message || "Failed to save profile changes.");
  } finally {
    submitting.value = false;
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
      <div class="bg-white rounded-[20px] border border-[#DCDEDD] w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl">
        <div class="flex items-center justify-between px-6 py-4 border-b border-[#DCDEDD] sticky top-0 bg-white z-10">
          <div>
            <h3 class="text-lg font-bold text-brand-dark">
              {{
                step === 1
                  ? "Request Profile Change"
                  : isDirectEditSection
                    ? `Edit — ${sectionTitle}`
                    : `Request Change — ${sectionTitle}`
              }}
            </h3>
            <p class="text-xs text-gray-500">
              {{
                step === 1
                  ? "Step 1 of 2: Choose the biodata section you want to update."
                  : isDirectEditSection
                    ? "Changes will be saved directly to your profile."
                    : "Changes will be reviewed by HR Head Office before updating your official record."
              }}
            </p>
          </div>
          <button
            type="button"
            @click="emit('close')"
            class="p-2 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 cursor-pointer"
          >
            <X class="w-5 h-5" />
          </button>
        </div>

        <!-- STEP 1: Choose Section -->
        <div v-if="step === 1" class="p-6 space-y-4">
          <div class="space-y-2">
            <label
              v-for="sec in availableSections"
              :key="sec.key"
              class="flex items-start gap-3 p-3.5 rounded-[14px] border transition-all"
              :class="
                isSectionPending(sec.key)
                  ? 'border-gray-200 bg-gray-50 opacity-60 cursor-not-allowed'
                  : activeSection === sec.key
                    ? 'border-[#0C51D9] bg-blue-50/40 ring-1 ring-[#0C51D9] cursor-pointer'
                    : 'border-[#DCDEDD] hover:border-gray-400 cursor-pointer'
              "
            >
              <input
                type="radio"
                name="pcr_section"
                :value="sec.key"
                :disabled="isSectionPending(sec.key)"
                v-model="activeSection"
                class="mt-1 w-4 h-4 accent-[#0C51D9]"
              />
              <div class="flex-1 min-w-0">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-sm font-bold text-brand-dark">{{ sec.label }}</span>
                  <span
                    v-if="isSectionPending(sec.key)"
                    class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-semibold shrink-0"
                  >
                    Pending review
                  </span>
                </div>
                <p class="text-xs text-gray-500 mt-0.5">{{ sec.desc }}</p>
              </div>
            </label>
          </div>

          <div class="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
            <button
              type="button"
              @click="emit('close')"
              class="px-4 py-2.5 rounded-[12px] border border-[#DCDEDD] text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              :disabled="!activeSection || isSectionPending(activeSection)"
              @click="proceedToStep2"
              class="inline-flex items-center gap-2 px-5 py-2.5 rounded-[12px] bg-[#0C51D9] text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              <span>Continue</span>
              <ArrowRight class="w-4 h-4" />
            </button>
          </div>
        </div>

        <!-- STEP 2: Change Form -->
        <form v-else @submit.prevent="submit" class="p-6 space-y-5">
          <!-- Personal Identity -->
          <div v-if="activeSection === 'personal_identity'" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="sm:col-span-2">
              <label class="block text-xs font-semibold text-brand-dark mb-1">Full Name *</label>
              <input v-model="form.name" type="text" required class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm" />
              <p v-if="errors.name" class="text-xs text-red-600 mt-1">{{ errors.name[0] }}</p>
            </div>
            <div>
              <label class="block text-xs font-semibold text-brand-dark mb-1">Identity Number (NIK)</label>
              <p class="text-[11px] text-gray-500 mb-1">
                Current: <span class="font-mono font-semibold text-gray-700">{{ currentMasked.identity_number }}</span>
              </p>
              <input
                v-model="form.identity_number"
                type="text"
                placeholder="Leave blank to keep current value"
                class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm"
              />
              <p class="text-[11px] text-gray-400 mt-0.5">Leave blank to keep current value</p>
              <p v-if="errors.identity_number" class="text-xs text-red-600 mt-1">{{ errors.identity_number[0] }}</p>
            </div>
            <div>
              <label class="block text-xs font-semibold text-brand-dark mb-1">Gender *</label>
              <select v-model="form.gender" class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm bg-white">
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-semibold text-brand-dark mb-1">Place of Birth *</label>
              <input v-model="form.place_of_birth" type="text" required class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-brand-dark mb-1">Date of Birth *</label>
              <input v-model="form.date_of_birth" :max="maxDateOfBirth" type="date" required class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm" />
              <p v-if="errors.date_of_birth" class="text-xs text-red-600 mt-1">{{ errors.date_of_birth[0] }}</p>
            </div>
            <div>
              <label class="block text-xs font-semibold text-brand-dark mb-1">Marital Status</label>
              <select v-model="form.marital_status" class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm bg-white">
                <option value="single">Single</option>
                <option value="married">Married</option>
                <option value="divorced">Divorced</option>
                <option value="widowed">Widowed</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-semibold text-brand-dark mb-1">Number of Dependents (0-3)</label>
              <input v-model.number="form.number_of_dependents" type="number" min="0" max="3" class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm" />
            </div>
          </div>

          <!-- Tax & BPJS -->
          <div v-else-if="activeSection === 'tax_bpjs'" class="space-y-4">
            <label class="inline-flex items-center gap-2 text-sm font-semibold text-brand-dark cursor-pointer">
              <input v-model="form.use_nik_as_npwp" type="checkbox" class="w-4 h-4 rounded border-gray-300 text-[#0C51D9]" />
              <span>Use NIK as NPWP (16 digits)</span>
            </label>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="sm:col-span-2">
                <label class="block text-xs font-semibold text-brand-dark mb-1">NPWP (15–16 digits)</label>
                <p class="text-[11px] text-gray-500 mb-1">
                  Current: <span class="font-mono font-semibold text-gray-700">{{ currentMasked.npwp }}</span>
                </p>
                <input
                  v-model="form.npwp"
                  :disabled="form.use_nik_as_npwp"
                  type="text"
                  placeholder="Leave blank to keep current value"
                  class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm disabled:bg-gray-100"
                />
                <p class="text-[11px] text-gray-400 mt-0.5">Leave blank to keep current value</p>
                <p v-if="errors.npwp" class="text-xs text-red-600 mt-1">{{ errors.npwp[0] }}</p>
              </div>
              <div>
                <label class="block text-xs font-semibold text-brand-dark mb-1">BPJS Health Number</label>
                <p class="text-[11px] text-gray-500 mb-1">
                  Current: <span class="font-mono font-semibold text-gray-700">{{ currentMasked.bpjs_health_number }}</span>
                </p>
                <input v-model="form.bpjs_health_number" type="text" placeholder="Leave blank to keep current value" class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-brand-dark mb-1">BPJS Employment Number</label>
                <p class="text-[11px] text-gray-500 mb-1">
                  Current: <span class="font-mono font-semibold text-gray-700">{{ currentMasked.bpjs_employment_number }}</span>
                </p>
                <input v-model="form.bpjs_employment_number" type="text" placeholder="Leave blank to keep current value" class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm" />
              </div>
            </div>
          </div>

          <!-- Bank Information -->
          <div v-else-if="activeSection === 'bank_information'" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-semibold text-brand-dark mb-1">Bank Name *</label>
              <select v-model="form.bank_name" class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm bg-white">
                <option v-for="b in BANK_OPTIONS" :key="b.value" :value="b.value">{{ b.label }}</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-semibold text-brand-dark mb-1">Account Number</label>
              <p class="text-[11px] text-gray-500 mb-1">
                Current: <span class="font-mono font-semibold text-gray-700">{{ currentMasked.account_number }}</span>
              </p>
              <input v-model="form.account_number" type="text" placeholder="Leave blank to keep current value" class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm" />
              <p class="text-[11px] text-gray-400 mt-0.5">Leave blank to keep current value</p>
              <p v-if="errors.account_number" class="text-xs text-red-600 mt-1">{{ errors.account_number[0] }}</p>
            </div>
            <div class="sm:col-span-2">
              <label class="block text-xs font-semibold text-brand-dark mb-1">Account Holder Name *</label>
              <input v-model="form.account_holder_name" type="text" required class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm" />
            </div>
          </div>

          <!-- Family Members -->
          <div v-else-if="activeSection === 'family_members'" class="space-y-3">
            <div class="flex justify-between items-center">
              <p class="text-xs text-gray-500">Add, edit, or remove family member entries.</p>
              <button
                type="button"
                @click="form.family_members.push({ name: '', relationship: 'spouse', date_of_birth: '', occupation: '', phone: '', is_dependent: false })"
                class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 text-[#0C51D9] text-xs font-semibold hover:bg-blue-100 cursor-pointer"
              >
                <Plus class="w-3.5 h-3.5" /> Add Member
              </button>
            </div>
            <div
              v-for="(fam, idx) in form.family_members"
              :key="idx"
              class="border border-gray-200 rounded-[12px] p-4 bg-gray-50/40 space-y-3"
            >
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-semibold mb-1">Full Name *</label>
                  <input v-model="fam.name" type="text" required class="w-full px-3 py-2 border border-[#DCDEDD] rounded-lg bg-white text-sm" />
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">Relationship *</label>
                  <select v-model="fam.relationship" class="w-full px-3 py-2 border border-[#DCDEDD] rounded-lg bg-white text-sm">
                    <option value="spouse">Spouse</option>
                    <option value="child">Child</option>
                    <option value="parent">Parent</option>
                    <option value="sibling">Sibling</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">Date of Birth</label>
                  <input v-model="fam.date_of_birth" type="date" class="w-full px-3 py-2 border border-[#DCDEDD] rounded-lg bg-white text-sm" />
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">Occupation</label>
                  <input v-model="fam.occupation" type="text" class="w-full px-3 py-2 border border-[#DCDEDD] rounded-lg bg-white text-sm" />
                </div>
                <div class="sm:col-span-2">
                  <PhoneInput v-model="fam.phone" label="Phone Number (Optional)" placeholder="081234567890" />
                </div>
              </div>
              <div class="flex items-center justify-between">
                <label class="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input v-model="fam.is_dependent" type="checkbox" class="w-4 h-4 rounded" />
                  <span>Tax / BPJS Dependent</span>
                </label>
                <button type="button" @click="form.family_members.splice(idx, 1)" class="text-xs text-red-600 font-semibold inline-flex items-center gap-1 cursor-pointer">
                  <Trash2 class="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            </div>
          </div>

          <!-- Educations -->
          <div v-else-if="activeSection === 'educations'" class="space-y-3">
            <div class="flex justify-between items-center">
              <p class="text-xs text-gray-500">Mark exactly one entry as your highest education.</p>
              <button
                type="button"
                @click="form.educations.push({ level: 's1', institution: '', major: '', start_year: '', end_year: '', gpa: '', is_highest: form.educations.length === 0 })"
                class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 text-[#0C51D9] text-xs font-semibold hover:bg-blue-100 cursor-pointer"
              >
                <Plus class="w-3.5 h-3.5" /> Add Education
              </button>
            </div>
            <div
              v-for="(edu, idx) in form.educations"
              :key="idx"
              class="border border-gray-200 rounded-[12px] p-4 bg-gray-50/40 space-y-3"
            >
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label class="block text-xs font-semibold mb-1">Level *</label>
                  <select v-model="edu.level" class="w-full px-3 py-2 border border-[#DCDEDD] rounded-lg bg-white text-sm">
                    <option v-for="l in EDUCATION_LEVELS" :key="l.value" :value="l.value">{{ l.label }}</option>
                  </select>
                </div>
                <div class="sm:col-span-2">
                  <label class="block text-xs font-semibold mb-1">Institution *</label>
                  <input v-model="edu.institution" type="text" required class="w-full px-3 py-2 border border-[#DCDEDD] rounded-lg bg-white text-sm" />
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">Major</label>
                  <input v-model="edu.major" type="text" class="w-full px-3 py-2 border border-[#DCDEDD] rounded-lg bg-white text-sm" />
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">Start Year *</label>
                  <input v-model.number="edu.start_year" type="number" min="1950" required class="w-full px-3 py-2 border border-[#DCDEDD] rounded-lg bg-white text-sm" />
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">End Year</label>
                  <input v-model.number="edu.end_year" type="number" min="1950" class="w-full px-3 py-2 border border-[#DCDEDD] rounded-lg bg-white text-sm" />
                </div>
              </div>
              <div class="flex items-center justify-between">
                <label class="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input type="radio" name="highest_edu" :checked="edu.is_highest" @change="markHighestEducation(idx)" class="w-4 h-4" />
                  <span>Highest Education</span>
                </label>
                <button v-if="form.educations.length > 1" type="button" @click="form.educations.splice(idx, 1)" class="text-xs text-red-600 font-semibold inline-flex items-center gap-1 cursor-pointer">
                  <Trash2 class="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            </div>
          </div>

          <!-- Work Experiences -->
          <div v-else-if="activeSection === 'work_experiences'" class="space-y-3">
            <div class="flex justify-between items-center">
              <p class="text-xs text-gray-500">Update your previous work experience records.</p>
              <button
                type="button"
                @click="form.work_experiences.push({ company_name: '', position: '', start_month_year: '', end_month_year: '', currently_working: false, job_description: '', reason_for_leaving: '' })"
                class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 text-[#0C51D9] text-xs font-semibold hover:bg-blue-100 cursor-pointer"
              >
                <Plus class="w-3.5 h-3.5" /> Add Experience
              </button>
            </div>
            <div
              v-for="(exp, idx) in form.work_experiences"
              :key="idx"
              class="border border-gray-200 rounded-[12px] p-4 bg-gray-50/40 space-y-3"
            >
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-semibold mb-1">Company Name *</label>
                  <input v-model="exp.company_name" type="text" required class="w-full px-3 py-2 border border-[#DCDEDD] rounded-lg bg-white text-sm" />
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">Position *</label>
                  <input v-model="exp.position" type="text" required class="w-full px-3 py-2 border border-[#DCDEDD] rounded-lg bg-white text-sm" />
                </div>
                <MonthYearPicker v-model="exp.start_month_year" label="Start Month & Year" :required="true" />
                <div>
                  <MonthYearPicker v-model="exp.end_month_year" label="End Month & Year" :disabled="exp.currently_working" />
                  <label class="inline-flex items-center gap-2 text-xs mt-1.5 cursor-pointer">
                    <input v-model="exp.currently_working" @change="exp.currently_working && (exp.end_month_year = '')" type="checkbox" class="w-3.5 h-3.5 rounded" />
                    <span>I currently work here</span>
                  </label>
                </div>
              </div>
              <div class="flex justify-end">
                <button type="button" @click="form.work_experiences.splice(idx, 1)" class="text-xs text-red-600 font-semibold inline-flex items-center gap-1 cursor-pointer">
                  <Trash2 class="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            </div>
          </div>

          <!-- Certifications -->
          <div v-else-if="activeSection === 'certifications'" class="space-y-3">
            <div class="flex justify-between items-center">
              <p class="text-xs text-gray-500">Add or update your professional certifications.</p>
              <button
                type="button"
                @click="form.certifications.push({ name: '', issuer: '', issued_date: '', expiry_date: '', certificate_number: '' })"
                class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 text-[#0C51D9] text-xs font-semibold hover:bg-blue-100 cursor-pointer"
              >
                <Plus class="w-3.5 h-3.5" /> Add Certification
              </button>
            </div>
            <div
              v-for="(cert, idx) in form.certifications"
              :key="idx"
              class="border border-gray-200 rounded-[12px] p-4 bg-gray-50/40 space-y-3"
            >
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-semibold mb-1">Certification Name *</label>
                  <input v-model="cert.name" type="text" required class="w-full px-3 py-2 border border-[#DCDEDD] rounded-lg bg-white text-sm" />
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">Issuer *</label>
                  <input v-model="cert.issuer" type="text" required class="w-full px-3 py-2 border border-[#DCDEDD] rounded-lg bg-white text-sm" />
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">Issued Date *</label>
                  <input v-model="cert.issued_date" type="date" required class="w-full px-3 py-2 border border-[#DCDEDD] rounded-lg bg-white text-sm" />
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">Expiry Date</label>
                  <input v-model="cert.expiry_date" type="date" class="w-full px-3 py-2 border border-[#DCDEDD] rounded-lg bg-white text-sm" />
                </div>
                <div class="sm:col-span-2">
                  <label class="block text-xs font-semibold mb-1">Certificate Number</label>
                  <input v-model="cert.certificate_number" type="text" class="w-full px-3 py-2 border border-[#DCDEDD] rounded-lg bg-white text-sm" />
                </div>
              </div>
              <div class="flex justify-end">
                <button type="button" @click="form.certifications.splice(idx, 1)" class="text-xs text-red-600 font-semibold inline-flex items-center gap-1 cursor-pointer">
                  <Trash2 class="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            </div>
          </div>

          <!-- Supporting Attachments -->
          <div class="border-t border-gray-100 pt-4 space-y-2.5">
            <label class="block text-xs font-semibold text-brand-dark">
              Supporting Documents (Optional — JPG, PNG, PDF, max 2MB each, up to 3 files)
            </label>
          <!-- Optional Supporting Documents (only for HR-approved sections) -->
          <div v-if="!isDirectEditSection" class="space-y-2">
            <div class="flex items-center gap-3">
              <label
                class="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] border border-dashed border-[#0C51D9] bg-blue-50/50 text-[#0C51D9] text-xs font-semibold hover:bg-blue-50 cursor-pointer"
                :class="files.length >= 3 ? 'opacity-50 pointer-events-none' : ''"
              >
                <Upload class="w-4 h-4" />
                <span>Upload File ({{ files.length }}/3)</span>
                <input type="file" accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf" multiple class="hidden" @change="onFileChange" />
              </label>
            </div>
            <div v-if="files.length > 0" class="flex flex-wrap gap-2">
              <span
                v-for="(f, idx) in files"
                :key="idx"
                class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-100 text-xs font-medium text-brand-dark"
              >
                <Paperclip class="w-3 h-3 text-gray-500" />
                <span class="truncate max-w-[180px]">{{ f.name }}</span>
                <button type="button" @click="removeFile(idx)" class="text-red-500 hover:text-red-700 cursor-pointer">
                  <X class="w-3.5 h-3.5" />
                </button>
              </span>
            </div>
          </div>

          <!-- Optional Employee Note (only for HR-approved sections) -->
          <div v-if="!isDirectEditSection">
            <label class="block text-xs font-semibold text-brand-dark mb-1">Note for HR (Optional)</label>
            <textarea
              v-model="employeeNote"
              rows="2"
              placeholder="Explain the reason for this update..."
              class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm focus:border-[#0C51D9] focus:outline-none"
            ></textarea>
          </div>

          <div class="flex items-center justify-between gap-3 pt-4 border-t border-gray-100">
            <button
              v-if="openedWithPicker"
              type="button"
              @click="step = 1"
              class="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[12px] border border-[#DCDEDD] text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              <ArrowLeft class="w-4 h-4" />
              <span>Back</span>
            </button>
            <div v-else></div>
          <!-- Optional Supporting Documents (only for HR-approved sections) -->
          <div v-if="!isDirectEditSection" class="space-y-2">
            <div class="flex items-center gap-3">
              <span v-if="!hasChanges" class="text-xs text-gray-400 font-medium">
                No changes detected
              </span>
              <button
                type="button"
                @click="emit('close')"
                class="px-4 py-2.5 rounded-[12px] border border-[#DCDEDD] text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                :disabled="submitting || !hasChanges"
                class="inline-flex items-center gap-2 px-5 py-2.5 rounded-[12px] bg-[#0C51D9] text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <Loader2 v-if="submitting" class="w-4 h-4 animate-spin" />
                <Send v-else class="w-4 h-4" />
                <span>{{
                  submitting
                    ? isDirectEditSection
                      ? "Saving..."
                      : "Submitting..."
                    : isDirectEditSection
                      ? "Save Changes"
                      : "Submit Request"
                }}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  </Teleport>
</template>

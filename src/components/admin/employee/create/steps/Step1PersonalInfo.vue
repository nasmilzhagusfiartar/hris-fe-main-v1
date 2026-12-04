<script setup lang="ts">
import { Input, PasswordInput, TextArea, Select } from "@/components/common/form";
import PhoneInput from "@/components/common/form/PhoneInput.vue";
import {
  User,
  Mail,
  Lock,
  Phone,
  Calendar,
  Heart,
  MapPin,
  Hash,
  Building2,
  Camera,
  FolderOpen,
  X,
  GraduationCap,
  Plus,
  Trash2,
  Shield,
  Users,
  Award,
  ChevronDown,
  ChevronUp,
} from "lucide-vue-next";
import { ref, computed, watch } from "vue";
import { can } from "@/helpers/permissionHelper";
import { useToastStore } from "@/stores/toast";
import { focusAndHighlightField } from "@/utils/focusFormField";
import { getImageUrl, handleImageError } from "@/helpers/imageHelper";

const toast = useToastStore();

interface Props {
  modelValue: any;
  errors?: any;
  focusTarget?: { field: string; nonce: number } | null;
  isEdit?: boolean;
  currentMasked?: Record<string, string>;
}

const props = defineProps<Props>();
const emit = defineEmits(["update:modelValue"]);

const form = computed({
  get: () => props.modelValue,
  set: (value) => emit("update:modelValue", value),
});

// Profile photo handling
const profilePhotoInput = ref<HTMLInputElement | null>(null);

const maxDateOfBirth = computed(() => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 15);
  return d.toISOString().split("T")[0];
});

const handlePhotoSelect = (e: Event) => {
  const target = e.target as HTMLInputElement;
  const file = target.files?.[0];

  if (file) {
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Profile photo size must not exceed 2MB (2048 KB).");
      if (profilePhotoInput.value) {
        profilePhotoInput.value.value = "";
      }
      return;
    }
    form.value.profile_photo = file;
    form.value.profile_photo_url = URL.createObjectURL(file);
  }
};

const deletePhoto = () => {
  form.value.profile_photo = null;
  form.value.profile_photo_url = "";
  if (profilePhotoInput.value) {
    profilePhotoInput.value.value = "";
  }
};

const canManageEducation = computed(
  () => can("employee-create") || can("employee-edit")
);

const currentYear = new Date().getFullYear();

const educationLevelOptions = [
  { value: "sd", label: "SD (Elementary)" },
  { value: "smp", label: "SMP (Junior High)" },
  { value: "sma_smk", label: "SMA / SMK (High School)" },
  { value: "d3", label: "D3 (Diploma 3)" },
  { value: "d4", label: "D4 (Diploma 4)" },
  { value: "s1", label: "S1 (Bachelor)" },
  { value: "s2", label: "S2 (Master)" },
  { value: "s3", label: "S3 (Doctorate)" },
  { value: "other", label: "Other" },
];

const addEducationRow = () => {
  if (!Array.isArray(form.value.educations)) {
    form.value.educations = [];
  }
  form.value.educations.push({
    id: null,
    level: "",
    institution: "",
    major: "",
    start_year: "",
    end_year: "",
    gpa: "",
    is_highest: form.value.educations.length === 0,
  });
};

// Accordion toggles for extended biodata sections
const openSections = ref({
  identityTax: true,
  family: false,
  certifications: false,
});

const sameAsIdAddress = ref(false);
watch(sameAsIdAddress, (checked) => {
  if (checked) {
    form.value.domicile_address = form.value.address || "";
  }
});
watch(
  () => form.value.address,
  (val) => {
    if (sameAsIdAddress.value) {
      form.value.domicile_address = val || "";
    }
  }
);

const useNikAsNpwp = ref(false);
watch(useNikAsNpwp, (checked) => {
  if (checked) {
    form.value.npwp = form.value.identity_number || "";
  }
});
watch(
  () => form.value.identity_number,
  (val) => {
    if (useNikAsNpwp.value) {
      form.value.npwp = val || "";
    }
  }
);

const IDENTITY_TAX_FIELDS = new Set([
  "npwp",
  "bpjs_health_number",
  "bpjs_employment_number",
  "marital_status",
  "number_of_dependents",
  "nationality",
  "religion",
  "blood_type",
  "domicile_address",
]);

watch(
  () => props.focusTarget,
  async (target) => {
    if (!target?.field) return;
    if (IDENTITY_TAX_FIELDS.has(target.field)) {
      openSections.value.identityTax = true;
    } else if (target.field.startsWith("family_members")) {
      openSections.value.family = true;
    } else if (target.field.startsWith("certifications")) {
      openSections.value.certifications = true;
    }
    await focusAndHighlightField(target.field);
  },
  { immediate: true }
);

const computedTaxStatus = computed(() => {
  const status = String(form.value?.marital_status || "").toLowerCase();
  if (!status) return "-";
  const dep = Math.max(0, Math.min(3, Number(form.value?.number_of_dependents || 0)));
  if (status === "married") return `K/${dep}`;
  if (["single", "divorced", "widowed"].includes(status)) return `TK/${dep}`;
  return "-";
});

const maritalStatusOptions = [
  { value: "", label: "Select marital status" },
  { value: "single", label: "Single" },
  { value: "married", label: "Married" },
  { value: "divorced", label: "Divorced" },
  { value: "widowed", label: "Widowed" },
];

const bloodTypeOptions = [
  { value: "", label: "Optional" },
  { value: "A", label: "A" },
  { value: "B", label: "B" },
  { value: "AB", label: "AB" },
  { value: "O", label: "O" },
];

const familyRelationshipOptions = [
  { value: "spouse", label: "Spouse" },
  { value: "child", label: "Child" },
  { value: "parent", label: "Parent" },
  { value: "sibling", label: "Sibling" },
];

const addFamilyMemberRow = () => {
  if (!Array.isArray(form.value.family_members)) {
    form.value.family_members = [];
  }
  form.value.family_members.push({
    id: null,
    name: "",
    relationship: "spouse",
    date_of_birth: "",
    occupation: "",
    phone: "",
    is_dependent: false,
  });
  openSections.value.family = true;
};

const removeFamilyMemberRow = (idx: number) => {
  if (!Array.isArray(form.value.family_members)) return;
  form.value.family_members.splice(idx, 1);
};

const addCertificationRow = () => {
  if (!Array.isArray(form.value.certifications)) {
    form.value.certifications = [];
  }
  form.value.certifications.push({
    id: null,
    name: "",
    issuer: "",
    issued_date: "",
    expiry_date: "",
    certificate_number: "",
  });
  openSections.value.certifications = true;
};

const removeCertificationRow = (idx: number) => {
  if (!Array.isArray(form.value.certifications)) return;
  form.value.certifications.splice(idx, 1);
};

const removeEducationRow = (index: number) => {
  if (!Array.isArray(form.value.educations) || form.value.educations.length <= 1) {
    return;
  }
  const wasHighest = Boolean(form.value.educations[index]?.is_highest);
  form.value.educations.splice(index, 1);
  if (wasHighest && form.value.educations.length > 0) {
    form.value.educations[0].is_highest = true;
  }
};

const setHighestEducation = (index: number) => {
  if (!Array.isArray(form.value.educations)) return;
  form.value.educations.forEach((edu: any, idx: number) => {
    edu.is_highest = idx === index;
  });
};
</script>

<template>
  <div class="flex flex-col xl:flex-row gap-6 items-start">
    <!-- Profile Photo Card (Horizontal compact card on <1280px, vertical sidebar card on >=1280px) -->
    <div class="w-full xl:w-72 shrink-0">
      <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-5 sm:p-6">
        <div class="flex items-center gap-3 mb-4 xl:mb-6">
          <div
            class="w-10 h-10 xl:w-12 xl:h-12 bg-purple-50 rounded-[12px] flex items-center justify-center shrink-0"
          >
            <Camera class="w-5 h-5 xl:w-6 xl:h-6 text-purple-600" />
          </div>
          <div class="min-w-0">
            <h3 class="text-brand-dark text-lg xl:text-xl font-bold truncate">Profile Photo</h3>
            <p class="text-brand-light text-xs xl:text-sm font-normal">Upload employee photo</p>
          </div>
        </div>

        <div class="flex flex-col sm:flex-row xl:flex-col items-center gap-4 xl:gap-0">
          <!-- Photo Placeholder -->
          <div
            v-if="!form.profile_photo_url"
            class="w-24 h-24 sm:w-28 sm:h-28 xl:w-44 xl:h-44 bg-gray-100 border-2 border-dashed border-[#DCDEDD] rounded-full flex items-center justify-center shrink-0 xl:mb-4"
          >
            <Camera class="w-10 h-10 xl:w-14 xl:h-14 text-gray-400" />
          </div>

          <!-- Selected Photo Container -->
          <div v-else class="shrink-0 xl:mb-4">
            <div class="relative w-24 h-24 sm:w-28 sm:h-28 xl:w-44 xl:h-44">
              <img
                :src="getImageUrl(form.profile_photo_url, form.name || 'Employee')"
                alt="Profile"
                @error="handleImageError($event, form.name || 'Employee')"
                class="w-full h-full rounded-full object-cover border-2 border-[#DCDEDD]"
              />
              <button
                type="button"
                @click="deletePhoto"
                class="absolute -top-1 -right-1 w-7 h-7 xl:w-8 xl:h-8 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors flex items-center justify-center"
              >
                <X class="w-4 h-4" />
              </button>
            </div>
          </div>

          <div class="flex flex-col gap-2.5 items-center sm:items-start xl:items-center min-w-0">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              class="hidden"
              ref="profilePhotoInput"
              @change="handlePhotoSelect"
            />
            <button
              type="button"
              @click="profilePhotoInput?.click()"
              class="border border-[#DCDEDD] rounded-[8px] hover:border-[#0C51D9] hover:border-2 hover:bg-gray-50 transition-all duration-300 px-5 py-2.5 flex items-center gap-2 cursor-pointer"
            >
              <FolderOpen class="w-4 h-4 text-gray-600 shrink-0" />
              <span class="text-brand-dark text-sm xl:text-base font-semibold whitespace-nowrap">Browse Photo</span>
            </button>
            <p class="text-brand-light text-xs text-center sm:text-left xl:text-center">
              JPG, PNG, WEBP up to 2MB<br class="hidden xl:inline" />
              <span class="xl:hidden"> &bull; </span>Recommended: 400x400px
            </p>
            <p v-if="errors?.profile_photo" class="text-red-500 text-xs text-center sm:text-left xl:text-center font-medium mt-1">
              {{ Array.isArray(errors.profile_photo) ? errors.profile_photo.join(', ') : errors.profile_photo }}
            </p>
          </div>
        </div>
      </div>
    </div>

    <!-- Form Section -->
    <div class="flex-1 w-full min-w-0">
      <!-- Account Credentials Section -->
      <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6 mb-6">
        <div class="flex items-center gap-3 mb-6">
          <div
            class="w-12 h-12 bg-purple-50 rounded-[12px] flex items-center justify-center"
          >
            <Lock class="w-6 h-6 text-purple-600" />
          </div>
          <div>
            <h3 class="text-brand-dark text-xl font-bold">Account Credentials</h3>
            <p class="text-brand-light text-sm font-normal">
              Login information and account details
            </p>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div class="mb-4">
            <Input
              id="name"
              name="name"
              type="text"
              v-model="form.name"
              label="Full Name *"
              placeholder="Enter full name"
              :error="errors?.name?.join(', ')"
              required
            >
              <template #icon>
                <User class="h-5 w-5 text-gray-400" />
              </template>
            </Input>
          </div>

          <div class="mb-4">
            <Input
              id="email"
              name="email"
              type="email"
              v-model="form.email"
              label="Email Address *"
              placeholder="employee@company.com"
              :error="errors?.email?.join(', ')"
              required
            >
              <template #icon>
                <Mail class="h-5 w-5 text-gray-400" />
              </template>
            </Input>
          </div>

          <div class="mb-4">
            <PasswordInput
              id="password"
              name="password"
              v-model="form.password"
              label="Password *"
              placeholder="Enter password (min. 8 characters)"
              autocomplete="new-password"
              :error="errors?.password?.join(', ')"
              required
            >
              <template #icon>
                <Lock class="h-5 w-5 text-gray-400" />
              </template>
            </PasswordInput>
          </div>

          <div class="mb-4">
            <PasswordInput
              id="password_confirmation"
              name="password_confirmation"
              v-model="form.password_confirmation"
              label="Confirm Password *"
              placeholder="Confirm password"
              autocomplete="new-password"
              :error="errors?.password_confirmation?.join(', ')"
              required
            >
              <template #icon>
                <Lock class="h-5 w-5 text-gray-400" />
              </template>
            </PasswordInput>
          </div>

          <div class="mb-4 md:col-span-2">
            <p v-if="isEdit" class="text-xs text-gray-500 mb-1.5">
              Current:
              <span class="font-mono font-medium text-gray-700">
                {{ currentMasked?.identity_number || "Not set" }}
              </span>
            </p>
            <Input
              id="identity_number"
              name="identity_number"
              type="text"
              v-model="form.identity_number"
              :label="isEdit ? 'Identity Number (NIK/KTP)' : 'Identity Number (NIK/KTP) *'"
              :placeholder="isEdit ? 'Leave blank to keep current value' : 'Enter identity number'"
              :error="errors?.identity_number?.join(', ')"
              :required="!isEdit"
            >
              <template #icon>
                <Hash class="h-5 w-5 text-gray-400" />
              </template>
            </Input>
            <p v-if="isEdit" class="text-xs text-gray-500 mt-1">
              Leave blank to keep current value
            </p>
          </div>
        </div>
      </div>

      <!-- Personal Information Section -->
      <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6">
        <div class="flex items-center gap-3 mb-6">
          <div
            class="w-12 h-12 bg-blue-50 rounded-[12px] flex items-center justify-center"
          >
            <User class="w-6 h-6 text-blue-600" />
          </div>
          <div>
            <h3 class="text-brand-dark text-xl font-bold">Personal Information</h3>
            <p class="text-brand-light text-sm font-normal">
              Basic employee details and contact information
            </p>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div class="mb-4" data-field="phone">
            <PhoneInput
              id="phone"
              name="phone"
              v-model="form.phone"
              label="Phone Number"
              placeholder="081234567890"
              :required="true"
              :error="errors?.phone?.join(', ')"
              hint="Format: 08xxxxxxxxxx (10–13 digits)"
            />
          </div>

          <div class="mb-4">
            <Input
              id="date_of_birth"
              name="date_of_birth"
              type="date"
              :max="maxDateOfBirth"
              v-model="form.date_of_birth"
              label="Date of Birth *"
              :error="errors?.date_of_birth?.join(', ')"
            >
              <template #icon>
                <Calendar class="h-5 w-5 text-gray-400" />
              </template>
            </Input>
          </div>

          <div class="mb-4">
            <Input
              id="hobby"
              name="hobby"
              type="text"
              v-model="form.hobby"
              label="Hobby"
              placeholder="e.g. Reading, Swimming, Gaming"
              :error="errors?.hobby?.join(', ')"
            >
              <template #icon>
                <Heart class="h-5 w-5 text-gray-400" />
              </template>
            </Input>
          </div>

          <div class="mb-4">
            <Input
              id="place_of_birth"
              name="place_of_birth"
              type="text"
              v-model="form.place_of_birth"
              label="Place of Birth *"
              placeholder="e.g. Jakarta, Indonesia"
              :error="errors?.place_of_birth?.join(', ')"
            >
              <template #icon>
                <MapPin class="h-5 w-5 text-gray-400" />
              </template>
            </Input>
          </div>

          <!-- Gender (Full Width, clean radio indicator without overlapping pill) -->
          <div class="md:col-span-2 mb-4">
            <label class="block text-brand-dark text-base font-semibold mb-2">Gender *</label>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <!-- Male Option -->
              <label
                class="group relative flex items-center justify-between gap-3 w-full min-h-[58px] rounded-[16px] border border-[#DCDEDD] bg-white px-4 py-3 has-[:checked]:border-[#0C51D9] has-[:checked]:ring-2 has-[:checked]:ring-[#0C51D9]/20 has-[:checked]:bg-blue-50/40 transition-all duration-200 cursor-pointer"
              >
                <div class="flex items-center gap-3 min-w-0">
                  <div
                    class="w-10 h-10 bg-blue-50 rounded-[12px] flex items-center justify-center shrink-0"
                  >
                    <User class="w-5 h-5 text-blue-600" />
                  </div>
                  <span class="text-brand-dark text-base font-semibold truncate">Male</span>
                </div>
                <input
                  type="radio"
                  name="gender"
                  value="male"
                  class="sr-only"
                  v-model="form.gender"
                />
                <span
                  aria-hidden="true"
                  class="w-5 h-5 rounded-full shrink-0 border-2 border-[#CBD5E1] group-has-[:checked]:border-[6px] group-has-[:checked]:border-[#0C51D9] transition-all duration-200"
                ></span>
              </label>

              <!-- Female Option -->
              <label
                class="group relative flex items-center justify-between gap-3 w-full min-h-[58px] rounded-[16px] border border-[#DCDEDD] bg-white px-4 py-3 has-[:checked]:border-[#0C51D9] has-[:checked]:ring-2 has-[:checked]:ring-[#0C51D9]/20 has-[:checked]:bg-blue-50/40 transition-all duration-200 cursor-pointer"
              >
                <div class="flex items-center gap-3 min-w-0">
                  <div
                    class="w-10 h-10 bg-pink-50 rounded-[12px] flex items-center justify-center shrink-0"
                  >
                    <User class="w-5 h-5 text-pink-600" />
                  </div>
                  <span class="text-brand-dark text-base font-semibold truncate">Female</span>
                </div>
                <input
                  type="radio"
                  name="gender"
                  value="female"
                  class="sr-only"
                  v-model="form.gender"
                />
                <span
                  aria-hidden="true"
                  class="w-5 h-5 rounded-full shrink-0 border-2 border-[#CBD5E1] group-has-[:checked]:border-[6px] group-has-[:checked]:border-[#0C51D9] transition-all duration-200"
                ></span>
              </label>
            </div>
            <p v-if="errors?.gender" class="text-red-500 text-xs mt-2 font-medium">
              {{ Array.isArray(errors.gender) ? errors.gender.join(', ') : errors.gender }}
            </p>
          </div>

          <!-- Address -->
          <div class="mb-4">
            <TextArea
              id="address"
              name="address"
              v-model="form.address"
              label="Address *"
              placeholder="Enter full address"
              :error="errors?.address?.join(', ')"
              rows="5"
            >
              <template #icon>
                <MapPin class="h-5 w-5 text-gray-400" />
              </template>
            </TextArea>
          </div>

          <!-- City and Post Code -->
          <div class="mb-4">
            <!-- City -->
            <div class="mb-4">
              <Input
                id="city"
                name="city"
                type="text"
                v-model="form.city"
                label="City *"
                placeholder="e.g. Jakarta"
                :error="errors?.city?.join(', ')"
                required
              >
                <template #icon>
                  <Building2 class="h-5 w-5 text-gray-400" />
                </template>
              </Input>
            </div>

            <!-- Postal Code -->
            <div class="mb-4">
              <Input
                id="postal_code"
                name="postal_code"
                type="text"
                v-model="form.postal_code"
                label="Postal Code *"
                placeholder="e.g. 12345"
                :error="errors?.postal_code?.join(', ')"
                required
              >
                <template #icon>
                  <Hash class="h-5 w-5 text-gray-400" />
                </template>
              </Input>
            </div>
          </div>
        </div>
      </div>

      <!-- Education History Section (only editable for users with employee-create / employee-edit) -->
      <div
        v-if="canManageEducation"
        class="bg-white border border-[#DCDEDD] rounded-[20px] p-6 mt-6"
      >
        <div class="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div class="flex items-center gap-3">
            <div
              class="w-12 h-12 bg-indigo-50 rounded-[12px] flex items-center justify-center"
            >
              <GraduationCap class="w-6 h-6 text-indigo-600" />
            </div>
            <div>
              <h3 class="text-brand-dark text-xl font-bold">
                Education History *
              </h3>
              <p class="text-brand-light text-sm font-normal">
                Add at least one education record and mark exactly one as highest
              </p>
            </div>
          </div>
          <button
            type="button"
            @click="addEducationRow"
            class="px-4 py-2 rounded-[10px] border border-[#0C51D9] text-[#0C51D9] hover:bg-blue-50 text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus class="w-4 h-4" />
            <span>Add Education</span>
          </button>
        </div>

        <p
          v-if="errors?.educations"
          class="text-red-500 text-xs font-medium mb-4"
        >
          {{ Array.isArray(errors.educations) ? errors.educations.join(', ') : errors.educations }}
        </p>

        <div class="space-y-5">
          <div
            v-for="(edu, idx) in form.educations || []"
            :key="idx"
            class="p-5 border border-[#DCDEDD] rounded-[16px] bg-gray-50/40 space-y-4"
          >
            <!-- Row 1: Level (1/3) | Institution (2/3) -->
            <div class="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div class="md:col-span-4">
                <Select
                  :id="`edu_level_${idx}`"
                  :name="`educations[${idx}][level]`"
                  v-model="edu.level"
                  label="Level *"
                  placeholder="Select level"
                  :options="educationLevelOptions"
                  :error="errors?.[`educations.${idx}.level`]?.join(', ')"
                  required
                />
              </div>
              <div class="md:col-span-8">
                <Input
                  :id="`edu_institution_${idx}`"
                  :name="`educations[${idx}][institution]`"
                  type="text"
                  v-model="edu.institution"
                  label="Institution *"
                  placeholder="e.g. Universitas Indonesia"
                  :error="errors?.[`educations.${idx}.institution`]?.join(', ')"
                  required
                />
              </div>
            </div>

            <!-- Row 2: Major (1/2) | Start Year (1/6) | End Year (1/6) | GPA (1/6) -->
            <div class="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div class="md:col-span-6">
                <Input
                  :id="`edu_major_${idx}`"
                  :name="`educations[${idx}][major]`"
                  type="text"
                  v-model="edu.major"
                  label="Major (Optional)"
                  placeholder="e.g. Management / IPA"
                  :error="errors?.[`educations.${idx}.major`]?.join(', ')"
                />
              </div>
              <div class="md:col-span-2 min-w-[92px]">
                <label
                  :for="`edu_start_year_${idx}`"
                  class="block mb-2 text-gray-700 font-semibold font-jakarta text-[14px]"
                >
                  Start Year *
                </label>
                <input
                  :id="`edu_start_year_${idx}`"
                  :name="`educations[${idx}][start_year]`"
                  type="number"
                  min="1950"
                  :max="currentYear"
                  v-model="edu.start_year"
                  placeholder="2016"
                  required
                  class="w-full px-3 py-3 border border-[#DCDEDD] rounded-[16px] bg-white text-sm font-semibold text-brand-dark focus:outline-none focus:border-[#0C51D9] focus:ring-1 focus:ring-[#0C51D9] tabular-nums"
                />
                <p
                  v-if="errors?.[`educations.${idx}.start_year`]"
                  class="text-red-500 text-xs mt-1"
                >
                  {{ errors[`educations.${idx}.start_year`].join(', ') }}
                </p>
              </div>
              <div class="md:col-span-2 min-w-[92px]">
                <label
                  :for="`edu_end_year_${idx}`"
                  class="block mb-2 text-gray-700 font-semibold font-jakarta text-[14px]"
                >
                  End Year
                </label>
                <input
                  :id="`edu_end_year_${idx}`"
                  :name="`educations[${idx}][end_year]`"
                  type="number"
                  min="1950"
                  :max="currentYear"
                  v-model="edu.end_year"
                  placeholder="2020"
                  class="w-full px-3 py-3 border border-[#DCDEDD] rounded-[16px] bg-white text-sm font-semibold text-brand-dark focus:outline-none focus:border-[#0C51D9] focus:ring-1 focus:ring-[#0C51D9] tabular-nums"
                />
                <p
                  v-if="errors?.[`educations.${idx}.end_year`]"
                  class="text-red-500 text-xs mt-1"
                >
                  {{ errors[`educations.${idx}.end_year`].join(', ') }}
                </p>
              </div>
              <div class="md:col-span-2 min-w-[84px]">
                <label
                  :for="`edu_gpa_${idx}`"
                  class="block mb-2 text-gray-700 font-semibold font-jakarta text-[14px]"
                >
                  GPA (0-4)
                </label>
                <input
                  :id="`edu_gpa_${idx}`"
                  :name="`educations[${idx}][gpa]`"
                  type="number"
                  step="0.01"
                  min="0"
                  max="4"
                  v-model="edu.gpa"
                  placeholder="3.50"
                  class="w-full px-3 py-3 border border-[#DCDEDD] rounded-[16px] bg-white text-sm font-semibold text-brand-dark focus:outline-none focus:border-[#0C51D9] focus:ring-1 focus:ring-[#0C51D9] tabular-nums"
                />
                <p
                  v-if="errors?.[`educations.${idx}.gpa`]"
                  class="text-red-500 text-xs mt-1"
                >
                  {{ errors[`educations.${idx}.gpa`].join(', ') }}
                </p>
              </div>
            </div>

            <!-- Row 3: Highest Education radio + Remove button on right -->
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-gray-200">
              <label class="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="radio"
                  name="highest_education_selector"
                  :checked="Boolean(edu.is_highest)"
                  @change="setHighestEducation(idx)"
                  class="w-4 h-4 text-[#0C51D9] border-gray-300 focus:ring-[#0C51D9]"
                />
                <span class="text-sm font-semibold text-brand-dark">
                  Highest Education
                </span>
                <span
                  v-if="edu.is_highest"
                  class="px-2 py-0.5 text-xs rounded-full bg-blue-100 text-blue-700 font-semibold"
                >
                  Selected
                </span>
              </label>

              <button
                v-if="(form.educations || []).length > 1"
                type="button"
                @click="removeEducationRow(idx)"
                class="self-end sm:self-auto px-3 py-1.5 rounded-lg border border-red-200 bg-red-50/60 text-xs font-semibold text-red-600 hover:bg-red-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Trash2 class="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Identity, Tax & Domicile Address Section (Accordion) -->
      <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6 mt-6">
        <button
          type="button"
          @click="openSections.identityTax = !openSections.identityTax"
          class="w-full flex items-center justify-between text-left"
        >
          <div class="flex items-center gap-3">
            <div class="w-12 h-12 bg-amber-50 rounded-[12px] flex items-center justify-center shrink-0">
              <Shield class="w-6 h-6 text-amber-600" />
            </div>
            <div>
              <h3 class="text-brand-dark text-xl font-bold">Identity, Tax &amp; Domicile</h3>
              <p class="text-brand-light text-sm">NPWP, BPJS, marital status, PTKP, nationality &amp; domicile address</p>
            </div>
          </div>
          <ChevronUp v-if="openSections.identityTax" class="w-5 h-5 text-gray-500" />
          <ChevronDown v-else class="w-5 h-5 text-gray-500" />
        </button>

        <div v-show="openSections.identityTax" class="mt-6 space-y-5">
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <div class="flex items-center justify-between gap-2 mb-1.5">
                <label for="npwp" class="block text-brand-dark text-xs font-semibold">NPWP (15 or 16 digits)</label>
                <label class="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#0C51D9] cursor-pointer select-none">
                  <input
                    v-model="useNikAsNpwp"
                    type="checkbox"
                    class="w-3.5 h-3.5 rounded border-gray-300 text-[#0C51D9] focus:ring-[#0C51D9]"
                  />
                  <span>Use NIK as NPWP</span>
                </label>
              </div>
              <p v-if="isEdit" class="text-xs text-gray-500 mb-1.5">
                Current:
                <span class="font-mono font-medium text-gray-700">{{ currentMasked?.npwp || "Not set" }}</span>
              </p>
              <input
                id="npwp"
                name="npwp"
                data-field="npwp"
                v-model="form.npwp"
                :readonly="useNikAsNpwp"
                type="text"
                :placeholder="isEdit ? 'Leave blank to keep current value' : '16-digit NIK or 15-digit NPWP'"
                class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] bg-white text-sm focus:border-[#0C51D9] focus:outline-none read-only:bg-gray-100"
              />
              <p v-if="isEdit" class="text-xs text-gray-500 mt-1">Leave blank to keep current value</p>
              <p v-if="errors?.npwp" class="text-red-500 text-xs mt-1">{{ Array.isArray(errors.npwp) ? errors.npwp.join(', ') : errors.npwp }}</p>
            </div>
            <div>
              <label for="bpjs_health_number" class="block text-brand-dark text-xs font-semibold mb-1.5">BPJS Health Number</label>
              <p v-if="isEdit" class="text-xs text-gray-500 mb-1.5">
                Current:
                <span class="font-mono font-medium text-gray-700">{{ currentMasked?.bpjs_health_number || "Not set" }}</span>
              </p>
              <input
                id="bpjs_health_number"
                name="bpjs_health_number"
                data-field="bpjs_health_number"
                v-model="form.bpjs_health_number"
                type="text"
                :placeholder="isEdit ? 'Leave blank to keep current value' : 'Optional'"
                class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] bg-white text-sm focus:border-[#0C51D9] focus:outline-none"
              />
              <p v-if="isEdit" class="text-xs text-gray-500 mt-1">Leave blank to keep current value</p>
              <p v-if="errors?.bpjs_health_number" class="text-red-500 text-xs mt-1">{{ Array.isArray(errors.bpjs_health_number) ? errors.bpjs_health_number.join(', ') : errors.bpjs_health_number }}</p>
            </div>
            <div>
              <label for="bpjs_employment_number" class="block text-brand-dark text-xs font-semibold mb-1.5">BPJS Employment Number</label>
              <p v-if="isEdit" class="text-xs text-gray-500 mb-1.5">
                Current:
                <span class="font-mono font-medium text-gray-700">{{ currentMasked?.bpjs_employment_number || "Not set" }}</span>
              </p>
              <input
                id="bpjs_employment_number"
                name="bpjs_employment_number"
                data-field="bpjs_employment_number"
                v-model="form.bpjs_employment_number"
                type="text"
                :placeholder="isEdit ? 'Leave blank to keep current value' : 'Optional'"
                class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] bg-white text-sm focus:border-[#0C51D9] focus:outline-none"
              />
              <p v-if="isEdit" class="text-xs text-gray-500 mt-1">Leave blank to keep current value</p>
              <p v-if="errors?.bpjs_employment_number" class="text-red-500 text-xs mt-1">{{ Array.isArray(errors.bpjs_employment_number) ? errors.bpjs_employment_number.join(', ') : errors.bpjs_employment_number }}</p>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label class="block text-brand-dark text-xs font-semibold mb-1.5">Marital Status</label>
              <select
                v-model="form.marital_status"
                class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] bg-white text-sm focus:border-[#0C51D9] focus:outline-none"
              >
                <option v-for="opt in maritalStatusOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
              </select>
            </div>
            <div>
              <label class="block text-brand-dark text-xs font-semibold mb-1.5">Dependents (0&ndash;3)</label>
              <input
                v-model.number="form.number_of_dependents"
                type="number"
                min="0"
                max="3"
                class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] bg-white text-sm focus:border-[#0C51D9] focus:outline-none"
              />
            </div>
            <div>
              <label class="block text-brand-dark text-xs font-semibold mb-1.5">Tax Status (PTKP - Auto)</label>
              <input
                :value="computedTaxStatus"
                type="text"
                readonly
                class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] bg-gray-100 text-sm font-bold text-brand-dark cursor-not-allowed"
              />
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label class="block text-brand-dark text-xs font-semibold mb-1.5">Nationality</label>
              <input
                v-model="form.nationality"
                type="text"
                placeholder="Indonesia"
                class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] bg-white text-sm focus:border-[#0C51D9] focus:outline-none"
              />
            </div>
            <div>
              <label class="block text-brand-dark text-xs font-semibold mb-1.5">Religion (Optional)</label>
              <input
                v-model="form.religion"
                type="text"
                placeholder="Optional"
                class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] bg-white text-sm focus:border-[#0C51D9] focus:outline-none"
              />
            </div>
            <div>
              <label class="block text-brand-dark text-xs font-semibold mb-1.5">Blood Type (Optional)</label>
              <select
                v-model="form.blood_type"
                class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] bg-white text-sm focus:border-[#0C51D9] focus:outline-none"
              >
                <option v-for="opt in bloodTypeOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
              </select>
            </div>
          </div>

          <div>
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-1.5">
              <label class="block text-brand-dark text-xs font-semibold">Domicile Address (Optional)</label>
              <label class="inline-flex items-center gap-2 text-xs font-medium text-gray-600 cursor-pointer">
                <input v-model="sameAsIdAddress" type="checkbox" class="w-4 h-4 rounded border-gray-300 text-[#0C51D9]" />
                <span>Same as ID card address</span>
              </label>
            </div>
            <textarea
              v-model="form.domicile_address"
              :readonly="sameAsIdAddress"
              rows="2"
              placeholder="Current residential address if different from ID card"
              class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] bg-white text-sm focus:border-[#0C51D9] focus:outline-none read-only:bg-gray-100"
            ></textarea>
          </div>
        </div>
      </div>

      <!-- Family Members Section (Accordion) -->
      <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6 mt-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            @click="openSections.family = !openSections.family"
            class="flex items-center gap-3 text-left flex-1"
          >
            <div class="w-12 h-12 bg-green-50 rounded-[12px] flex items-center justify-center shrink-0">
              <Users class="w-6 h-6 text-green-600" />
            </div>
            <div>
              <h3 class="text-brand-dark text-xl font-bold">Family Members</h3>
              <p class="text-brand-light text-sm">Spouse, children, parents, or siblings (optional)</p>
            </div>
          </button>
          <div class="flex items-center gap-2">
            <button
              type="button"
              @click="addFamilyMemberRow"
              class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-[#0C51D9] text-[#0C51D9] bg-blue-50/50 hover:bg-blue-50 text-xs font-semibold cursor-pointer"
            >
              <Plus class="w-4 h-4" /> Add Family
            </button>
            <button type="button" @click="openSections.family = !openSections.family" class="p-1.5 text-gray-500">
              <ChevronUp v-if="openSections.family" class="w-5 h-5" />
              <ChevronDown v-else class="w-5 h-5" />
            </button>
          </div>
        </div>

        <div v-show="openSections.family" class="mt-5 space-y-4">
          <p v-if="!form.family_members || form.family_members.length === 0" class="text-sm text-gray-500 italic">
            No family members added.
          </p>
          <div
            v-for="(fam, idx) in form.family_members"
            :key="idx"
            class="border border-[#DCDEDD] rounded-[14px] p-4 bg-gray-50/40 space-y-3"
          >
            <div class="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label class="block text-xs font-semibold text-brand-dark mb-1">Full Name *</label>
                <input v-model="fam.name" type="text" placeholder="Name" class="w-full px-3 py-2 border border-[#DCDEDD] rounded-[10px] bg-white text-sm" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-brand-dark mb-1">Relationship *</label>
                <select v-model="fam.relationship" class="w-full px-3 py-2 border border-[#DCDEDD] rounded-[10px] bg-white text-sm">
                  <option v-for="opt in familyRelationshipOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-semibold text-brand-dark mb-1">Date of Birth</label>
                <input v-model="fam.date_of_birth" type="date" class="w-full px-3 py-2 border border-[#DCDEDD] rounded-[10px] bg-white text-sm" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-brand-dark mb-1">Occupation</label>
                <input v-model="fam.occupation" type="text" placeholder="Optional" class="w-full px-3 py-2 border border-[#DCDEDD] rounded-[10px] bg-white text-sm" />
              </div>
              <div class="md:col-span-2" :data-field="`family_members.${idx}.phone`">
                <PhoneInput
                  :id="`family_phone_${idx}`"
                  :name="`family_members[${idx}][phone]`"
                  v-model="fam.phone"
                  label="Phone Number (Optional)"
                  placeholder="081234567890"
                  :error="errors?.[`family_members.${idx}.phone`]?.join(', ') || ''"
                />
              </div>
            </div>
            <div class="flex items-center justify-between pt-1">
              <label class="inline-flex items-center gap-2 text-xs font-semibold text-brand-dark cursor-pointer">
                <input v-model="fam.is_dependent" type="checkbox" class="w-4 h-4 rounded border-gray-300 text-[#0C51D9]" />
                <span>Tax / BPJS Dependent</span>
              </label>
              <button type="button" @click="removeFamilyMemberRow(idx)" class="px-2.5 py-1 rounded-lg border border-red-200 bg-red-50/60 text-xs font-semibold text-red-600 hover:bg-red-100 inline-flex items-center gap-1">
                <Trash2 class="w-3.5 h-3.5" /> Remove
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Certifications Section (Accordion) -->
      <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6 mt-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            @click="openSections.certifications = !openSections.certifications"
            class="flex items-center gap-3 text-left flex-1"
          >
            <div class="w-12 h-12 bg-purple-50 rounded-[12px] flex items-center justify-center shrink-0">
              <Award class="w-6 h-6 text-purple-600" />
            </div>
            <div>
              <h3 class="text-brand-dark text-xl font-bold">Certifications</h3>
              <p class="text-brand-light text-sm">Professional certificates &amp; expiry dates (optional)</p>
            </div>
          </button>
          <div class="flex items-center gap-2">
            <button
              type="button"
              @click="addCertificationRow"
              class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-[#0C51D9] text-[#0C51D9] bg-blue-50/50 hover:bg-blue-50 text-xs font-semibold cursor-pointer"
            >
              <Plus class="w-4 h-4" /> Add Certification
            </button>
            <button type="button" @click="openSections.certifications = !openSections.certifications" class="p-1.5 text-gray-500">
              <ChevronUp v-if="openSections.certifications" class="w-5 h-5" />
              <ChevronDown v-else class="w-5 h-5" />
            </button>
          </div>
        </div>

        <div v-show="openSections.certifications" class="mt-5 space-y-4">
          <p v-if="!form.certifications || form.certifications.length === 0" class="text-sm text-gray-500 italic">
            No certifications added.
          </p>
          <div
            v-for="(cert, idx) in form.certifications"
            :key="idx"
            class="border border-[#DCDEDD] rounded-[14px] p-4 bg-gray-50/40 space-y-3"
          >
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-semibold text-brand-dark mb-1">Certification Name *</label>
                <input v-model="cert.name" type="text" placeholder="e.g. K3 Retail Safety" class="w-full px-3 py-2 border border-[#DCDEDD] rounded-[10px] bg-white text-sm" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-brand-dark mb-1">Issuer *</label>
                <input v-model="cert.issuer" type="text" placeholder="e.g. BNSP" class="w-full px-3 py-2 border border-[#DCDEDD] rounded-[10px] bg-white text-sm" />
              </div>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label class="block text-xs font-semibold text-brand-dark mb-1">Issued Date *</label>
                <input v-model="cert.issued_date" type="date" class="w-full px-3 py-2 border border-[#DCDEDD] rounded-[10px] bg-white text-sm" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-brand-dark mb-1">Expiry Date (Optional)</label>
                <input v-model="cert.expiry_date" type="date" class="w-full px-3 py-2 border border-[#DCDEDD] rounded-[10px] bg-white text-sm" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-brand-dark mb-1">Certificate Number</label>
                <input v-model="cert.certificate_number" type="text" placeholder="Optional" class="w-full px-3 py-2 border border-[#DCDEDD] rounded-[10px] bg-white text-sm" />
              </div>
            </div>
            <div class="flex justify-end">
              <button type="button" @click="removeCertificationRow(idx)" class="px-2.5 py-1 rounded-lg border border-red-200 bg-red-50/60 text-xs font-semibold text-red-600 hover:bg-red-100 inline-flex items-center gap-1">
                <Trash2 class="w-3.5 h-3.5" /> Remove
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Input, PasswordInput, TextArea, Select } from "@/components/common/form";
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
} from "lucide-vue-next";
import { ref, computed } from "vue";
import { can } from "@/helpers/permissionHelper";
import { useToastStore } from "@/stores/toast";

const toast = useToastStore();

interface Props {
  modelValue: any;
  errors?: any;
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
  d.setDate(d.getDate() - 1);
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
  <div class="flex gap-6 items-start">
    <!-- Profile Photo Card -->
    <div class="w-80">
      <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6">
        <div class="flex items-center gap-3 mb-6">
          <div
            class="w-12 h-12 bg-purple-50 rounded-[12px] flex items-center justify-center"
          >
            <Camera class="w-6 h-6 text-purple-600" />
          </div>
          <div>
            <h3 class="text-brand-dark text-xl font-bold">Profile Photo</h3>
            <p class="text-brand-light text-sm font-normal">Upload employee photo</p>
          </div>
        </div>

        <div class="flex flex-col items-center">
          <!-- Photo Placeholder -->
          <div
            v-if="!form.profile_photo_url"
            class="w-48 h-48 bg-gray-100 border-2 border-dashed border-[#DCDEDD] rounded-full flex items-center justify-center mb-4"
          >
            <Camera class="w-16 h-16 text-gray-400" />
          </div>

          <!-- Selected Photo Container -->
          <div v-else class="mb-4">
            <div class="relative w-48 h-48">
              <img
                :src="form.profile_photo_url"
                alt="Profile"
                class="w-48 h-48 rounded-full object-cover border-2 border-[#DCDEDD]"
              />
              <button
                type="button"
                @click="deletePhoto"
                class="absolute -top-2 -right-2 w-8 h-8 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors flex items-center justify-center"
              >
                <X class="w-4 h-4" />
              </button>
            </div>
          </div>

          <div class="flex flex-col gap-3 items-center">
            <input
              type="file"
              accept="image/*"
              class="hidden"
              ref="profilePhotoInput"
              @change="handlePhotoSelect"
            />
            <button
              type="button"
              @click="profilePhotoInput?.click()"
              class="border border-[#DCDEDD] rounded-[8px] hover:border-[#0C51D9] hover:border-2 hover:bg-gray-50 transition-all duration-300 px-6 py-3 flex items-center gap-2"
            >
              <FolderOpen class="w-4 h-4 text-gray-600" />
              <span class="text-brand-dark text-base font-semibold">Browse Photo</span>
            </button>
            <p class="text-brand-light text-xs text-center">
              JPG, PNG up to 2MB<br />Recommended: 400x400px
            </p>
            <p v-if="errors?.profile_photo" class="text-red-500 text-xs text-center font-medium mt-1">
              {{ Array.isArray(errors.profile_photo) ? errors.profile_photo.join(', ') : errors.profile_photo }}
            </p>
          </div>
        </div>
      </div>
    </div>

    <!-- Form Section -->
    <div class="flex-1">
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
            <Input
              id="identity_number"
              name="identity_number"
              type="text"
              v-model="form.identity_number"
              label="Identity Number (NIK/KTP) *"
              placeholder="Enter identity number"
              :error="errors?.identity_number?.join(', ')"
              required
            >
              <template #icon>
                <Hash class="h-5 w-5 text-gray-400" />
              </template>
            </Input>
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
          <div class="mb-4">
            <Input
              id="phone"
              name="phone"
              type="tel"
              v-model="form.phone"
              label="Phone Number *"
              placeholder="+1 (555) 123-4567"
              :error="errors?.phone?.join(', ')"
            >
              <template #icon>
                <Phone class="h-5 w-5 text-gray-400" />
              </template>
            </Input>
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

          <!-- Gender (Full Width) -->
          <div class="md:col-span-2 mb-4">
            <label class="block text-brand-dark text-base font-semibold mb-1">Gender *</label>
            <div class="flex gap-4">
              <!-- Male Option -->
              <label
                class="group card flex items-center justify-between w-full min-h-[60px] rounded-[16px] border border-[#DCDEDD] p-4 has-[:checked]:ring-2 has-[:checked]:ring-[#0C51D9] has-[:checked]:ring-offset-2 transition-all duration-300 cursor-pointer"
              >
                <div class="flex items-center gap-3">
                  <div
                    class="w-10 h-10 bg-blue-50 rounded-[12px] flex items-center justify-center"
                  >
                    <User class="w-5 h-5 text-blue-600" />
                  </div>
                  <div class="flex flex-col">
                    <p class="text-brand-dark text-base font-semibold">Male</p>
                  </div>
                </div>
                <div
                  class="relative flex items-center justify-center w-fit h-8 shrink-0 rounded-xl border border-[#DCDEDD] py-2 px-3 gap-2"
                >
                  <input
                    type="radio"
                    name="gender"
                    value="male"
                    class="hidden"
                    v-model="form.gender"
                  />
                  <div
                    class="flex size-[18px] rounded-full shadow-sm border border-[#DCDEDD] group-has-[:checked]:border-[5px] group-has-[:checked]:border-[#0C51D9] transition-all duration-300"
                  ></div>
                  <p
                    class="text-xs font-semibold after:content-['Select'] group-has-[:checked]:after:content-['Selected']"
                  ></p>
                </div>
              </label>

              <!-- Female Option -->
              <label
                class="group card flex items-center justify-between w-full min-h-[60px] rounded-[16px] border border-[#DCDEDD] p-4 has-[:checked]:ring-2 has-[:checked]:ring-[#0C51D9] has-[:checked]:ring-offset-2 transition-all duration-300 cursor-pointer"
              >
                <div class="flex items-center gap-3">
                  <div
                    class="w-10 h-10 bg-pink-50 rounded-[12px] flex items-center justify-center"
                  >
                    <User class="w-5 h-5 text-pink-600" />
                  </div>
                  <div class="flex flex-col">
                    <p class="text-brand-dark text-base font-semibold">Female</p>
                  </div>
                </div>
                <div
                  class="relative flex items-center justify-center w-fit h-8 shrink-0 rounded-xl border border-[#DCDEDD] py-2 px-3 gap-2"
                >
                  <input
                    type="radio"
                    name="gender"
                    value="female"
                    class="hidden"
                    v-model="form.gender"
                  />
                  <div
                    class="flex size-[18px] rounded-full shadow-sm border border-[#DCDEDD] group-has-[:checked]:border-[5px] group-has-[:checked]:border-[#0C51D9] transition-all duration-300"
                  ></div>
                  <p
                    class="text-xs font-semibold after:content-['Select'] group-has-[:checked]:after:content-['Selected']"
                  ></p>
                </div>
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
        <div class="flex items-center justify-between gap-3 mb-6">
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
    </div>
  </div>
</template>

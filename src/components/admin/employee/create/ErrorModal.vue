<script setup lang="ts">
import { computed } from "vue";
import { AlertCircle, ArrowRight, X } from "lucide-vue-next";

interface Props {
  show: boolean;
  errors?: any;
  message?: string;
}

const props = withDefaults(defineProps<Props>(), {
  show: false,
  errors: () => ({}),
  message: "Please review and fix the highlighted fields below.",
});

const emit = defineEmits(["close", "goToStep", "fix"]);

interface ErrorItem {
  field: string;
  label: string;
  message: string;
  step: number;
  stepName: string;
}

const friendlyLabels: Record<string, { label: string; step: number; stepName: string }> = {
  // Step 1: Personal Information
  name: { label: "Full Name", step: 1, stepName: "Personal Information" },
  email: { label: "Email Address", step: 1, stepName: "Personal Information" },
  password: { label: "Password", step: 1, stepName: "Personal Information" },
  password_confirmation: { label: "Confirm Password", step: 1, stepName: "Personal Information" },
  identity_number: { label: "Identity Number (NIK)", step: 1, stepName: "Personal Information" },
  npwp: { label: "NPWP (Tax ID)", step: 1, stepName: "Personal Information" },
  bpjs_health_number: { label: "BPJS Health Number", step: 1, stepName: "Personal Information" },
  bpjs_employment_number: { label: "BPJS Employment Number", step: 1, stepName: "Personal Information" },
  phone: { label: "Phone Number", step: 1, stepName: "Personal Information" },
  date_of_birth: { label: "Date of Birth", step: 1, stepName: "Personal Information" },
  hobby: { label: "Hobby", step: 1, stepName: "Personal Information" },
  place_of_birth: { label: "Place of Birth", step: 1, stepName: "Personal Information" },
  gender: { label: "Gender", step: 1, stepName: "Personal Information" },
  marital_status: { label: "Marital Status", step: 1, stepName: "Personal Information" },
  number_of_dependents: { label: "Number of Dependents", step: 1, stepName: "Personal Information" },
  address: { label: "ID Card Address", step: 1, stepName: "Personal Information" },
  domicile_address: { label: "Domicile Address", step: 1, stepName: "Personal Information" },
  city: { label: "City", step: 1, stepName: "Personal Information" },
  postal_code: { label: "Postal Code", step: 1, stepName: "Personal Information" },
  nationality: { label: "Nationality", step: 1, stepName: "Personal Information" },
  religion: { label: "Religion", step: 1, stepName: "Personal Information" },
  blood_type: { label: "Blood Type", step: 1, stepName: "Personal Information" },
  profile_photo: { label: "Profile Photo", step: 1, stepName: "Personal Information" },
  educations: { label: "Education History", step: 1, stepName: "Personal Information" },
  family_members: { label: "Family Members", step: 1, stepName: "Personal Information" },
  certifications: { label: "Certifications", step: 1, stepName: "Personal Information" },

  // Step 2: Job Information
  job_title: { label: "Job Title", step: 2, stepName: "Job Information" },
  team_id: { label: "Team", step: 2, stepName: "Job Information" },
  department_id: { label: "Department", step: 2, stepName: "Job Information" },
  department: { label: "Department", step: 2, stepName: "Job Information" },
  store_id: { label: "Store / Location", step: 2, stepName: "Job Information" },
  years_experience: { label: "Years of Experience", step: 2, stepName: "Job Information" },
  status: { label: "Employment Status", step: 2, stepName: "Job Information" },
  employment_type: { label: "Employment Type", step: 2, stepName: "Job Information" },
  vendor_name: { label: "Vendor Name", step: 2, stepName: "Job Information" },
  work_location: { label: "Work Location", step: 2, stepName: "Job Information" },
  start_date: { label: "Start Date", step: 2, stepName: "Job Information" },
  end_date: { label: "End Date", step: 2, stepName: "Job Information" },
  monthly_salary: { label: "Monthly Salary", step: 2, stepName: "Job Information" },
  skill_level: { label: "Skill Level", step: 2, stepName: "Job Information" },
  work_experiences: { label: "Work Experience", step: 2, stepName: "Job Information" },
  bank_name: { label: "Bank Name", step: 2, stepName: "Job Information" },
  account_number: { label: "Account Number", step: 2, stepName: "Job Information" },
  account_holder_name: { label: "Account Holder Name", step: 2, stepName: "Job Information" },
  bank_branch: { label: "Bank Branch", step: 2, stepName: "Job Information" },
  account_type: { label: "Account Type", step: 2, stepName: "Job Information" },
  role: { label: "User Role", step: 2, stepName: "Job Information" },
  roles: { label: "User Role", step: 2, stepName: "Job Information" },

  // Step 3: Emergency Contact
  emergency_contacts: { label: "Emergency Contact", step: 3, stepName: "Emergency Contact" },
  emergency_contact_name: { label: "Emergency Contact Name", step: 3, stepName: "Emergency Contact" },
  emergency_contact_relationship: { label: "Emergency Contact Relationship", step: 3, stepName: "Emergency Contact" },
  emergency_contact_phone: { label: "Emergency Contact Phone", step: 3, stepName: "Emergency Contact" },
  emergency_contact_email: { label: "Emergency Contact Email", step: 3, stepName: "Emergency Contact" },
  preferred_language: { label: "Preferred Language", step: 3, stepName: "Emergency Contact" },
  additional_notes: { label: "Additional Notes", step: 3, stepName: "Emergency Contact" },
};

const subFieldLabels: Record<string, string> = {
  level: "Education Level",
  institution: "Institution",
  major: "Major",
  start_year: "Start Year",
  end_year: "End Year",
  gpa: "GPA",
  is_highest: "Highest Education",
  company_name: "Company Name",
  position: "Position",
  start_month_year: "Start Month & Year",
  end_month_year: "End Month & Year",
  job_description: "Job Description",
  reason_for_leaving: "Reason for Leaving",
  name: "Name",
  full_name: "Full Name",
  relationship: "Relationship",
  date_of_birth: "Date of Birth",
  occupation: "Occupation",
  is_dependent: "Tax Dependent",
  issuer: "Issuer",
  issued_date: "Issued Date",
  expiry_date: "Expiry Date",
  certificate_number: "Certificate Number",
  phone: "Phone Number",
  email: "Email Address",
};

const resolveFieldMeta = (key: string): { label: string; step: number; stepName: string } => {
  if (friendlyLabels[key]) return friendlyLabels[key];

  const match = key.match(/^([a-z_]+)\.(\d+)\.([a-z_]+)$/);
  if (match) {
    const [, group, idxStr, sub] = match;
    const rowNum = Number(idxStr) + 1;
    const subLabel = subFieldLabels[sub] || sub.replace(/_/g, " ");

    if (group === "educations") {
      return { label: `Education #${rowNum} — ${subLabel}`, step: 1, stepName: "Personal Information" };
    }
    if (group === "family_members") {
      return { label: `Family Member #${rowNum} — ${subLabel}`, step: 1, stepName: "Personal Information" };
    }
    if (group === "certifications") {
      return { label: `Certification #${rowNum} — ${subLabel}`, step: 1, stepName: "Personal Information" };
    }
    if (group === "work_experiences") {
      return { label: `Work Experience #${rowNum} — ${subLabel}`, step: 2, stepName: "Job Information" };
    }
    if (group === "emergency_contacts") {
      return { label: `Emergency Contact — ${subLabel}`, step: 3, stepName: "Emergency Contact" };
    }
  }

  if (key.startsWith("roles")) {
    return { label: "User Role", step: 2, stepName: "Job Information" };
  }

  return {
    label: key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    step: 1,
    stepName: "Personal Information",
  };
};

const formattedErrors = computed<ErrorItem[]>(() => {
  if (!props.errors) return [];
  const list: ErrorItem[] = [];

  if (typeof props.errors === "string") {
    list.push({
      field: "general",
      label: "General Error",
      message: props.errors,
      step: 1,
      stepName: "Personal Information",
    });
    return list;
  }

  if (typeof props.errors === "object") {
    const seen = new Set<string>();
    for (const [key, val] of Object.entries(props.errors)) {
      const msg = Array.isArray(val) ? val.join(", ") : String(val);
      const meta = resolveFieldMeta(key);
      const dedupeKey = `${meta.step}:${meta.label}:${msg}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      list.push({
        field: key,
        label: meta.label,
        message: msg,
        step: meta.step,
        stepName: meta.stepName,
      });
    }
  }

  return list.sort((a, b) => a.step - b.step);
});

const groupedErrors = computed(() => {
  const groups = new Map<number, { step: number; stepName: string; items: ErrorItem[] }>();
  for (const err of formattedErrors.value) {
    if (!groups.has(err.step)) {
      groups.set(err.step, { step: err.step, stepName: err.stepName, items: [] });
    }
    groups.get(err.step)!.items.push(err);
  }
  return Array.from(groups.values()).sort((a, b) => a.step - b.step);
});

const handleFix = (err: ErrorItem) => {
  emit("fix", { step: err.step, field: err.field });
  emit("goToStep", err.step);
  emit("close");
};
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition-opacity duration-300"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition-opacity duration-300"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="show"
        class="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        @click="emit('close')"
      >
        <Transition
          enter-active-class="transition-all duration-300"
          enter-from-class="opacity-0 scale-95"
          enter-to-class="opacity-100 scale-100"
          leave-active-class="transition-all duration-300"
          leave-from-class="opacity-100 scale-100"
          leave-to-class="opacity-0 scale-95"
        >
          <div
            v-if="show"
            @click.stop
            class="bg-white rounded-[24px] border border-[#DCDEDD] w-full max-w-xl overflow-hidden shadow-2xl flex flex-col max-h-[85vh]"
          >
            <!-- Modal Header -->
            <div class="p-6 border-b border-[#DCDEDD] flex items-center justify-between">
              <div class="flex items-center gap-3">
                <div
                  class="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center flex-shrink-0"
                >
                  <AlertCircle class="w-6 h-6 text-red-600" />
                </div>
                <div>
                  <h3 class="text-brand-dark text-lg font-bold">
                    Form Validation Failed ({{ formattedErrors.length }})
                  </h3>
                  <p class="text-brand-light text-xs font-normal">
                    {{ message || "Some fields need to be corrected" }}
                  </p>
                </div>
              </div>
              <button
                type="button"
                @click="emit('close')"
                class="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500 transition-colors"
              >
                <X class="w-5 h-5" />
              </button>
            </div>

            <!-- Modal Content (Grouped by Step) -->
            <div class="p-6 overflow-y-auto space-y-5 flex-1">
              <div
                v-for="group in groupedErrors"
                :key="group.step"
                class="space-y-2.5"
              >
                <div class="flex items-center gap-2">
                  <span class="bg-red-100 text-red-800 text-xs font-bold px-2.5 py-1 rounded-lg">
                    Step {{ group.step }}: {{ group.stepName }}
                  </span>
                  <span class="text-xs text-gray-500">
                    {{ group.items.length }} {{ group.items.length === 1 ? "issue" : "issues" }}
                  </span>
                </div>

                <div
                  v-for="(err, idx) in group.items"
                  :key="`${err.field}-${idx}`"
                  class="bg-red-50/60 border border-red-200 rounded-xl p-3.5 flex items-start justify-between gap-3"
                >
                  <div class="space-y-1 flex-1 min-w-0">
                    <p class="text-brand-dark text-xs font-bold">
                      {{ err.label }}
                    </p>
                    <p class="text-red-700 text-xs leading-relaxed break-words">
                      {{ err.message }}
                    </p>
                  </div>

                  <button
                    type="button"
                    @click="handleFix(err)"
                    class="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800 bg-white hover:bg-blue-50 border border-blue-200 rounded-lg px-3 py-1.5 transition-colors flex-shrink-0 cursor-pointer"
                  >
                    <span>Fix</span>
                    <ArrowRight class="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div
                v-if="formattedErrors.length === 0"
                class="text-center py-6 text-brand-light text-sm"
              >
                Please review the information you entered.
              </div>
            </div>

            <!-- Modal Footer -->
            <div class="p-4 border-t border-[#DCDEDD] bg-gray-50 flex items-center justify-end gap-3">
              <button
                type="button"
                @click="emit('close')"
                class="px-5 py-2.5 border border-[#DCDEDD] rounded-xl hover:bg-white text-brand-dark text-sm font-semibold transition-colors cursor-pointer"
              >
                Close
              </button>
              <button
                v-if="formattedErrors.length > 0"
                type="button"
                @click="handleFix(formattedErrors[0])"
                class="btn-primary rounded-xl border border-[#2151A0] px-5 py-2.5 flex items-center gap-2 blue-gradient blue-btn-shadow text-white text-sm font-semibold cursor-pointer"
              >
                <span>Fix in Step {{ formattedErrors[0].step }}</span>
                <ArrowRight class="w-4 h-4" />
              </button>
            </div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>

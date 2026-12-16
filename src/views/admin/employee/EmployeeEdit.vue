<script setup lang="ts">
import { ref, inject, onMounted } from "vue";
import { useRouter, useRoute } from "vue-router";
import { useEmployeeStore } from "@/stores/employee";
import { useAuthStore } from "@/stores/auth";
import { handleError } from "@/helpers/errorHelper";
import { parseSalaryToInt, formatSalaryDisplay } from "@/utils/salaryFormat";
import { useToastStore } from "@/stores/toast";
import { storeToRefs } from "pinia";
import { ArrowRight, ArrowLeft, Save } from "lucide-vue-next";

import Step1PersonalInfo from "@/components/admin/employee/create/steps/Step1PersonalInfo.vue";
import Step2JobInfo from "@/components/admin/employee/create/steps/Step2JobInfo.vue";
import Step3EmergencyContact from "@/components/admin/employee/create/steps/Step3EmergencyContact.vue";
import Step4Preview from "@/components/admin/employee/create/steps/Step4Preview.vue";
import ErrorModal from "@/components/admin/employee/create/ErrorModal.vue";
import ConfirmationModal from "@/components/common/ConfirmationModal.vue";

const router = useRouter();
const route = useRoute();
const employeeStore = useEmployeeStore();
const authStore = useAuthStore();
const toast = useToastStore();
const { loading } = storeToRefs(employeeStore);
const formError = ref<any>(null);

// Modal state
const showErrorModal = ref(false);
const showInactiveConfirmModal = ref(false);
const focusTarget = ref<{ field: string; nonce: number } | null>(null);

// Inject step management from layout
const currentStep = inject<any>("currentStep");
const totalSteps = inject<any>("totalSteps");
const nextStep = inject<any>("nextStep");
const previousStep = inject<any>("previousStep");
const goToStep = inject<any>("goToStep");

const handleGoToStep = (step: number) => {
  showErrorModal.value = false;
  if (goToStep) {
    goToStep(step);
  } else if (currentStep) {
    currentStep.value = step;
  }
};

const handleFixError = ({ step, field }: { step: number; field: string }) => {
  handleGoToStep(step);
  if (field && field !== "general") {
    focusTarget.value = { field, nonce: Date.now() };
  }
};

// Form data for Step 1
const originalMonthlySalary = ref<number | null>(null);
const currentMaskedSensitive = ref({
  identity_number: "",
  npwp: "",
  bpjs_health_number: "",
  bpjs_employment_number: "",
  account_number: "",
});

const step1Data = ref({
  name: "",
  email: "",
  password: "",
  password_confirmation: "",
  identity_number: "",
  npwp: "",
  bpjs_health_number: "",
  bpjs_employment_number: "",
  phone: "",
  date_of_birth: "",
  hobby: "",
  place_of_birth: "",
  gender: "",
  marital_status: "",
  number_of_dependents: 0,
  address: "",
  domicile_address: "",
  city: "",
  postal_code: "",
  nationality: "Indonesia",
  religion: "",
  blood_type: "",
  profile_photo: null as File | null,
  profile_photo_url: "",
  family_members: [] as any[],
  certifications: [] as any[],
  educations: [
    {
      id: null as number | null,
      level: "",
      institution: "",
      major: "",
      start_year: "",
      end_year: "",
      gpa: "",
      is_highest: true,
    },
  ],
});

// Form data for Step 2
const step2Data = ref({
  job_title: "",
  team_id: "",
  team_name: "",
  department: "",
  store_id: "",
  years_experience: "",
  status: "",
  employment_type: "",
  vendor_name: "",
  work_location: "",
  start_date: "",
  end_date: "",
  monthly_salary: "",
  skill_level: "",
  work_experiences: [] as any[],
  bank_name: "bca",
  account_number: "",
  account_holder_name: "",
  bank_branch: "",
  account_type: "",
  role: "",
});

// Form data for Step 3
const step3Data = ref({
  emergency_contact_name: "",
  emergency_contact_relationship: "",
  emergency_contact_phone: "",
  emergency_contact_email: "",
  additional_notes: "",
  preferred_language: "",
});

const normalizeRupiah = (value: any) => {
  if (value === null || value === undefined) return "";
  return String(value).replace(/[^0-9]/g, "");
};

// Load employee data
const loadEmployeeData = async () => {
  try {
    const employeeId = route.params.id as string;
    const employee = await employeeStore.fetchEmployee(employeeId);

    if (employee) {
      // Step 1 - Personal Information
      step1Data.value.name = employee.user?.name || "";
      step1Data.value.email = employee.user?.email || "";
      currentMaskedSensitive.value = {
        identity_number: employee.identity_number || "",
        npwp: employee.npwp || "",
        bpjs_health_number: employee.bpjs_health_number || "",
        bpjs_employment_number: employee.bpjs_employment_number || "",
        account_number: employee.bank_information?.account_number || "",
      };
      // Never prefill sensitive inputs with masked values; blank means keep current
      step1Data.value.identity_number = "";
      step1Data.value.npwp = "";
      step1Data.value.bpjs_health_number = "";
      step1Data.value.bpjs_employment_number = "";
      step1Data.value.marital_status = employee.marital_status || "";
      step1Data.value.number_of_dependents = employee.number_of_dependents ?? 0;
      step1Data.value.domicile_address = employee.domicile_address || "";
      step1Data.value.nationality = employee.nationality || "Indonesia";
      step1Data.value.religion = employee.religion || "";
      step1Data.value.blood_type = employee.blood_type || "";
      step1Data.value.family_members = Array.isArray(employee.family_members)
        ? employee.family_members.map((f: any) => ({ ...f }))
        : [];
      step1Data.value.certifications = Array.isArray(employee.certifications)
        ? employee.certifications.map((c: any) => ({ ...c }))
        : [];
      step1Data.value.phone = employee.phone || "";
      step1Data.value.date_of_birth = employee.date_of_birth || "";
      step1Data.value.hobby = employee.hobby || "";
      step1Data.value.place_of_birth = employee.place_of_birth || "";
      step1Data.value.gender = employee.gender || "";
      step1Data.value.address = employee.address || "";
      step1Data.value.city = employee.city || "";
      step1Data.value.postal_code = employee.postal_code || "";
      step1Data.value.profile_photo_url = employee.user?.profile_photo || "";
      if (Array.isArray(employee.educations) && employee.educations.length > 0) {
        step1Data.value.educations = employee.educations.map((edu: any) => ({
          id: edu.id || null,
          level: edu.level || "",
          institution: edu.institution || "",
          major: edu.major || "",
          start_year: edu.start_year ?? "",
          end_year: edu.end_year ?? "",
          gpa: edu.gpa ?? "",
          is_highest: Boolean(edu.is_highest),
        }));
      } else {
        step1Data.value.educations = [
          {
            id: null,
            level: "",
            institution: "",
            major: "",
            start_year: "",
            end_year: "",
            gpa: "",
            is_highest: true,
          },
        ];
      }

      // Step 2 - Job Information & Bank Information
      step2Data.value.job_title = employee.job_information?.job_title || "";
      step2Data.value.team_id = employee.job_information?.team_id || "";
      step2Data.value.department = employee.job_information?.department_id
        ? String(employee.job_information.department_id)
        : employee.job_information?.department || "";
      step2Data.value.store_id = employee.job_information?.store_id
        ? String(employee.job_information.store_id)
        : "";
      step2Data.value.years_experience =
        employee.job_information?.years_experience || "";
      step2Data.value.status = employee.job_information?.status || "";
      step2Data.value.employment_type =
        employee.job_information?.employment_type || "";
      step2Data.value.vendor_name = employee.job_information?.vendor_name || "";
      step2Data.value.work_location =
        employee.job_information?.work_location || "";
      step2Data.value.start_date = employee.job_information?.start_date || "";
      step2Data.value.end_date = employee.job_information?.end_date || "";
      const loadedSalaryInt =
        employee.job_information?.monthly_salary !== null &&
        employee.job_information?.monthly_salary !== undefined &&
        employee.job_information?.monthly_salary !== ""
          ? parseSalaryToInt(employee.job_information.monthly_salary)
          : null;
      originalMonthlySalary.value = loadedSalaryInt;
      step2Data.value.monthly_salary =
        loadedSalaryInt !== null ? formatSalaryDisplay(loadedSalaryInt) : "";
      step2Data.value.skill_level = employee.job_information?.skill_level || "";
      step2Data.value.work_experiences = Array.isArray(employee.work_experiences)
        ? employee.work_experiences.map((exp: any) => ({
            id: exp.id,
            company_name: exp.company_name || "",
            position: exp.position || "",
            start_month_year: exp.start_month_year || "",
            end_month_year: exp.end_month_year || "",
            is_current: Boolean(exp.start_month_year && !exp.end_month_year),
            job_description: exp.job_description || "",
            reason_for_leaving: exp.reason_for_leaving || "",
          }))
        : [];
      step2Data.value.bank_name = employee.bank_information?.bank_name || "bca";
      step2Data.value.account_number = "";
      step2Data.value.account_holder_name =
        employee.bank_information?.account_holder_name || "";
      step2Data.value.bank_branch =
        employee.bank_information?.bank_branch || "";
      step2Data.value.account_type =
        employee.bank_information?.account_type || "";
      step2Data.value.role = employee.user?.roles?.[0] || "";

      // Step 3 - Emergency Contact
      if (
        employee.emergency_contacts &&
        employee.emergency_contacts.length > 0
      ) {
        const contact = employee.emergency_contacts[0];
        step3Data.value.emergency_contact_name = contact.full_name || "";
        step3Data.value.emergency_contact_relationship =
          contact.relationship || "";
        step3Data.value.emergency_contact_phone = contact.phone || "";
        step3Data.value.emergency_contact_email = contact.email || "";
      }
      step3Data.value.preferred_language = employee.preferred_language || "";
      step3Data.value.additional_notes = employee.additional_notes || "";
    }
  } catch (err) {
    console.error("Error loading employee data:", err);
    router.push({ name: "admin.employees" });
  }
};

// Form submission
const handleSubmit = async (skipInactiveConfirm = false) => {
  const isInactiveStatus = ["resigned", "inactive", "terminated"].includes(
    String(step2Data.value.status || "").toLowerCase()
  );

  if (isInactiveStatus) {
    if (!step2Data.value.end_date) {
      toast.warning("Effective end date is required when setting employee status to Resigned / Inactive.");
      return;
    }
    if (!skipInactiveConfirm) {
      showInactiveConfirmModal.value = true;
      return;
    }
  }

  try {
    const formData = new FormData();

    // Step 1 data (User & Employee Profile)
    formData.append("name", step1Data.value.name);
    formData.append("email", step1Data.value.email);

    // Only append password if it's changed
    if (step1Data.value.password) {
      formData.append("password", step1Data.value.password);
    }

    const cleanSensitive = (val: unknown) => {
      const s = String(val ?? "").trim();
      return s !== "" && !s.includes("*") ? s : "";
    };
    const newNik = cleanSensitive(step1Data.value.identity_number);
    const newNpwp = cleanSensitive(step1Data.value.npwp);
    const newBpjsHealth = cleanSensitive(step1Data.value.bpjs_health_number);
    const newBpjsEmp = cleanSensitive(step1Data.value.bpjs_employment_number);
    if (newNik) formData.append("identity_number", newNik);
    if (newNpwp) formData.append("npwp", newNpwp);
    if (newBpjsHealth) formData.append("bpjs_health_number", newBpjsHealth);
    if (newBpjsEmp) formData.append("bpjs_employment_number", newBpjsEmp);
    if (step1Data.value.marital_status) formData.append("marital_status", step1Data.value.marital_status);
    formData.append("number_of_dependents", String(step1Data.value.number_of_dependents ?? 0));
    if (step1Data.value.domicile_address) formData.append("domicile_address", step1Data.value.domicile_address);
    formData.append("nationality", step1Data.value.nationality || "Indonesia");
    if (step1Data.value.religion) formData.append("religion", step1Data.value.religion);
    if (step1Data.value.blood_type) formData.append("blood_type", step1Data.value.blood_type);

    (step1Data.value.family_members || [])
      .filter((f: any) => f.name?.trim())
      .forEach((fam: any, idx: number) => {
        if (fam.id) formData.append(`family_members[${idx}][id]`, String(fam.id));
        formData.append(`family_members[${idx}][name]`, fam.name || "");
        formData.append(`family_members[${idx}][relationship]`, fam.relationship || "spouse");
        if (fam.date_of_birth) formData.append(`family_members[${idx}][date_of_birth]`, fam.date_of_birth);
        if (fam.occupation) formData.append(`family_members[${idx}][occupation]`, fam.occupation);
        if (fam.phone) formData.append(`family_members[${idx}][phone]`, fam.phone);
        formData.append(`family_members[${idx}][is_dependent]`, fam.is_dependent ? "1" : "0");
      });

    (step1Data.value.certifications || [])
      .filter((c: any) => c.name?.trim() && c.issuer?.trim() && c.issued_date)
      .forEach((cert: any, idx: number) => {
        if (cert.id) formData.append(`certifications[${idx}][id]`, String(cert.id));
        formData.append(`certifications[${idx}][name]`, cert.name || "");
        formData.append(`certifications[${idx}][issuer]`, cert.issuer || "");
        formData.append(`certifications[${idx}][issued_date]`, cert.issued_date || "");
        if (cert.expiry_date) formData.append(`certifications[${idx}][expiry_date]`, cert.expiry_date);
        if (cert.certificate_number) formData.append(`certifications[${idx}][certificate_number]`, cert.certificate_number);
      });
    formData.append("phone", step1Data.value.phone);
    formData.append("date_of_birth", step1Data.value.date_of_birth);
    formData.append("hobby", step1Data.value.hobby);
    formData.append("place_of_birth", step1Data.value.place_of_birth);
    formData.append("gender", step1Data.value.gender);
    formData.append("address", step1Data.value.address);
    formData.append("city", step1Data.value.city);
    formData.append("postal_code", step1Data.value.postal_code);

    if (step1Data.value.profile_photo) {
      formData.append("profile_photo", step1Data.value.profile_photo);
    }

    // Step 2 data (Job Information & Bank Information)
    formData.append("job_title", step2Data.value.job_title);
    if (step2Data.value.team_id) {
      formData.append("team_id", step2Data.value.team_id);
    }
    if (step2Data.value.department) {
      if (/^\d+$/.test(String(step2Data.value.department))) {
        formData.append("department_id", String(step2Data.value.department));
      } else {
        formData.append("department", step2Data.value.department);
      }
    }
    if (step2Data.value.store_id) {
      formData.append("store_id", step2Data.value.store_id);
    }
    if (step2Data.value.years_experience !== "" && step2Data.value.years_experience !== null && step2Data.value.years_experience !== undefined) {
      formData.append("years_experience", String(step2Data.value.years_experience));
    }
    formData.append("status", step2Data.value.status);
    formData.append("employment_type", step2Data.value.employment_type);
    if (
      step2Data.value.employment_type === "vendor" &&
      step2Data.value.vendor_name
    ) {
      formData.append("vendor_name", step2Data.value.vendor_name);
    }
    formData.append("work_location", step2Data.value.work_location);
    formData.append("start_date", step2Data.value.start_date);
    if (step2Data.value.end_date) {
      formData.append("end_date", step2Data.value.end_date);
    }
    const parsedSalary = parseSalaryToInt(step2Data.value.monthly_salary);
    if (originalMonthlySalary.value === null || parsedSalary !== originalMonthlySalary.value) {
      formData.append("monthly_salary", String(parsedSalary));
    }
    if (step2Data.value.skill_level) {
      formData.append("skill_level", step2Data.value.skill_level);
    }

    // Work Experiences (optional)
    const validExperiences = (step2Data.value.work_experiences || []).filter(
      (exp: any) => exp.company_name?.trim() || exp.position?.trim()
    );
    validExperiences.forEach((exp: any, idx: number) => {
      if (exp.id) {
        formData.append(`work_experiences[${idx}][id]`, String(exp.id));
      }
      formData.append(`work_experiences[${idx}][company_name]`, exp.company_name || "");
      formData.append(`work_experiences[${idx}][position]`, exp.position || "");
      formData.append(`work_experiences[${idx}][start_month_year]`, exp.start_month_year || "");
      if (exp.end_month_year) {
        formData.append(`work_experiences[${idx}][end_month_year]`, exp.end_month_year);
      }
      if (exp.job_description) {
        formData.append(`work_experiences[${idx}][job_description]`, exp.job_description);
      }
      if (exp.reason_for_leaving) {
        formData.append(`work_experiences[${idx}][reason_for_leaving]`, exp.reason_for_leaving);
      }
    });
    if (step2Data.value.bank_name) {
      formData.append("bank_name", step2Data.value.bank_name);
    }
    const newAccountNumber = cleanSensitive(step2Data.value.account_number);
    if (newAccountNumber) {
      formData.append("account_number", newAccountNumber);
    }
    formData.append("account_holder_name", step2Data.value.account_holder_name);
    formData.append("bank_branch", step2Data.value.bank_branch);
    formData.append("roles[]", step2Data.value.role);

    // Step 1 Education History
    const validEducations = (step1Data.value.educations || []).filter(
      (edu: any) => edu.level || edu.institution || edu.start_year
    );
    validEducations.forEach((edu: any, idx: number) => {
      if (edu.id) {
        formData.append(`educations[${idx}][id]`, String(edu.id));
      }
      formData.append(`educations[${idx}][level]`, edu.level || "");
      formData.append(`educations[${idx}][institution]`, edu.institution || "");
      if (edu.major) {
        formData.append(`educations[${idx}][major]`, edu.major);
      }
      formData.append(`educations[${idx}][start_year]`, String(edu.start_year || ""));
      if (edu.end_year !== "" && edu.end_year !== null && edu.end_year !== undefined) {
        formData.append(`educations[${idx}][end_year]`, String(edu.end_year));
      }
      if (edu.gpa !== "" && edu.gpa !== null && edu.gpa !== undefined) {
        formData.append(`educations[${idx}][gpa]`, String(edu.gpa));
      }
      formData.append(`educations[${idx}][is_highest]`, edu.is_highest ? "1" : "0");
    });

    // Step 3 data (Emergency Contacts & Additional Info)
    formData.append(
      "emergency_contacts[0][full_name]",
      step3Data.value.emergency_contact_name
    );
    formData.append(
      "emergency_contacts[0][relationship]",
      step3Data.value.emergency_contact_relationship
    );
    formData.append(
      "emergency_contacts[0][phone]",
      step3Data.value.emergency_contact_phone
    );
    if (step3Data.value.emergency_contact_email) {
      formData.append(
        "emergency_contacts[0][email]",
        step3Data.value.emergency_contact_email
      );
    }

    formData.append("preferred_language", step3Data.value.preferred_language);
    formData.append("additional_notes", step3Data.value.additional_notes);

    const employeeId = route.params.id as string;
    formError.value = null;
    await employeeStore.updateEmployee(employeeId, formData);
    // Refresh authenticated user header/profile if editing self
    if (
      Number(employeeId) === Number(authStore.user?.employee_profile?.id) ||
      (step1Data.value.email &&
        step1Data.value.email.toLowerCase() === (authStore.user?.email || "").toLowerCase())
    ) {
      await authStore.checkAuth();
    }
    toast.success("Employee updated successfully.");

    // Redirect to employee list on success
    router.push({ name: "admin.employees" });
  } catch (err) {
    console.error("Error updating employee:", err);
    formError.value = handleError(err);
    const firstMsg =
      typeof formError.value === "string"
        ? formError.value
        : formError.value && typeof formError.value === "object"
          ? String(Object.values(formError.value).flat()[0] || "Failed to update employee.")
          : "Failed to update employee.";
    toast.error(firstMsg);
    if (formError.value) {
      showErrorModal.value = true;
    }
  }
};

const closeErrorModal = () => {
  showErrorModal.value = false;
};

onMounted(() => {
  loadEmployeeData();
});
</script>

<template>
  <form @submit.prevent="handleSubmit" class="space-y-6">
    <!-- Step 1: Personal Information -->
    <Step1PersonalInfo
      v-if="currentStep === 1"
      v-model="step1Data"
      :errors="error"
      :focusTarget="focusTarget"
      :isEdit="true"
      :currentMasked="currentMaskedSensitive"
    />

    <!-- Step 2: Job Information -->
    <Step2JobInfo
      v-if="currentStep === 2"
      v-model="step2Data"
      :errors="error"
      :focusTarget="focusTarget"
      :isEdit="true"
      :currentMasked="currentMaskedSensitive"
    />

    <!-- Step 3: Emergency Contact -->
    <Step3EmergencyContact
      v-if="currentStep === 3"
      v-model="step3Data"
      :errors="error"
      :focusTarget="focusTarget"
    />

    <!-- Step 4: Preview -->
    <Step4Preview
      v-if="currentStep === 4"
      :step1Data="step1Data"
      :step2Data="step2Data"
      :step3Data="step3Data"
      :isEdit="true"
      :currentMasked="currentMaskedSensitive"
    />

    <!-- Form Navigation -->
    <div class="sticky bottom-0 z-20 lg:static bg-white border border-[#DCDEDD] rounded-[16px] sm:rounded-[20px] p-4 sm:p-6 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] lg:shadow-none">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p class="text-brand-dark text-sm font-medium">
            {{
              currentStep === 4
                ? "Ready to update this employee?"
                : `Step ${currentStep} of ${totalSteps}`
            }}
          </p>
          <p class="text-brand-light text-xs font-normal mt-1">
            {{
              currentStep === 4
                ? "Review and confirm all information before updating"
                : currentStep === 1
                ? "Update the personal information"
                : currentStep === 2
                ? "Update the job information"
                : "Update the emergency contact information"
            }}
          </p>
        </div>
        <div class="flex items-center gap-3">
          <button
            v-if="currentStep > 1"
            type="button"
            @click="previousStep"
            class="border border-[#DCDEDD] rounded-[8px] hover:border-[#0C51D9] hover:border-2 hover:bg-gray-50 transition-all duration-300 px-6 py-3 flex items-center gap-2"
          >
            <ArrowLeft class="w-4 h-4 text-gray-600" />
            <span class="text-brand-dark text-base font-semibold"
              >Previous</span
            >
          </button>
          <button
            v-else
            type="button"
            @click="router.push({ name: 'admin.employees' })"
            class="border border-[#DCDEDD] rounded-[8px] hover:border-[#0C51D9] hover:border-2 hover:bg-gray-50 transition-all duration-300 px-6 py-3 flex items-center gap-2"
          >
            <span class="text-brand-dark text-base font-semibold">Cancel</span>
          </button>

          <button
            v-if="currentStep < totalSteps"
            type="button"
            @click="nextStep"
            class="btn-primary rounded-[8px] border border-[#2151A0] hover:brightness-110 focus:ring-2 focus:ring-[#0C51D9] transition-all duration-300 blue-gradient blue-btn-shadow px-6 py-3 flex items-center gap-2"
          >
            <span class="text-brand-white text-base font-semibold">
              Next:
              {{
                currentStep === 1
                  ? "Job Info"
                  : currentStep === 2
                  ? "Emergency Contact"
                  : "Review"
              }}
            </span>
            <ArrowRight class="w-4 h-4 text-white" />
          </button>
          <button
            v-else
            type="submit"
            :disabled="loading"
            class="btn-primary rounded-[8px] border border-[#2151A0] hover:brightness-110 focus:ring-2 focus:ring-[#0C51D9] transition-all duration-300 blue-gradient blue-btn-shadow px-6 py-3 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Save class="w-4 h-4 text-white" />
            <span class="text-brand-white text-base font-semibold">
              {{ loading ? "Updating..." : "Update Employee" }}
            </span>
          </button>
        </div>
      </div>
    </div>
  </form>

  <!-- Error Modal -->
  <ErrorModal
    :show="showErrorModal"
    :errors="formError"
    @close="closeErrorModal"
    @goToStep="handleGoToStep"
    @fix="handleFixError"
  />

  <!-- Confirm Inactive Status Modal -->
  <ConfirmationModal
    :show="showInactiveConfirmModal"
    title="Deactivate Employee Account"
    message="Changing this employee's status to Resigned / Inactive will immediately deactivate their user account and block them from logging in. Continue?"
    confirmText="Continue & Update"
    cancelText="Cancel"
    type="warning"
    :loading="loading"
    @confirm="showInactiveConfirmModal = false; handleSubmit(true)"
    @cancel="showInactiveConfirmModal = false"
  />
</template>

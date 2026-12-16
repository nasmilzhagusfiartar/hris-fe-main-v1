<script setup lang="ts">
import { ref, inject, computed, onMounted, watch } from "vue";
import { useRouter, useRoute } from "vue-router";
import { useEmployeeStore } from "@/stores/employee";
import { handleError } from "@/helpers/errorHelper";
import { parseSalaryToInt } from "@/utils/salaryFormat";
import { useToastStore } from "@/stores/toast";
import { storeToRefs } from "pinia";
import { ArrowRight, ArrowLeft, UserPlus, RotateCcw } from "lucide-vue-next";
import { debounce } from "lodash";

import Step1PersonalInfo from "@/components/admin/employee/create/steps/Step1PersonalInfo.vue";
import Step2JobInfo from "@/components/admin/employee/create/steps/Step2JobInfo.vue";
import Step3EmergencyContact from "@/components/admin/employee/create/steps/Step3EmergencyContact.vue";
import Step4Preview from "@/components/admin/employee/create/steps/Step4Preview.vue";
import ErrorModal from "@/components/admin/employee/create/ErrorModal.vue";
import ConfirmationModal from "@/components/common/ConfirmationModal.vue";

const router = useRouter();
const route = useRoute();
const toast = useToastStore();
const employeeStore = useEmployeeStore();
const { loading } = storeToRefs(employeeStore);
const formError = ref<any>(null);

const DRAFT_STORAGE_KEY = "hris_employee_create_draft";

// Modal state
const showErrorModal = ref(false);
const focusTarget = ref<{ field: string; nonce: number } | null>(null);

// Client-side validation errors
const clientErrors = ref<Record<string, string[]>>({});

// Inject step management from layout
const currentStep = inject<any>("currentStep");
const totalSteps = inject<any>("totalSteps");
const nextStep = inject<any>("nextStep");
const previousStep = inject<any>("previousStep");
const goToStep = inject<any>("goToStep");

// Initial form states
const initialStep1 = () => ({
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

const initialStep2 = () => ({
  job_title: "",
  team_id: route.query.team_id ? String(route.query.team_id) : "",
  team_name: "",
  department: "",
  store_id: route.query.store_id ? String(route.query.store_id) : "",
  years_experience: "",
  status: "",
  employment_type: "",
  vendor_name: "",
  work_location: "",
  start_date: "",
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

const initialStep3 = () => ({
  emergency_contact_name: "",
  emergency_contact_relationship: "",
  emergency_contact_phone: "",
  emergency_contact_email: "",
  additional_notes: "",
  preferred_language: "",
});

// Form data for Steps
const step1Data = ref(initialStep1());
const step2Data = ref(initialStep2());
const step3Data = ref(initialStep3());

// Combined errors (merge backend errors and client validation errors)
const combinedErrors = computed(() => {
  const res: Record<string, string[]> = {};
  if (formError.value && typeof formError.value === "object") {
    for (const [k, v] of Object.entries(formError.value)) {
      res[k] = Array.isArray(v) ? (v as string[]) : [String(v)];
    }
  }
  for (const [k, v] of Object.entries(clientErrors.value)) {
    res[k] = v;
  }
  return res;
});

const normalizeRupiah = (value: any) => {
  if (value === null || value === undefined) return "";
  return String(value).replace(/[^0-9]/g, "");
};

// Step Validation
const validateStep = (step: number): boolean => {
  const newErrors: Record<string, string[]> = { ...clientErrors.value };

  if (step === 1) {
    const step1Keys = [
      "name",
      "email",
      "password",
      "password_confirmation",
      "identity_number",
      "phone",
      "date_of_birth",
      "place_of_birth",
      "gender",
      "address",
      "city",
      "postal_code",
    ];
    step1Keys.forEach((k) => delete newErrors[k]);

    const s1 = step1Data.value;
    if (!s1.name?.trim()) newErrors.name = ["Full name is required."];

    if (!s1.email?.trim()) {
      newErrors.email = ["Email is required."];
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s1.email.trim())) {
      newErrors.email = [
        "Invalid email format (e.g., user@company.com).",
      ];
    }

    if (!s1.password) {
      newErrors.password = ["Password is required."];
    } else if (s1.password.length < 8) {
      newErrors.password = ["Password must be at least 8 characters."];
    }

    if (!s1.password_confirmation) {
      newErrors.password_confirmation = ["Password confirmation is required."];
    } else if (s1.password !== s1.password_confirmation) {
      newErrors.password_confirmation = [
        "Password confirmation does not match password.",
      ];
    }

    if (!s1.identity_number?.trim()) {
      newErrors.identity_number = ["Identity number (NIK/ID) is required."];
    }

    delete newErrors.npwp;
    if (s1.npwp?.trim()) {
      const cleanNpwp = s1.npwp.replace(/[.\-\s]/g, "");
      if (!/^\d{15,16}$/.test(cleanNpwp)) {
        newErrors.npwp = ["NPWP must be 15 or 16 digits (can match 16-digit NIK)."];
      }
    }

    if (!s1.phone?.trim()) {
      newErrors.phone = ["Phone number is required."];
    }

    if (!s1.date_of_birth) {
      newErrors.date_of_birth = ["Date of birth is required."];
    } else {
      const dob = new Date(s1.date_of_birth);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (dob >= today) {
        newErrors.date_of_birth = ["Date of birth must be before today."];
      }
    }

    if (!s1.place_of_birth?.trim()) {
      newErrors.place_of_birth = ["Place of birth is required."];
    }

    if (!s1.gender) {
      newErrors.gender = ["Gender is required."];
    }

    if (!s1.address?.trim()) {
      newErrors.address = ["Address is required."];
    }

    if (!s1.city?.trim()) {
      newErrors.city = ["City is required."];
    }

    if (!s1.postal_code?.trim()) {
      newErrors.postal_code = ["Postal code is required."];
    }

    // Clear previous education errors
    Object.keys(newErrors).forEach((k) => {
      if (k === "educations" || k.startsWith("educations.")) {
        delete newErrors[k];
      }
    });

    const edus = Array.isArray(s1.educations) ? s1.educations : [];
    const currentYear = new Date().getFullYear();
    if (edus.length === 0) {
      newErrors.educations = ["At least one education entry is required."];
    } else {
      const highestCount = edus.filter((e: any) => Boolean(e.is_highest)).length;
      if (highestCount !== 1) {
        newErrors.educations = ["Exactly one education entry must be marked as the highest education."];
      }
      edus.forEach((edu: any, idx: number) => {
        if (!edu.level) {
          newErrors[`educations.${idx}.level`] = ["Education level is required."];
        }
        if (!edu.institution?.trim()) {
          newErrors[`educations.${idx}.institution`] = ["Institution is required."];
        }
        const sy = Number(edu.start_year);
        if (!edu.start_year || Number.isNaN(sy) || sy < 1950 || sy > currentYear) {
          newErrors[`educations.${idx}.start_year`] = [`Start year must be between 1950 and ${currentYear}.`];
        }
        if (edu.end_year !== "" && edu.end_year !== null && edu.end_year !== undefined) {
          const ey = Number(edu.end_year);
          if (Number.isNaN(ey) || ey < 1950 || ey > currentYear) {
            newErrors[`educations.${idx}.end_year`] = [`End year must be between 1950 and ${currentYear}.`];
          } else if (!Number.isNaN(sy) && ey < sy) {
            newErrors[`educations.${idx}.end_year`] = ["End year must be greater than or equal to start year."];
          }
        }
        if (edu.gpa !== "" && edu.gpa !== null && edu.gpa !== undefined) {
          const g = Number(edu.gpa);
          if (Number.isNaN(g) || g < 0 || g > 4) {
            newErrors[`educations.${idx}.gpa`] = ["GPA must be between 0 and 4."];
          }
        }
      });
    }
  } else if (step === 2) {
    const step2Keys = [
      "job_title",
      "role",
      "status",
      "employment_type",
      "vendor_name",
      "work_location",
      "start_date",
      "monthly_salary",
      "bank_name",
      "account_number",
      "account_holder_name",
    ];
    step2Keys.forEach((k) => delete newErrors[k]);

    const s2 = step2Data.value;
    if (!s2.job_title?.trim()) newErrors.job_title = ["Job title is required."];
    if (!s2.role) newErrors.role = ["Role is required."];
    if (!s2.status) newErrors.status = ["Employment status is required."];
    if (!s2.employment_type)
      newErrors.employment_type = ["Employment type is required."];
    if (s2.employment_type === "vendor" && !s2.vendor_name?.trim())
      newErrors.vendor_name = ["Vendor name is required for vendor employees."];
    if (!s2.work_location)
      newErrors.work_location = ["Work location is required."];
    if (!s2.start_date)
      newErrors.start_date = ["Start date is required."];

    const salaryNum = parseSalaryToInt(s2.monthly_salary);
    const isVendor = s2.employment_type === "vendor";
    if (!isVendor && (!salaryNum || Number(salaryNum) <= 0)) {
      newErrors.monthly_salary = ["Monthly salary must be greater than 0."];
    }

    // Clear previous work_experiences errors and validate any partially filled row
    Object.keys(newErrors).forEach((k) => {
      if (k.startsWith("work_experiences.")) delete newErrors[k];
    });
    const exps = Array.isArray(s2.work_experiences) ? s2.work_experiences : [];
    exps.forEach((exp: any, idx: number) => {
      const hasAny = exp.company_name?.trim() || exp.position?.trim() || exp.start_month_year;
      if (!hasAny) return;
      if (!exp.company_name?.trim()) {
        newErrors[`work_experiences.${idx}.company_name`] = ["Company name is required."];
      }
      if (!exp.position?.trim()) {
        newErrors[`work_experiences.${idx}.position`] = ["Position is required."];
      }
      if (!exp.start_month_year) {
        newErrors[`work_experiences.${idx}.start_month_year`] = ["Start month & year is required."];
      }
    });

    if (!s2.bank_name) newErrors.bank_name = ["Bank name is required."];
    if (!s2.account_number?.trim())
      newErrors.account_number = ["Account number is required."];
    if (!s2.account_holder_name?.trim())
      newErrors.account_holder_name = ["Account holder name is required."];
  } else if (step === 3) {
    const step3Keys = [
      "emergency_contact_name",
      "emergency_contact_relationship",
      "emergency_contact_phone",
      "emergency_contacts.0.full_name",
      "emergency_contacts.0.relationship",
      "emergency_contacts.0.phone",
    ];
    step3Keys.forEach((k) => delete newErrors[k]);

    const s3 = step3Data.value;
    if (!s3.emergency_contact_name?.trim()) {
      newErrors.emergency_contact_name = ["Emergency contact name is required."];
      newErrors["emergency_contacts.0.full_name"] = [
        "Emergency contact name is required.",
      ];
    }
    if (!s3.emergency_contact_relationship?.trim()) {
      newErrors.emergency_contact_relationship = [
        "Emergency contact relationship is required.",
      ];
      newErrors["emergency_contacts.0.relationship"] = [
        "Emergency contact relationship is required.",
      ];
    }
    if (!s3.emergency_contact_phone?.trim()) {
      newErrors.emergency_contact_phone = [
        "Emergency contact phone number is required.",
      ];
      newErrors["emergency_contacts.0.phone"] = [
        "Emergency contact phone number is required.",
      ];
    }
  }

  clientErrors.value = newErrors;

  let hasError = false;
  if (step === 1) {
    hasError =
      [
        "name",
        "email",
        "password",
        "password_confirmation",
        "identity_number",
        "npwp",
        "phone",
        "date_of_birth",
        "place_of_birth",
        "gender",
        "address",
        "city",
        "postal_code",
        "educations",
      ].some((k) => !!newErrors[k]) ||
      Object.keys(newErrors).some((k) => k.startsWith("educations."));
  } else if (step === 2) {
    hasError =
      [
        "job_title",
        "role",
        "years_experience",
        "status",
        "employment_type",
        "vendor_name",
        "work_location",
        "start_date",
        "monthly_salary",
        "skill_level",
        "bank_name",
        "account_number",
        "account_holder_name",
      ].some((k) => !!newErrors[k]) ||
      Object.keys(newErrors).some((k) => k.startsWith("work_experiences."));
  } else if (step === 3) {
    hasError = [
      "emergency_contact_name",
      "emergency_contact_relationship",
      "emergency_contact_phone",
    ].some((k) => !!newErrors[k]);
  }

  if (hasError) {
    toast.error(
      `Please complete and review all required fields in Step ${step} before continuing.`,
      "Incomplete Validation"
    );
    return false;
  }

  return true;
};

// Handle Next Step
const handleNextStep = () => {
  if (validateStep(currentStep.value)) {
    nextStep();
  }
};

// Jump to step
const handleGoToStep = (step: number) => {
  showErrorModal.value = false;
  if (goToStep) {
    goToStep(step);
  } else {
    currentStep.value = step;
  }
};

// Jump to step + focus & highlight specific field
const handleFixError = ({ step, field }: { step: number; field: string }) => {
  handleGoToStep(step);
  if (field && field !== "general") {
    focusTarget.value = { field, nonce: Date.now() };
  }
};

// Draft Auto-Save & Restore
const saveDraft = debounce(() => {
  try {
    const draftPayload = {
      currentStep: currentStep.value,
      step1Data: {
        ...step1Data.value,
        profile_photo: null, // File object cannot be serialized
      },
      step2Data: step2Data.value,
      step3Data: step3Data.value,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draftPayload));
  } catch (err) {
    console.error("Failed to save employee draft:", err);
  }
}, 400);

const restoreDraft = () => {
  try {
    const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!saved) return;
    const parsed = JSON.parse(saved);

    if (parsed.step1Data) {
      step1Data.value = {
        ...step1Data.value,
        ...parsed.step1Data,
        profile_photo: null,
      };
    }
    if (parsed.step2Data) {
      step2Data.value = { ...step2Data.value, ...parsed.step2Data };
    }
    if (parsed.step3Data) {
      step3Data.value = { ...step3Data.value, ...parsed.step3Data };
    }
    if (parsed.currentStep && parsed.currentStep <= totalSteps) {
      handleGoToStep(parsed.currentStep);
    }
    toast.info("Your previous form draft has been restored.", "Draft Restored");
  } catch (err) {
    console.error("Failed to restore employee draft:", err);
  }
};

const showResetFormModal = ref(false);

const handleResetForm = () => {
  showResetFormModal.value = true;
};

const confirmResetForm = () => {
  showResetFormModal.value = false;
  localStorage.removeItem(DRAFT_STORAGE_KEY);
  step1Data.value = initialStep1();
  step2Data.value = initialStep2();
  step3Data.value = initialStep3();
  clientErrors.value = {};
  if (employeeStore.error) employeeStore.error = null;
  handleGoToStep(1);
  toast.success("Form draft has been reset.", "Form Reset");
};

// Watchers for draft saving
watch(
  [step1Data, step2Data, step3Data, currentStep],
  () => {
    saveDraft();
  },
  { deep: true }
);

onMounted(() => {
  restoreDraft();
});

// Form submission
const handleSubmit = async () => {
  // Validate all steps before submitting
  for (let s = 1; s <= 3; s++) {
    if (!validateStep(s)) {
      handleGoToStep(s);
      return;
    }
  }

  try {
    const formData = new FormData();

    // Step 1 data (User & Employee Profile)
    formData.append("name", step1Data.value.name);
    formData.append("email", step1Data.value.email);
    formData.append("password", step1Data.value.password);
    formData.append("identity_number", step1Data.value.identity_number);
    formData.append("phone", step1Data.value.phone);
    formData.append("date_of_birth", step1Data.value.date_of_birth);
    if (step1Data.value.hobby) formData.append("hobby", step1Data.value.hobby);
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
    if (
      step2Data.value.years_experience !== "" &&
      step2Data.value.years_experience !== null &&
      step2Data.value.years_experience !== undefined
    ) {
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
    const normalizedSalary = parseSalaryToInt(step2Data.value.monthly_salary);
    formData.append(
      "monthly_salary",
      String(normalizedSalary)
    );
    if (step2Data.value.skill_level) {
      formData.append("skill_level", step2Data.value.skill_level);
    }
    formData.append("bank_name", step2Data.value.bank_name || "bca");
    formData.append("account_number", step2Data.value.account_number);
    formData.append(
      "account_holder_name",
      step2Data.value.account_holder_name
    );
    if (step2Data.value.bank_branch) {
      formData.append("bank_branch", step2Data.value.bank_branch);
    }
    if (step2Data.value.account_type) {
      formData.append("account_type", step2Data.value.account_type);
    }
    formData.append("roles[]", step2Data.value.role);

    // Step 1 Biodata fields (optional)
    if (step1Data.value.npwp) formData.append("npwp", step1Data.value.npwp);
    if (step1Data.value.bpjs_health_number) formData.append("bpjs_health_number", step1Data.value.bpjs_health_number);
    if (step1Data.value.bpjs_employment_number) formData.append("bpjs_employment_number", step1Data.value.bpjs_employment_number);
    if (step1Data.value.marital_status) formData.append("marital_status", step1Data.value.marital_status);
    formData.append("number_of_dependents", String(step1Data.value.number_of_dependents ?? 0));
    if (step1Data.value.domicile_address) formData.append("domicile_address", step1Data.value.domicile_address);
    formData.append("nationality", step1Data.value.nationality || "Indonesia");
    if (step1Data.value.religion) formData.append("religion", step1Data.value.religion);
    if (step1Data.value.blood_type) formData.append("blood_type", step1Data.value.blood_type);

    (step1Data.value.family_members || [])
      .filter((f: any) => f.name?.trim())
      .forEach((fam: any, idx: number) => {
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
        formData.append(`certifications[${idx}][name]`, cert.name || "");
        formData.append(`certifications[${idx}][issuer]`, cert.issuer || "");
        formData.append(`certifications[${idx}][issued_date]`, cert.issued_date || "");
        if (cert.expiry_date) formData.append(`certifications[${idx}][expiry_date]`, cert.expiry_date);
        if (cert.certificate_number) formData.append(`certifications[${idx}][certificate_number]`, cert.certificate_number);
      });

    // Step 1 Education History
    (step1Data.value.educations || []).forEach((edu: any, idx: number) => {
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

    // Step 2 Work Experiences (optional)
    const validExperiences = (step2Data.value.work_experiences || []).filter(
      (exp: any) => exp.company_name?.trim() || exp.position?.trim()
    );
    validExperiences.forEach((exp: any, idx: number) => {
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

    if (step3Data.value.preferred_language) {
      formData.append("preferred_language", step3Data.value.preferred_language);
    }
    if (step3Data.value.additional_notes) {
      formData.append("additional_notes", step3Data.value.additional_notes);
    }

    await employeeStore.createEmployee(formData);

    // Clean up draft storage on success
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    toast.success("Employee added successfully!", "Success");

    // Redirect to success page on success
    router.push({ name: "admin.employees.success" });
  } catch (err: any) {
    console.error("Error creating employee:", err);
    const parsedErr = handleError(err);
    formError.value = parsedErr;

    let errorSummary = "Failed to create employee. Please check the form details.";
    if (parsedErr) {
      if (typeof parsedErr === "object") {
        const firstMsg = Object.values(parsedErr).flat()[0];
        if (firstMsg) errorSummary = String(firstMsg);
      } else if (typeof parsedErr === "string") {
        errorSummary = parsedErr;
      }
    }
    toast.error(errorSummary, "Failed to Add Employee");

    // Show error modal with detailed list
    showErrorModal.value = true;
  }
};

const closeErrorModal = () => {
  showErrorModal.value = false;
};
</script>

<template>
  <form @submit.prevent="handleSubmit" class="space-y-6">
    <!-- Step 1: Personal Information -->
    <Step1PersonalInfo
      v-if="currentStep === 1"
      v-model="step1Data"
      :errors="combinedErrors"
      :focusTarget="focusTarget"
    />

    <!-- Step 2: Job Information -->
    <Step2JobInfo
      v-if="currentStep === 2"
      v-model="step2Data"
      :errors="combinedErrors"
      :focusTarget="focusTarget"
    />

    <!-- Step 3: Emergency Contact -->
    <Step3EmergencyContact
      v-if="currentStep === 3"
      v-model="step3Data"
      :errors="combinedErrors"
      :focusTarget="focusTarget"
    />

    <!-- Step 4: Preview -->
    <Step4Preview
      v-if="currentStep === 4"
      :step1Data="step1Data"
      :step2Data="step2Data"
      :step3Data="step3Data"
    />

    <!-- Form Navigation -->
    <div class="sticky bottom-0 z-20 lg:static bg-white border border-[#DCDEDD] rounded-[16px] sm:rounded-[20px] p-4 sm:p-6 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] lg:shadow-none">
      <div
        class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
      >
        <div>
          <div class="flex items-center gap-3">
            <p class="text-brand-dark text-sm font-medium">
              {{
                currentStep === 4
                  ? "Ready to add this employee?"
                  : `Step ${currentStep} of ${totalSteps}`
              }}
            </p>
            <!-- Auto-save Draft indicator -->
            <span
              class="text-[11px] bg-green-50 text-green-700 border border-green-200 px-2 py-0.5 rounded-full font-medium"
            >
              Draft auto-saved
            </span>
          </div>
          <p class="text-brand-light text-xs font-normal mt-1">
            {{
              currentStep === 4
                ? "Review and confirm all information before submitting"
                : currentStep === 1
                ? "Fill in the personal information"
                : currentStep === 2
                ? "Fill in the job information"
                : "Fill in the emergency contact information"
            }}
          </p>
        </div>

        <div class="flex items-center flex-wrap gap-3">
          <!-- Reset / Clear Draft Button -->
          <button
            type="button"
            @click="handleResetForm"
            title="Clear form and delete draft"
            class="border border-gray-200 text-gray-600 hover:text-red-600 hover:border-red-200 hover:bg-red-50 rounded-[8px] transition-all duration-300 px-4 py-3 flex items-center gap-1.5 text-sm font-medium"
          >
            <RotateCcw class="w-3.5 h-3.5" />
            <span>Reset Form</span>
          </button>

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
            @click="previousStep"
            class="border border-[#DCDEDD] rounded-[8px] hover:border-[#0C51D9] hover:border-2 hover:bg-gray-50 transition-all duration-300 px-6 py-3 flex items-center gap-2"
          >
            <span class="text-brand-dark text-base font-semibold">Cancel</span>
          </button>

          <button
            v-if="currentStep < totalSteps"
            type="button"
            @click="handleNextStep"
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
            <UserPlus class="w-4 h-4 text-white" />
            <span class="text-brand-white text-base font-semibold">
              {{ loading ? "Adding..." : "Add Employee" }}
            </span>
          </button>
        </div>
      </div>
    </div>
  </form>

  <!-- Error Modal -->
  <ErrorModal
    :show="showErrorModal"
    :errors="combinedErrors"
    @close="closeErrorModal"
    @goToStep="handleGoToStep"
    @fix="handleFixError"
  />

  <ConfirmationModal
    :show="showResetFormModal"
    title="Reset Form"
    message="Are you sure you want to clear all fields and delete the saved draft?"
    confirmText="Reset Form"
    cancelText="Cancel"
    type="warning"
    @confirm="confirmResetForm"
    @cancel="showResetFormModal = false"
  />
</template>

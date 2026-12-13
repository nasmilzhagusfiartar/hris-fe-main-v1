<script setup lang="ts">
import { Input, Select, MonthYearPicker } from "@/components/common/form";
import { getCurrentYearMonth } from "@/utils/formatMonthYear";
import { formatSalaryDisplay } from "@/utils/salaryFormat";
import {
  User,
  Hash,
  Building2,
  Briefcase,
  UserCheck,
  Clock,
  CalendarPlus,
  DollarSign,
  PlayCircle,
  Zap,
  Award,
  Crown,
  CreditCard,
  Wallet,
  MapPin,
  Calendar,
  X,
  ChevronDown,
  Search,
  SearchX,
  Users,
  Plus,
  Trash2,
  ExternalLink,
} from "lucide-vue-next";
import { ref, computed, onMounted, watch } from "vue";
import { useTeamStore } from "@/stores/team";
import { useOptionStore } from "@/stores/option";
import { useStoreStore } from "@/stores/store";
import { useI18n } from "vue-i18n";
import { can, isSuperAdmin } from "@/helpers/permissionHelper";
import { storeToRefs } from "pinia";
import { focusAndHighlightField } from "@/utils/focusFormField";

interface Props {
  modelValue: any;
  errors?: any;
  focusTarget?: { field: string; nonce: number } | null;
  isEdit?: boolean;
  currentMasked?: Record<string, string>;
}

const props = defineProps<Props>();
const emit = defineEmits(["update:modelValue"]);

watch(
  () => props.focusTarget,
  async (target) => {
    if (!target?.field) return;
    await focusAndHighlightField(target.field);
  },
  { immediate: true }
);

const form = computed({
  get: () => props.modelValue,
  set: (value) => emit("update:modelValue", value),
});

const isEditingSuperAdmin = computed(() => {
  return String(form.value?.role || "").toLowerCase() === "super-admin";
});

const selectedStoreObj = computed(() =>
  (stores.value || []).find((s: any) => String(s.id) === String(form.value?.store_id)) || null
);

const isNonHeadOfficeStoreSelected = computed(() =>
  Boolean(selectedStoreObj.value && selectedStoreObj.value.type !== "head_office")
);

const roleOptions = computed(() => {
  const hoOnlyDisabled = isNonHeadOfficeStoreSelected.value;
  const base = [
    {
      value: "hr",
      label: hoOnlyDisabled ? "HR (Head Office only)" : "HR",
      disabled: hoOnlyDisabled,
    },
    {
      value: "finance",
      label: hoOnlyDisabled ? "Finance (Head Office only)" : "Finance",
      disabled: hoOnlyDisabled,
    },
    { value: "employee", label: "Employee" },
    { value: "manager", label: "Manager" },
    { value: "admin", label: "Admin" },
  ];
  return base;
});

// Team store
const teamStore = useTeamStore();
const { teams } = storeToRefs(teamStore);

// Option store
const { t } = useI18n();
const optionStore = useOptionStore();
const { departments, employmentTypes, jobStatuses, workLocations } =
  storeToRefs(optionStore);

// Store store (retail branches)
const storeStore = useStoreStore();
const { stores } = storeToRefs(storeStore);

const departmentComboOptions = computed(() => {
  const list = Array.isArray(departments.value) ? [...departments.value] : [];
  const currentVal = String(form.value?.department || "").trim();
  if (
    currentVal &&
    !list.some(
      (d: any) =>
        String(d.value) === currentVal ||
        String(d.id) === currentVal ||
        String(d.name || d.label || "").toLowerCase() === currentVal.toLowerCase()
    )
  ) {
    list.unshift({ value: currentVal, label: currentVal, name: currentVal });
  }
  return list;
});

const departmentInputText = computed({
  get() {
    const val = form.value?.department;
    if (!val) return "";
    const match = departmentComboOptions.value.find(
      (d: any) => String(d.value) === String(val) || String(d.id) === String(val)
    );
    return match ? match.label || match.name : String(val);
  },
  set(raw: string) {
    const cleaned = String(raw || "");
    const normalized = cleaned.trim().toLowerCase();
    const match = departmentComboOptions.value.find(
      (d: any) =>
        String(d.label || d.name || "").trim().toLowerCase() === normalized
    );
    if (match && match.value) {
      form.value.department = String(match.value);
    } else {
      form.value.department = cleaned;
    }
  },
});

const storeOptions = computed(() =>
  (stores.value || []).map((s: any) => ({
    value: s.id,
    label: `${s.name} (${s.brand} - ${s.city})`,
  }))
);

const isVendorEmployment = computed(
  () => String(form.value?.employment_type || "").toLowerCase() === "vendor"
);

// Team modal
const teamModal = ref(false);
const searchTeam = ref("");
const selectedTeam = ref<any>(null);
const loadingTeams = ref(false);

const hasSelectedLocation = computed(() => Boolean(form.value?.store_id));

const canGoToLocationDetail = computed(
  () => isSuperAdmin() || can("team-create") || can("store-list") || can("store-edit")
);

const activeLocationTeams = computed(() => {
  if (!hasSelectedLocation.value) return [];
  return (teams.value || []).filter(
    (team: any) =>
      String(team.store_id) === String(form.value.store_id) &&
      String(team.status || "active").toLowerCase() === "active"
  );
});

const filteredTeams = computed(() => {
  if (!searchTeam.value.trim()) return activeLocationTeams.value;
  const q = searchTeam.value.trim().toLowerCase();
  return activeLocationTeams.value.filter(
    (team: any) =>
      String(team.name || "").toLowerCase().includes(q) ||
      String(team.leader?.name || "").toLowerCase().includes(q)
  );
});

const openTeamModal = () => {
  if (!hasSelectedLocation.value) {
    teamModal.value = true;
    return;
  }
  searchTeam.value = "";
  teamModal.value = true;
};

const handleSelectTeam = (team: any) => {
  selectedTeam.value = team;
  form.value.team_id = String(team.id);
  form.value.team_name = team.name || "";
  teamModal.value = false;
};

const handleRemoveTeam = () => {
  selectedTeam.value = null;
  form.value.team_id = "";
  form.value.team_name = "";
};

const currentYearMonth = getCurrentYearMonth();

const getWorkExpDateError = (
  exp: any,
  idx: number,
  field: "start_month_year" | "end_month_year"
): string => {
  const serverErr = props.errors?.[`work_experiences.${idx}.${field}`];
  if (serverErr) {
    return Array.isArray(serverErr) ? serverErr.join(", ") : String(serverErr);
  }
  const start = String(exp?.start_month_year || "").trim();
  const end = String(exp?.end_month_year || "").trim();
  if (field === "start_month_year") {
    if (start && start > currentYearMonth) {
      return "Start month & year cannot be in the future.";
    }
  }
  if (field === "end_month_year" && !exp?.is_current) {
    if (end && end > currentYearMonth) {
      return "End month & year cannot be in the future.";
    }
    if (start && end && end < start) {
      return "End month & year must be after or equal to the start date.";
    }
  }
  return "";
};

const toggleCurrentlyWorking = (exp: any, checked: boolean) => {
  exp.is_current = checked;
  if (checked) {
    exp.end_month_year = "";
  }
};

const addWorkExperienceRow = () => {
  if (!Array.isArray(form.value.work_experiences)) {
    form.value.work_experiences = [];
  }
  form.value.work_experiences.push({
    company_name: "",
    position: "",
    start_month_year: "",
    end_month_year: "",
    is_current: false,
    job_description: "",
    reason_for_leaving: "",
  });
};

const removeWorkExperienceRow = (index: number) => {
  if (!Array.isArray(form.value.work_experiences)) return;
  form.value.work_experiences.splice(index, 1);
};

const STORE_JOB_TITLES = [
  "Kepala Toko",
  "Supervisor",
  "Kepala Kasir",
  "Personalia",
  "Staff Gudang",
  "Staff E-Commerce",
  "Satpam",
  "Kasir",
  "EDP / IT Support",
  "Sales Counter (Vendor)",
];

watch(
  () => form.value.job_title,
  (val) => {
    if (String(val || "").trim().toLowerCase() === "sales counter (vendor)") {
      form.value.employment_type = "vendor";
    }
  }
);

const fetchTeamsForLocation = async (storeId: any) => {
  if (!storeId) {
    teams.value = [];
    return;
  }
  loadingTeams.value = true;
  try {
    await teamStore.fetchTeams({ store_id: storeId, status: "active" });
  } finally {
    loadingTeams.value = false;
  }
};

watch(
  () => form.value.store_id,
  async (newStoreId, oldStoreId) => {
    if (oldStoreId !== undefined && String(newStoreId || "") !== String(oldStoreId || "")) {
      selectedTeam.value = null;
      form.value.team_id = "";
      form.value.team_name = "";
    }
    await fetchTeamsForLocation(newStoreId);
    if (form.value.team_id && newStoreId) {
      const matched = activeLocationTeams.value.find(
        (t: any) => String(t.id) === String(form.value.team_id)
      );
      if (matched) {
        selectedTeam.value = matched;
        form.value.team_name = matched.name || "";
      } else {
        selectedTeam.value = null;
        form.value.team_id = "";
        form.value.team_name = "";
      }
    }
  }
);

onMounted(async () => {
  await Promise.allSettled([
    form.value.store_id ? fetchTeamsForLocation(form.value.store_id) : Promise.resolve((teams.value = [])),
    storeStore.fetchStores({ is_active: 1 }),
    optionStore.fetchDepartments(),
    optionStore.fetchEmploymentTypes(),
    optionStore.fetchJobStatuses(),
    optionStore.fetchWorkLocations(),
  ]);
  if (form.value.team_id && form.value.store_id) {
    const matched = activeLocationTeams.value.find(
      (t: any) => String(t.id) === String(form.value.team_id)
    );
    if (matched) {
      selectedTeam.value = matched;
      form.value.team_name = matched.name || "";
    }
  }
  if (form.value.monthly_salary !== "" && form.value.monthly_salary !== null && form.value.monthly_salary !== undefined) {
    form.value.monthly_salary = formatSalaryDisplay(form.value.monthly_salary);
  }
});

const formattingSalary = ref(false);
watch(
  () => form.value.monthly_salary,
  (val) => {
    if (formattingSalary.value) return;
    const formatted = formatSalaryDisplay(val);
    if (formatted !== val) {
      formattingSalary.value = true;
      form.value.monthly_salary = formatted;
      formattingSalary.value = false;
    }
  }
);
</script>

<template>
  <div class="flex flex-col xl:flex-row gap-5 items-start">
    <div class="flex-1 w-full min-w-0 space-y-6">
      <!-- Job Information Section -->
      <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6">
        <div class="flex items-center gap-3 mb-6">
          <div
            class="w-12 h-12 bg-green-50 rounded-[12px] flex items-center justify-center"
          >
            <Briefcase class="w-6 h-6 text-green-600" />
          </div>
          <div>
            <h3 class="text-brand-dark text-xl font-bold">Job Information</h3>
            <p class="text-brand-light text-sm font-normal">
              Role, department, and employment details
            </p>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div class="mb-4">
            <label
              for="job_title"
              class="block mb-2 text-gray-700 font-semibold font-jakarta text-[14px]"
            >
              Job Title *
            </label>
            <div class="relative">
              <div class="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Briefcase class="h-5 w-5 text-gray-400" />
              </div>
              <input
                id="job_title"
                name="job_title"
                type="text"
                list="store-job-titles"
                v-model="form.job_title"
                placeholder="e.g. Kepala Toko, Kasir, Sales Counter (Vendor)"
                required
                class="w-full pl-12 pr-4 py-3 border border-[#DCDEDD] rounded-[16px] bg-white text-sm font-semibold text-brand-dark focus:outline-none focus:border-[#0C51D9] focus:ring-1 focus:ring-[#0C51D9]"
              />
              <datalist id="store-job-titles">
                <option v-for="title in STORE_JOB_TITLES" :key="title" :value="title" />
              </datalist>
            </div>
            <p v-if="errors?.job_title" class="text-red-500 text-xs mt-1 font-medium">
              {{ Array.isArray(errors.job_title) ? errors.job_title.join(', ') : errors.job_title }}
            </p>
            <p
              v-if="String(form.job_title || '').trim().toLowerCase() === 'sales counter (vendor)'"
              class="text-xs text-blue-600 mt-1 font-medium"
            >
              Employment Type is automatically set to Vendor. Vendor Name is required.
            </p>
          </div>

          <!-- Role -->
          <div class="mb-4">
            <div v-if="isEditingSuperAdmin">
              <label class="block text-brand-dark text-base font-semibold mb-1">Role *</label>
              <div class="w-full px-4 py-3 border border-amber-300 bg-amber-50 rounded-[16px] flex items-center gap-2 text-amber-800 font-semibold text-sm">
                <Crown class="h-5 w-5 text-amber-600" />
                <span>Super Admin (Protected — cannot be changed)</span>
              </div>
            </div>
            <Select
              v-else
              id="role"
              name="role"
              v-model="form.role"
              label="Role *"
              placeholder="Select role"
              :options="roleOptions"
              :error="errors?.role?.join(', ')"
              required
            >
              <template #icon>
                <Crown class="h-5 w-5 text-gray-400" />
              </template>
            </Select>
            <p
              v-if="isNonHeadOfficeStoreSelected"
              class="text-xs text-amber-700 mt-1 font-medium"
            >
              HR and Finance roles can only be assigned to Head Office employees.
            </p>
          </div>

          <!-- Store / Location (required before selecting a Team) -->
          <div class="mb-4">
            <Select
              id="store_id"
              name="store_id"
              v-model="form.store_id"
              :label="`${t('employee.store')} *`"
              :placeholder="t('employee.selectStore')"
              :options="storeOptions"
              :error="errors?.store_id?.join(', ')"
              required
            >
              <template #icon>
                <MapPin class="h-5 w-5 text-gray-400" />
              </template>
            </Select>
          </div>

          <!-- Team -->
          <div class="mb-4">
            <label class="block text-brand-dark text-base font-semibold mb-1"
              >Team</label
            >
            <div class="relative">
              <div
                class="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none"
              >
                <Building2 class="h-5 w-5 text-gray-400" />
              </div>
              <div
                @click="openTeamModal"
                :class="[
                  'w-full pl-12 pr-10 py-3 border border-[#DCDEDD] rounded-[16px] transition-all duration-300 bg-white',
                  hasSelectedLocation
                    ? 'hover:border-[#0C51D9] hover:border-2 cursor-pointer'
                    : 'opacity-75 cursor-pointer bg-gray-50',
                ]"
              >
                <span
                  :class="[selectedTeam ? 'text-brand-dark font-semibold' : 'text-gray-500']"
                >
                  {{
                    !hasSelectedLocation
                      ? "Select a location first"
                      : selectedTeam
                        ? selectedTeam.name
                        : "Select team"
                  }}
                </span>
              </div>
              <div
                class="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none"
              >
                <ChevronDown class="h-4 w-4 text-gray-400" />
              </div>
            </div>

            <!-- Selected Team Display -->
            <div
              v-if="selectedTeam"
              class="mt-3 p-3 bg-gray-50 rounded-[12px] border border-gray-200"
            >
              <div class="flex items-center gap-3">
                <div
                  class="w-10 h-10 relative flex items-center justify-center rounded-[8px] overflow-hidden shrink-0"
                >
                  <div
                    class="w-full h-full absolute bg-gradient-to-br from-primary-500 to-primary-600 rounded-[8px]"
                  ></div>
                  <Building2 class="w-5 h-5 text-white relative z-10" />
                </div>
                <div class="flex-1 min-w-0">
                  <p class="text-brand-dark text-sm font-semibold truncate">
                    {{ selectedTeam.name }}
                  </p>
                  <p class="text-brand-light text-xs font-normal truncate">
                    Lead: {{ selectedTeam.leader?.name || "No team lead" }} · {{ selectedTeam.members_count || 0 }} members
                  </p>
                </div>
                <button
                  type="button"
                  @click="handleRemoveTeam"
                  class="text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                  aria-label="Remove selected team"
                >
                  <X class="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <div class="mb-4">
            <Select
              id="status"
              name="status"
              v-model="form.status"
              label="Status *"
              placeholder="Select status"
              :options="jobStatuses"
              :error="errors?.status?.join(', ')"
              required
            >
              <template #icon>
                <UserCheck class="h-5 w-5 text-gray-400" />
              </template>
            </Select>
          </div>

          <!-- Conditional Effective End Date & Deactivation Warning when status is Resigned/Inactive -->
          <div
            v-if="['resigned', 'inactive', 'terminated'].includes(String(form.status || '').toLowerCase())"
            class="mb-4 p-4 rounded-[14px] bg-amber-50 border border-amber-300 space-y-3"
          >
            <p class="text-xs font-semibold text-amber-900">
              {{ t("employee.inactiveStatusWarning") }}
            </p>
            <Input
              id="end_date"
              name="end_date"
              type="date"
              v-model="form.end_date"
              :label="`${t('employee.endDate')} *`"
              :error="errors?.end_date?.join(', ')"
              required
            >
              <template #icon>
                <Calendar class="h-5 w-5 text-amber-600" />
              </template>
            </Input>
          </div>

          <div class="mb-4">
            <Select
              id="employment_type"
              name="employment_type"
              v-model="form.employment_type"
              label="Employment Type *"
              placeholder="Select employment type"
              :options="employmentTypes"
              :error="errors?.employment_type?.join(', ')"
              required
            >
              <template #icon>
                <Clock class="h-5 w-5 text-gray-400" />
              </template>
            </Select>
          </div>

          <!-- Conditional Vendor Name (ONLY shown & required when employment_type === 'vendor') -->
          <div v-if="isVendorEmployment" class="mb-4">
            <Input
              id="vendor_name"
              name="vendor_name"
              type="text"
              v-model="form.vendor_name"
              :label="`${t('employee.vendorName')} *`"
              :placeholder="t('employee.vendorNamePlaceholder')"
              :error="errors?.vendor_name?.join(', ')"
              required
            >
              <template #icon>
                <Building2 class="h-5 w-5 text-gray-400" />
              </template>
            </Input>
          </div>

          <!-- Department Combobox (choose existing or type new) -->
          <div class="mb-4">
            <label
              for="department"
              class="block text-brand-dark text-sm font-semibold mb-1.5"
            >
              {{ t("employee.department") }}
            </label>
            <div class="relative">
              <span
                class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none"
              >
                <Building2 class="h-5 w-5 text-gray-400" />
              </span>
              <input
                id="department"
                name="department"
                type="text"
                list="department-combobox-options"
                v-model="departmentInputText"
                :placeholder="t('employee.selectDepartment') + ' or type new...'"
                class="w-full pl-11 pr-4 py-3 border border-[#DCDEDD] rounded-[12px] text-sm text-brand-dark bg-white focus:outline-none focus:border-[#0C51D9] focus:ring-2 focus:ring-blue-100"
              />
              <datalist id="department-combobox-options">
                <option
                  v-for="dept in departmentComboOptions"
                  :key="dept.value || dept.label"
                  :value="dept.label || dept.name"
                />
              </datalist>
            </div>
            <p class="text-[11px] text-gray-500 mt-1">
              Choose an active department or type a new name (auto-created on save).
            </p>
            <p
              v-if="errors?.department_id?.length || errors?.department?.length || errors?.department_name?.length"
              class="text-xs text-red-600 mt-1"
            >
              {{
                errors?.department_id?.join(", ") ||
                errors?.department?.join(", ") ||
                errors?.department_name?.join(", ")
              }}
            </p>
          </div>

          <div class="mb-4">
            <Select
              id="work_location"
              name="work_location"
              v-model="form.work_location"
              label="Work Location *"
              placeholder="Select work location"
              :options="workLocations"
              :error="errors?.work_location?.join(', ')"
              required
            >
              <template #icon>
                <MapPin class="h-5 w-5 text-gray-400" />
              </template>
            </Select>
          </div>

          <div class="mb-4">
            <Input
              id="start_date"
              name="start_date"
              type="date"
              v-model="form.start_date"
              label="Start Date *"
              :error="errors?.start_date?.join(', ')"
              required
            >
              <template #icon>
                <CalendarPlus class="h-5 w-5 text-gray-400" />
              </template>
            </Input>
          </div>

          <div class="mb-4">
            <Input
              id="monthly_salary"
              name="monthly_salary"
              type="text"
              v-model="form.monthly_salary"
              label="Monthly Salary *"
              placeholder="Rp 50.000"
              :error="errors?.monthly_salary?.join(', ')"
              required
            >
              <template #icon> Rp </template>
            </Input>
          </div>
        </div>
      </div>

      <!-- Work Experience Section (Optional) -->
      <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
          <div class="flex items-center gap-3">
            <div
              class="w-12 h-12 bg-indigo-50 rounded-[12px] flex items-center justify-center shrink-0"
            >
              <Briefcase class="w-6 h-6 text-indigo-600" />
            </div>
            <div>
              <h3 class="text-brand-dark text-xl font-bold">Work Experience</h3>
              <p class="text-brand-light text-sm font-normal">
                Previous employment history (optional)
              </p>
            </div>
          </div>
          <button
            type="button"
            @click="addWorkExperienceRow"
            class="inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] border border-[#0C51D9] text-[#0C51D9] bg-blue-50/50 hover:bg-blue-50 text-sm font-semibold transition-colors cursor-pointer"
          >
            <Plus class="w-4 h-4" />
            <span>Add Work Experience</span>
          </button>
        </div>

        <div
          v-if="!form.work_experiences || form.work_experiences.length === 0"
          class="text-center py-6 bg-gray-50/70 rounded-[12px] border border-dashed border-gray-200 text-sm text-gray-500"
        >
          No prior work experience added. Click <strong>Add Work Experience</strong> to add an entry.
        </div>

        <div v-else class="space-y-4">
          <div
            v-for="(exp, idx) in form.work_experiences"
            :key="idx"
            class="border border-[#DCDEDD] rounded-[16px] p-5 bg-gray-50/40 space-y-4"
          >
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label class="block text-brand-dark text-xs font-semibold mb-1.5">
                  Company Name *
                </label>
                <input
                  v-model="exp.company_name"
                  :data-field="`work_experiences.${idx}.company_name`"
                  type="text"
                  placeholder="e.g. PT Maju Bersama"
                  class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[10px] bg-white text-sm focus:border-[#0C51D9] focus:outline-none"
                />
                <p v-if="errors?.[`work_experiences.${idx}.company_name`]" class="text-red-500 text-xs mt-1">
                  {{ errors[`work_experiences.${idx}.company_name`].join(', ') }}
                </p>
              </div>
              <div>
                <label class="block text-brand-dark text-xs font-semibold mb-1.5">
                  Position *
                </label>
                <input
                  v-model="exp.position"
                  :data-field="`work_experiences.${idx}.position`"
                  type="text"
                  placeholder="e.g. Store Supervisor"
                  class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[10px] bg-white text-sm focus:border-[#0C51D9] focus:outline-none"
                />
                <p v-if="errors?.[`work_experiences.${idx}.position`]" class="text-red-500 text-xs mt-1">
                  {{ errors[`work_experiences.${idx}.position`].join(', ') }}
                </p>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label class="block text-brand-dark text-xs font-semibold mb-1.5">
                  Start Month &amp; Year *
                </label>
                <MonthYearPicker
                  v-model="exp.start_month_year"
                  :allow-future="false"
                  :data-field="`work_experiences.${idx}.start_month_year`"
                  aria-label-prefix="Start"
                  :error="getWorkExpDateError(exp, idx, 'start_month_year')"
                />
              </div>
              <div>
                <div class="flex items-center justify-between mb-1.5 gap-2">
                  <label class="block text-brand-dark text-xs font-semibold">
                    End Month &amp; Year
                  </label>
                  <label class="inline-flex items-center gap-1.5 text-xs font-medium text-brand-dark cursor-pointer select-none">
                    <input
                      type="checkbox"
                      :checked="Boolean(exp.is_current)"
                      @change="toggleCurrentlyWorking(exp, ($event.target as HTMLInputElement).checked)"
                      class="w-3.5 h-3.5 rounded border-gray-300 text-[#0C51D9] focus:ring-[#0C51D9] cursor-pointer"
                    />
                    <span>I currently work here</span>
                  </label>
                </div>
                <MonthYearPicker
                  v-model="exp.end_month_year"
                  :disabled="Boolean(exp.is_current)"
                  :allow-future="false"
                  :data-field="`work_experiences.${idx}.end_month_year`"
                  aria-label-prefix="End"
                  :error="getWorkExpDateError(exp, idx, 'end_month_year')"
                />
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label class="block text-brand-dark text-xs font-semibold mb-1.5">
                  Job Description
                </label>
                <textarea
                  v-model="exp.job_description"
                  rows="2"
                  placeholder="Key responsibilities..."
                  class="w-full px-3.5 py-2 border border-[#DCDEDD] rounded-[10px] bg-white text-sm focus:border-[#0C51D9] focus:outline-none"
                ></textarea>
              </div>
              <div>
                <label class="block text-brand-dark text-xs font-semibold mb-1.5">
                  Reason for Leaving
                </label>
                <textarea
                  v-model="exp.reason_for_leaving"
                  rows="2"
                  placeholder="Optional..."
                  class="w-full px-3.5 py-2 border border-[#DCDEDD] rounded-[10px] bg-white text-sm focus:border-[#0C51D9] focus:outline-none"
                ></textarea>
              </div>
            </div>

            <div class="flex justify-end pt-1">
              <button
                type="button"
                @click="removeWorkExperienceRow(idx)"
                class="px-3 py-1.5 rounded-lg border border-red-200 bg-red-50/60 text-xs font-semibold text-red-600 hover:bg-red-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Trash2 class="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Bank Information Section -->
      <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6">
        <div class="flex items-center gap-3 mb-6">
          <div
            class="w-12 h-12 bg-blue-50 rounded-[12px] flex items-center justify-center"
          >
            <CreditCard class="w-6 h-6 text-blue-600" />
          </div>
          <div>
            <h3 class="text-brand-dark text-xl font-bold">Bank Information</h3>
            <p class="text-brand-light text-sm font-normal">
              Employee banking details for payroll processing
            </p>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div class="mb-4">
            <Select
              id="bank_name"
              name="bank_name"
              v-model="form.bank_name"
              label="Bank Name *"
              placeholder="Select bank"
              :options="[
                { value: 'bca', label: 'Bank Central Asia (BCA)' },
                { value: 'mandiri', label: 'Bank Mandiri' },
                { value: 'bni', label: 'Bank Negara Indonesia (BNI)' },
                { value: 'bri', label: 'Bank Rakyat Indonesia (BRI)' },
                { value: 'cimb_niaga', label: 'CIMB Niaga' },
                { value: 'danamon', label: 'Bank Danamon' },
                { value: 'permata', label: 'Bank Permata' },
                { value: 'maybank_indonesia', label: 'Maybank Indonesia' },
                { value: 'ocbc_nisp', label: 'OCBC NISP' },
                { value: 'panin_bank', label: 'Panin Bank' },
              ]"
              :error="Array.isArray(errors?.bank_name) ? errors?.bank_name?.join(', ') : errors?.bank_name"
              required
            >
              <template #icon>
                <Building2 class="h-5 w-5 text-gray-400" />
              </template>
            </Select>
          </div>

          <div class="mb-4">
            <p v-if="isEdit" class="text-xs text-gray-500 mb-1.5">
              Current:
              <span class="font-mono font-medium text-gray-700">
                {{ currentMasked?.account_number || "Not set" }}
              </span>
            </p>
            <Input
              id="account_number"
              name="account_number"
              type="text"
              v-model="form.account_number"
              :label="isEdit ? 'Account Number' : 'Account Number *'"
              :placeholder="isEdit ? 'Leave blank to keep current value' : 'e.g. 1234567890'"
              :error="errors?.account_number?.join(', ')"
              :required="!isEdit"
            >
              <template #icon>
                <Hash class="h-5 w-5 text-gray-400" />
              </template>
            </Input>
            <p class="text-brand-light text-xs font-normal mt-1">
              {{ isEdit ? "Leave blank to keep current value (8-20 digits if changing)" : "Enter only numbers (8-20 digits)" }}
            </p>
          </div>

          <div class="mb-4 md:col-span-2">
            <Input
              id="account_holder_name"
              name="account_holder_name"
              type="text"
              v-model="form.account_holder_name"
              label="Account Holder Name *"
              placeholder="e.g. John Doe Smith"
              :error="errors?.account_holder_name?.join(', ')"
              required
            >
              <template #icon>
                <User class="h-5 w-5 text-gray-400" />
              </template>
            </Input>
            <p class="text-brand-light text-xs font-normal mt-1">
              Must match the name on the bank account
            </p>
          </div>

          <div class="mb-4 md:col-span-2">
            <Input
              id="bank_branch"
              name="bank_branch"
              type="text"
              v-model="form.bank_branch"
              label="Bank Branch (Optional)"
              placeholder="e.g. Jakarta Pusat"
              :error="errors?.bank_branch?.join(', ')"
            >
              <template #icon>
                <MapPin class="h-5 w-5 text-gray-400" />
              </template>
            </Input>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Team Selection Modal -->
  <div
    class="fixed inset-0 backdrop-blur-sm z-50 flex items-center justify-center"
    v-if="teamModal"
    @click="teamModal = false"
  >
    <div
      @click.stop
      class="bg-white rounded-[20px] border border-[#DCDEDD] w-full max-w-4xl mx-4 max-h-[80vh] overflow-hidden"
    >
      <!-- Modal Header -->
      <div class="p-6 border-b border-[#DCDEDD]">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div
              class="w-12 h-12 bg-green-50 rounded-[12px] flex items-center justify-center"
            >
              <Users class="w-6 h-6 text-green-600" />
            </div>
            <div>
              <h3 class="text-brand-dark text-xl font-bold">Select Team</h3>
              <p class="text-brand-light text-sm font-normal">
                Choose the team for this employee
              </p>
            </div>
          </div>
          <button
            type="button"
            @click="teamModal = false"
            class="w-10 h-10 rounded-full border border-[#DCDEDD] flex items-center justify-center hover:border-[#0C51D9] hover:border-2 transition-all duration-200"
          >
            <X class="w-5 h-5 text-gray-600" />
          </button>
        </div>
      </div>

      <!-- Search Bar -->
      <div v-if="hasSelectedLocation && activeLocationTeams.length > 0" class="p-6 border-b border-[#DCDEDD]">
        <div class="relative">
          <div
            class="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none"
          >
            <Search class="h-5 w-5 text-gray-400" />
          </div>
          <input
            type="text"
            class="w-full pl-12 pr-4 py-3 border border-[#DCDEDD] rounded-[16px] hover:border-[#0C51D9] hover:border-2 focus:border-[#0C51D9] focus:border-2 focus:bg-white transition-all duration-300 font-semibold"
            placeholder="Search teams by name or team lead..."
            v-model="searchTeam"
          />
        </div>
      </div>

      <!-- Teams List -->
      <div class="p-6 overflow-y-auto max-h-96">
        <!-- Location Not Selected State -->
        <div v-if="!hasSelectedLocation" class="text-center py-10">
          <MapPin class="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <h4 class="text-brand-dark text-base font-semibold mb-1">
            Select a location first
          </h4>
          <p class="text-brand-light text-sm">
            Please choose a Store / Location before selecting a team.
          </p>
        </div>

        <!-- Loading State -->
        <div v-else-if="loadingTeams" class="text-center py-10 text-sm text-brand-light">
          Loading active teams for this location...
        </div>

        <!-- Empty State: Location has no active teams -->
        <div v-else-if="activeLocationTeams.length === 0" class="text-center py-10">
          <Users class="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <h4 class="text-brand-dark text-base font-semibold mb-1">
            No active teams in this location yet
          </h4>
          <p class="text-brand-light text-sm mb-4">
            Add an active team in this location first before assigning employees.
          </p>
          <router-link
            v-if="canGoToLocationDetail"
            :to="{ name: 'admin.locations.detail', params: { id: form.store_id } }"
            @click="teamModal = false"
            class="inline-flex items-center gap-2 px-4 py-2.5 rounded-[12px] bg-[#0C51D9] text-white text-sm font-semibold hover:brightness-110 transition-all"
          >
            <ExternalLink class="w-4 h-4" />
            <span>Open Location Detail to Add Team</span>
          </router-link>
        </div>

        <!-- Active Teams Grid -->
        <div v-else-if="filteredTeams.length > 0" class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div
            class="border rounded-[16px] hover:border-[#0C51D9] hover:border-2 hover:shadow-lg transition-all duration-300 p-4 cursor-pointer"
            :class="String(form.team_id) === String(team.id) ? 'border-[#0C51D9] bg-blue-50/40' : 'border-[#DCDEDD]'"
            v-for="team in filteredTeams"
            :key="team.id"
            @click="handleSelectTeam(team)"
          >
            <div class="flex items-center gap-4">
              <div
                class="w-14 h-14 relative flex items-center justify-center rounded-[12px] overflow-hidden shrink-0"
              >
                <div
                  class="w-full h-full absolute bg-gradient-to-br from-primary-500 to-primary-600 rounded-[12px]"
                ></div>
                <Building2 class="w-6 h-6 text-white relative z-10" />
              </div>
              <div class="flex-1 min-w-0">
                <h4 class="text-brand-dark text-base font-bold truncate">
                  {{ team.name }}
                </h4>
                <p class="text-brand-light text-xs font-medium truncate">
                  Lead: {{ team.leader?.name || "No team lead" }}
                </p>
                <p class="text-brand-light text-xs font-normal mt-0.5">
                  {{ team.members_count || 0 }} members
                </p>
              </div>
            </div>
          </div>
        </div>

        <!-- No Search Results Message -->
        <div class="text-center py-8" v-else>
          <SearchX class="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <h4 class="text-brand-dark text-base font-semibold mb-1">
            No teams found
          </h4>
          <p class="text-brand-light text-sm">
            Try adjusting your search terms
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

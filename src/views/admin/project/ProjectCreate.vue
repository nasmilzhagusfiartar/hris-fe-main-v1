<script setup>
import { Input, Select, TextArea } from "@/components/common/form";
import RightSidebar from "@/components/admin/employee/create/RightSidebar.vue";
import {
  Briefcase,
  Image,
  Upload,
  ImagePlus,
  X,
  Calendar,
  Tag,
  FileText,
  Crown,
  Users,
  Check,
  Settings,
  PlayCircle,
  ClipboardList,
  CheckCircle2,
  XCircle,
  Minus,
  Flag,
  Zap,
  Search,
  MapPin,
  Store,
  Sparkles,
  ListChecks,
} from "lucide-vue-next";
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { useProjectStore } from "@/stores/project";
import { useStoreStore } from "@/stores/store";
import { useToastStore } from "@/stores/toast";
import { parseSalaryToInt, formatSalaryDisplay } from "@/utils/salaryFormat";
import { storeToRefs } from "pinia";
import router from "@/router";
import {
  PROJECT_TYPE_OPTIONS,
  PROJECT_STATUS_OPTIONS,
} from "@/utils/badgeUtils";
import { getImageUrl, handleImageError } from "@/helpers/imageHelper";

const route = useRoute();
const toast = useToastStore();

const projectStore = useProjectStore();
const {
  loading,
  error,
  success,
  eligibleMembers,
  loadingEligibleMembers,
  projectTypes,
} = storeToRefs(projectStore);
const { createProject, fetchEligibleMembers, fetchProjectTypes } = projectStore;

const storeStore = useStoreStore();
const { stores } = storeToRefs(storeStore);
const { fetchStores } = storeStore;

const form = ref({
  store_id: route.query.store_id ? String(route.query.store_id) : "",
  name: "",
  type: "event_exhibition",
  venue: "",
  priority: "medium",
  status: "planned",
  start_date: "",
  end_date: "",
  description: "",
  photo: null,
  photo_url: "",
  budget: "",
  target_sales: "",
  project_leader_id: "",
  member_ids: [],
  use_checklist_template: true,
});

const projectPhotoInput = ref(null);
const memberSearch = ref("");
const SALES_ELIGIBLE_TYPES = [
  "event_exhibition",
  "bazaar",
  "promo_campaign",
  "store_opening",
];
const supportsSalesTarget = computed(() =>
  SALES_ELIGIBLE_TYPES.includes(form.value.type)
);
const formattingBudget = ref(false);
const formattingTargetSales = ref(false);

const formatRupiahInput = (value) => {
  const digits = String(value ?? "").replace(/[^0-9]/g, "");
  if (!digits) return "";
  return new Intl.NumberFormat("id-ID").format(parseInt(digits, 10));
};

const storeOptions = computed(() =>
  stores.value.map((s) => ({
    value: String(s.id),
    label: s.code ? `${s.name} (${s.code})` : s.name,
  }))
);

const picSearch = ref("");

const getEmpName = (emp) => emp?.name || emp?.user?.name || "Unknown";
const getEmpTitle = (emp) =>
  emp?.job_title || emp?.job_information?.job_title || "Staff";
const getEmpStore = (emp) =>
  emp?.store_name || emp?.job_information?.store?.name || "Head Office";
const getEmpPhoto = (emp) =>
  emp?.profile_photo || emp?.user?.profile_photo || null;
const isEmpEventStaff = (emp) =>
  Boolean(emp?.is_event_staff) ||
  emp?.work_location === "event" ||
  emp?.job_information?.work_location === "event";

const filteredEligibleMembers = computed(() => {
  const q = memberSearch.value.trim().toLowerCase();
  if (!q) return eligibleMembers.value;
  return eligibleMembers.value.filter((emp) => {
    const name = getEmpName(emp).toLowerCase();
    const title = getEmpTitle(emp).toLowerCase();
    const storeName = getEmpStore(emp).toLowerCase();
    return name.includes(q) || title.includes(q) || storeName.includes(q);
  });
});

const leaderOptions = computed(() => {
  const q = picSearch.value.trim().toLowerCase();
  const list = q
    ? eligibleMembers.value.filter((emp) => {
        const name = getEmpName(emp).toLowerCase();
        const title = getEmpTitle(emp).toLowerCase();
        const storeName = getEmpStore(emp).toLowerCase();
        return (
          name.includes(q) ||
          title.includes(q) ||
          storeName.includes(q) ||
          String(emp.id) === String(form.value.project_leader_id)
        );
      })
    : eligibleMembers.value;

  return list.map((emp) => ({
    value: String(emp.id),
    label: `${getEmpName(emp)} — ${getEmpTitle(emp)}${
      isEmpEventStaff(emp) ? " [Event Staff]" : ""
    }`,
  }));
});

const currentChecklistPreview = computed(() => {
  const match = projectTypes.value.find((t) => t.value === form.value.type);
  return match?.checklist_template || [];
});

const toggleMember = (empId) => {
  const id = Number(empId);
  const idx = form.value.member_ids.indexOf(id);
  if (idx >= 0) {
    // Leader must remain a member
    if (Number(form.value.project_leader_id) === id) {
      toast.warning("Project PIC must remain a member of the project.");
      return;
    }
    form.value.member_ids.splice(idx, 1);
  } else {
    form.value.member_ids.push(id);
  }
};

const loadEligible = async () => {
  if (!form.value.store_id) return;
  await fetchEligibleMembers(form.value.store_id, form.value.type);
  const validIds = new Set(eligibleMembers.value.map((e) => Number(e.id)));
  form.value.member_ids = form.value.member_ids.filter((id) =>
    validIds.has(Number(id))
  );
  if (
    form.value.project_leader_id &&
    !validIds.has(Number(form.value.project_leader_id))
  ) {
    form.value.project_leader_id = "";
  }
};

watch(
  () => [form.value.store_id, form.value.type],
  () => {
    loadEligible();
  }
);

watch(
  () => form.value.project_leader_id,
  (leaderId) => {
    const id = Number(leaderId);
    if (id && !form.value.member_ids.includes(id)) {
      form.value.member_ids.push(id);
    }
  }
);

watch(
  () => form.value.budget,
  (val) => {
    if (formattingBudget.value) return;
    const formatted = formatSalaryDisplay(val);
    if (formatted !== val) {
      formattingBudget.value = true;
      form.value.budget = formatted;
      formattingBudget.value = false;
    }
  }
);

watch(
  () => form.value.target_sales,
  (val) => {
    if (formattingTargetSales.value) return;
    const formatted = formatSalaryDisplay(val);
    if (formatted !== val) {
      formattingTargetSales.value = true;
      form.value.target_sales = formatted;
      formattingTargetSales.value = false;
    }
  }
);

const handleProjectPhotoSelect = (e) => {
  const file = e.target.files[0];
  if (file) {
    if (file.size > 2 * 1024 * 1024) {
      toast.error(
        "Project photo file size must not exceed 2MB.",
        "File Too Large"
      );
      if (projectPhotoInput.value) projectPhotoInput.value.value = "";
      return;
    }
    form.value.photo = file;
    form.value.photo_url = URL.createObjectURL(file);
  }
};

const handleRemovePhoto = () => {
  form.value.photo = null;
  form.value.photo_url = "";
  if (projectPhotoInput.value) {
    projectPhotoInput.value.value = "";
  }
};

const handleSubmit = async () => {
  if (!form.value.store_id) {
    toast.error("Please select a project location.", "Validation");
    return;
  }

  if (form.value.start_date && form.value.end_date) {
    if (new Date(form.value.end_date) < new Date(form.value.start_date)) {
      toast.error(
        "End Date must be on or after Start Date.",
        "Project Date Validation"
      );
      return;
    }
  }

  const budgetVal = String(form.value.budget ?? "").trim() !== ""
    ? parseSalaryToInt(form.value.budget)
    : null;
  const targetSalesVal = supportsSalesTarget.value && String(form.value.target_sales ?? "").trim() !== ""
    ? parseSalaryToInt(form.value.target_sales)
    : null;
  const payload = {
    store_id: Number(form.value.store_id),
    name: form.value.name,
    type: form.value.type,
    venue: form.value.venue || null,
    priority: form.value.priority,
    status: form.value.status,
    start_date: form.value.start_date,
    end_date: form.value.end_date || null,
    description: form.value.description || null,
    budget: budgetVal,
    target_sales: targetSalesVal,
    project_leader_id: form.value.project_leader_id
      ? Number(form.value.project_leader_id)
      : null,
    member_ids: form.value.member_ids,
    use_checklist_template: form.value.use_checklist_template,
  };
  if (form.value.photo instanceof File) {
    payload.photo = form.value.photo;
  }

  const created = await createProject(payload);

  if (created || success.value) {
    toast.success(success.value || "Project created successfully!", "Success");
    if (route.query.store_id) {
      router.push({
        name: "admin.locations.detail",
        params: { id: route.query.store_id },
      });
    } else {
      router.push({ name: "admin.projects" });
    }
  } else if (error.value) {
    let errorMsg = "Failed to create project. Please check your form inputs.";
    if (typeof error.value === "object" && error.value !== null) {
      const messages = Object.values(error.value).flat();
      if (messages.length > 0) errorMsg = messages[0];
    } else if (typeof error.value === "string") {
      errorMsg = error.value;
    }
    toast.error(errorMsg, "Validation Failed");
  }
};

onMounted(async () => {
  await Promise.all([fetchStores({ is_active: 1 }), fetchProjectTypes()]);
  if (!form.value.store_id && stores.value.length === 1) {
    form.value.store_id = String(stores.value[0].id);
  }
  if (form.value.store_id) {
    await loadEligible();
  }
});
</script>

<template>
  <div class="flex gap-5 items-start">
    <!-- Form Section -->
    <div class="flex-1 min-w-0">
      <form class="space-y-6" @submit.prevent="handleSubmit">
        <!-- Project Information Section -->
        <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6">
          <div class="flex items-center gap-3 mb-6">
            <div
              class="w-12 h-12 bg-blue-50 rounded-[12px] flex items-center justify-center"
            >
              <Briefcase class="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h3 class="text-brand-dark text-xl font-bold">
                Store Event / Project Information
              </h3>
              <p class="text-brand-light text-sm font-normal">
                Define location, event type, schedule, and overview
              </p>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
            <!-- Project Photo -->
            <div class="md:col-span-2 mb-2">
              <label class="block text-brand-dark text-base font-semibold mb-1"
                >Cover Photo (Optional)</label
              >
              <div class="flex flex-wrap items-start gap-4">
                <div class="w-64 h-40 relative">
                  <div
                    class="w-64 h-40 absolute bg-gray-50 rounded-[16px] border-2 border-dashed border-[#DCDEDD]"
                  ></div>
                  <div
                    class="w-64 h-40 relative z-10 flex items-center justify-center rounded-[16px] overflow-hidden"
                  >
                    <img
                      :src="form.photo_url"
                      alt="Project Photo"
                      class="w-64 h-40 object-cover rounded-[16px]"
                      v-if="form.photo_url"
                    />
                    <div
                      v-else
                      class="flex flex-col items-center justify-center text-gray-400"
                    >
                      <Image class="w-10 h-10 mb-2" />
                      <span class="text-sm font-medium">Project Photo</span>
                    </div>
                  </div>
                  <div
                    class="absolute inset-0 rounded-[16px] flex items-center justify-center transition-all duration-300 cursor-pointer z-20 group"
                    @click="projectPhotoInput?.click()"
                  >
                    <div
                      class="absolute inset-0 bg-black opacity-0 group-hover:opacity-30 rounded-[16px] transition-opacity duration-300"
                    ></div>
                    <Upload
                      class="w-10 h-10 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300 relative z-10"
                    />
                  </div>
                </div>
                <div class="flex flex-col gap-2">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    class="hidden"
                    ref="projectPhotoInput"
                    @change="handleProjectPhotoSelect"
                  />
                  <button
                    type="button"
                    @click="projectPhotoInput?.click()"
                    class="border border-[#DCDEDD] rounded-[8px] hover:border-[#0C51D9] hover:bg-gray-50 transition-all px-4 py-2 flex items-center gap-2"
                  >
                    <ImagePlus class="w-4 h-4 text-gray-600" />
                    <span class="text-brand-dark text-sm font-semibold"
                      >Select Photo</span
                    >
                  </button>
                  <button
                    v-if="form.photo_url"
                    type="button"
                    @click="handleRemovePhoto"
                    class="border border-[#DCDEDD] rounded-[8px] hover:border-red-500 hover:bg-red-50 transition-all px-4 py-2 flex items-center gap-2"
                  >
                    <X class="w-4 h-4 text-gray-600" />
                    <span class="text-brand-dark text-sm font-semibold"
                      >Remove Photo</span
                    >
                  </button>
                  <p class="text-brand-light text-xs">
                    JPG, PNG, WEBP up to 2MB
                  </p>
                </div>
              </div>
            </div>

            <!-- Location (Store / Head Office) -->
            <div>
              <Select
                id="store_id"
                name="store_id"
                v-model="form.store_id"
                label="Location (Store / Head Office) *"
                placeholder="Select location"
                :options="storeOptions"
                :required="true"
                :error="error?.store_id?.join(', ')"
              >
                <template #icon>
                  <Store class="h-5 w-5 text-gray-400" />
                </template>
              </Select>
            </div>

            <!-- Event / Project Type -->
            <div>
              <Select
                id="type"
                name="type"
                v-model="form.type"
                label="Event / Project Type *"
                placeholder="Select type"
                :options="PROJECT_TYPE_OPTIONS"
                :required="true"
                :error="error?.type?.join(', ')"
              >
                <template #icon>
                  <Tag class="h-5 w-5 text-gray-400" />
                </template>
              </Select>
            </div>

            <!-- Project Name -->
            <div>
              <Input
                id="name"
                name="name"
                type="text"
                v-model="form.name"
                label="Project / Event Name *"
                placeholder="e.g., Pameran Mall Grand Indonesia"
                :required="true"
                :error="error?.name?.join(', ')"
              >
                <template #icon>
                  <Briefcase class="h-5 w-5 text-gray-400" />
                </template>
              </Input>
            </div>

            <!-- Venue -->
            <div>
              <Input
                id="venue"
                name="venue"
                type="text"
                v-model="form.venue"
                label="Venue / Area (Optional)"
                placeholder="e.g., Main Atrium Lt. 1 / Area Store"
                :error="error?.venue?.join(', ')"
              >
                <template #icon>
                  <MapPin class="h-5 w-5 text-gray-400" />
                </template>
              </Input>
            </div>

            <!-- Start Date -->
            <div>
              <Input
                id="start_date"
                name="start_date"
                type="date"
                v-model="form.start_date"
                label="Start Date *"
                :required="true"
                :error="error?.start_date?.join(', ')"
              >
                <template #icon>
                  <Calendar class="h-5 w-5 text-gray-400" />
                </template>
              </Input>
            </div>

            <!-- End Date -->
            <div>
              <Input
                id="end_date"
                name="end_date"
                type="date"
                v-model="form.end_date"
                label="End Date"
                :min="form.start_date || undefined"
                :error="error?.end_date?.join(', ')"
              >
                <template #icon>
                  <Calendar class="h-5 w-5 text-gray-400" />
                </template>
              </Input>
            </div>

            <!-- Description -->
            <div class="md:col-span-2">
              <TextArea
                id="description"
                name="description"
                v-model="form.description"
                label="Description"
                placeholder="Describe event objectives, target, or operational scope..."
                :rows="3"
                :error="error?.description?.join(', ')"
              >
                <template #icon>
                  <FileText class="h-5 w-5 text-gray-400" />
                </template>
              </TextArea>
            </div>
          </div>
        </div>

        <!-- Project PIC & Members Section -->
        <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6">
          <div class="flex items-center gap-3 mb-5">
            <div
              class="w-12 h-12 bg-green-50 rounded-[12px] flex items-center justify-center"
            >
              <Users class="w-6 h-6 text-green-600" />
            </div>
            <div>
              <h3 class="text-brand-dark text-xl font-bold">
                Project PIC &amp; Members
              </h3>
              <p class="text-brand-light text-sm font-normal">
                Eligible active employees from the selected location and Head Office
              </p>
            </div>
          </div>

          <div
            v-if="!form.store_id"
            class="p-6 bg-gray-50 rounded-[14px] text-center text-sm text-gray-500"
          >
            Select a location first to load eligible employees.
          </div>

          <div v-else class="space-y-5">
            <!-- Project Leader (PIC) -->
            <div class="space-y-2">
              <div class="relative">
                <Search
                  class="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                />
                <input
                  type="text"
                  v-model="picSearch"
                  placeholder="Search PIC by name, job title, or location..."
                  class="w-full pl-10 pr-4 py-2 border border-[#DCDEDD] rounded-[12px] text-xs focus:border-[#0C51D9] focus:outline-none"
                />
              </div>
              <Select
                id="project_leader_id"
                name="project_leader_id"
                v-model="form.project_leader_id"
                label="Project Leader (PIC)"
                placeholder="Select project PIC (automatically added as member)"
                :options="leaderOptions"
                :error="error?.project_leader_id?.join(', ')"
              >
                <template #icon>
                  <Crown class="h-5 w-5 text-green-600" />
                </template>
              </Select>
            </div>

            <!-- Members Multi-select -->
            <div>
              <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
                <label class="text-brand-dark text-sm font-semibold">
                  Project Members ({{ form.member_ids.length }} selected)
                </label>
                <span
                  v-if="['event_exhibition', 'bazaar'].includes(form.type)"
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-semibold"
                >
                  <Sparkles class="w-3.5 h-3.5" />
                  Event Staff prioritized at top
                </span>
              </div>

              <div class="relative mb-3">
                <Search
                  class="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                />
                <input
                  type="text"
                  v-model="memberSearch"
                  placeholder="Filter eligible employees by name, role, or location..."
                  class="w-full pl-10 pr-4 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm focus:border-[#0C51D9] focus:outline-none"
                />
              </div>

              <div
                v-if="loadingEligibleMembers"
                class="py-6 text-center text-sm text-gray-500"
              >
                Loading eligible employees...
              </div>
              <div
                v-else-if="filteredEligibleMembers.length === 0"
                class="py-6 text-center text-sm text-gray-500 bg-gray-50 rounded-[12px]"
              >
                No eligible active employees found for this location.
              </div>
              <div
                v-else
                class="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-72 overflow-y-auto pr-1"
              >
                <div
                  v-for="emp in filteredEligibleMembers"
                  :key="emp.id"
                  @click="toggleMember(emp.id)"
                  class="flex items-center justify-between p-3 rounded-[14px] border cursor-pointer transition-all"
                  :class="
                    form.member_ids.includes(Number(emp.id))
                      ? 'border-[#0C51D9] bg-blue-50/40 ring-1 ring-[#0C51D9]'
                      : 'border-[#DCDEDD] hover:border-gray-400'
                  "
                >
                  <div class="flex items-center gap-3 min-w-0">
                    <img
                      :src="getImageUrl(getEmpPhoto(emp), getEmpName(emp))"
                      :alt="getEmpName(emp)"
                      @error="(e) => handleImageError(e, getEmpName(emp))"
                      class="w-9 h-9 rounded-full object-cover shrink-0"
                    />
                    <div class="min-w-0">
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <p class="text-sm font-semibold text-brand-dark truncate">
                          {{ getEmpName(emp) }}
                        </p>
                        <span
                          v-if="Number(form.project_leader_id) === Number(emp.id)"
                          class="px-1.5 py-0.5 rounded bg-green-100 text-green-700 text-[10px] font-bold"
                        >
                          PIC
                        </span>
                        <span
                          v-if="isEmpEventStaff(emp)"
                          class="px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 text-[10px] font-bold"
                        >
                          Event Staff
                        </span>
                      </div>
                      <p class="text-xs text-brand-light truncate">
                        {{ getEmpTitle(emp) }} • {{ getEmpStore(emp) }}
                      </p>
                    </div>
                  </div>
                  <div
                    class="w-5 h-5 rounded flex items-center justify-center border shrink-0"
                    :class="
                      form.member_ids.includes(Number(emp.id))
                        ? 'bg-[#0C51D9] border-[#0C51D9]'
                        : 'border-gray-300 bg-white'
                    "
                  >
                    <Check
                      v-if="form.member_ids.includes(Number(emp.id))"
                      class="w-3.5 h-3.5 text-white"
                    />
                  </div>
                </div>
              </div>
              <p
                v-if="error?.member_ids"
                class="text-red-500 text-xs mt-2 font-medium"
              >
                {{ error?.member_ids?.join(", ") }}
              </p>
            </div>
          </div>
        </div>

        <!-- Settings, Budget & Checklist Template Section -->
        <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6">
          <div class="flex items-center gap-3 mb-5">
            <div
              class="w-12 h-12 bg-orange-50 rounded-[12px] flex items-center justify-center"
            >
              <Settings class="w-6 h-6 text-orange-600" />
            </div>
            <div>
              <h3 class="text-brand-dark text-xl font-bold">
                Settings, Budget &amp; Checklist
              </h3>
              <p class="text-brand-light text-sm font-normal">
                Optional budget, initial status, and starter checklist tasks
              </p>
            </div>
          </div>

          <div class="space-y-5">
            <!-- Budget -->
            <div>
              <Input
                id="budget"
                name="budget"
                type="text"
                v-model="form.budget"
                label="Budget (Rp, Optional)"
                placeholder="e.g., 15.000.000"
                :error="error?.budget?.join(', ')"
              >
                <template #icon> Rp </template>
              </Input>
            </div>

            <!-- Target Sales (only for sales-eligible project types) -->
            <div v-if="supportsSalesTarget">
              <Input
                id="target_sales"
                name="target_sales"
                type="text"
                v-model="form.target_sales"
                label="Target Sales (Rp, Optional)"
                placeholder="e.g., 50.000.000"
                :error="error?.target_sales?.join(', ')"
              >
                <template #icon> Rp </template>
              </Input>
            </div>

            <!-- Status -->
            <div>
              <label class="block text-brand-dark text-base font-semibold mb-2"
                >Status *</label
              >
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <label
                  v-for="opt in [
                    { value: 'planned', label: 'Planned', icon: ClipboardList, bg: 'bg-blue-50', color: 'text-blue-600' },
                    { value: 'ongoing', label: 'Ongoing', icon: PlayCircle, bg: 'bg-indigo-50', color: 'text-indigo-600' },
                    { value: 'completed', label: 'Completed', icon: CheckCircle2, bg: 'bg-green-50', color: 'text-green-600' },
                    { value: 'cancelled', label: 'Cancelled', icon: XCircle, bg: 'bg-red-50', color: 'text-red-600' },
                  ]"
                  :key="opt.value"
                  class="flex items-center justify-between rounded-[14px] border border-[#DCDEDD] p-3 has-[:checked]:ring-2 has-[:checked]:ring-[#0C51D9] cursor-pointer"
                >
                  <div class="flex items-center gap-2">
                    <div
                      class="w-8 h-8 rounded-[8px] flex items-center justify-center"
                      :class="opt.bg"
                    >
                      <component :is="opt.icon" class="w-4 h-4" :class="opt.color" />
                    </div>
                    <span class="text-sm font-semibold text-brand-dark">{{ opt.label }}</span>
                  </div>
                  <input
                    type="radio"
                    name="project_status"
                    :value="opt.value"
                    v-model="form.status"
                    class="w-4 h-4 accent-[#0C51D9]"
                  />
                </label>
              </div>
            </div>

            <!-- Checklist Template Toggle -->
            <div
              class="p-4 rounded-[14px] border border-[#DCDEDD] bg-gray-50/70"
            >
              <label class="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  v-model="form.use_checklist_template"
                  class="mt-1 w-4 h-4 accent-[#0C51D9]"
                />
                <div class="flex-1">
                  <div class="flex items-center gap-2">
                    <ListChecks class="w-4 h-4 text-blue-600" />
                    <span class="text-sm font-semibold text-brand-dark">
                      Auto-generate starter checklist tasks for this event type
                    </span>
                  </div>
                  <p class="text-xs text-brand-light mt-1">
                    Automatically creates default operational tasks in the project Kanban board.
                  </p>
                  <ul
                    v-if="form.use_checklist_template && currentChecklistPreview.length"
                    class="mt-2.5 space-y-1 text-xs text-gray-600 list-disc list-inside"
                  >
                    <li v-for="(item, idx) in currentChecklistPreview" :key="idx">
                      {{ item }}
                    </li>
                  </ul>
                </div>
              </label>
            </div>
          </div>
        </div>

        <!-- Submit Buttons -->
        <div class="flex items-center justify-end gap-3">
          <button
            type="button"
            @click="router.back()"
            class="px-5 py-3 rounded-[10px] border border-[#DCDEDD] text-brand-dark text-sm font-semibold hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            :disabled="loading"
            class="btn-primary rounded-[10px] border border-[#2151A0] hover:brightness-110 transition-all blue-gradient blue-btn-shadow px-6 py-3 text-white text-sm font-semibold disabled:opacity-50"
          >
            {{ loading ? "Saving..." : "Create Project" }}
          </button>
        </div>
      </form>
    </div>

    <div class="hidden xl:block w-80 shrink-0">
      <RightSidebar />
    </div>
  </div>
</template>

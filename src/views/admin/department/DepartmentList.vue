<script setup>
import { ref, onMounted, watch } from "vue";
import { storeToRefs } from "pinia";
import { debounce } from "lodash";
import {
  Building2,
  Plus,
  Edit,
  Trash2,
  Power,
  X,
  CheckCircle2,
  XCircle,
  Users,
} from "lucide-vue-next";
import { useDepartmentStore } from "@/stores/department";
import { useOptionStore } from "@/stores/option";
import { useToastStore } from "@/stores/toast";
import { can } from "@/helpers/permissionHelper";
import { useDismissibleModal } from "@/composables/useDismissibleModal";
import SearchInput from "@/components/common/SearchInput.vue";
import FilterSelect from "@/components/common/FilterSelect.vue";
import Pagination from "@/components/common/Pagination.vue";
import ConfirmationModal from "@/components/common/ConfirmationModal.vue";

const deptStore = useDepartmentStore();
const optionStore = useOptionStore();
const toast = useToastStore();

const { departments, meta, loading, saving } = storeToRefs(deptStore);

const serverOptions = ref({
  page: 1,
  row_per_page: 15,
});

const filters = ref({
  search: "",
  is_active: "",
});

const showModal = ref(false);
const editingDept = ref(null);
const formErrors = ref({});
const form = ref({
  code: "",
  name: "",
  description: "",
  sort_order: 0,
  is_active: true,
});

const showDeleteModal = ref(false);
const deleteTarget = ref(null);
const showToggleModal = ref(false);
const toggleTarget = ref(null);

useDismissibleModal(
  () => showModal.value,
  () => {
    showModal.value = false;
  }
);

const loadDepartments = async () => {
  await deptStore.fetchDepartments({
    ...serverOptions.value,
    ...filters.value,
  });
};

const openCreateModal = () => {
  editingDept.value = null;
  formErrors.value = {};
  const maxOrder = departments.value.reduce(
    (max, d) => Math.max(max, Number(d.sort_order) || 0),
    0
  );
  form.value = {
    code: "",
    name: "",
    description: "",
    sort_order: maxOrder + 1,
    is_active: true,
  };
  showModal.value = true;
};

const openEditModal = (dept) => {
  editingDept.value = dept;
  formErrors.value = {};
  form.value = {
    code: dept.code || "",
    name: dept.name || "",
    description: dept.description || "",
    sort_order: Number(dept.sort_order) || 0,
    is_active: Boolean(dept.is_active),
  };
  showModal.value = true;
};

const handleCodeInput = (e) => {
  form.value.code = String(e.target.value || "")
    .toUpperCase()
    .replace(/\s+/g, "_");
};

const handleSave = async () => {
  formErrors.value = {};
  const payload = {
    code: form.value.code.trim().toUpperCase(),
    name: form.value.name.trim(),
    description: form.value.description?.trim() || null,
    sort_order: Number(form.value.sort_order) || 0,
    is_active: Boolean(form.value.is_active),
  };

  try {
    if (editingDept.value) {
      await deptStore.updateDepartment(editingDept.value.id, payload);
      toast.success("Department updated successfully.");
    } else {
      await deptStore.createDepartment(payload);
      toast.success("Department created successfully.");
    }
    showModal.value = false;
    await Promise.all([loadDepartments(), optionStore.fetchDepartments()]);
  } catch (err) {
    if (err?.response?.status === 422 && err?.response?.data?.errors) {
      formErrors.value = err.response.data.errors;
    }
    toast.error(err?.response?.data?.message || "Failed to save department.");
  }
};

const openToggleConfirm = (dept) => {
  toggleTarget.value = dept;
  showToggleModal.value = true;
};

const confirmToggleActive = async () => {
  const dept = toggleTarget.value;
  if (!dept) return;
  try {
    await deptStore.toggleActive(dept.id);
    toast.success(
      dept.is_active
        ? `Department "${dept.name}" deactivated.`
        : `Department "${dept.name}" activated.`
    );
    showToggleModal.value = false;
    toggleTarget.value = null;
    await Promise.all([loadDepartments(), optionStore.fetchDepartments()]);
  } catch (err) {
    toast.error(err?.response?.data?.message || "Failed to update status.");
    showToggleModal.value = false;
  }
};

const openDeleteConfirm = (dept) => {
  deleteTarget.value = dept;
  showDeleteModal.value = true;
};

const confirmDelete = async () => {
  if (!deleteTarget.value) return;
  try {
    await deptStore.deleteDepartment(deleteTarget.value.id);
    toast.success("Department deleted successfully.");
    showDeleteModal.value = false;
    deleteTarget.value = null;
    await Promise.all([loadDepartments(), optionStore.fetchDepartments()]);
  } catch (err) {
    toast.error(
      err?.response?.data?.message ||
        "Department cannot be deleted while assigned to active employees."
    );
    showDeleteModal.value = false;
  }
};

const handlePageChange = (page) => {
  serverOptions.value.page = page;
  loadDepartments();
};

const handlePerPageChange = (perPage) => {
  serverOptions.value.row_per_page = perPage;
  serverOptions.value.page = 1;
  loadDepartments();
};

watch(
  filters,
  debounce(() => {
    serverOptions.value.page = 1;
    loadDepartments();
  }, 300),
  { deep: true }
);

onMounted(loadDepartments);
</script>

<template>
  <div class="space-y-6">
    <!-- Header & Filters -->
    <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-4 sm:p-6 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <div class="w-12 h-12 bg-blue-50 rounded-[12px] flex items-center justify-center">
            <Building2 class="w-6 h-6 text-[#0C51D9]" />
          </div>
          <div>
            <h2 class="text-brand-dark text-xl font-bold">Departments</h2>
            <p class="text-brand-light text-sm">
              Manage master data departments used across employees, reports, and payroll
            </p>
          </div>
        </div>

        <button
          v-if="can('department-create')"
          type="button"
          @click="openCreateModal"
          class="w-full sm:w-auto btn-primary rounded-[12px] border border-[#2151A0] blue-gradient blue-btn-shadow hover:brightness-110 px-4 py-2.5 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer min-h-[42px]"
        >
          <Plus class="w-4 h-4" />
          <span>Add Department</span>
        </button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        <div class="md:col-span-8">
          <SearchInput
            v-model="filters.search"
            placeholder="Search department by name, code, or description..."
            aria-label="Search departments"
          />
        </div>
        <div class="md:col-span-4">
          <FilterSelect
            v-model="filters.is_active"
            :options="[
              { value: '1', label: 'Active' },
              { value: '0', label: 'Inactive' },
            ]"
            placeholder="All Status"
            aria-label="Filter department status"
          />
        </div>
      </div>
    </div>

    <!-- Table / Mobile Cards -->
    <div class="bg-white border border-[#DCDEDD] rounded-[20px] overflow-hidden">
      <div v-if="loading" class="p-10 text-center text-sm text-gray-500">
        Loading departments...
      </div>
      <div
        v-else-if="!departments.length"
        class="p-12 text-center text-sm text-gray-500"
      >
        No departments found.
      </div>

      <template v-else>
        <!-- Desktop Table -->
        <div class="hidden md:block overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="bg-gray-50 border-b border-[#DCDEDD] text-xs uppercase tracking-wider text-gray-600">
                <th class="p-4 font-bold">Order</th>
                <th class="p-4 font-bold">Code</th>
                <th class="p-4 font-bold">Name</th>
                <th class="p-4 font-bold text-center">Active Employees</th>
                <th class="p-4 font-bold text-center">Status</th>
                <th class="p-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-100 text-sm">
              <tr
                v-for="dept in departments"
                :key="dept.id"
                :class="dept.is_active ? 'hover:bg-blue-50/30' : 'bg-gray-50/80 opacity-65 hover:opacity-90'"
                class="transition-all"
              >
                <td class="p-4 font-mono text-xs text-gray-500">
                  #{{ dept.sort_order }}
                </td>
                <td class="p-4">
                  <span class="px-2.5 py-1 rounded-md bg-gray-100 text-gray-800 font-mono text-xs font-bold">
                    {{ dept.code }}
                  </span>
                </td>
                <td class="p-4">
                  <p class="font-semibold text-brand-dark">{{ dept.name }}</p>
                  <p v-if="dept.description" class="text-xs text-gray-500 line-clamp-1">
                    {{ dept.description }}
                  </p>
                </td>
                <td class="p-4 text-center">
                  <span class="inline-flex items-center gap-1 font-semibold text-gray-700">
                    <Users class="w-3.5 h-3.5 text-gray-400" />
                    {{ dept.active_employees_count ?? 0 }}
                  </span>
                </td>
                <td class="p-4 text-center">
                  <span
                    v-if="dept.is_active"
                    class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700"
                  >
                    <CheckCircle2 class="w-3.5 h-3.5" /> Active
                  </span>
                  <span
                    v-else
                    class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-600"
                  >
                    <XCircle class="w-3.5 h-3.5" /> Inactive
                  </span>
                </td>
                <td class="p-4 text-right">
                  <div class="inline-flex items-center gap-1.5">
                    <button
                      v-if="can('department-edit')"
                      type="button"
                      @click="openEditModal(dept)"
                      title="Edit"
                      class="p-2 rounded-lg border border-[#DCDEDD] hover:border-[#0C51D9] text-gray-700 hover:text-[#0C51D9] cursor-pointer min-w-[38px] min-h-[38px] inline-flex items-center justify-center"
                    >
                      <Edit class="w-4 h-4" />
                    </button>
                    <button
                      v-if="can('department-edit')"
                      type="button"
                      @click="openToggleConfirm(dept)"
                      :class="
                        dept.is_active
                          ? 'border-amber-200 bg-amber-50/60 text-amber-700 hover:bg-amber-100 hover:border-amber-400'
                          : 'border-emerald-200 bg-emerald-50/60 text-emerald-700 hover:bg-emerald-100 hover:border-emerald-400'
                      "
                      class="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer min-h-[38px] inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Power class="w-3.5 h-3.5" />
                      <span>{{ dept.is_active ? "Deactivate" : "Activate" }}</span>
                    </button>
                    <button
                      v-if="can('department-delete')"
                      type="button"
                      @click="openDeleteConfirm(dept)"
                      title="Delete"
                      class="p-2 rounded-lg border border-[#DCDEDD] hover:border-red-500 text-gray-700 hover:text-red-600 cursor-pointer min-w-[38px] min-h-[38px] inline-flex items-center justify-center"
                    >
                      <Trash2 class="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Mobile Card List (<768px) -->
        <div class="md:hidden divide-y divide-gray-100">
          <div
            v-for="dept in departments"
            :key="dept.id"
            :class="dept.is_active ? '' : 'bg-gray-50/80 opacity-70'"
            class="p-4 space-y-3 transition-opacity"
          >
            <div class="flex items-start justify-between gap-2">
              <div>
                <div class="flex items-center gap-2">
                  <span class="px-2 py-0.5 rounded bg-gray-100 font-mono text-xs font-bold text-gray-800">
                    {{ dept.code }}
                  </span>
                  <span class="text-xs text-gray-400">#{{ dept.sort_order }}</span>
                </div>
                <h4 class="text-base font-bold text-brand-dark mt-1">{{ dept.name }}</h4>
                <p v-if="dept.description" class="text-xs text-gray-500 mt-0.5">
                  {{ dept.description }}
                </p>
              </div>
              <span
                :class="
                  dept.is_active
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-gray-100 text-gray-600'
                "
                class="px-2.5 py-1 rounded-full text-xs font-semibold shrink-0"
              >
                {{ dept.is_active ? "Active" : "Inactive" }}
              </span>
            </div>

            <div class="flex items-center justify-between pt-2 border-t border-gray-100">
              <span class="text-xs text-gray-600 font-medium inline-flex items-center gap-1">
                <Users class="w-3.5 h-3.5 text-gray-400" />
                {{ dept.active_employees_count ?? 0 }} active employees
              </span>
              <div class="flex items-center gap-2">
                <button
                  v-if="can('department-edit')"
                  type="button"
                  @click="openEditModal(dept)"
                  class="min-w-[40px] min-h-[40px] rounded-lg border border-[#DCDEDD] text-gray-700 inline-flex items-center justify-center"
                >
                  <Edit class="w-4 h-4" />
                </button>
                <button
                  v-if="can('department-edit')"
                  type="button"
                  @click="openToggleConfirm(dept)"
                  :class="
                    dept.is_active
                      ? 'border-amber-200 bg-amber-50/60 text-amber-700'
                      : 'border-emerald-200 bg-emerald-50/60 text-emerald-700'
                  "
                  class="min-h-[40px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Power class="w-3.5 h-3.5" />
                  <span>{{ dept.is_active ? "Deactivate" : "Activate" }}</span>
                </button>
                <button
                  v-if="can('department-delete')"
                  type="button"
                  @click="openDeleteConfirm(dept)"
                  class="min-w-[40px] min-h-[40px] rounded-lg border border-[#DCDEDD] text-red-600 inline-flex items-center justify-center"
                >
                  <Trash2 class="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <div v-if="meta && meta.total > 0" class="p-4 border-t border-gray-200">
          <Pagination
            :meta="meta"
            :loading="loading"
            item-label="departments"
            @page-change="handlePageChange"
            @per-page-change="handlePerPageChange"
          />
        </div>
      </template>
    </div>

    <!-- Create / Edit Modal -->
    <div
      v-if="showModal"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      @click.self="showModal = false"
    >
      <div class="bg-white sm:rounded-2xl border border-[#DCDEDD] shadow-2xl w-full h-full sm:h-auto sm:max-w-lg flex flex-col max-h-screen sm:max-h-[90vh] overflow-hidden">
        <div class="px-6 py-4 border-b border-gray-200 flex items-center justify-between shrink-0">
          <h3 class="text-lg font-bold text-brand-dark">
            {{ editingDept ? "Edit Department" : "Add Department" }}
          </h3>
          <button
            type="button"
            @click="showModal = false"
            class="min-w-[40px] min-h-[40px] rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500 cursor-pointer"
          >
            <X class="w-5 h-5" />
          </button>
        </div>

        <form @submit.prevent="handleSave" class="p-6 space-y-4 overflow-y-auto flex-1">
          <div>
            <label class="block text-sm font-semibold text-brand-dark mb-1">
              Code * <span class="text-xs font-normal text-gray-400">(Uppercase, no spaces)</span>
            </label>
            <input
              :value="form.code"
              @input="handleCodeInput"
              type="text"
              placeholder="e.g., SALES, ECOMMERCE"
              required
              class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-xl text-sm font-mono uppercase focus:border-[#0C51D9] focus:outline-none"
            />
            <p v-if="formErrors.code" class="text-xs text-red-600 mt-1">
              {{ formErrors.code[0] }}
            </p>
          </div>

          <div>
            <label class="block text-sm font-semibold text-brand-dark mb-1">
              Department Name *
            </label>
            <input
              v-model="form.name"
              type="text"
              placeholder="e.g., Sales, Warehouse & Logistics"
              required
              class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-xl text-sm focus:border-[#0C51D9] focus:outline-none"
            />
            <p v-if="formErrors.name" class="text-xs text-red-600 mt-1">
              {{ formErrors.name[0] }}
            </p>
          </div>

          <div>
            <label class="block text-sm font-semibold text-brand-dark mb-1">
              Description (Optional)
            </label>
            <textarea
              v-model="form.description"
              rows="2"
              placeholder="Short description of department responsibilities..."
              class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-xl text-sm focus:border-[#0C51D9] focus:outline-none resize-none"
            ></textarea>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div>
              <label class="block text-sm font-semibold text-brand-dark mb-1">
                Sort Order
              </label>
              <input
                v-model.number="form.sort_order"
                type="number"
                min="0"
                class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-xl text-sm focus:border-[#0C51D9] focus:outline-none"
              />
            </div>

            <label class="flex items-center gap-2.5 cursor-pointer pt-5">
              <input
                type="checkbox"
                v-model="form.is_active"
                class="w-4 h-4 accent-[#0C51D9]"
              />
              <span class="text-sm font-semibold text-brand-dark">Active</span>
            </label>
          </div>

          <div class="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-4 border-t border-gray-100">
            <button
              type="button"
              @click="showModal = false"
              class="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-[#DCDEDD] text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer min-h-[42px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              :disabled="saving"
              class="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#0C51D9] text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 cursor-pointer min-h-[42px]"
            >
              {{ saving ? "Saving..." : editingDept ? "Save Changes" : "Create Department" }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <ConfirmationModal
      :show="showToggleModal"
      :title="toggleTarget?.is_active ? 'Deactivate Department' : 'Activate Department'"
      :message="
        toggleTarget?.is_active
          ? `Are you sure you want to deactivate '${toggleTarget?.name || ''}'? Inactive departments will be hidden from new employee forms.`
          : `Are you sure you want to activate '${toggleTarget?.name || ''}'?`
      "
      :confirmText="toggleTarget?.is_active ? 'Deactivate' : 'Activate'"
      cancelText="Cancel"
      :type="toggleTarget?.is_active ? 'warning' : 'info'"
      @confirm="confirmToggleActive"
      @cancel="showToggleModal = false"
    />

    <ConfirmationModal
      :show="showDeleteModal"
      title="Delete Department"
      :message="`Are you sure you want to delete department '${deleteTarget?.name || ''}'?`"
      confirmText="Delete"
      cancelText="Cancel"
      type="danger"
      @confirm="confirmDelete"
      @cancel="showDeleteModal = false"
    />
  </div>
</template>

<script setup>
import { ref, watch } from "vue";
import { X, Save, Loader2, Phone, MapPin } from "lucide-vue-next";
import PhoneInput from "@/components/common/form/PhoneInput.vue";
import { useProfileChangeRequestStore } from "@/stores/profileChangeRequest";
import { useToastStore } from "@/stores/toast";

const props = defineProps({
  open: { type: Boolean, default: false },
  profile: { type: Object, default: null },
});

const emit = defineEmits(["close", "updated"]);

const pcrStore = useProfileChangeRequestStore();
const toast = useToastStore();

const form = ref({
  phone: "",
  address: "",
  domicile_address: "",
  city: "",
  postal_code: "",
  emergency_contact_name: "",
  emergency_contact_relationship: "",
  emergency_contact_phone: "",
  emergency_contact_email: "",
});
const errors = ref({});
const saving = ref(false);

const hydrate = () => {
  const p = props.profile || {};
  const ec = Array.isArray(p.emergency_contacts) && p.emergency_contacts.length > 0
    ? p.emergency_contacts[0]
    : {};
  form.value = {
    phone: p.phone || "",
    address: p.address || "",
    domicile_address: p.domicile_address || "",
    city: p.city || "",
    postal_code: p.postal_code || "",
    emergency_contact_name: ec.full_name || "",
    emergency_contact_relationship: ec.relationship || "",
    emergency_contact_phone: ec.phone || "",
    emergency_contact_email: ec.email || "",
  };
  errors.value = {};
};

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) hydrate();
  }
);

const submit = async () => {
  saving.value = true;
  errors.value = {};
  try {
    const payload = {
      phone: form.value.phone,
      address: form.value.address,
      domicile_address: form.value.domicile_address || null,
      city: form.value.city,
      postal_code: form.value.postal_code,
    };
    if (form.value.emergency_contact_name || form.value.emergency_contact_phone) {
      payload.emergency_contact_name = form.value.emergency_contact_name;
      payload.emergency_contact_relationship = form.value.emergency_contact_relationship;
      payload.emergency_contact_phone = form.value.emergency_contact_phone;
      payload.emergency_contact_email = form.value.emergency_contact_email || null;
    }

    const updated = await pcrStore.updateMyDirectProfile(payload);
    toast.success("Contact & address information updated successfully.");
    emit("updated", updated);
    emit("close");
  } catch (err) {
    const errData = err?.response?.data?.data?.errors || err?.response?.data?.errors || {};
    errors.value = errData;
    toast.error(err?.response?.data?.message || "Failed to update contact details.");
  } finally {
    saving.value = false;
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
            <h3 class="text-lg font-bold text-brand-dark">Edit Contact &amp; Address</h3>
            <p class="text-xs text-gray-500">These fields are saved immediately without HR approval.</p>
          </div>
          <button
            type="button"
            @click="emit('close')"
            class="p-2 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 cursor-pointer"
          >
            <X class="w-5 h-5" />
          </button>
        </div>

        <form @submit.prevent="submit" class="p-6 space-y-5">
          <div class="space-y-4">
            <h4 class="text-sm font-bold text-brand-dark flex items-center gap-2">
              <MapPin class="w-4 h-4 text-[#0C51D9]" />
              Contact &amp; Address
            </h4>

            <PhoneInput
              id="direct_phone"
              name="phone"
              v-model="form.phone"
              label="Phone Number"
              placeholder="081234567890"
              :required="true"
              :error="errors.phone?.[0] || ''"
            />

            <div>
              <label class="block text-sm font-semibold text-brand-dark mb-1.5">Address (KTP) *</label>
              <textarea
                v-model="form.address"
                rows="2"
                required
                class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm focus:border-[#0C51D9] focus:outline-none"
              ></textarea>
              <p v-if="errors.address" class="text-xs text-red-600 mt-1">{{ errors.address[0] }}</p>
            </div>

            <div>
              <label class="block text-sm font-semibold text-brand-dark mb-1.5">Domicile Address (Optional)</label>
              <textarea
                v-model="form.domicile_address"
                rows="2"
                class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm focus:border-[#0C51D9] focus:outline-none"
              ></textarea>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-sm font-semibold text-brand-dark mb-1.5">City *</label>
                <input
                  v-model="form.city"
                  type="text"
                  required
                  class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm focus:border-[#0C51D9] focus:outline-none"
                />
                <p v-if="errors.city" class="text-xs text-red-600 mt-1">{{ errors.city[0] }}</p>
              </div>
              <div>
                <label class="block text-sm font-semibold text-brand-dark mb-1.5">Postal Code *</label>
                <input
                  v-model="form.postal_code"
                  type="text"
                  required
                  class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm focus:border-[#0C51D9] focus:outline-none"
                />
                <p v-if="errors.postal_code" class="text-xs text-red-600 mt-1">{{ errors.postal_code[0] }}</p>
              </div>
            </div>
          </div>

          <div class="border-t border-gray-100 pt-5 space-y-4">
            <h4 class="text-sm font-bold text-brand-dark flex items-center gap-2">
              <Phone class="w-4 h-4 text-red-600" />
              Emergency Contact
            </h4>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-sm font-semibold text-brand-dark mb-1.5">Contact Name</label>
                <input
                  v-model="form.emergency_contact_name"
                  type="text"
                  class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm focus:border-[#0C51D9] focus:outline-none"
                />
              </div>
              <div>
                <label class="block text-sm font-semibold text-brand-dark mb-1.5">Relationship</label>
                <input
                  v-model="form.emergency_contact_relationship"
                  type="text"
                  placeholder="e.g. Spouse, Parent"
                  class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm focus:border-[#0C51D9] focus:outline-none"
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <PhoneInput
                id="direct_emergency_phone"
                name="emergency_contact_phone"
                v-model="form.emergency_contact_phone"
                label="Emergency Phone"
                placeholder="081234567890"
                :error="errors.emergency_contact_phone?.[0] || ''"
              />
              <div>
                <label class="block text-sm font-semibold text-brand-dark mb-1.5">Emergency Email (Optional)</label>
                <input
                  v-model="form.emergency_contact_email"
                  type="email"
                  class="w-full px-3.5 py-2.5 border border-[#DCDEDD] rounded-[12px] text-sm focus:border-[#0C51D9] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div class="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
            <button
              type="button"
              @click="emit('close')"
              class="px-4 py-2.5 rounded-[12px] border border-[#DCDEDD] text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              :disabled="saving"
              class="inline-flex items-center gap-2 px-5 py-2.5 rounded-[12px] bg-[#0C51D9] text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
            >
              <Loader2 v-if="saving" class="w-4 h-4 animate-spin" />
              <Save v-else class="w-4 h-4" />
              <span>{{ saving ? "Saving..." : "Save Changes" }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  </Teleport>
</template>

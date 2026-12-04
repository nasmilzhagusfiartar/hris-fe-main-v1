<script setup lang="ts">
import {
  User,
  Briefcase,
  Phone,
  CreditCard,
  CheckCircle,
} from "lucide-vue-next";

import { formatTenureAtHip } from "@/utils/dateUtils";
import { formatWorkPeriod } from "@/utils/formatMonthYear";
import { formatIndonesianPhone } from "@/utils/phoneFormat";

interface Props {
  step1Data: any;
  step2Data: any;
  step3Data: any;
  isEdit?: boolean;
  currentMasked?: Record<string, string>;
}

const props = defineProps<Props>();

// Format date to readable format
const formatDate = (date: string) => {
  if (!date) return "-";
  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
};

const formatCurrency = (amount: string) => {
  if (!amount) return "-";
  const digits = String(amount).replace(/[^0-9]/g, "");
  if (!digits) return "-";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(parseInt(digits));
};

// Format text with capitalization
const formatText = (text: string) => {
  if (!text) return "-";
  return text.charAt(0).toUpperCase() + text.slice(1).replace(/-/g, " ");
};
</script>

<template>
  <div class="space-y-6">
    <!-- Preview Header -->
    <div
      class="bg-gradient-to-r from-blue-500 to-blue-600 rounded-[20px] p-6 text-white"
    >
      <div class="flex items-center gap-3 mb-3">
        <div
          class="w-12 h-12 bg-white/20 rounded-[12px] flex items-center justify-center"
        >
          <CheckCircle class="w-6 h-6 text-white" />
        </div>
        <div>
          <h3 class="text-xl font-bold">Review Employee Information</h3>
          <p class="text-blue-100 text-sm">
            Please review all information before submitting
          </p>
        </div>
      </div>
    </div>

    <!-- Personal Information -->
    <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6">
      <div class="flex items-center gap-3 mb-6">
        <div
          class="w-12 h-12 bg-blue-50 rounded-[12px] flex items-center justify-center"
        >
          <User class="w-6 h-6 text-blue-600" />
        </div>
        <div>
          <h3 class="text-brand-dark text-xl font-bold">
            Personal Information
          </h3>
          <p class="text-brand-light text-sm font-normal">
            Employee basic details
          </p>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">
            Profile Photo
          </p>
          <div v-if="step1Data.profile_photo_url">
            <img
              :src="step1Data.profile_photo_url"
              alt="Profile Photo"
              class="w-20 h-20 rounded-full object-cover border-2 border-[#DCDEDD]"
            />
          </div>
          <p v-else class="text-brand-dark text-base font-semibold">-</p>
        </div>
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">Full Name</p>
          <p class="text-brand-dark text-base font-semibold">
            {{ step1Data.name || "-" }}
          </p>
        </div>
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">
            Email Address
          </p>
          <p class="text-brand-dark text-base font-semibold">
            {{ step1Data.email || "-" }}
          </p>
        </div>
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">
            Identity Number
          </p>
          <p class="text-brand-dark text-base font-semibold">
            {{
              step1Data.identity_number ||
              (isEdit && currentMasked?.identity_number
                ? `${currentMasked.identity_number} (unchanged)`
                : "-")
            }}
          </p>
        </div>
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">
            Phone Number
          </p>
          <p class="text-brand-dark text-base font-semibold">
            {{ formatIndonesianPhone(step1Data.phone) }}
          </p>
        </div>
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">Gender</p>
          <p class="text-brand-dark text-base font-semibold">
            {{ formatText(step1Data.gender) }}
          </p>
        </div>
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">
            Date of Birth
          </p>
          <p class="text-brand-dark text-base font-semibold">
            {{ formatDate(step1Data.date_of_birth) }}
          </p>
        </div>
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">
            Place of Birth
          </p>
          <p class="text-brand-dark text-base font-semibold">
            {{ step1Data.place_of_birth || "-" }}
          </p>
        </div>
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">Hobby</p>
          <p class="text-brand-dark text-base font-semibold">
            {{ step1Data.hobby || "-" }}
          </p>
        </div>
        <div class="md:col-span-2">
          <p class="text-brand-light text-xs font-semibold mb-1">Address</p>
          <p class="text-brand-dark text-base font-semibold">
            {{ step1Data.address || "-" }}
          </p>
        </div>
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">City</p>
          <p class="text-brand-dark text-base font-semibold">
            {{ step1Data.city || "-" }}
          </p>
        </div>
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">Postal Code</p>
          <p class="text-brand-dark text-base font-semibold">
            {{ step1Data.postal_code || "-" }}
          </p>
        </div>
      </div>
    </div>

    <!-- Job Information -->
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
            Position and employment details
          </p>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">Job Title</p>
          <p class="text-brand-dark text-base font-semibold">
            {{ step2Data.job_title || "-" }}
          </p>
        </div>
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">Role</p>
          <p class="text-brand-dark text-base font-semibold">
            {{ step2Data.role || "-" }}
          </p>
        </div>
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">Team</p>
          <p class="text-brand-dark text-base font-semibold">
            {{ step2Data.team_name || step2Data.team_id || "-" }}
          </p>
        </div>
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">
            Tenure at HIP
          </p>
          <p class="text-brand-dark text-base font-semibold">
            {{ formatTenureAtHip(step2Data.start_date, step2Data.end_date) }}
          </p>
        </div>
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">Status</p>
          <p class="text-brand-dark text-base font-semibold">
            {{ formatText(step2Data.status) }}
          </p>
        </div>
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">
            Employment Type
          </p>
          <p class="text-brand-dark text-base font-semibold">
            {{ formatText(step2Data.employment_type) }}
          </p>
        </div>
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">
            Work Location
          </p>
          <p class="text-brand-dark text-base font-semibold">
            {{ formatText(step2Data.work_location) }}
          </p>
        </div>
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">Start Date</p>
          <p class="text-brand-dark text-base font-semibold">
            {{ formatDate(step2Data.start_date) }}
          </p>
        </div>
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">
            Monthly Salary
          </p>
          <p class="text-brand-dark text-base font-semibold">
            {{ formatCurrency(step2Data.monthly_salary) }}
          </p>
        </div>
      </div>
    </div>

    <!-- Work Experience -->
    <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6">
      <div class="flex items-center gap-3 mb-6">
        <div
          class="w-12 h-12 bg-indigo-50 rounded-[12px] flex items-center justify-center"
        >
          <Briefcase class="w-6 h-6 text-indigo-600" />
        </div>
        <div>
          <h3 class="text-brand-dark text-xl font-bold">Work Experience</h3>
          <p class="text-brand-light text-sm font-normal">
            Previous employment history
          </p>
        </div>
      </div>

      <div
        v-if="step2Data.work_experiences && step2Data.work_experiences.length > 0"
        class="grid grid-cols-1 md:grid-cols-2 gap-4"
      >
        <div
          v-for="(exp, idx) in step2Data.work_experiences"
          :key="idx"
          class="border border-[#DCDEDD] rounded-[12px] p-4 bg-gray-50/50 space-y-1.5"
        >
          <p class="text-brand-dark text-base font-bold">{{ exp.position || "-" }}</p>
          <p class="text-brand-dark text-sm font-semibold">{{ exp.company_name || "-" }}</p>
          <p class="text-xs text-brand-light">
            {{ formatWorkPeriod(exp.start_month_year, exp.end_month_year) }}
          </p>
          <p v-if="exp.job_description" class="text-xs text-gray-600 pt-1">
            {{ exp.job_description }}
          </p>
          <p v-if="exp.reason_for_leaving" class="text-xs text-gray-500 italic">
            Reason for leaving: {{ exp.reason_for_leaving }}
          </p>
        </div>
      </div>
      <p v-else class="text-brand-light text-sm italic">
        No prior work experience added.
      </p>
    </div>

    <!-- Bank Information -->
    <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6">
      <div class="flex items-center gap-3 mb-6">
        <div
          class="w-12 h-12 bg-purple-50 rounded-[12px] flex items-center justify-center"
        >
          <CreditCard class="w-6 h-6 text-purple-600" />
        </div>
        <div>
          <h3 class="text-brand-dark text-xl font-bold">Bank Information</h3>
          <p class="text-brand-light text-sm font-normal">
            Banking details for payroll
          </p>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">Bank Name</p>
          <p class="text-brand-dark text-base font-semibold">
            {{ formatText(step2Data.bank_name) }}
          </p>
        </div>
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">
            Account Number
          </p>
          <p class="text-brand-dark text-base font-semibold">
            {{
              step2Data.account_number ||
              (isEdit && currentMasked?.account_number
                ? `${currentMasked.account_number} (unchanged)`
                : "-")
            }}
          </p>
        </div>
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">
            Account Holder Name
          </p>
          <p class="text-brand-dark text-base font-semibold">
            {{ step2Data.account_holder_name || "-" }}
          </p>
        </div>
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">Bank Branch</p>
          <p class="text-brand-dark text-base font-semibold">
            {{ step2Data.bank_branch || "-" }}
          </p>
        </div>
      </div>
    </div>

    <!-- Education History -->
    <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6">
      <div class="flex items-center gap-3 mb-6">
        <div
          class="w-12 h-12 bg-indigo-50 rounded-[12px] flex items-center justify-center"
        >
          <Briefcase class="w-6 h-6 text-indigo-600" />
        </div>
        <div>
          <h3 class="text-brand-dark text-xl font-bold">Education History</h3>
          <p class="text-brand-light text-sm font-normal">
            Academic qualifications
          </p>
        </div>
      </div>

      <div
        v-if="step1Data.educations && step1Data.educations.length > 0"
        class="grid grid-cols-1 md:grid-cols-2 gap-4"
      >
        <div
          v-for="(edu, idx) in step1Data.educations"
          :key="idx"
          class="p-4 border border-[#DCDEDD] rounded-[12px] bg-gray-50/50 space-y-1"
        >
          <div class="flex items-center justify-between gap-2">
            <p class="text-brand-dark text-sm font-bold">
              {{ formatText(edu.level) }}
            </p>
            <span
              v-if="edu.is_highest"
              class="px-2 py-0.5 text-xs font-semibold rounded-full bg-blue-100 text-blue-700"
            >
              Highest
            </span>
          </div>
          <p class="text-brand-dark text-sm font-semibold">
            {{ edu.institution || "-" }}
          </p>
          <p v-if="edu.major" class="text-brand-light text-xs">
            Major: {{ edu.major }}
          </p>
          <p class="text-brand-light text-xs">
            {{ edu.start_year || "-" }} – {{ edu.end_year || "Present" }}
            <span v-if="edu.gpa !== '' && edu.gpa !== null && edu.gpa !== undefined">
              • GPA: {{ edu.gpa }}
            </span>
          </p>
        </div>
      </div>
      <p v-else class="text-brand-light text-sm italic">-</p>
    </div>

    <!-- Emergency Contact -->
    <div class="bg-white border border-[#DCDEDD] rounded-[20px] p-6">
      <div class="flex items-center gap-3 mb-6">
        <div
          class="w-12 h-12 bg-red-50 rounded-[12px] flex items-center justify-center"
        >
          <Phone class="w-6 h-6 text-red-600" />
        </div>
        <div>
          <h3 class="text-brand-dark text-xl font-bold">Emergency Contact</h3>
          <p class="text-brand-light text-sm font-normal">
            Person to contact in emergency
          </p>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">Full Name</p>
          <p class="text-brand-dark text-base font-semibold">
            {{ step3Data.emergency_contact_name || "-" }}
          </p>
        </div>
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">
            Relationship
          </p>
          <p class="text-brand-dark text-base font-semibold">
            {{ step3Data.emergency_contact_relationship || "-" }}
          </p>
        </div>
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">
            Phone Number
          </p>
          <p class="text-brand-dark text-base font-semibold">
            {{ formatIndonesianPhone(step3Data.emergency_contact_phone) }}
          </p>
        </div>
        <div>
          <p class="text-brand-light text-xs font-semibold mb-1">
            Email Address
          </p>
          <p class="text-brand-dark text-base font-semibold">
            {{ step3Data.emergency_contact_email || "-" }}
          </p>
        </div>
        <div class="md:col-span-2" v-if="step3Data.additional_notes">
          <p class="text-brand-light text-xs font-semibold mb-1">
            Additional Notes
          </p>
          <p class="text-brand-dark text-base font-semibold">
            {{ step3Data.additional_notes }}
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

export const getSkillLevelBadgeClass = (skillLevel) => {
  const classes = {
    expert: "bg-purple-100 text-purple-700",
    intermediate: "bg-blue-100 text-blue-700",
    beginner: "bg-green-100 text-green-700",
  };
  return classes[skillLevel?.toLowerCase()] || "bg-gray-100 text-gray-700";
};

export const getStatusBadgeClass = (status) => {
  const classes = {
    active: "bg-green-100 text-green-700",
    inactive: "bg-gray-100 text-gray-700",
    growing: "bg-blue-100 text-blue-700",
  };
  return classes[status?.toLowerCase()] || "bg-purple-100 text-purple-700";
};

export const getPriorityColor = (priority) => {
  const priorityConfig = {
    high: "bg-red-100 text-red-600",
    medium: "bg-yellow-100 text-yellow-600",
    low: "bg-green-100 text-green-600",
  };
  return priorityConfig[priority] || priorityConfig["medium"];
};

export const PROJECT_TYPE_OPTIONS = [
  { value: "event_exhibition", label: "Event / Exhibition" },
  { value: "promo_campaign", label: "Promo Campaign" },
  { value: "stock_opname", label: "Stock Opname" },
  { value: "store_opening", label: "Store Opening" },
  { value: "renovation", label: "Renovation" },
  { value: "other", label: "Other" },
];

export const PROJECT_STATUS_OPTIONS = [
  { value: "upcoming", label: "Upcoming" },
  { value: "ongoing", label: "Ongoing" },
  { value: "finished", label: "Finished" },
  { value: "cancelled", label: "Cancelled" },
];

export const getProjectTypeLabel = (type) => {
  if (type === "bazaar") return "Event / Exhibition";
  const match = PROJECT_TYPE_OPTIONS.find((opt) => opt.value === type);
  return match ? match.label : type || "Other";
};

export const getProjectTypeColor = (type) => {
  const typeConfig = {
    event_exhibition: "bg-purple-100 text-purple-700",
    bazaar: "bg-pink-100 text-pink-700",
    promo_campaign: "bg-orange-100 text-orange-700",
    stock_opname: "bg-cyan-100 text-cyan-700",
    store_opening: "bg-emerald-100 text-emerald-700",
    renovation: "bg-amber-100 text-amber-800",
    other: "bg-gray-100 text-gray-700",
  };
  return typeConfig[type] || typeConfig.other;
};

export const getProjectStatusLabel = (status) => {
  const legacyMap = {
    planned: "Upcoming",
    completed: "Finished",
  };
  if (legacyMap[status]) return legacyMap[status];
  const match = PROJECT_STATUS_OPTIONS.find((opt) => opt.value === status);
  return match ? match.label : status || "-";
};

export const getProjectStatusColor = (status) => {
  const statusConfig = {
    upcoming: "bg-blue-100 text-blue-700",
    planned: "bg-blue-100 text-blue-700",
    ongoing: "bg-indigo-100 text-indigo-700",
    finished: "bg-[#F0FDF4] text-[#166534]",
    completed: "bg-[#F0FDF4] text-[#166534]",
    cancelled: "bg-[#FEE2E2] text-[#991B1B]",
    // legacy fallbacks
    active: "bg-[#EBF8FF] text-[#1E40AF]",
    "on-hold": "bg-[#FEF3C7] text-[#92400E]",
  };
  return statusConfig[status] || "bg-gray-100 text-gray-500";
};

export const getProgressColor = (progress) => {
  if (progress >= 80) return "bg-green-500";
  if (progress >= 60) return "bg-blue-500";
  if (progress >= 40) return "bg-yellow-500";
  return "bg-red-500";
};

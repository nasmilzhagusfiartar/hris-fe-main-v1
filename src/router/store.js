import { FEATURES } from "@/config/features";

export default [
  {
    path: "departments",
    name: "admin.departments",
    component: () => import("@/views/admin/department/DepartmentList.vue"),
    beforeEnter: () => {
      if (!FEATURES.departmentsCrud) {
        return { name: "admin.dashboard" };
      }
      return true;
    },
    meta: {
      requiresAuth: true,
      permission: "department-list",
    },
  },
  {
    path: "stores",
    name: "admin.stores",
    component: () => import("@/views/admin/store/StoreList.vue"),
    meta: {
      requiresAuth: true,
      permission: "store-list",
    },
  },
  {
    path: "locations",
    name: "admin.locations",
    component: () => import("@/views/admin/store/StoreList.vue"),
    meta: {
      requiresAuth: true,
      permission: "store-list",
    },
  },
  {
    path: "locations/:id",
    name: "admin.locations.detail",
    component: () => import("@/views/admin/store/LocationDetail.vue"),
    meta: {
      requiresAuth: true,
      permission: "store-list",
      allowAssignedStoreManager: true,
    },
  },
];

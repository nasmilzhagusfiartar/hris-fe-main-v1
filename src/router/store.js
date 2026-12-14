import StoreList from "@/views/admin/store/StoreList.vue";
import LocationDetail from "@/views/admin/store/LocationDetail.vue";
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
    component: StoreList,
    meta: {
      requiresAuth: true,
      permission: "store-list",
    },
  },
  {
    path: "locations",
    name: "admin.locations",
    component: StoreList,
    meta: {
      requiresAuth: true,
      permission: "store-list",
    },
  },
  {
    path: "locations/:id",
    name: "admin.locations.detail",
    component: LocationDetail,
    meta: {
      requiresAuth: true,
      permission: "store-list",
      allowAssignedStoreManager: true,
    },
  },
];

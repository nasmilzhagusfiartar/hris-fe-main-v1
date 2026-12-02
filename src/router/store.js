import StoreList from "@/views/admin/store/StoreList.vue";
import LocationDetail from "@/views/admin/store/LocationDetail.vue";
import DepartmentList from "@/views/admin/department/DepartmentList.vue";

export default [
  {
    path: "departments",
    name: "admin.departments",
    component: DepartmentList,
    meta: {
      requiresAuth: true,
      roles: ["super-admin", "admin", "hr"],
      permission: "department-list",
    },
  },
  {
    path: "stores",
    name: "admin.stores",
    component: StoreList,
    meta: {
      requiresAuth: true,
      roles: ["super-admin", "admin", "hr", "finance"],
      permission: "store-list",
    },
  },
  {
    path: "locations",
    name: "admin.locations",
    component: StoreList,
    meta: {
      requiresAuth: true,
      roles: ["super-admin", "admin", "hr", "finance"],
      permission: "store-list",
    },
  },
  {
    path: "locations/:id",
    name: "admin.locations.detail",
    component: LocationDetail,
    meta: {
      requiresAuth: true,
      roles: ["super-admin", "admin", "hr", "finance", "manager"],
      permission: "store-list",
    },
  },
];

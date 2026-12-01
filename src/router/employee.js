import EmployeeList from "@/views/admin/employee/EmployeeList.vue";
import EmployeeSuccess from "@/views/admin/employee/EmployeeSuccess.vue";

export default [
    {
        path: 'employees',
        name: 'admin.employees',
        component: EmployeeList,
        meta: {
            requiresAuth: true,
            permission: 'employee-list',
        },
    },
    {
        path: 'employees/success',
        name: 'admin.employees.success',
        component: EmployeeSuccess,
        meta: {
            requiresAuth: true,
            permission: 'employee-create',
        },
    },
];

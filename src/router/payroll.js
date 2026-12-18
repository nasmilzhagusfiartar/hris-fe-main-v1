export default [
    {
        path: 'payroll',
        name: 'admin.payroll.dashboard',
        component: () => import('@/views/admin/payroll/PayrollDashboard.vue'),
        meta: {
            requiresAuth: true,
            permission: 'payroll-list',
        },
    },
    {
        path: 'payroll/create',
        name: 'admin.payroll.create',
        component: () => import('@/views/admin/payroll/PayrollCreate.vue'),
        meta: {
            requiresAuth: true,
            permission: 'payroll-create',
        },
    },
    {
        path: 'payroll/:id',
        name: 'admin.payroll.detail',
        component: () => import('@/views/admin/payroll/PayrollDetail.vue'),
        meta: {
            requiresAuth: true,
            permission: 'payroll-list',
        },
    },
    {
        path: 'my-payslips',
        name: 'employee.payslips',
        component: () => import('@/views/employee/MyPayslips.vue'),
        meta: {
            requiresAuth: true,
            permission: 'profile-view',
            excludeVendor: true,
        },
    },
    {
        path: 'my-payslips/:id',
        name: 'employee.payslips.detail',
        component: () => import('@/views/employee/PayslipDetail.vue'),
        meta: {
            requiresAuth: true,
            permission: 'profile-view',
            excludeVendor: true,
        },
    },
];

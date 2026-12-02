import PayrollDashboard from '@/views/admin/payroll/PayrollDashboard.vue';
import PayrollCreate from '@/views/admin/payroll/PayrollCreate.vue';
import PayrollDetail from '@/views/admin/payroll/PayrollDetail.vue';
import MyPayslips from '@/views/employee/MyPayslips.vue';
import PayslipDetail from '@/views/employee/PayslipDetail.vue';

export default [
    {
        path: 'payroll',
        name: 'admin.payroll.dashboard',
        component: PayrollDashboard,
        meta: {
            requiresAuth: true,
            permission: 'payroll-list',
        },
    },
    {
        path: 'payroll/create',
        name: 'admin.payroll.create',
        component: PayrollCreate,
        meta: {
            requiresAuth: true,
            roles: ['super-admin', 'admin', 'finance'],
            permission: 'payroll-create',
        },
    },
    {
        path: 'payroll/:id',
        name: 'admin.payroll.detail',
        component: PayrollDetail,
        meta: {
            requiresAuth: true,
            permission: 'payroll-list',
        },
    },
    {
        path: 'my-payslips',
        name: 'employee.payslips',
        component: MyPayslips,
        meta: {
            requiresAuth: true,
            permission: 'profile-view',
        },
    },
    {
        path: 'my-payslips/:id',
        name: 'employee.payslips.detail',
        component: PayslipDetail,
        meta: {
            requiresAuth: true,
            permission: 'profile-view',
        },
    },
];

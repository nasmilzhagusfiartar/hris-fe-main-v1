export default [
    {
        path: 'reports',
        name: 'admin.reports',
        component: () => import('@/views/admin/report/ReportsDashboard.vue'),
        meta: {
            requiresAuth: true,
            permission: 'report-view',
        },
    },
];

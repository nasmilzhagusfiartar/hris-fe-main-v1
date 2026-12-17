export default [
  {
    path: 'cti',
    meta: {
      requiresAuth: true,
    },
    children: [
      {
        path: 'email-breach',
        name: 'admin.cti.email-breach',
        component: () => import('@/views/admin/cti/EmailBreach.vue'),
        meta: {
          requiresAuth: true,
          permission: 'cti-menu',
        },
      },
      {
        path: 'brand-protection',
        redirect: { name: 'admin.cti.email-breach' },
      },
      {
        path: 'audit-user',
        name: 'admin.cti.audit-user',
        component: () => import('@/views/admin/cti/AuditUser.vue'),
        meta: {
          requiresAuth: true,
          permission: 'audit-log.view',
        },
      },
      {
        path: 'account-security',
        name: 'admin.cti.account-security',
        component: () => import('@/views/admin/cti/AccountSecurity.vue'),
        meta: {
          requiresAuth: true,
          permission: 'account-lock',
        },
      },
    ],
  },
];

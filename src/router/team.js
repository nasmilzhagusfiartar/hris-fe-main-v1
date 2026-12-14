export default [
    {
        path: '/admin/teams',
        name: 'admin.teams',
        component: () => import('@/views/admin/team/TeamList.vue'),
        meta: {
            requiresAuth: true,
            permission: 'team-list',
        },
    },
    {
        path: '/admin/teams/create',
        name: 'admin.team.create',
        component: () => import('@/views/admin/team/TeamCreate.vue'),
        meta: {
            requiresAuth: true,
            permission: 'team-create',
        },
    },
    {
        path: '/admin/teams/edit/:id',
        name: 'admin.team.edit',
        component: () => import('@/views/admin/team/TeamEdit.vue'),
        meta: {
            requiresAuth: true,
            permission: 'team-edit',
        },
    },
    {
        path: '/admin/teams/:id',
        name: 'admin.team.detail',
        component: () => import('@/views/admin/team/TeamDetail.vue'),
        meta: {
            requiresAuth: true,
            permission: 'team-list',
        },
    },
];

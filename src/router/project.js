export default [
    {
        path: '/admin/projects',
        name: 'admin.projects',
        component: () => import('@/views/admin/project/ProjectList.vue'),
        meta: {
            requiresAuth: true,
            permission: 'project-list',
        },
    },
    {
        path: '/admin/projects/create',
        name: 'admin.projects.create',
        component: () => import('@/views/admin/project/ProjectCreate.vue'),
        meta: {
            requiresAuth: true,
            permission: 'project-create',
        },
    },
    {
        path: '/admin/projects/:id/edit',
        name: 'admin.projects.edit',
        component: () => import('@/views/admin/project/ProjectEdit.vue'),
        meta: {
            requiresAuth: true,
            permission: 'project-edit',
        },
    },
    {
        path: '/admin/projects/:id',
        name: 'admin.projects.detail',
        component: () => import('@/views/admin/project/ProjectDetail.vue'),
        meta: {
            requiresAuth: true,
            permission: 'project-list',
        },
    },
];

import { FEATURES } from '@/config/features';

const guardTeamsFeature = () => (FEATURES.teams ? true : { name: 'admin.dashboard' });

export default [
    {
        path: '/admin/teams',
        name: 'admin.teams',
        component: () => import('@/views/admin/team/TeamList.vue'),
        beforeEnter: guardTeamsFeature,
        meta: {
            requiresAuth: true,
            permission: 'team-list',
        },
    },
    {
        path: '/admin/teams/create',
        name: 'admin.team.create',
        component: () => import('@/views/admin/team/TeamCreate.vue'),
        beforeEnter: guardTeamsFeature,
        meta: {
            requiresAuth: true,
            permission: 'team-create',
        },
    },
    {
        path: '/admin/teams/edit/:id',
        name: 'admin.team.edit',
        component: () => import('@/views/admin/team/TeamEdit.vue'),
        beforeEnter: guardTeamsFeature,
        meta: {
            requiresAuth: true,
            permission: 'team-edit',
        },
    },
    {
        path: '/admin/teams/:id',
        name: 'admin.team.detail',
        component: () => import('@/views/admin/team/TeamDetail.vue'),
        beforeEnter: guardTeamsFeature,
        meta: {
            requiresAuth: true,
            permission: 'team-list',
        },
    },
];

import TeamList from "@/views/admin/team/TeamList.vue";
import TeamCreate from "@/views/admin/team/TeamCreate.vue";
import TeamEdit from "@/views/admin/team/TeamEdit.vue";
import TeamDetail from "@/views/admin/team/TeamDetail.vue";

// team routes
export default [
    {
        path: '/admin/teams',
        name: 'admin.teams',
        component: TeamList,
        meta: {
            requiresAuth: true,
            permission: 'team-list',
        },
    },
    {
        path: '/admin/teams/create',
        name: 'admin.team.create',
        component: TeamCreate,
        meta: {
            requiresAuth: true,
            roles: ['super-admin', 'manager', 'admin', 'hr'],
            permission: 'team-create',
        },
    },
    {
        path: '/admin/teams/edit/:id',
        name: 'admin.team.edit',
        component: TeamEdit,
        meta: {
            requiresAuth: true,
            permission: 'team-edit',
        },
    },
    {
        path: '/admin/teams/:id',
        name: 'admin.team.detail',
        component: TeamDetail,
        meta: {
            requiresAuth: true,
            permission: 'team-list',
        },
    },
];

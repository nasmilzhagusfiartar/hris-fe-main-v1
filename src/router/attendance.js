export default [
    {
        path: 'attendances',
        name: 'admin.attendances',
        component: () => import('@/views/admin/attendance/AttendanceList.vue'),
        meta: {
            requiresAuth: true,
            permission: 'attendance-list',
        },
    },
    {
        path: 'leave-requests',
        name: 'admin.leave-requests',
        component: () => import('@/views/admin/leave/LeaveRequestList.vue'),
        meta: {
            requiresAuth: true,
            permission: ['leave-request-list', 'leave-request-approve'],
        },
    },
    {
        path: 'attendance/my-attendances',
        name: 'employee.attendance.my-attendances',
        component: () => import('@/views/employee/MyAttendance.vue'),
        meta: {
            requiresAuth: true,
            permission: 'attendance-my-attendances',
        },
    },
    {
        path: 'attendance/clock',
        name: 'employee.attendance.clock',
        component: () => import('@/views/employee/ClockInOut.vue'),
        meta: {
            requiresAuth: true,
            permission: 'attendance-check-in',
        },
    },
];

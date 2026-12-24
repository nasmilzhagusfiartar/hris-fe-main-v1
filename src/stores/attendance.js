import { defineStore } from "pinia";
import { axiosInstance } from '@/plugins/axios';
import { handleError } from "@/helpers/errorHelper";

export const useAttendanceStore = defineStore("attendance", {
    state: () => ({
        attendances: [],
        todayAttendance: null,
        statistics: {
            total_days: 0,
            present_days: 0,
            sick_days: 0,
            absent_days: 0,
        },
        myStatistics: {
            attendance_rate: 0,
            present_days: 0,
            total_working_days: 0,
            total_hours_worked: 0,
            leave_balance: 12,
            tasks_completed: 0,
            active_projects: 0,
        },
        meta: {
            current_page: 1,
            last_page: 1,
            per_page: 10,
            total: 0
        },
        loading: false,
        error: null,
    }),

    actions: {
        async fetchAttendances(params) {
            this.loading = true;
            this.error = null;

            try {
                const response = await axiosInstance.get('my-attendances', { params });

                this.attendances = response.data.data;
            } catch (error) {
                this.error = handleError(error);
            } finally {
                this.loading = false;
            }
        },

        async fetchTodayAttendance() {
            this.loading = true;
            this.error = null;

            try {
                const response = await axiosInstance.get('attendances/last-attendance');

                this.todayAttendance = response.data.data;
            } catch (error) {
                // If 404, it means no attendance today, set to null
                if (error.response?.status === 404) {
                    this.todayAttendance = null;
                } else {
                    this.error = handleError(error);
                }
            } finally {
                this.loading = false;
            }
        },

        async checkIn(payload) {
            this.loading = true;
            this.error = null;

            try {
                const formData = new FormData();
                formData.append('check_in_lat', String(payload.check_in_lat));
                formData.append('check_in_long', String(payload.check_in_long));
                if (payload.photo) {
                    formData.append('photo', payload.photo, 'selfie-in.jpg');
                }
                if (payload.notes) {
                    formData.append('notes', payload.notes);
                }

                const response = await axiosInstance.post('attendances/check-in', formData, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                });

                this.todayAttendance = response.data.data;

                return response.data.data;
            } finally {
                this.loading = false;
            }
        },

        async checkOut(payload) {
            this.loading = true;

            try {
                const formData = new FormData();
                formData.append('check_out_lat', String(payload.check_out_lat));
                formData.append('check_out_long', String(payload.check_out_long));
                if (payload.photo) {
                    formData.append('photo', payload.photo, 'selfie-out.jpg');
                }
                if (payload.notes) {
                    formData.append('notes', payload.notes);
                }

                const response = await axiosInstance.post('attendances/check-out', formData, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                });

                this.todayAttendance = response.data.data;

                return response.data.data;
            } finally {
                this.loading = false;
            }
        },

        async fetchStatistics() {
            this.loading = true;
            this.error = null;

            try {
                const response = await axiosInstance.get('my-attendance-statistics');

                this.statistics = response.data.data;
            } catch (error) {
                this.error = handleError(error);
            } finally {
                this.loading = false;
            }
        },

        async fetchMyAttendanceStatistics() {
            this.loading = true;
            this.error = null;

            try {
                const response = await axiosInstance.get('my-attendance-statistics');

                // Map backend response to myStatistics
                const data = response.data.data;
                this.myStatistics = {
                    attendance_rate: data.attendance_rate || 0,
                    present_days: data.present_days || 0,
                    total_working_days: data.total_working_days || 0,
                    total_hours_worked: data.total_hours_worked || 0,
                    leave_balance: data.leave_balance ?? 0,
                    tasks_completed: data.tasks_completed || 0,
                    active_projects: data.active_projects || 0,
                };
            } catch (error) {
                this.error = handleError(error);
            } finally {
                this.loading = false;
            }
        },

        async fetchIncompleteCheckouts(limit = 20) {
            this.loading = true;
            this.error = null;

            try {
                const response = await axiosInstance.get('attendances', {
                    params: {
                        incomplete_checkout: 1,
                        limit,
                    }
                });
                return response.data.data || [];
            } catch (error) {
                this.error = handleError(error);
                throw error;
            } finally {
                this.loading = false;
            }
        },

        async fetchAdminStatistics() {
            this.loading = true;
            this.error = null;

            try {
                const response = await axiosInstance.get('attendances/statistics');

                return response.data.data;
            } catch (error) {
                this.error = handleError(error);
                throw error;
            } finally {
                this.loading = false;
            }
        },

        async fetchAttendancesByDate(date, { limit = 10, notClockedOut = false } = {}) {
            this.loading = true;
            this.error = null;

            try {
                const params = { date, limit };
                if (notClockedOut) {
                    params.not_clocked_out = 1;
                }
                const response = await axiosInstance.get('attendances', { params });

                return response.data.data || [];
            } catch (error) {
                this.error = handleError(error);
                throw error;
            } finally {
                this.loading = false;
            }
        },

        async fetchTodayAttendances(limit = 10) {
            const now = new Date();
            const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
            return this.fetchAttendancesByDate(today, { limit });
        },

        async fetchEmployeeAttendanceStatistics(employeeId, month = null) {
            this.loading = true;
            this.error = null;

            try {
                const params = {};
                if (month) {
                    params.month = month;
                }

                const response = await axiosInstance.get(`attendances/employee/${employeeId}/statistics`, { params });

                return response.data.data;
            } catch (error) {
                this.error = handleError(error);
                throw error;
            } finally {
                this.loading = false;
            }
        },
    }
})

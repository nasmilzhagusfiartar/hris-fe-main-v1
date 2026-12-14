import { defineStore } from "pinia";
import { axiosInstance } from '@/plugins/axios';
import { handleError } from "@/helpers/errorHelper";
import { FEATURES } from "@/config/features";

let paginatedAbortController = null;

const cleanParams = (params = {}) =>
    Object.fromEntries(
        Object.entries(params).filter(
            ([, v]) => v !== "" && v !== null && v !== undefined
        )
    );

export const useEmployeeStore = defineStore("employee", {
    state: () => ({
        employees: [],
        latestEmployees: [],
        lastCreatedEmployee: null,
        statistics: {
            total: 0,
            added_this_month: 0,
            active: 0,
            active_change: 0,
            on_leave: 0,
            on_leave_change: 0,
            new_employees: 0,
        },
        performanceStatistics: {
            tasks_completed: 0,
            attendance_rate: 0,
            projects_count: 0,
            performance_score: 0,
        },
        meta: {
            current_page: 1,
            last_page: 1,
            per_page: 10,
            total: 0
        },
        loading: false,
        loadingLatest: false,
        loadingStatistics: false,
        error: null,
        success: null,
    }),

    actions: {
        async fetchEmployees(params) {
            this.loading = true

            try {
                const response = await axiosInstance.get(`employees`, { params })

                this.employees = response.data.data
            } catch (error) {
                this.error = handleError(error)
            } finally {
                this.loading = false
            }
        },

        async fetchEmployeesPaginated(params) {
            if (paginatedAbortController) {
                paginatedAbortController.abort();
            }
            paginatedAbortController = new AbortController();
            const currentController = paginatedAbortController;

            this.loading = true;
            this.error = null;

            try {
                const response = await axiosInstance.get('/employees/all/paginated', {
                    params: cleanParams(params),
                    signal: currentController.signal,
                });

                this.employees = response.data.data.data;
                this.meta = response.data.data.meta;
            } catch (error) {
                if (error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError') {
                    return;
                }
                this.error = handleError(error);
            } finally {
                if (paginatedAbortController === currentController) {
                    this.loading = false;
                }
            }
        },

        async fetchEmployee(id) {
            this.loading = true;

            try {
                const response = await axiosInstance.get(`employees/${id}`);

                return response.data.data;
            } catch (error) {
                this.error = handleError(error);
            } finally {
                this.loading = false;
            }
        },

        async createEmployee(payload) {
            this.loading = true;

            try {
                const response = await axiosInstance.post('employees', payload);

                this.lastCreatedEmployee = response.data.data || null;
                this.success = response.data.message;
                return response.data.data;
            } catch (error) {
                this.error = handleError(error);
                throw error;
            } finally {
                this.loading = false;
            }
        },

        async updateEmployee(id, payload) {
            this.loading = true;

            try {
                // Add _method PUT for Laravel to handle multipart form data
                payload.append('_method', 'PUT');

                const response = await axiosInstance.post(`employees/${id}`, payload);

                this.success = response.data.message;
            } catch (error) {
                this.error = handleError(error);
                throw error;
            } finally {
                this.loading = false;
            }
        },

        async deleteEmployee(id) {
            this.loading = true;
            this.error = null;
            this.success = null;

            try {
                const response = await axiosInstance.delete(`employees/${id}`);

                this.success = response.data.message;
            } catch (error) {
                this.error = handleError(error);
            } finally {
                this.loading = false;
            }
        },


        async fetchLatestEmployees() {
            this.loadingLatest = true;

            try {
                const response = await axiosInstance.get('/employees', {
                    params: { limit: 5 }
                });

                this.latestEmployees = response.data.data;
            } catch (error) {
                this.error = handleError(error);
            } finally {
                this.loadingLatest = false;
            }
        },

        async fetchStatistics(params = {}) {
            this.loadingStatistics = true;
            this.error = null;

            try {
                const response = await axiosInstance.get('/employees/statistics', { params });

                this.statistics = response.data.data;
            } catch (error) {
                this.error = handleError(error);
            } finally {
                this.loadingStatistics = false;
            }
        },

        async fetchPerformanceStatistics(employeeId) {
            this.loadingStatistics = true;
            this.error = null;

            try {
                const response = await axiosInstance.get(`/employees/${employeeId}/performance-statistics`);

                this.performanceStatistics = response.data.data;
                return response.data.data;
            } catch (error) {
                this.error = handleError(error);
                throw error;
            } finally {
                this.loadingStatistics = false;
            }
        },

        async fetchMyProfile() {
            this.loading = true;
            this.error = null;

            try {
                const response = await axiosInstance.get('/my-profile');

                return response.data.data;
            } catch (error) {
                this.error = handleError(error);
                throw error;
            } finally {
                this.loading = false;
            }
        },

        async fetchMyTeam() {
            if (!FEATURES.teams) return null;
            this.loading = true;
            this.error = null;

            try {
                const response = await axiosInstance.get('/my-team');

                return response.data.data;
            } catch (error) {
                this.error = handleError(error);
                throw error;
            } finally {
                this.loading = false;
            }
        },

        async fetchMyTeamMembers() {
            if (!FEATURES.teams) return [];
            this.loading = true;
            this.error = null;

            try {
                const response = await axiosInstance.get('/my-team/members');

                return response.data.data;
            } catch (error) {
                this.error = handleError(error);
                throw error;
            } finally {
                this.loading = false;
            }
        },

        async fetchMyTeamProjects() {
            if (!FEATURES.teams) return [];
            this.loading = true;
            this.error = null;

            try {
                const response = await axiosInstance.get('/my-team/projects');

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
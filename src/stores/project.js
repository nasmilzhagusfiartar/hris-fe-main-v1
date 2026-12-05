import { defineStore } from "pinia";
import { axiosInstance } from "@/plugins/axios";
import { handleError } from "@/helpers/errorHelper";
import { toFormData } from "@/utils/formDataHelper";

let projectPaginatedAbort = null;

export const useProjectStore = defineStore("project", {
  state: () => ({
    projects: [],
    upcomingProjects: [],
    eligibleMembers: [],
    projectTypes: [],
    projectStatuses: [],
    statistics: {
      total: 0,
      active: 0,
      planned: 0,
      ongoing: 0,
      completed: 0,
      cancelled: 0,
    },
    meta: {
      current_page: 1,
      last_page: 1,
      per_page: 10,
      total: 0,
    },
    loading: false,
    loadingStatistics: false,
    loadingUpcoming: false,
    loadingEligibleMembers: false,
    error: null,
    success: null,
  }),

  actions: {
    async fetchProjects(params = {}) {
      this.loading = true;
      this.error = null;
      try {
        const response = await axiosInstance.get("projects", { params });
        this.projects = response.data.data || [];
        return this.projects;
      } catch (error) {
        this.error = handleError(error);
        return [];
      } finally {
        this.loading = false;
      }
    },

    async fetchProjectsPaginated(params = {}) {
      if (projectPaginatedAbort) {
        projectPaginatedAbort.abort();
      }
      projectPaginatedAbort = new AbortController();
      const currentController = projectPaginatedAbort;

      this.loading = true;
      this.error = null;
      try {
        const cleanParams = Object.fromEntries(
          Object.entries(params).filter(
            ([, v]) => v !== "" && v !== null && v !== undefined
          )
        );
        const response = await axiosInstance.get("/projects/all/paginated", {
          params: cleanParams,
          signal: currentController.signal,
        });

        this.projects = response.data.data.data || [];
        this.meta = response.data.data.meta || this.meta;
      } catch (error) {
        if (error?.code === "ERR_CANCELED" || error?.name === "CanceledError") {
          return;
        }
        this.error = handleError(error);
      } finally {
        if (projectPaginatedAbort === currentController) {
          this.loading = false;
        }
      }
    },

    async fetchUpcomingProjects(days = 30) {
      this.loadingUpcoming = true;
      try {
        const response = await axiosInstance.get("/projects/upcoming", {
          params: { days },
        });
        this.upcomingProjects = response.data.data || [];
        return this.upcomingProjects;
      } catch (error) {
        this.upcomingProjects = [];
        return [];
      } finally {
        this.loadingUpcoming = false;
      }
    },

    async fetchEligibleMembers(storeId, type = null, search = "") {
      if (!storeId) {
        this.eligibleMembers = [];
        return [];
      }
      this.loadingEligibleMembers = true;
      try {
        const params = { store_id: storeId };
        if (type) params.type = type;
        if (search) params.search = search;
        const response = await axiosInstance.get("/projects/eligible-members", {
          params,
        });
        this.eligibleMembers = response.data.data || [];
        return this.eligibleMembers;
      } catch (error) {
        this.eligibleMembers = [];
        return [];
      } finally {
        this.loadingEligibleMembers = false;
      }
    },

    async fetchProjectTypes() {
      try {
        const response = await axiosInstance.get("/options/project-types");
        this.projectTypes = response.data.data || [];
        return this.projectTypes;
      } catch (error) {
        return [];
      }
    },

    async fetchProjectStatuses() {
      try {
        const response = await axiosInstance.get("/options/project-statuses");
        this.projectStatuses = response.data.data || [];
        return this.projectStatuses;
      } catch (error) {
        return [];
      }
    },

    async fetchProjectById(id) {
      this.loading = true;
      try {
        const response = await axiosInstance.get(`projects/${id}`);
        return response.data.data;
      } catch (error) {
        this.error = handleError(error);
      } finally {
        this.loading = false;
      }
    },

    async fetchProject(id) {
      this.loading = true;
      try {
        const response = await axiosInstance.get(`projects/${id}`);
        return response.data.data;
      } catch (error) {
        this.error = handleError(error);
      } finally {
        this.loading = false;
      }
    },

    async createProject(payload) {
      this.loading = true;
      this.error = null;
      this.success = null;

      try {
        const body =
          payload instanceof FormData || payload?.photo instanceof File
            ? toFormData(payload)
            : payload;
        const response = await axiosInstance.post("projects", body);

        this.success = response.data.message;
        return response.data.data;
      } catch (error) {
        this.error = handleError(error);
        return null;
      } finally {
        this.loading = false;
      }
    },

    async updateProject(id, payload) {
      this.loading = true;
      this.error = null;
      this.success = null;

      try {
        const body =
          payload?.photo instanceof File
            ? toFormData(payload, { _method: "PUT" })
            : payload;
        const response =
          payload?.photo instanceof File
            ? await axiosInstance.post(`projects/${id}`, body)
            : await axiosInstance.put(`projects/${id}`, body);

        this.success = response.data.message;
        return response.data.data;
      } catch (error) {
        this.error = handleError(error);
        return null;
      } finally {
        this.loading = false;
      }
    },

    async deleteProject(id) {
      this.loading = true;
      this.error = null;
      this.success = null;

      try {
        const response = await axiosInstance.delete(`projects/${id}`);
        this.success = response.data.message;
        return true;
      } catch (error) {
        this.error = handleError(error);
        return false;
      } finally {
        this.loading = false;
      }
    },

    async markProjectFinished(id) {
      this.loading = true;
      this.error = null;
      this.success = null;
      try {
        const response = await axiosInstance.post(`projects/${id}/finish`);
        this.success = response.data.message;
        return response.data.data;
      } catch (error) {
        this.error = handleError(error);
        throw error;
      } finally {
        this.loading = false;
      }
    },

    async cancelProject(id, cancellationReason = "") {
      this.loading = true;
      this.error = null;
      this.success = null;
      try {
        const response = await axiosInstance.post(`projects/${id}/cancel`, {
          cancellation_reason: cancellationReason || null,
        });
        this.success = response.data.message;
        return response.data.data;
      } catch (error) {
        this.error = handleError(error);
        throw error;
      } finally {
        this.loading = false;
      }
    },

    async applyChecklistTemplate(id) {
      this.loading = true;
      this.error = null;
      this.success = null;
      try {
        const response = await axiosInstance.post(`projects/${id}/apply-checklist-template`);
        this.success = response.data.message;
        return response.data.data;
      } catch (error) {
        this.error = handleError(error);
        throw error;
      } finally {
        this.loading = false;
      }
    },

    async fetchStatistics() {
      this.loadingStatistics = true;
      this.error = null;

      try {
        const response = await axiosInstance.get("/projects/statistics");
        this.statistics = response.data.data;
      } catch (error) {
        this.error = handleError(error);
      } finally {
        this.loadingStatistics = false;
      }
    },
  },
});

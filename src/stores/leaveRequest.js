import { defineStore } from "pinia";
import { axiosInstance } from "@/plugins/axios";
import { handleError } from "@/helpers/errorHelper";

let leavePaginatedAbort = null;

export const useLeaveRequestStore = defineStore("leaveRequest", {
  state: () => ({
    leaveRequests: [],
    myLeaveRequests: [],
    currentLeaveRequest: null,
    pendingCount: 0,
    meta: {
      current_page: 1,
      last_page: 1,
      per_page: 15,
      total: 0,
      from: 0,
      to: 0,
    },
    loading: false,
    error: null,
    success: null,
  }),

  actions: {
    async fetchLeaveRequestsPaginated(params = {}) {
      if (leavePaginatedAbort) {
        leavePaginatedAbort.abort();
      }
      leavePaginatedAbort = new AbortController();
      const currentController = leavePaginatedAbort;

      this.loading = true;
      this.error = null;

      try {
        const cleanParams = Object.fromEntries(
          Object.entries(params).filter(
            ([, v]) => v !== "" && v !== null && v !== undefined
          )
        );
        const response = await axiosInstance.get("leave-requests/all/paginated", {
          params: { row_per_page: 15, ...cleanParams },
          signal: currentController.signal,
        });

        const payload = response.data?.data || {};
        this.leaveRequests = payload.data || [];
        this.meta = payload.meta || {
          current_page: 1,
          last_page: 1,
          per_page: 15,
          total: this.leaveRequests.length,
          from: this.leaveRequests.length ? 1 : 0,
          to: this.leaveRequests.length,
        };
      } catch (error) {
        if (error?.code === "ERR_CANCELED" || error?.name === "CanceledError") {
          return;
        }
        this.error = handleError(error);
      } finally {
        if (leavePaginatedAbort === currentController) {
          this.loading = false;
        }
      }
    },

    async fetchPendingCount() {
      try {
        const response = await axiosInstance.get("leave-requests/all/paginated", {
          params: { status: "pending", row_per_page: 1 },
        });
        const total = Number(response.data?.data?.meta?.total ?? 0);
        this.pendingCount = Number.isNaN(total) ? 0 : total;
        return this.pendingCount;
      } catch {
        return this.pendingCount;
      }
    },

    async fetchMyLeaveRequests() {
      this.loading = true;
      this.error = null;

      try {
        const response = await axiosInstance.get("my-leave-requests");
        this.myLeaveRequests = response.data.data || [];
      } catch (error) {
        this.error = handleError(error);
      } finally {
        this.loading = false;
      }
    },

    async createLeaveRequest(payload) {
      this.loading = true;
      this.error = null;

      try {
        const response = await axiosInstance.post("leave-requests", payload);
        this.success = response.data.message;
        return response.data.data;
      } catch (error) {
        this.error = handleError(error);
        throw error;
      } finally {
        this.loading = false;
      }
    },

    async getLeaveRequestById(id) {
      this.loading = true;
      this.error = null;

      try {
        const response = await axiosInstance.get(`leave-requests/${id}`);
        this.currentLeaveRequest = response.data.data;
        return response.data.data;
      } catch (error) {
        this.error = handleError(error);
        throw error;
      } finally {
        this.loading = false;
      }
    },

    async fetchLatestLeaveRequests(limit = 5) {
      this.loading = true;
      this.error = null;

      try {
        const response = await axiosInstance.get("leave-requests", {
          params: { limit },
        });
        return response.data.data || [];
      } catch (error) {
        this.error = handleError(error);
        throw error;
      } finally {
        this.loading = false;
      }
    },

    async approveLeaveRequest(id, note = "") {
      this.error = null;
      try {
        const payload = note && note.trim() ? { note: note.trim() } : {};
        const response = await axiosInstance.post(`leave-requests/approve/${id}`, payload);
        this.success = response.data.message;
        return response.data.data;
      } catch (error) {
        this.error = handleError(error);
        throw error;
      }
    },

    async rejectLeaveRequest(id, reason) {
      this.error = null;
      try {
        const response = await axiosInstance.post(`leave-requests/reject/${id}`, {
          reason: typeof reason === "string" ? reason.trim() : "",
        });
        this.success = response.data.message;
        return response.data.data;
      } catch (error) {
        this.error = handleError(error);
        throw error;
      }
    },
  },
});

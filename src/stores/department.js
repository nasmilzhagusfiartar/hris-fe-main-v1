import { defineStore } from "pinia";
import { axiosInstance } from "@/plugins/axios";
import { handleError } from "@/helpers/errorHelper";

let deptAbort = null;

export const useDepartmentStore = defineStore("department", {
  state: () => ({
    departments: [],
    meta: {
      current_page: 1,
      last_page: 1,
      per_page: 15,
      total: 0,
      from: 0,
      to: 0,
    },
    loading: false,
    saving: false,
    error: null,
    success: null,
  }),

  actions: {
    async fetchDepartments(params = {}) {
      if (deptAbort) {
        deptAbort.abort();
      }
      deptAbort = new AbortController();
      const current = deptAbort;

      this.loading = true;
      this.error = null;
      try {
        const cleanParams = Object.fromEntries(
          Object.entries(params).filter(
            ([, v]) => v !== "" && v !== null && v !== undefined
          )
        );
        const response = await axiosInstance.get("/departments", {
          params: cleanParams,
          signal: current.signal,
        });
        const payload = response.data?.data;
        if (payload && Array.isArray(payload.data)) {
          this.departments = payload.data;
          this.meta = payload.meta || this.meta;
        } else {
          this.departments = Array.isArray(payload) ? payload : [];
        }
        return this.departments;
      } catch (error) {
        if (error?.code === "ERR_CANCELED" || error?.name === "CanceledError") {
          return [];
        }
        this.error = handleError(error);
        return [];
      } finally {
        if (deptAbort === current) {
          this.loading = false;
        }
      }
    },

    async createDepartment(payload) {
      this.saving = true;
      this.error = null;
      this.success = null;
      try {
        const response = await axiosInstance.post("/departments", payload);
        this.success = response.data.message;
        return response.data.data;
      } catch (error) {
        this.error = handleError(error);
        throw error;
      } finally {
        this.saving = false;
      }
    },

    async updateDepartment(id, payload) {
      this.saving = true;
      this.error = null;
      this.success = null;
      try {
        const response = await axiosInstance.put(`/departments/${id}`, payload);
        this.success = response.data.message;
        return response.data.data;
      } catch (error) {
        this.error = handleError(error);
        throw error;
      } finally {
        this.saving = false;
      }
    },

    async toggleActive(id) {
      this.saving = true;
      this.error = null;
      try {
        const response = await axiosInstance.patch(`/departments/${id}/toggle-active`);
        this.success = response.data.message;
        return response.data.data;
      } catch (error) {
        this.error = handleError(error);
        throw error;
      } finally {
        this.saving = false;
      }
    },

    async deleteDepartment(id) {
      this.saving = true;
      this.error = null;
      try {
        const response = await axiosInstance.delete(`/departments/${id}`);
        this.success = response.data.message;
        return true;
      } catch (error) {
        this.error = handleError(error);
        throw error;
      } finally {
        this.saving = false;
      }
    },
  },
});

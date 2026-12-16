import { defineStore } from "pinia";
import { axiosInstance } from '@/plugins/axios';
import { handleError } from "@/helpers/errorHelper";

export const useCtiStore = defineStore("cti", {
  state: () => ({
    breachChecks: [],
    breachRetentionDays: 90,
    meta: {
      current_page: 1,
      last_page: 1,
      per_page: 10,
      total: 0,
      from: 0,
      to: 0,
    },
    currentBreachResult: null,
    currentBrandScan: null,
    loading: false,
    loadingBreachCheck: false,
    loadingCheckAll: false,
    loadingBreachHistory: false,
    loadingBrandScan: false,
    loadingUrlscan: {},
    error: null,
  }),

  actions: {
    async checkEmailBreach(email) {
      this.loadingBreachCheck = true;

      try {
        const response = await axiosInstance.post('/cti/breach-checks', { email });
        this.currentBreachResult = response.data.data;
        return response.data.data;
      } finally {
        this.loadingBreachCheck = false;
      }
    },

    async checkAllEmployeesBreach() {
      this.loadingCheckAll = true;

      try {
        const response = await axiosInstance.post('/cti/breach-checks/check-all');
        return response.data.data;
      } finally {
        this.loadingCheckAll = false;
      }
    },

    async fetchBreachChecks(params = {}) {
      this.loadingBreachHistory = true;
      this.error = null;

      try {
        const response = await axiosInstance.get('/cti/breach-checks/all/paginated', { params });
        this.breachChecks = response.data.data?.data || [];
        if (response.data.data?.retention_days) {
          this.breachRetentionDays = Number(response.data.data.retention_days);
        }
        this.meta = response.data.data?.meta || {
          current_page: 1,
          last_page: 1,
          per_page: 10,
          total: 0,
        };
        return response.data.data;
      } catch (error) {
        this.error = handleError(error);
        throw error;
      } finally {
        this.loadingBreachHistory = false;
      }
    },

    async createBrandScan(domain) {
      this.loadingBrandScan = true;

      try {
        const response = await axiosInstance.post('/cti/brand-scans', { domain });
        this.currentBrandScan = response.data.data;
        return response.data.data;
      } finally {
        this.loadingBrandScan = false;
      }
    },

    async getBrandScan(id) {
      try {
        const response = await axiosInstance.get(`/cti/brand-scans/${id}`);
        this.currentBrandScan = response.data.data;
        return response.data.data;
      } catch (error) {
        this.error = handleError(error);
        throw error;
      }
    },

    async getLatestBrandScan(domain) {
      try {
        const response = await axiosInstance.get('/cti/brand-scans/latest', {
          params: domain ? { domain } : {},
        });
        this.currentBrandScan = response.data.data;
        return response.data.data;
      } catch (error) {
        this.error = handleError(error);
        throw error;
      }
    },

    async triggerUrlscan(resultId) {
      this.loadingUrlscan[resultId] = true;

      try {
        const response = await axiosInstance.post(`/cti/brand-scan-results/${resultId}/urlscan`);
        return response.data.data;
      } finally {
        this.loadingUrlscan[resultId] = false;
      }
    },

    async getUrlscanResult(resultId) {
      try {
        const response = await axiosInstance.get(`/cti/brand-scan-results/${resultId}/urlscan`);
        return response.data.data;
      } catch (error) {
        this.error = handleError(error);
        throw error;
      }
    },
  },
});

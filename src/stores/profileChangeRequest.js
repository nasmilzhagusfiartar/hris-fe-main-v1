import { defineStore } from "pinia";
import { axiosInstance } from "@/plugins/axios";

export const useProfileChangeRequestStore = defineStore("profileChangeRequest", {
  state: () => ({
    myRequests: [],
    adminRequests: [],
    adminMeta: {
      current_page: 1,
      last_page: 1,
      per_page: 15,
      total: 0,
    },
    currentRequest: null,
    pendingCount: 0,
    rejectReasons: [
      "Document does not match the submitted data",
      "Document is unreadable or incomplete",
      "Invalid NIK/NPWP number",
      "Bank account name does not match employee name",
      "Please attach the supporting document",
    ],
    loading: false,
    submitting: false,
    error: null,
  }),

  getters: {
    pendingSections(state) {
      return new Set(
        (state.myRequests || [])
          .filter((r) => r.status === "pending")
          .map((r) => r.section)
      );
    },
    myPendingCount(state) {
      return (state.myRequests || []).filter((r) => r.status === "pending").length;
    },
  },

  actions: {
    async updateMyDirectProfile(payload) {
      this.submitting = true;
      this.error = null;
      try {
        const res = await axiosInstance.put("/my-profile", payload);
        return res.data?.data;
      } catch (err) {
        this.error = err?.response?.data?.data?.errors || err?.response?.data?.errors || err?.response?.data?.message || "Failed to update profile.";
        throw err;
      } finally {
        this.submitting = false;
      }
    },

    async fetchMyRequests() {
      this.loading = true;
      try {
        const res = await axiosInstance.get("/my-profile/change-requests");
        this.myRequests = Array.isArray(res.data?.data) ? res.data.data : [];
        return this.myRequests;
      } finally {
        this.loading = false;
      }
    },

    async submitRequest(section, payloadObj, employeeNote = "", files = []) {
      this.submitting = true;
      this.error = null;
      try {
        const formData = new FormData();
        formData.append("section", section);
        formData.append("payload", JSON.stringify(payloadObj));
        if (employeeNote && employeeNote.trim()) {
          formData.append("employee_note", employeeNote.trim());
        }
        (files || []).forEach((file) => {
          formData.append("attachments[]", file);
        });

        const res = await axiosInstance.post("/my-profile/change-requests", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        await this.fetchMyRequests();
        return res.data?.data;
      } catch (err) {
        this.error = err?.response?.data?.data?.errors || err?.response?.data?.errors || err?.response?.data?.message || "Failed to submit change request.";
        throw err;
      } finally {
        this.submitting = false;
      }
    },

    async cancelMyRequest(id) {
      this.submitting = true;
      try {
        const res = await axiosInstance.post(`/my-profile/change-requests/${id}/cancel`);
        await this.fetchMyRequests();
        return res.data?.data;
      } finally {
        this.submitting = false;
      }
    },

    async fetchPendingCount() {
      try {
        const res = await axiosInstance.get("/profile-change-requests/pending-count");
        const data = res.data?.data || {};
        this.pendingCount = Number(data.pending_count || 0);
        if (Array.isArray(data.reject_reasons) && data.reject_reasons.length > 0) {
          this.rejectReasons = data.reject_reasons;
        }
        return this.pendingCount;
      } catch {
        return 0;
      }
    },

    async fetchAdminRequests(params = {}) {
      this.loading = true;
      try {
        const res = await axiosInstance.get("/profile-change-requests", { params });
        const body = res.data?.data || {};
        this.adminRequests = Array.isArray(body.data) ? body.data : [];
        if (body.meta) {
          this.adminMeta = body.meta;
        }
        return this.adminRequests;
      } finally {
        this.loading = false;
      }
    },

    async fetchRequestDetail(id) {
      this.loading = true;
      try {
        const res = await axiosInstance.get(`/profile-change-requests/${id}`);
        this.currentRequest = res.data?.data || null;
        return this.currentRequest;
      } finally {
        this.loading = false;
      }
    },

    async fetchSensitiveData(id) {
      const res = await axiosInstance.get(`/profile-change-requests/${id}/sensitive-data`);
      return res.data?.data?.changes || [];
    },

    async approveRequest(id, reviewNote = "") {
      this.submitting = true;
      try {
        const res = await axiosInstance.post(`/profile-change-requests/${id}/approve`, {
          review_note: reviewNote || null,
        });
        await this.fetchPendingCount();
        return res.data?.data;
      } finally {
        this.submitting = false;
      }
    },

    async rejectRequest(id, reviewNote) {
      this.submitting = true;
      try {
        const res = await axiosInstance.post(`/profile-change-requests/${id}/reject`, {
          review_note: reviewNote,
        });
        await this.fetchPendingCount();
        return res.data?.data;
      } finally {
        this.submitting = false;
      }
    },

    async fetchAttachmentBlobUrl(requestId, attachmentId) {
      const res = await axiosInstance.get(
        `/profile-change-requests/${requestId}/attachments/${attachmentId}`,
        { responseType: "blob" }
      );
      return URL.createObjectURL(res.data);
    },

    async downloadAttachment(requestId, attachmentId, originalName = "attachment") {
      const res = await axiosInstance.get(
        `/profile-change-requests/${requestId}/attachments/${attachmentId}`,
        { responseType: "blob" }
      );
      const blobUrl = URL.createObjectURL(res.data);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = originalName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    },
  },
});

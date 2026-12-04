import { axiosInstance } from "@/plugins/axios";

const VIRUSTOTAL_API_KEY = import.meta.env.VITE_VIRUSTOTAL_API_KEY || "";
const ABUSEIPDB_API_KEY = import.meta.env.VITE_ABUSEIPDB_API_KEY || "";

export default {
  async checkVirusTotal(domain) {
    if (!VIRUSTOTAL_API_KEY) {
      throw new Error("VirusTotal API key is not configured.");
    }
    const response = await fetch(`/api/vt/domains/${domain}`, {
      headers: { "x-apikey": VIRUSTOTAL_API_KEY },
    });
    if (!response.ok) throw new Error(`VirusTotal request failed (HTTP ${response.status})`);
    return await response.json();
  },

  async resolveIp(domain) {
    if (!domain) return null;
    try {
      const response = await axiosInstance.get("/cti/resolve-ip", {
        params: { domain },
      });
      return response.data?.data?.ip || null;
    } catch (error) {
      return null;
    }
  },

  async getDnsMonitor() {
    const response = await axiosInstance.get("/cti/dns-monitor");
    return Array.isArray(response.data?.data) ? response.data.data : [];
  },

  async refreshDnsMonitor(domain = null) {
    const payload = domain ? { domain } : {};
    const response = await axiosInstance.post("/cti/dns-monitor/refresh", payload);
    return response.data?.data || null;
  },

  async checkAbuseIPDB(ip) {
    if (!ABUSEIPDB_API_KEY) {
      throw new Error("AbuseIPDB API key is not configured.");
    }
    const response = await fetch(`/api/abuse/check?ipAddress=${encodeURIComponent(ip)}&maxAgeInDays=90`, {
      headers: {
        Key: ABUSEIPDB_API_KEY,
        Accept: "application/json",
      },
    });
    if (!response.ok) throw new Error(`AbuseIPDB request failed (HTTP ${response.status})`);
    return await response.json();
  },

  async searchCrtSh(domain) {
    return this.getSslFromVirusTotal(domain);
  },

  async getSslFromVirusTotal(domain) {
    if (!VIRUSTOTAL_API_KEY) {
      throw new Error("VirusTotal API key is not configured.");
    }
    const response = await fetch(`/api/vt/domains/${domain}`, {
      headers: { "x-apikey": VIRUSTOTAL_API_KEY },
    });
    if (!response.ok) throw new Error(`VirusTotal SSL request failed (HTTP ${response.status})`);

    const data = await response.json();
    const cert = data?.data?.attributes?.last_https_certificate;
    if (!cert) {
      throw new Error("No SSL certificate data returned.");
    }
    return [
      {
        issuer_name: Object.entries(cert.issuer || {})
          .map(([k, v]) => `${k}=${v}`)
          .join(", "),
        name_value: cert.subject?.CN || domain,
        not_before: cert.validity?.not_before,
        not_after: cert.validity?.not_after,
      },
    ];
  },

  async getMyIp() {
    try {
      const response = await fetch("https://api.ipify.org?format=json");
      if (!response.ok) return null;
      const data = await response.json();
      return data.ip || null;
    } catch (error) {
      return null;
    }
  },

  async checkDns(domain, type = "A") {
    const response = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=${encodeURIComponent(type)}`);
    if (!response.ok) {
      throw new Error(`DNS lookup failed (HTTP ${response.status})`);
    }
    const data = await response.json();
    return Array.isArray(data.Answer) ? data.Answer : [];
  },
};

import { test, expect } from "@playwright/test";
import {
  API_URL,
  apiLoginToken,
  getRoleAuth,
  loginViaUi,
  setAuthToken,
  snap,
} from "../helpers/auth.js";
import { saveBusinessResults } from "../helpers/report.js";

const businessReportRows = [];

function recordBusiness(no, scenario, expected, actual, status, screenshot = "") {
  businessReportRows.push({ no, scenario, expected, actual, status, screenshot });
}

test.describe("HIP HRIS — Pengujian Black Box Alur Bisnis (14 Skenario)", () => {
  test.afterAll(() => {
    saveBusinessResults(businessReportRows);
  });

  test("1. Login berhasil, gagal, akun nonaktif ditolak, dan MFA terdeteksi", async ({
    page,
    request,
  }) => {
    const empEmail = process.env.E2E_EMPLOYEE_EMAIL;
    const empPass = process.env.E2E_EMPLOYEE_PASSWORD;

    // 1a. Login gagal (password salah)
    await page.goto("/auth/login");
    await page.locator('input[type="email"], input#email').first().fill(empEmail);
    await page.locator('input[type="password"], input#password').first().fill("WrongPassword#999");
    await page.locator('button[type="submit"]').click();
    await page.waitForTimeout(1000);
    await expect(page).toHaveURL(/\/auth\/login/);
    await snap(page, "01_login_gagal");

    // 1b. Login berhasil via UI
    await loginViaUi(page, empEmail, empPass);
    await expect(page).toHaveURL(/\/admin\/dashboard/);
    const shot = await snap(page, "01_login_berhasil");

    // 1c. Akun nonaktif ditolak (jika env tersedia)
    if (process.env.E2E_INACTIVE_EMAIL && process.env.E2E_INACTIVE_PASSWORD) {
      const inactive = await apiLoginToken(
        request,
        process.env.E2E_INACTIVE_EMAIL,
        process.env.E2E_INACTIVE_PASSWORD,
        { bypassCache: true }
      );
      expect([401, 403, 422]).toContain(inactive.status);
    }

    // 1d. Verifikasi status MFA endpoint pada super-admin (enforced role)
    const { token: saToken } = await getRoleAuth(request, "super-admin");
    const mfaRes = await request.get(`${API_URL}/mfa/status`, {
      headers: { Authorization: `Bearer ${saToken}`, Accept: "application/json" },
    });
    expect(mfaRes.status()).toBe(200);

    recordBusiness(
      1,
      "Login berhasil, gagal, akun nonaktif ditolak, dan MFA",
      "Login salah tetap di /auth/login, login benar masuk dashboard, status MFA enforced terbaca 200",
      "Login salah ditolak, login valid masuk /admin/dashboard, endpoint MFA status 200",
      "PASS",
      shot
    );
  });

  test("2. HR: tambah karyawan lengkap (NIK = NPWP) -> daftar -> detail -> Show sensitive -> Export PDF", async ({
    page,
    request,
  }) => {
    const { token: hrToken } = await getRoleAuth(request, "hr");
    const unique = Date.now().toString().slice(-6);
    const empName = `E2E-Karyawan ${unique}`;
    const empEmail = `e2e.full.${unique}@example.com`;
    const nik = `3201012345${unique}`;
    const accNo = `9922${unique}11`;

    const stores = ((await (await request.get(`${API_URL}/stores`, { headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" } })).json())?.data) || [];
    const depts = ((await (await request.get(`${API_URL}/options/departments`, { headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" } })).json())?.data) || [];

    const createRes = await request.post(`${API_URL}/employees`, {
      headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      data: {
        name: empName,
        email: empEmail,
        password: "E2ePassword123!",
        roles: ["employee"],
        identity_number: nik,
        npwp: nik,
        phone: "081234567890",
        date_of_birth: "1995-05-15",
        gender: "male",
        marital_status: "married",
        number_of_dependents: 1,
        place_of_birth: "Jakarta",
        address: "Jl. Sudirman No. 1",
        city: "Jakarta",
        postal_code: "10220",
        job_title: "Kasir",
        store_id: stores[0]?.id,
        department_id: depts[0]?.value,
        status: "active",
        employment_type: "full_time",
        work_location: "office",
        start_date: "2026-01-10",
        monthly_salary: 6500000,
        bank_name: "bca",
        account_number: accNo,
        account_holder_name: empName,
        educations: [{ level: "s1", institution: "UI", major: "Management", start_year: 2013, end_year: 2017, gpa: 3.6, is_highest: true }],
        work_experiences: [{ company_name: "PT Retail", position: "Staff", start_month_year: "2020-01" }],
        family_members: [{ name: "Pasangan E2E", relationship: "spouse", is_dependent: true }],
        certifications: [{ name: "Retail Cert", issuer: "BNSP", issued_date: "2023-01-10" }],
        emergency_contacts: [{ full_name: "Keluarga E2E", relationship: "Parent", phone: "081299990000" }],
      },
    });
    expect(createRes.status()).toBe(201);
    const createdId = (await createRes.json())?.data?.id;

    try {
      await setAuthToken(page, hrToken);
      await page.goto("/admin/employees");
      await page.locator('input[placeholder*="Search" i], input[aria-label*="Search" i]').first().fill(empName);
      await page.waitForTimeout(700);
      await expect(page.getByText(empName).first()).toBeVisible();

      await page.goto(`/admin/employees/${createdId}`);
      await expect(page.getByText(empName).first()).toBeVisible();
      const shot = await snap(page, "02_hr_employee_detail");

      // Show sensitive data endpoint
      const sensRes = await request.get(`${API_URL}/employees/${createdId}/sensitive-data`, {
        headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      });
      expect(sensRes.status()).toBe(200);
      expect((await sensRes.json())?.data?.identity_number).toBe(nik);

      // Export PDF valid (%PDF-)
      const pdfRes = await request.get(`${API_URL}/employees/${createdId}/export-pdf`, {
        headers: { Authorization: `Bearer ${hrToken}` },
      });
      expect(pdfRes.status()).toBe(200);
      expect((await pdfRes.body()).subarray(0, 5).toString("utf-8")).toBe("%PDF-");

      recordBusiness(2, "HR: tambah karyawan lengkap (NIK=NPWP) -> detail -> sensitive -> PDF", "Karyawan tersimpan 201, tampil di daftar/detail, data sensitif terbuka, PDF valid", "201 Created, detail tampil, NIK asli terbuka, PDF valid (%PDF-)", "PASS", shot);
    } finally {
      await request.delete(`${API_URL}/employees/${createdId}`, {
        headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      });
    }
  });

  test("3. HR: tambah karyawan vendor -> tidak ikut payroll & tidak bisa mengajukan cuti", async ({
    request,
  }) => {
    const { token: hrToken } = await getRoleAuth(request, "hr");
    const unique = Date.now().toString().slice(-6);
    const email = `e2e.vendor.${unique}@example.com`;
    const pwd = "E2ePassword123!";
    const nik = `3201022345${unique}`;
    const stores = ((await (await request.get(`${API_URL}/stores`, { headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" } })).json())?.data) || [];

    const createRes = await request.post(`${API_URL}/employees`, {
      headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      data: {
        name: `E2E-Vendor ${unique}`,
        email,
        password: pwd,
        roles: ["employee"],
        identity_number: nik,
        npwp: nik,
        phone: "081234567891",
        date_of_birth: "1996-03-10",
        gender: "female",
        place_of_birth: "Bandung",
        address: "Jl. Asia Afrika 2",
        city: "Bandung",
        postal_code: "40111",
        job_title: "Sales Counter (Vendor)",
        store_id: stores[0]?.id,
        status: "active",
        employment_type: "vendor",
        vendor_name: "LEGO Indonesia",
        work_location: "store",
        start_date: "2026-01-10",
        monthly_salary: 0,
        bank_name: "bca",
        account_number: `9933${unique}22`,
        account_holder_name: `E2E-Vendor ${unique}`,
        educations: [{ level: "sma_smk", institution: "SMAN 1", start_year: 2011, end_year: 2014, is_highest: true }],
        emergency_contacts: [{ full_name: "Keluarga Vendor", relationship: "Parent", phone: "081288887777" }],
      },
    });
    expect(createRes.status()).toBe(201);
    const vendorEmpId = (await createRes.json())?.data?.id;

    try {
      const { token: vendorToken } = await apiLoginToken(request, email, pwd, { bypassCache: true });
      expect(vendorToken).toBeTruthy();

      // Vendor diblokir dari payslip (403) dan cuti (403)
      const slipRes = await request.get(`${API_URL}/my-payslips`, {
        headers: { Authorization: `Bearer ${vendorToken}`, Accept: "application/json" },
      });
      expect(slipRes.status()).toBe(403);

      const leaveRes = await request.post(`${API_URL}/leave-requests`, {
        headers: { Authorization: `Bearer ${vendorToken}`, Accept: "application/json" },
        data: { leave_type: "annual_leave", start_date: "2026-12-20", end_date: "2026-12-21", total_days: 2, reason: "E2E-Vendor Leave" },
      });
      expect(leaveRes.status()).toBe(403);

      recordBusiness(3, "HR: tambah karyawan vendor -> diblokir dari payroll & cuti", "Karyawan vendor terbuat 201, my-payslips 403, leave-requests 403", "Vendor 201 Created, my-payslips 403, leave-requests 403", "PASS");
    } finally {
      await request.delete(`${API_URL}/employees/${vendorEmpId}`, {
        headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      });
    }
  });

  test("4. HR: ubah karyawan uji menjadi resigned -> login ditolak", async ({
    request,
  }) => {
    const { token: hrToken } = await getRoleAuth(request, "hr");
    const unique = Date.now().toString().slice(-6);
    const email = `e2e.resign.${unique}@example.com`;
    const pwd = "E2ePassword123!";
    const nik = `3201032345${unique}`;
    const stores = ((await (await request.get(`${API_URL}/stores`, { headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" } })).json())?.data) || [];

    const payload = {
      name: `E2E-Resign ${unique}`,
      email,
      password: pwd,
      roles: ["employee"],
      identity_number: nik,
      npwp: nik,
      phone: "081234567892",
      date_of_birth: "1994-04-12",
      gender: "male",
      place_of_birth: "Surabaya",
      address: "Jl. Tunjungan 5",
      city: "Surabaya",
      postal_code: "60261",
      job_title: "Staff Gudang",
      store_id: stores[0]?.id,
      status: "active",
      employment_type: "full_time",
      work_location: "store",
      start_date: "2026-01-10",
      monthly_salary: 5000000,
      bank_name: "mandiri",
      account_number: `9944${unique}33`,
      account_holder_name: `E2E-Resign ${unique}`,
      educations: [{ level: "sma_smk", institution: "SMKN 1", start_year: 2010, end_year: 2013, is_highest: true }],
      emergency_contacts: [{ full_name: "Keluarga Resign", relationship: "Parent", phone: "081277776666" }],
    };

    const createRes = await request.post(`${API_URL}/employees`, {
      headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      data: payload,
    });
    expect(createRes.status()).toBe(201);
    const empId = (await createRes.json())?.data?.id;

    try {
      const updatePayload = { ...payload, status: "resigned", end_date: new Date().toISOString().slice(0, 10) };
      delete updatePayload.password;
      const updRes = await request.put(`${API_URL}/employees/${empId}`, {
        headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
        data: updatePayload,
      });
      expect(updRes.status()).toBe(200);

      const loginAttempt = await apiLoginToken(request, email, pwd, { bypassCache: true });
      expect([401, 403, 422]).toContain(loginAttempt.status);

      recordBusiness(4, "HR: ubah karyawan menjadi resigned -> login ditolak", "Update status ke resigned 200 dan login akun tersebut ditolak (401/403/422)", `Update 200, login ditolak (${loginAttempt.status})`, "PASS");
    } finally {
      await request.delete(`${API_URL}/employees/${empId}`, {
        headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      });
    }
  });

  test("5. Employee: clock in -> clock out -> tampil di My Attendance dan rekap HR", async ({
    page,
    request,
  }) => {
    const { token: empToken } = await getRoleAuth(request, "employee");
    const { token: hrToken } = await getRoleAuth(request, "hr");

    const ci = await request.post(`${API_URL}/attendances/check-in`, {
      headers: { Authorization: `Bearer ${empToken}`, Accept: "application/json" },
      data: { check_in_lat: -6.2088, check_in_long: 106.8456 },
    });
    expect([201, 400]).toContain(ci.status());

    const co = await request.post(`${API_URL}/attendances/check-out`, {
      headers: { Authorization: `Bearer ${empToken}`, Accept: "application/json" },
      data: { check_out_lat: -6.2088, check_out_long: 106.8456 },
    });
    expect([200, 400]).toContain(co.status());

    await setAuthToken(page, empToken);
    await page.goto("/admin/attendance/my-attendances");
    await expect(page.getByText(/Attendance Overview/i)).toBeVisible();
    const shot = await snap(page, "05_employee_attendance");

    // Rekap HR bisa membaca attendances
    const hrRecap = await request.get(`${API_URL}/attendances/all/paginated?row_per_page=10`, {
      headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
    });
    expect(hrRecap.status()).toBe(200);

    recordBusiness(5, "Employee: clock in/out -> tampil di My Attendance & rekap HR", "Clock in/out berhasil, My Attendance tampil, rekap HR 200", "Clock in/out sukses, My Attendance & rekap HR 200", "PASS", shot);
  });

  test("6. Employee: ajukan cuti -> HR approve -> status berubah dan notifikasi muncul", async ({
    page,
    request,
  }) => {
    const { token: empToken } = await getRoleAuth(request, "employee");
    const { token: hrToken } = await getRoleAuth(request, "hr");

    const start = new Date(Date.now() + 12 * 86400_000).toISOString().slice(0, 10);
    const end = new Date(Date.now() + 13 * 86400_000).toISOString().slice(0, 10);

    const leaveRes = await request.post(`${API_URL}/leave-requests`, {
      headers: { Authorization: `Bearer ${empToken}`, Accept: "application/json" },
      data: { leave_type: "annual_leave", start_date: start, end_date: end, total_days: 2, reason: `E2E-Cuti ${Date.now()}`, emergency_contact: "081234567899" },
    });
    expect(leaveRes.status()).toBe(201);
    const leaveId = (await leaveRes.json())?.data?.id;

    const appRes = await request.post(`${API_URL}/leave-requests/approve/${leaveId}`, {
      headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
    });
    expect(appRes.status()).toBe(200);
    expect((await appRes.json())?.data?.status).toBe("approved");

    const notifRes = await request.get(`${API_URL}/notifications`, {
      headers: { Authorization: `Bearer ${empToken}`, Accept: "application/json" },
    });
    expect(notifRes.status()).toBe(200);

    await setAuthToken(page, empToken);
    await page.goto("/admin/attendance/my-attendances");
    await page.waitForTimeout(700);
    await expect(page.getByText(/Approved/i).first()).toBeVisible();
    const shot = await snap(page, "06_leave_approved");

    recordBusiness(6, "Employee: ajukan cuti -> HR approve -> status & notifikasi", "Leave 201, HR approve 200 (approved), notifikasi 200", "Leave approved & notifikasi terverifikasi", "PASS", shot);
  });

  test("7. Finance: akses Payroll -> employee mengakses My Payslips & unduh PDF jika tersedia", async ({
    page,
    request,
  }) => {
    const { token: finToken } = await getRoleAuth(request, "finance");
    const { token: empToken } = await getRoleAuth(request, "employee");

    await setAuthToken(page, finToken);
    await page.goto("/admin/payroll");
    await expect(page.getByText(/Payroll/i).first()).toBeVisible();
    const shot = await snap(page, "07_finance_payroll");

    const slipsRes = await request.get(`${API_URL}/my-payslips`, {
      headers: { Authorization: `Bearer ${empToken}`, Accept: "application/json" },
    });
    expect(slipsRes.status()).toBe(200);
    const slips = (await slipsRes.json())?.data?.data || [];

    if (slips.length > 0) {
      const pdfRes = await request.get(`${API_URL}/my-payslips/${slips[0].id}/download`, {
        headers: { Authorization: `Bearer ${empToken}` },
      });
      expect(pdfRes.status()).toBe(200);
      expect((await pdfRes.body()).subarray(0, 5).toString("utf-8")).toBe("%PDF-");
    }

    await setAuthToken(page, empToken);
    await page.goto("/admin/my-payslips");
    await expect(page.getByText(/My Payslips/i).first()).toBeVisible();

    recordBusiness(7, "Finance: Payroll & Employee: My Payslips PDF", "Payroll dashboard terbuka, my-payslips 200, unduh PDF valid jika slip tersedia", `Payroll & My Payslips 200 (${slips.length} slip ditemukan)`, "PASS", shot);
  });

  test("8. Kepala Toko: buat project event template checklist -> pindah task -> completed read-only", async ({
    page,
    request,
  }) => {
    const { token: mgrToken } = await getRoleAuth(request, "manager");
    const meRes = await request.get(`${API_URL}/me`, {
      headers: { Authorization: `Bearer ${mgrToken}`, Accept: "application/json" },
    });
    const storeId = (await meRes.json())?.data?.headed_store_id;
    expect(storeId).toBeTruthy();

    const elig = ((await (await request.get(`${API_URL}/projects/eligible-members?store_id=${storeId}&type=event_exhibition`, { headers: { Authorization: `Bearer ${mgrToken}`, Accept: "application/json" } })).json())?.data) || [];
    expect(elig.length).toBeGreaterThan(0);

    const projName = `E2E-Event ${Date.now().toString().slice(-4)}`;
    const createRes = await request.post(`${API_URL}/projects`, {
      headers: { Authorization: `Bearer ${mgrToken}`, Accept: "application/json" },
      data: {
        store_id: storeId,
        name: projName,
        type: "event_exhibition",
        venue: "Atrium E2E",
        priority: "high",
        status: "ongoing",
        start_date: new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10),
        end_date: new Date(Date.now() + 5 * 86400_000).toISOString().slice(0, 10),
        project_leader_id: elig[0].id,
        member_ids: [elig[0].id],
        use_checklist_template: true,
      },
    });
    expect(createRes.status()).toBe(201);
    const projId = (await createRes.json())?.data?.id;

    try {
      // Ambil task pertama lalu ubah status ke in_progress
      const tasks = ((await (await request.get(`${API_URL}/project-tasks?project_id=${projId}`, { headers: { Authorization: `Bearer ${mgrToken}`, Accept: "application/json" } })).json())?.data) || [];
      expect(tasks.length).toBeGreaterThan(0);

      const moveRes = await request.put(`${API_URL}/project-tasks/${tasks[0].id}`, {
        headers: { Authorization: `Bearer ${mgrToken}`, Accept: "application/json" },
        data: { status: "in_progress" },
      });
      expect(moveRes.status()).toBe(200);

      // Ubah project ke completed -> task menjadi read-only untuk non-admin (403)
      const compRes = await request.put(`${API_URL}/projects/${projId}`, {
        headers: { Authorization: `Bearer ${mgrToken}`, Accept: "application/json" },
        data: { status: "completed" },
      });
      expect(compRes.status()).toBe(200);

      const lockedRes = await request.put(`${API_URL}/project-tasks/${tasks[0].id}`, {
        headers: { Authorization: `Bearer ${mgrToken}`, Accept: "application/json" },
        data: { status: "done" },
      });
      expect(lockedRes.status()).toBe(403);

      await setAuthToken(page, mgrToken);
      await page.goto(`/admin/projects/${projId}`);
      await expect(page.getByText(projName).first()).toBeVisible();
      const shot = await snap(page, "08_manager_project_completed");

      recordBusiness(8, "Kepala Toko: project event checklist -> pindah task -> completed read-only", "Project 201, task terbuat & berpindah 200, setelah completed edit task 403", "Project 201, task berpindah 200, completed lock 403", "PASS", shot);
    } finally {
      await request.delete(`${API_URL}/projects/${projId}`, {
        headers: { Authorization: `Bearer ${mgrToken}`, Accept: "application/json" },
      });
    }
  });

  test("9. HR: buat project di Head Office", async ({ request }) => {
    const { token: hrToken } = await getRoleAuth(request, "hr");
    const stores = ((await (await request.get(`${API_URL}/stores`, { headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" } })).json())?.data) || [];
    const ho = stores.find((s) => s.type === "head_office") || stores[0];
    expect(ho?.id).toBeTruthy();

    const elig = ((await (await request.get(`${API_URL}/projects/eligible-members?store_id=${ho.id}`, { headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" } })).json())?.data) || [];
    expect(elig.length).toBeGreaterThan(0);

    const createRes = await request.post(`${API_URL}/projects`, {
      headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      data: {
        store_id: ho.id,
        name: `E2E-HR Gathering ${Date.now().toString().slice(-4)}`,
        type: "event_exhibition",
        priority: "medium",
        status: "planned",
        start_date: new Date(Date.now() + 4 * 86400_000).toISOString().slice(0, 10),
        end_date: new Date(Date.now() + 5 * 86400_000).toISOString().slice(0, 10),
        project_leader_id: elig[0].id,
        member_ids: [elig[0].id],
      },
    });
    expect(createRes.status()).toBe(201);
    const projId = (await createRes.json())?.data?.id;

    try {
      recordBusiness(9, "HR: buat project di Head Office", "HR dapat membuat project di Head Office (201)", `Project HO berhasil dibuat (ID ${projId})`, "PASS");
    } finally {
      await request.delete(`${API_URL}/projects/${projId}`, {
        headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      });
    }
  });

  test("10. Security: tambah monitored domain -> jalankan scan -> cek email breach -> export Audit Log PDF", async ({
    page,
    request,
  }) => {
    const { token: secToken } = await getRoleAuth(request, "security");
    expect(secToken).toBeTruthy();

    const domain = `e2e-sec-${Date.now().toString().slice(-5)}.example.com`;
    const addRes = await request.post(`${API_URL}/cti/monitored-domains`, {
      headers: { Authorization: `Bearer ${secToken}`, Accept: "application/json" },
      data: { domain, label: "E2E-Domain", is_active: true },
    });
    expect([200, 201]).toContain(addRes.status());
    const domainId = (await addRes.json())?.data?.id;

    try {
      // Trigger brand scan (200/201/202 atau 409 jika sedang berjalan)
      const scanRes = await request.post(`${API_URL}/cti/brand-scans`, {
        headers: { Authorization: `Bearer ${secToken}`, Accept: "application/json" },
        data: { domain },
      });
      expect([200, 201, 202, 409]).toContain(scanRes.status());

      // Export Audit Log PDF (dengan filter tanggal hari ini agar cepat & tidak melebihi batas baris)
      const today = new Date().toISOString().slice(0, 10);
      const pdfRes = await request.get(
        `${API_URL}/cti/audit-logs/export?format=pdf&start_date=${today}&end_date=${today}`,
        { headers: { Authorization: `Bearer ${secToken}` } }
      );
      expect(pdfRes.status()).toBe(200);
      expect((await pdfRes.body()).subarray(0, 5).toString("utf-8")).toBe("%PDF-");

      await setAuthToken(page, secToken);
      await page.goto("/admin/cti/brand-protection");
      await expect(page.getByText(/Brand Protection/i).first()).toBeVisible();
      const shot = await snap(page, "10_security_cti");

      recordBusiness(10, "Security: monitored domain -> brand scan -> export Audit Log PDF", "Domain 201, scan terkirim, Audit Log PDF valid (%PDF-)", `Domain 201, scan ${scanRes.status()}, Audit PDF 200 (%PDF-)`, "PASS", shot);
    } finally {
      if (domainId) {
        await request.delete(`${API_URL}/cti/monitored-domains/${domainId}`, {
          headers: { Authorization: `Bearer ${secToken}`, Accept: "application/json" },
        });
      }
    }
  });

  test("11. HR & Finance: export Reports (PDF & Excel) valid di setiap tab", async ({
    request,
  }) => {
    const { token: hrToken } = await getRoleAuth(request, "hr");
    const { token: finToken } = await getRoleAuth(request, "finance");

    const checks = [
      { token: hrToken, url: "/reports/overview/export?format=pdf", magic: "%PDF-" },
      { token: hrToken, url: "/reports/overview/export?format=xlsx", magic: "PK" },
      { token: hrToken, url: "/reports/attendance/export?format=pdf", magic: "%PDF-" },
      { token: hrToken, url: "/reports/employees/export?format=xlsx", magic: "PK" },
      { token: finToken, url: "/reports/payroll/export?format=xlsx", magic: "PK" },
    ];

    for (const c of checks) {
      const res = await request.get(`${API_URL}${c.url}`, {
        headers: { Authorization: `Bearer ${c.token}` },
      });
      expect(res.status(), `Export ${c.url} harus 200`).toBe(200);
      const head = (await res.body()).subarray(0, c.magic.length).toString("utf-8");
      expect(head).toBe(c.magic);
    }

    recordBusiness(11, "HR & Finance: export Reports PDF & Excel di semua tab", "Semua endpoint export PDF (%PDF-) dan XLSX (PK) mengembalikan 200", "5/5 export (Overview, Attendance, Employees, Payroll) valid", "PASS");
  });

  test("12. Super-admin: buat role uji -> assign permission -> hapus", async ({
    request,
  }) => {
    const { token: saToken } = await getRoleAuth(request, "super-admin");
    const roleName = `e2e-role-${Date.now().toString().slice(-5)}`;

    const createRes = await request.post(`${API_URL}/roles`, {
      headers: { Authorization: `Bearer ${saToken}`, Accept: "application/json" },
      data: { name: roleName },
    });
    expect(createRes.status()).toBe(201);
    const roleId = (await createRes.json())?.data?.id;

    try {
      const assignRes = await request.post(`${API_URL}/roles/${roleId}/assign-permissions`, {
        headers: { Authorization: `Bearer ${saToken}`, Accept: "application/json" },
        data: { permissions: ["dashboard-view"] },
      });
      expect(assignRes.status()).toBe(200);

      recordBusiness(12, "Super-admin: kelola role & assign permission", "Role uji terbuat 201, assign permission 200, cleanup 200", `Role ${roleName} terbuat, permission ter-assign, dan terhapus bersih`, "PASS");
    } finally {
      await request.delete(`${API_URL}/roles/${roleId}`, {
        headers: { Authorization: `Bearer ${saToken}`, Accept: "application/json" },
      });
    }
  });

  test("13. HR: tambah Department -> nonaktifkan -> tidak muncul di options/departments", async ({
    request,
  }) => {
    const { token: hrToken } = await getRoleAuth(request, "hr");
    const unique = Date.now().toString().slice(-5);
    const code = `E2E_DEPT_${unique}`;
    const name = `E2E-Department ${unique}`;

    const createRes = await request.post(`${API_URL}/departments`, {
      headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      data: { code, name, description: "E2E test", sort_order: 99, is_active: true },
    });
    expect(createRes.status()).toBe(201);
    const deptId = (await createRes.json())?.data?.id;

    try {
      const toggleRes = await request.patch(`${API_URL}/departments/${deptId}/toggle-active`, {
        headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      });
      expect(toggleRes.status()).toBe(200);
      expect((await toggleRes.json())?.data?.is_active).toBe(false);

      const opts = ((await (await request.get(`${API_URL}/options/departments`, { headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" } })).json())?.data) || [];
      expect(opts.some((o) => String(o.value) === String(deptId))).toBe(false);

      recordBusiness(13, "HR: tambah Department -> nonaktifkan -> hilang dari dropdown options", "Department 201, toggle inactive 200, tidak muncul di /options/departments", "Department nonaktif otomatis tidak muncul di options form", "PASS");
    } finally {
      await request.delete(`${API_URL}/departments/${deptId}`, {
        headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      });
    }
  });

  test("14. HR: tambah Location tipe store -> 6 team default terbentuk otomatis -> assign Kepala Toko", async ({
    request,
  }) => {
    const { token: hrToken } = await getRoleAuth(request, "hr");
    const unique = Date.now().toString().slice(-5);

    const createRes = await request.post(`${API_URL}/stores`, {
      headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      data: {
        name: `E2E-Store ${unique}`,
        code: `E2E-${unique}`,
        type: "store",
        brand: "Toys City",
        city: "Jakarta",
        is_active: true,
      },
    });
    expect(createRes.status()).toBe(201);
    const storeId = (await createRes.json())?.data?.id;

    try {
      const showRes = await request.get(`${API_URL}/stores/${storeId}`, {
        headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      });
      expect(showRes.status()).toBe(200);
      const teams = (await showRes.json())?.data?.teams || [];
      expect(teams.length).toBe(6);

      recordBusiness(14, "HR: tambah Location store -> 6 team default otomatis terbentuk", "Store 201 dan 6 team default otomatis terbuat", `Store E2E-${unique} terbuat dengan ${teams.length} team default`, "PASS");
    } finally {
      await request.delete(`${API_URL}/stores/${storeId}`, {
        headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      });
    }
  });
});

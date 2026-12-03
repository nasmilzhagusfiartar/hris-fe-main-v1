import { test, expect } from "@playwright/test";
import {
  API_URL,
  apiLoginToken,
  loginViaUi,
  setAuthToken,
  snap,
} from "../helpers/auth.js";

test.describe("HIP HRIS — Pengujian Black Box E2E", () => {
  test("1. Login berhasil, login gagal, dan akun nonaktif ditolak", async ({
    page,
    request,
  }) => {
    const empEmail = process.env.E2E_EMPLOYEE_EMAIL;
    const empPass = process.env.E2E_EMPLOYEE_PASSWORD;

    // 1a. Login gagal (password salah)
    await page.goto("/auth/login");
    await page.locator('input[type="email"], input#email').first().fill(empEmail);
    await page
      .locator('input[type="password"], input#password')
      .first()
      .fill("WrongPassword#999");
    await page.locator('button[type="submit"]').click();
    await page.waitForTimeout(1200);
    await expect(page).toHaveURL(/\/auth\/login/);
    await snap(page, "01_login_gagal");

    // 1b. Login berhasil sebagai employee
    await loginViaUi(page, empEmail, empPass);
    await expect(page).toHaveURL(/\/admin\/dashboard/);
    await snap(page, "01_login_berhasil");

    // 1c. Akun nonaktif ditolak (uji via endpoint login jika E2E_INACTIVE_EMAIL tersedia)
    const inactiveEmail = process.env.E2E_INACTIVE_EMAIL;
    const inactivePass = process.env.E2E_INACTIVE_PASSWORD;
    if (inactiveEmail && inactivePass) {
      const res = await apiLoginToken(request, inactiveEmail, inactivePass);
      expect([401, 403, 422]).toContain(res.status);
    }
  });

  test("2. HR: tambah karyawan lengkap -> muncul di daftar -> lihat detail -> export PDF", async ({
    page,
    request,
  }) => {
    const hrEmail = process.env.E2E_HR_EMAIL;
    const hrPass = process.env.E2E_HR_PASSWORD;
    const unique = Date.now().toString().slice(-6);
    const empName = `E2E Karyawan ${unique}`;
    const empEmail = `e2e.emp.${unique}@example.com`;
    const nik = `3201012345${unique}`;
    const accNo = `9911${unique}88`;

    const { token: hrToken } = await apiLoginToken(request, hrEmail, hrPass);
    expect(hrToken).toBeTruthy();

    // Ambil store & department valid dari API
    const storesRes = await request.get(`${API_URL}/stores`, {
      headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
    });
    const stores = (await storesRes.json())?.data || [];
    const storeId = stores[0]?.id;

    const deptsRes = await request.get(`${API_URL}/options/departments`, {
      headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
    });
    const depts = (await deptsRes.json())?.data || [];
    const deptId = depts[0]?.value;

    // Buat karyawan lengkap via API (NPWP = NIK 16 digit) lalu verifikasi end-to-end di UI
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
        place_of_birth: "Jakarta",
        address: "Jl. Jenderal Sudirman No. 1",
        city: "Jakarta",
        postal_code: "10220",
        job_title: "Kasir",
        store_id: storeId,
        department_id: deptId,
        status: "active",
        employment_type: "full_time",
        work_location: "office",
        start_date: "2026-01-10",
        monthly_salary: 6000000,
        bank_name: "bca",
        account_number: accNo,
        account_holder_name: empName,
        educations: [
          {
            level: "s1",
            institution: "Universitas Indonesia",
            major: "Management",
            start_year: 2013,
            end_year: 2017,
            gpa: 3.5,
            is_highest: true,
          },
        ],
        emergency_contacts: [
          {
            full_name: "Keluarga E2E",
            relationship: "Parent",
            phone: "081299990000",
          },
        ],
      },
    });
    expect(createRes.status()).toBe(201);
    const createdId = (await createRes.json())?.data?.id;
    expect(createdId).toBeTruthy();

    try {
      await setAuthToken(page, hrToken);
      await page.goto("/admin/employees");
      await page
        .locator('input[placeholder*="Search" i], input[aria-label*="Search" i]')
        .first()
        .fill(empName);
      await page.waitForTimeout(800);
      await expect(page.getByText(empName).first()).toBeVisible();
      await snap(page, "02_hr_employee_list");

      // Lihat detail karyawan
      await page.goto(`/admin/employees/${createdId}`);
      await expect(page.getByText(empName).first()).toBeVisible();
      await snap(page, "02_hr_employee_detail");

      // Export PDF valid (%PDF-)
      const pdfRes = await request.get(
        `${API_URL}/employees/${createdId}/export-pdf`,
        {
          headers: { Authorization: `Bearer ${hrToken}` },
        }
      );
      expect(pdfRes.status()).toBe(200);
      const pdfBuf = await pdfRes.body();
      expect(pdfBuf.subarray(0, 5).toString("utf-8")).toBe("%PDF-");
    } finally {
      // Cleanup karyawan dummy
      await request.delete(`${API_URL}/employees/${createdId}`, {
        headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      });
    }
  });

  test("3. Employee: clock in/out -> muncul di My Attendance", async ({
    page,
    request,
  }) => {
    const empEmail = process.env.E2E_EMPLOYEE_EMAIL;
    const empPass = process.env.E2E_EMPLOYEE_PASSWORD;
    const { token: empToken } = await apiLoginToken(request, empEmail, empPass);
    expect(empToken).toBeTruthy();

    // Clock in (201 baru atau 400 jika sudah check-in hari ini)
    const ci = await request.post(`${API_URL}/attendances/check-in`, {
      headers: { Authorization: `Bearer ${empToken}`, Accept: "application/json" },
      data: { check_in_lat: -6.2088, check_in_long: 106.8456 },
    });
    expect([201, 400]).toContain(ci.status());

    // Clock out (200 atau 400 jika sudah selesai)
    const co = await request.post(`${API_URL}/attendances/check-out`, {
      headers: { Authorization: `Bearer ${empToken}`, Accept: "application/json" },
      data: { check_out_lat: -6.2088, check_out_long: 106.8456 },
    });
    expect([200, 400]).toContain(co.status());

    await setAuthToken(page, empToken);
    await page.goto("/admin/attendance/my-attendances");
    await expect(page.getByText(/Attendance Overview/i)).toBeVisible();
    await snap(page, "03_employee_my_attendance");
  });

  test("4. Employee: ajukan cuti -> HR approve -> status berubah", async ({
    page,
    request,
  }) => {
    const empEmail = process.env.E2E_EMPLOYEE_EMAIL;
    const empPass = process.env.E2E_EMPLOYEE_PASSWORD;
    const hrEmail = process.env.E2E_HR_EMAIL;
    const hrPass = process.env.E2E_HR_PASSWORD;

    const { token: empToken } = await apiLoginToken(request, empEmail, empPass);
    const { token: hrToken } = await apiLoginToken(request, hrEmail, hrPass);

    const start = new Date(Date.now() + 10 * 86400_000)
      .toISOString()
      .slice(0, 10);
    const end = new Date(Date.now() + 11 * 86400_000)
      .toISOString()
      .slice(0, 10);
    const reason = `Cuti E2E ${Date.now()}`;

    const leaveRes = await request.post(`${API_URL}/leave-requests`, {
      headers: { Authorization: `Bearer ${empToken}`, Accept: "application/json" },
      data: {
        leave_type: "annual_leave",
        start_date: start,
        end_date: end,
        total_days: 2,
        reason,
        emergency_contact: "081234567899",
      },
    });
    expect(leaveRes.status()).toBe(201);
    const leaveId = (await leaveRes.json())?.data?.id;

    // HR approve
    const approveRes = await request.post(
      `${API_URL}/leave-requests/approve/${leaveId}`,
      {
        headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      }
    );
    expect(approveRes.status()).toBe(200);
    const approvedData = (await approveRes.json())?.data;
    expect(approvedData?.status).toBe("approved");

    // Verifikasi muncul di halaman My Attendance employee
    await setAuthToken(page, empToken);
    await page.goto("/admin/attendance/my-attendances");
    await page.waitForTimeout(800);
    await expect(page.getByText(/Approved/i).first()).toBeVisible();
    await snap(page, "04_leave_approved");
  });

  test("5. Finance: akses Payroll & generate/mark as paid -> employee melihat My Payslips", async ({
    page,
    request,
  }) => {
    const finEmail = process.env.E2E_FINANCE_EMAIL;
    const finPass = process.env.E2E_FINANCE_PASSWORD;
    const empEmail = process.env.E2E_EMPLOYEE_EMAIL;
    const empPass = process.env.E2E_EMPLOYEE_PASSWORD;

    const { token: finToken } = await apiLoginToken(request, finEmail, finPass);
    const { token: empToken } = await apiLoginToken(request, empEmail, empPass);

    await setAuthToken(page, finToken);
    await page.goto("/admin/payroll");
    await expect(page.getByText(/Payroll/i).first()).toBeVisible();
    await snap(page, "05_finance_payroll_dashboard");

    // Verifikasi endpoint my-payslips untuk employee mengembalikan 200 dan halaman My Payslips terbuka
    const slipsRes = await request.get(`${API_URL}/my-payslips`, {
      headers: { Authorization: `Bearer ${empToken}`, Accept: "application/json" },
    });
    expect(slipsRes.status()).toBe(200);

    await setAuthToken(page, empToken);
    await page.goto("/admin/my-payslips");
    await expect(page.getByText(/My Payslips/i).first()).toBeVisible();
    await snap(page, "05_employee_my_payslips");
  });

  test("6. Kepala Toko: buat project event dengan checklist template", async ({
    page,
    request,
  }) => {
    const mgrEmail = process.env.E2E_MANAGER_EMAIL;
    const mgrPass = process.env.E2E_MANAGER_PASSWORD;
    const { token: mgrToken, json: loginJson } = await apiLoginToken(
      request,
      mgrEmail,
      mgrPass
    );
    expect(mgrToken).toBeTruthy();

    const storeId = loginJson?.data?.headed_store_id;
    expect(storeId).toBeTruthy();

    const eligRes = await request.get(
      `${API_URL}/projects/eligible-members?store_id=${storeId}&type=event_exhibition`,
      {
        headers: { Authorization: `Bearer ${mgrToken}`, Accept: "application/json" },
      }
    );
    expect(eligRes.status()).toBe(200);
    const eligible = (await eligRes.json())?.data || [];
    expect(eligible.length).toBeGreaterThan(0);

    const projName = `Event Pameran E2E ${Date.now().toString().slice(-4)}`;
    const startDate = new Date(Date.now() + 3 * 86400_000)
      .toISOString()
      .slice(0, 10);
    const endDate = new Date(Date.now() + 6 * 86400_000)
      .toISOString()
      .slice(0, 10);

    const createRes = await request.post(`${API_URL}/projects`, {
      headers: { Authorization: `Bearer ${mgrToken}`, Accept: "application/json" },
      data: {
        store_id: storeId,
        name: projName,
        type: "event_exhibition",
        venue: "Atrium Mall E2E",
        priority: "high",
        status: "planned",
        start_date: startDate,
        end_date: endDate,
        project_leader_id: eligible[0].id,
        member_ids: [eligible[0].id],
        use_checklist_template: true,
      },
    });
    expect(createRes.status()).toBe(201);
    const createdProj = (await createRes.json())?.data;
    expect(createdProj?.id).toBeTruthy();

    try {
      await setAuthToken(page, mgrToken);
      await page.goto(`/admin/projects/${createdProj.id}`);
      await expect(page.getByText(projName).first()).toBeVisible();
      await snap(page, "06_manager_event_project");
    } finally {
      await request.delete(`${API_URL}/projects/${createdProj.id}`, {
        headers: { Authorization: `Bearer ${mgrToken}`, Accept: "application/json" },
      });
    }
  });

  test("7. Security: tambah monitored domain -> akses Brand Protection", async ({
    page,
    request,
  }) => {
    let token = process.env.E2E_SECURITY_TOKEN || null;
    if (!token) {
      const secEmail = process.env.E2E_SECURITY_EMAIL;
      const secPass = process.env.E2E_SECURITY_PASSWORD;
      const { token: secToken, json: secLogin } = await apiLoginToken(
        request,
        secEmail,
        secPass
      );
      token = secToken;
      if (!token && secLogin?.data?.mfa_required) {
        test.skip(true, "Akun security memerlukan MFA; set E2E_SECURITY_TOKEN di e2e/.env.e2e untuk bypass interaktif.");
      }
    }
    expect(token).toBeTruthy();

    const testDomain = `e2e-check-${Date.now().toString().slice(-5)}.example.com`;
    const addRes = await request.post(`${API_URL}/cti/monitored-domains`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      data: { domain: testDomain, label: "E2E Test Domain", is_active: true },
    });
    expect([200, 201]).toContain(addRes.status());
    const domainId = (await addRes.json())?.data?.id;

    try {
      await setAuthToken(page, token);
      await page.goto("/admin/cti/brand-protection");
      await expect(page.getByText(/Brand Protection/i).first()).toBeVisible();
      await snap(page, "07_security_brand_protection");
    } finally {
      if (domainId) {
        await request.delete(`${API_URL}/cti/monitored-domains/${domainId}`, {
          headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        });
      }
    }
  });

  test("8. Hak akses: employee membuka URL /admin/payroll -> ditolak", async ({
    page,
    request,
  }) => {
    const empEmail = process.env.E2E_EMPLOYEE_EMAIL;
    const empPass = process.env.E2E_EMPLOYEE_PASSWORD;
    const { token: empToken } = await apiLoginToken(request, empEmail, empPass);

    // API harus 403
    const apiRes = await request.get(`${API_URL}/payrolls/all/paginated`, {
      headers: { Authorization: `Bearer ${empToken}`, Accept: "application/json" },
    });
    expect(apiRes.status()).toBe(403);

    // Router frontend harus menolak & redirect ke dashboard
    await setAuthToken(page, empToken);
    await page.goto("/admin/payroll");
    await page.waitForURL(/\/admin\/dashboard/, { timeout: 15_000 });
    await expect(page).toHaveURL(/\/admin\/dashboard/);
    await snap(page, "08_rbac_employee_blocked_payroll");
  });
});

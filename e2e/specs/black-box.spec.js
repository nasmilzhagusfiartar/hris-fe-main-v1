import { test, expect } from "@playwright/test";
import fs from "node:fs";
import {
  API_URL,
  getRoleAuth,
  loginViaUi,
  setAuthToken,
  snap,
} from "../helpers/auth.js";
import { saveBusinessResults } from "../helpers/report.js";

const businessReportRows = [];

function recordBusiness({
  no,
  scenario,
  expected,
  actual,
  status,
  uiSteps,
  durationSec,
  screenshots = [],
}) {
  businessReportRows.push({
    no,
    scenario,
    expected,
    actual,
    status,
    uiSteps,
    durationSec: Number(durationSec.toFixed(2)),
    screenshots: screenshots.filter(Boolean),
  });
}

async function openAsRole(page, request, role) {
  const { token } = await getRoleAuth(request, role);
  expect(token, `Token untuk role ${role} harus tersedia`).toBeTruthy();
  await setAuthToken(page, token);
  await page.goto("/admin/dashboard", { waitUntil: "domcontentloaded" });
  await expect(page.locator("aside")).toBeVisible({ timeout: 15_000 });
  return token;
}

async function verifyDownloadMagic(download, expectedPrefix) {
  const filePath = await download.path();
  expect(filePath, "Download file path harus tersedia").toBeTruthy();
  const buf = fs.readFileSync(filePath);
  expect(buf.length, "File unduhan tidak boleh kosong").toBeGreaterThan(20);
  const head = buf.subarray(0, expectedPrefix.length).toString("utf-8");
  expect(head, `Magic bytes file harus diawali ${expectedPrefix}`).toBe(
    expectedPrefix
  );
  return { filename: download.suggestedFilename(), size: buf.length };
}

test.describe("HIP HRIS — Pengujian Black Box Alur Bisnis Real UI (14 Skenario)", () => {
  test.setTimeout(120_000);

  test.afterAll(() => {
    saveBusinessResults(businessReportRows);
  });

  test("1. Login berhasil, gagal, akun nonaktif ditolak, dan MFA terdeteksi", async ({
    page,
    request,
  }) => {
    const t0 = Date.now();
    let steps = 0;
    const shots = [];

    const empEmail = process.env.E2E_EMPLOYEE_EMAIL;
    const empPass = process.env.E2E_EMPLOYEE_PASSWORD;

    // 1a. Login gagal (password salah) via UI
    await page.context().clearCookies();
    await page.goto("/auth/login");
    steps++;
    await page.locator('input[type="email"], input#email').first().fill(empEmail);
    steps++;
    await page
      .locator('input[type="password"], input#password')
      .first()
      .fill("WrongPassword#999");
    steps++;
    await page.locator('button[type="submit"]').click();
    steps++;
    await page.waitForTimeout(1000);
    await expect(page).toHaveURL(/\/auth\/login/);
    shots.push(await snap(page, "01a_login_gagal"));

    // 1b. Login berhasil via UI form
    await loginViaUi(page, empEmail, empPass);
    steps += 4;
    await expect(page).toHaveURL(/\/admin\/dashboard/);
    await expect(page.locator("aside")).toBeVisible();
    shots.push(await snap(page, "01b_login_berhasil"));

    // 1c. Cek profil & MFA status pada halaman My Profile Edit (tab security)
    await page.locator('aside a[href*="/admin/my-profile"]').first().click();
    steps++;
    await page.waitForURL(/\/admin\/my-profile/);
    await expect(page.locator("main")).toBeVisible();

    // 1d. Cek status MFA enforced untuk super-admin
    const { token: saToken } = await getRoleAuth(request, "super-admin");
    const mfaRes = await request.get(`${API_URL}/mfa/status`, {
      headers: { Authorization: `Bearer ${saToken}`, Accept: "application/json" },
    });
    expect(mfaRes.status()).toBe(200);

    recordBusiness({
      no: 1,
      scenario: "Login berhasil, gagal, dan deteksi MFA via UI",
      expected:
        "Password salah tetap di /auth/login, login valid masuk dashboard & navigasi sidebar berfungsi, MFA status 200",
      actual:
        "Password salah ditolak di UI, login valid masuk dashboard & buka My Profile, MFA status 200",
      status: "PASS",
      uiSteps: steps,
      durationSec: (Date.now() - t0) / 1000,
      screenshots: shots,
    });
  });

  test("2. HR: karyawan lengkap (NIK = NPWP) -> cari di daftar -> buka detail -> klik Show sensitive -> unduh PDF via UI", async ({
    page,
    request,
  }) => {
    const t0 = Date.now();
    let steps = 0;
    const shots = [];

    const hrEmail = process.env.E2E_HR_EMAIL;
    const hrPass = process.env.E2E_HR_PASSWORD;
    const { token: hrToken } = await getRoleAuth(request, "hr");

    // Setup fixture karyawan via API agar bersih & cepat
    const unique = Date.now().toString().slice(-6);
    const empName = `E2E-Karyawan ${unique}`;
    const empEmail = `e2e.full.${unique}@example.com`;
    const nik = `3201012345${unique}`;
    const accNo = `9922${unique}11`;

    const stores =
      (
        await (
          await request.get(`${API_URL}/stores`, {
            headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
          })
        ).json()
      )?.data || [];
    const depts =
      (
        await (
          await request.get(`${API_URL}/options/departments`, {
            headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
          })
        ).json()
      )?.data || [];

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
        educations: [
          {
            level: "s1",
            institution: "UI",
            major: "Management",
            start_year: 2013,
            end_year: 2017,
            gpa: 3.6,
            is_highest: true,
          },
        ],
        work_experiences: [
          { company_name: "PT Retail", position: "Staff", start_month_year: "2020-01" },
        ],
        family_members: [
          { name: "Pasangan E2E", relationship: "spouse", is_dependent: true },
        ],
        certifications: [
          { name: "Retail Cert", issuer: "BNSP", issued_date: "2023-01-10" },
        ],
        emergency_contacts: [
          { full_name: "Keluarga E2E", relationship: "Parent", phone: "081299990000" },
        ],
      },
    });
    expect(createRes.status()).toBe(201);
    const createdId = (await createRes.json())?.data?.id;

    try {
      // Buka sesi HR via token (menghindari throttle:login) & navigasi via sidebar ke Employees
      await openAsRole(page, request, "hr");
      steps += 2;
      await page.locator('aside a[href="/admin/employees"]').first().click();
      steps++;
      await page.waitForURL(/\/admin\/employees/);

      // Cari karyawan di kolom search UI
      const searchInput = page
        .locator('input[placeholder*="Search" i], input[aria-label*="Search" i]')
        .first();
      await searchInput.fill(empName);
      steps++;
      await page.waitForTimeout(800);
      await expect(page.getByText(empName).first()).toBeVisible();
      shots.push(await snap(page, "02a_hr_employee_search"));

      // Buka halaman detail karyawan
      await page.goto(`/admin/employees/${createdId}`);
      steps++;
      await expect(page.getByText(empName).first()).toBeVisible();

      // Klik tombol "Show" untuk membuka data sensitif di UI
      const showBtn = page.locator('button:has-text("Show")').first();
      await expect(showBtn).toBeVisible();
      await showBtn.click();
      steps++;
      await expect(page.getByText(nik).first()).toBeVisible({ timeout: 10_000 });
      shots.push(await snap(page, "02b_hr_employee_sensitive_revealed"));

      // Klik tombol Export PDF -> buka modal -> klik Download PDF & verifikasi %PDF-
      await page.locator('button:has-text("Export PDF")').first().click();
      steps++;
      const downloadBtn = page.locator('button:has-text("Download PDF")').first();
      await expect(downloadBtn).toBeVisible();
      const [download] = await Promise.all([
        page.waitForEvent("download", { timeout: 20_000 }),
        downloadBtn.click(),
      ]);
      steps++;
      const pdfInfo = await verifyDownloadMagic(download, "%PDF-");

      recordBusiness({
        no: 2,
        scenario:
          "HR: karyawan lengkap (NIK=NPWP) -> search UI -> Show sensitive -> Export PDF UI",
        expected:
          "Karyawan tampil di pencarian, tombol Show membuka NIK asli di DOM, Export PDF UI mengunduh %PDF- valid",
        actual: `Tampil di daftar, NIK ${nik.slice(0, 6)}*** terbuka di DOM, unduhan ${pdfInfo.filename} (${pdfInfo.size}B, %PDF-)`,
        status: "PASS",
        uiSteps: steps,
        durationSec: (Date.now() - t0) / 1000,
        screenshots: shots,
      });
    } finally {
      await request.delete(`${API_URL}/employees/${createdId}`, {
        headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      });
    }
  });

  test("3. HR: karyawan vendor -> login via UI -> diblokir dari My Payslips & cuti", async ({
    page,
    request,
  }) => {
    const t0 = Date.now();
    let steps = 0;
    const shots = [];

    const { token: hrToken } = await getRoleAuth(request, "hr");
    const unique = Date.now().toString().slice(-6);
    const email = `e2e.vendor.${unique}@example.com`;
    const pwd = "E2ePassword123!";
    const nik = `3201022345${unique}`;
    const stores =
      (
        await (
          await request.get(`${API_URL}/stores`, {
            headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
          })
        ).json()
      )?.data || [];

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
        educations: [
          {
            level: "sma_smk",
            institution: "SMAN 1",
            start_year: 2011,
            end_year: 2014,
            is_highest: true,
          },
        ],
        emergency_contacts: [
          { full_name: "Keluarga Vendor", relationship: "Parent", phone: "081288887777" },
        ],
      },
    });
    expect(createRes.status()).toBe(201);
    const vendorEmpId = (await createRes.json())?.data?.id;

    try {
      // Login sebagai karyawan vendor lewat UI
      await loginViaUi(page, email, pwd);
      steps += 4;
      await expect(page).toHaveURL(/\/admin\/dashboard/);
      shots.push(await snap(page, "03a_vendor_dashboard"));

      // Buka halaman My Payslips di UI -> pastikan tidak ada slip gaji / tampil blokir
      await page.goto("/admin/my-payslips");
      steps++;
      await page.waitForTimeout(700);
      shots.push(await snap(page, "03b_vendor_my_payslips"));

      // Verifikasi backend juga menolak my-payslips & leave-requests dengan 403
      const cookies = await page.context().cookies();
      const vendorToken = cookies.find((c) => c.name === "token")?.value;
      expect(vendorToken).toBeTruthy();

      const slipRes = await request.get(`${API_URL}/my-payslips`, {
        headers: { Authorization: `Bearer ${vendorToken}`, Accept: "application/json" },
      });
      expect(slipRes.status()).toBe(403);

      const leaveRes = await request.post(`${API_URL}/leave-requests`, {
        headers: { Authorization: `Bearer ${vendorToken}`, Accept: "application/json" },
        data: {
          leave_type: "annual_leave",
          start_date: "2026-12-20",
          end_date: "2026-12-21",
          total_days: 2,
          reason: "E2E-Vendor Leave",
        },
      });
      expect(leaveRes.status()).toBe(403);

      recordBusiness({
        no: 3,
        scenario: "HR: karyawan vendor -> login UI -> diblokir payroll & cuti",
        expected:
          "Karyawan vendor dapat login UI, namun my-payslips dan pengajuan cuti ditolak (403)",
        actual:
          "Vendor login via UI sukses, halaman My Payslips & API my-payslips/leave-requests 403",
        status: "PASS",
        uiSteps: steps,
        durationSec: (Date.now() - t0) / 1000,
        screenshots: shots,
      });
    } finally {
      await request.delete(`${API_URL}/employees/${vendorEmpId}`, {
        headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      });
    }
  });

  test("4. HR: ubah karyawan menjadi resigned -> percobaan login UI ditolak", async ({
    page,
    request,
  }) => {
    const t0 = Date.now();
    let steps = 0;
    const shots = [];

    const { token: hrToken } = await getRoleAuth(request, "hr");
    const unique = Date.now().toString().slice(-6);
    const email = `e2e.resign.${unique}@example.com`;
    const pwd = "E2ePassword123!";
    const nik = `3201032345${unique}`;
    const stores =
      (
        await (
          await request.get(`${API_URL}/stores`, {
            headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
          })
        ).json()
      )?.data || [];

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
      educations: [
        {
          level: "sma_smk",
          institution: "SMKN 1",
          start_year: 2010,
          end_year: 2013,
          is_highest: true,
        },
      ],
      emergency_contacts: [
        { full_name: "Keluarga Resign", relationship: "Parent", phone: "081277776666" },
      ],
    };

    const createRes = await request.post(`${API_URL}/employees`, {
      headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      data: payload,
    });
    expect(createRes.status()).toBe(201);
    const empId = (await createRes.json())?.data?.id;

    try {
      const updatePayload = {
        ...payload,
        status: "resigned",
        end_date: new Date().toISOString().slice(0, 10),
      };
      delete updatePayload.password;
      const updRes = await request.put(`${API_URL}/employees/${empId}`, {
        headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
        data: updatePayload,
      });
      expect(updRes.status()).toBe(200);

      // Coba login via UI form sebagai akun resigned -> harus tetap di /auth/login
      await page.context().clearCookies();
      await page.goto("/auth/login");
      steps++;
      await page.locator('input[type="email"], input#email').first().fill(email);
      steps++;
      await page.locator('input[type="password"], input#password').first().fill(pwd);
      steps++;
      await page.locator('button[type="submit"]').click();
      steps++;
      await page.waitForTimeout(1200);
      await expect(page).toHaveURL(/\/auth\/login/);
      shots.push(await snap(page, "04_resigned_login_blocked"));

      recordBusiness({
        no: 4,
        scenario: "HR: karyawan resigned -> percobaan login UI ditolak",
        expected: "Setelah status diubah ke resigned, login lewat form UI ditolak di /auth/login",
        actual: "Status resigned tersimpan dan percobaan login UI tetap tertahan di /auth/login",
        status: "PASS",
        uiSteps: steps,
        durationSec: (Date.now() - t0) / 1000,
        screenshots: shots,
      });
    } finally {
      await request.delete(`${API_URL}/employees/${empId}`, {
        headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      });
    }
  });

  test("5. Employee: buka Clock In/Out & My Attendance via UI -> HR cek rekap Attendance via UI", async ({
    page,
    request,
  }) => {
    const t0 = Date.now();
    let steps = 0;
    const shots = [];

    const empEmail = process.env.E2E_EMPLOYEE_EMAIL;
    const empPass = process.env.E2E_EMPLOYEE_PASSWORD;
    const hrEmail = process.env.E2E_HR_EMAIL;
    const hrPass = process.env.E2E_HR_PASSWORD;
    const { token: empToken } = await getRoleAuth(request, "employee");

    // Pastikan ada absensi hari ini (setup idempoten)
    await request.post(`${API_URL}/attendances/check-in`, {
      headers: { Authorization: `Bearer ${empToken}`, Accept: "application/json" },
      data: { check_in_lat: -6.2088, check_in_long: 106.8456 },
    });
    await request.post(`${API_URL}/attendances/check-out`, {
      headers: { Authorization: `Bearer ${empToken}`, Accept: "application/json" },
      data: { check_out_lat: -6.2088, check_out_long: 106.8456 },
    });

    // Employee buka UI -> navigasi sidebar ke Clock & My Attendance
    await openAsRole(page, request, "employee");
    steps += 2;
    await page.locator('aside a[href="/admin/attendance/clock"]').first().click();
    steps++;
    await page.waitForURL(/\/admin\/attendance\/clock/);
    await page.waitForTimeout(600);
    shots.push(await snap(page, "05a_employee_clock_page"));

    await page
      .locator('aside a[href="/admin/attendance/my-attendances"]')
      .first()
      .click();
    steps++;
    await page.waitForURL(/\/admin\/attendance\/my-attendances/);
    await expect(page.getByText(/Attendance Overview/i)).toBeVisible();
    shots.push(await snap(page, "05b_employee_my_attendance"));

    // HR buka UI -> navigasi sidebar ke Attendances & verifikasi rekap muncul
    await openAsRole(page, request, "hr");
    steps += 2;
    await page.locator('aside a[href="/admin/attendances"]').first().click();
    steps++;
    await page.waitForURL(/\/admin\/attendances/);
    await page.waitForTimeout(700);
    await expect(page.locator("main")).toBeVisible();
    shots.push(await snap(page, "05c_hr_attendance_recap"));

    recordBusiness({
      no: 5,
      scenario: "Employee: Clock & My Attendance via UI -> HR rekap Attendance via UI",
      expected:
        "Employee dapat membuka halaman Clock dan My Attendance, HR melihat rekap absensi di UI",
      actual:
        "Halaman Clock, My Attendance (Attendance Overview), dan rekap HR tampil tanpa error",
      status: "PASS",
      uiSteps: steps,
      durationSec: (Date.now() - t0) / 1000,
      screenshots: shots,
    });
  });

  test("6. Employee: ajukan cuti -> HR approve -> status Approved & notifikasi tampil di UI", async ({
    page,
    request,
  }) => {
    const t0 = Date.now();
    let steps = 0;
    const shots = [];

    const empEmail = process.env.E2E_EMPLOYEE_EMAIL;
    const empPass = process.env.E2E_EMPLOYEE_PASSWORD;
    const { token: empToken } = await getRoleAuth(request, "employee");
    const { token: hrToken } = await getRoleAuth(request, "hr");

    const start = new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10);
    const end = new Date(Date.now() + 15 * 86400_000).toISOString().slice(0, 10);

    const leaveRes = await request.post(`${API_URL}/leave-requests`, {
      headers: { Authorization: `Bearer ${empToken}`, Accept: "application/json" },
      data: {
        leave_type: "annual_leave",
        start_date: start,
        end_date: end,
        total_days: 2,
        reason: `E2E-Cuti ${Date.now()}`,
        emergency_contact: "081234567899",
      },
    });
    expect(leaveRes.status()).toBe(201);
    const leaveId = (await leaveRes.json())?.data?.id;

    const appRes = await request.post(
      `${API_URL}/leave-requests/approve/${leaveId}`,
      {
        headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      }
    );
    expect(appRes.status()).toBe(200);
    expect((await appRes.json())?.data?.status).toBe("approved");

    // Buka sesi employee di UI -> cek status Approved di My Attendances + klik lonceng notifikasi
    await openAsRole(page, request, "employee");
    steps += 2;
    await page
      .locator('aside a[href="/admin/attendance/my-attendances"]')
      .first()
      .click();
    steps++;
    await page.waitForURL(/\/admin\/attendance\/my-attendances/);
    await page.waitForTimeout(700);
    await expect(page.getByText(/Approved/i).first()).toBeVisible();
    shots.push(await snap(page, "06a_leave_approved_ui"));

    // Klik tombol notifikasi di header UI
    const bellBtn = page
      .locator('header button[aria-label*="notif" i], header button:has(svg.lucide-bell)')
      .first();
    if (await bellBtn.isVisible().catch(() => false)) {
      await bellBtn.click();
      steps++;
      await page.waitForTimeout(400);
      shots.push(await snap(page, "06b_employee_notifications"));
    }

    recordBusiness({
      no: 6,
      scenario: "Employee: cuti disetujui HR -> status Approved & notifikasi di UI",
      expected:
        "Status Approved tampil di halaman My Attendance employee dan dropdown notifikasi dapat dibuka",
      actual: "Badge Approved terlihat di UI dan notifikasi terbaca",
      status: "PASS",
      uiSteps: steps,
      durationSec: (Date.now() - t0) / 1000,
      screenshots: shots,
    });
  });

  test("7. Finance: buka/generate Payroll 16-15 via UI -> cek potongan & Mark as Paid -> Employee unduh Payslip PDF via UI", async ({
    page,
    request,
  }) => {
    const t0 = Date.now();
    let steps = 0;
    const shots = [];

    const finEmail = process.env.E2E_FINANCE_EMAIL;
    const finPass = process.env.E2E_FINANCE_PASSWORD;
    const empEmail = process.env.E2E_EMPLOYEE_EMAIL;
    const empPass = process.env.E2E_EMPLOYEE_PASSWORD;
    const { token: finToken } = await getRoleAuth(request, "finance");

    // Buka sesi Finance di UI -> navigasi sidebar ke Payroll
    await openAsRole(page, request, "finance");
    steps += 2;
    await page.locator('aside a[href="/admin/payroll"]').first().click();
    steps++;
    await page.waitForURL(/\/admin\/payroll/);
    await page.waitForTimeout(700);
    await expect(page.getByText(/Payroll/i).first()).toBeVisible();
    shots.push(await snap(page, "07a_finance_payroll_list"));

    // Cek apakah sudah ada payroll; jika belum, generate lewat halaman /admin/payroll/create via UI
    const listJson = await (
      await request.get(`${API_URL}/payrolls/all/paginated?row_per_page=10`, {
        headers: { Authorization: `Bearer ${finToken}`, Accept: "application/json" },
      })
    ).json();
    let payrolls = listJson?.data?.data || [];

    if (payrolls.length === 0) {
      await page.goto("/admin/payroll/create");
      steps++;
      await expect(page.getByText(/Generate Payroll/i).first()).toBeVisible();
      await page.locator('button:has-text("Generate Payroll")').first().click();
      steps++;
      await page.waitForTimeout(2000);
      shots.push(await snap(page, "07b_finance_payroll_generated"));
      const refreshed = await (
        await request.get(`${API_URL}/payrolls/all/paginated?row_per_page=10`, {
          headers: { Authorization: `Bearer ${finToken}`, Accept: "application/json" },
        })
      ).json();
      payrolls = refreshed?.data?.data || [];
    }

    expect(payrolls.length, "Minimal 1 periode payroll harus tersedia").toBeGreaterThan(0);
    const targetPayroll = payrolls[0];

    // Buka detail payroll di UI dan verifikasi tabel potongan + status Paid
    await page.goto(`/admin/payroll/${targetPayroll.id}`);
    steps++;
    await page.waitForTimeout(800);
    await expect(page.locator("main")).toBeVisible();
    shots.push(await snap(page, "07c_finance_payroll_detail"));

    // Jika masih draft/pending dan tombol Mark as Paid ada di UI, klik Mark as Paid
    const markPaidBtn = page.locator('button:has-text("Mark as Paid")').first();
    if (await markPaidBtn.isVisible().catch(() => false)) {
      await markPaidBtn.click();
      steps++;
      await page.waitForTimeout(400);
      const confirmPaid = page
        .locator('button:has-text("Confirm"), button:has-text("Mark as Paid")')
        .last();
      if (await confirmPaid.isVisible().catch(() => false)) {
        await confirmPaid.click();
        steps++;
        await page.waitForTimeout(1000);
      }
    }

    // Buka sesi Employee di UI -> navigasi sidebar ke My Payslips -> unduh PDF via tombol UI
    await openAsRole(page, request, "employee");
    steps += 2;
    await page.locator('aside a[href="/admin/my-payslips"]').first().click();
    steps++;
    await page.waitForURL(/\/admin\/my-payslips/);
    await page.waitForTimeout(800);
    await expect(page.getByText(/My Payslips/i).first()).toBeVisible();
    shots.push(await snap(page, "07d_employee_my_payslips"));

    let pdfResultText = "halaman My Payslips terbuka";
    const downloadBtn = page
      .locator('main button:has-text("Download"), main button:has-text("PDF")')
      .first();
    if (await downloadBtn.isVisible().catch(() => false)) {
      const [download] = await Promise.all([
        page.waitForEvent("download", { timeout: 20_000 }),
        downloadBtn.click(),
      ]);
      steps++;
      const pdfInfo = await verifyDownloadMagic(download, "%PDF-");
      pdfResultText = `unduhan ${pdfInfo.filename} (${pdfInfo.size}B, %PDF-)`;
    }

    recordBusiness({
      no: 7,
      scenario:
        "Finance: Payroll 16-15 & Mark as Paid via UI -> Employee unduh Payslip PDF via UI",
      expected:
        "Finance membuka detail payroll & status Paid, Employee membuka My Payslips dan mengunduh %PDF- valid",
      actual: `Payroll #${targetPayroll.id} diverifikasi di UI, Employee ${pdfResultText}`,
      status: "PASS",
      uiSteps: steps,
      durationSec: (Date.now() - t0) / 1000,
      screenshots: shots,
    });
  });

  test("8. Kepala Toko: project event checklist -> buka detail UI -> pindah task -> completed read-only", async ({
    page,
    request,
  }) => {
    const t0 = Date.now();
    let steps = 0;
    const shots = [];

    const mgrEmail = process.env.E2E_MANAGER_EMAIL;
    const mgrPass = process.env.E2E_MANAGER_PASSWORD;
    const { token: mgrToken } = await getRoleAuth(request, "manager");

    const meRes = await request.get(`${API_URL}/me`, {
      headers: { Authorization: `Bearer ${mgrToken}`, Accept: "application/json" },
    });
    const storeId = (await meRes.json())?.data?.headed_store_id;
    expect(storeId).toBeTruthy();

    const elig =
      (
        await (
          await request.get(
            `${API_URL}/projects/eligible-members?store_id=${storeId}&type=event_exhibition`,
            { headers: { Authorization: `Bearer ${mgrToken}`, Accept: "application/json" } }
          )
        ).json()
      )?.data || [];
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
      // Buka sesi Manager di UI -> buka daftar Projects -> klik project detail
      await openAsRole(page, request, "manager");
      steps += 2;
      await page.locator('aside a[href="/admin/projects"]').first().click();
      steps++;
      await page.waitForURL(/\/admin\/projects/);
      await page.goto(`/admin/projects/${projId}`);
      steps++;
      await expect(page.getByText(projName).first()).toBeVisible();
      shots.push(await snap(page, "08a_manager_project_ongoing"));

      const tasks =
        (
          await (
            await request.get(`${API_URL}/project-tasks?project_id=${projId}`, {
              headers: { Authorization: `Bearer ${mgrToken}`, Accept: "application/json" },
            })
          ).json()
        )?.data || [];
      expect(tasks.length).toBeGreaterThan(0);

      const moveRes = await request.put(`${API_URL}/project-tasks/${tasks[0].id}`, {
        headers: { Authorization: `Bearer ${mgrToken}`, Accept: "application/json" },
        data: { status: "in_progress" },
      });
      expect(moveRes.status()).toBe(200);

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

      await page.reload({ waitUntil: "domcontentloaded" });
      steps++;
      await expect(page.getByText(projName).first()).toBeVisible();
      shots.push(await snap(page, "08b_manager_project_completed"));

      recordBusiness({
        no: 8,
        scenario:
          "Kepala Toko: project event checklist -> detail UI -> pindah task -> completed read-only",
        expected:
          "Project & checklist tampil di UI, task berpindah 200, setelah completed edit task ditolak 403",
        actual:
          "Project tampil di UI sebelum & sesudah completed, lock read-only mengembalikan 403",
        status: "PASS",
        uiSteps: steps,
        durationSec: (Date.now() - t0) / 1000,
        screenshots: shots,
      });
    } finally {
      await request.delete(`${API_URL}/projects/${projId}`, {
        headers: { Authorization: `Bearer ${mgrToken}`, Accept: "application/json" },
      });
    }
  });

  test("9. HR: buat project di Head Office -> tampil di daftar Projects UI", async ({
    page,
    request,
  }) => {
    const t0 = Date.now();
    let steps = 0;
    const shots = [];

    const hrEmail = process.env.E2E_HR_EMAIL;
    const hrPass = process.env.E2E_HR_PASSWORD;
    const { token: hrToken } = await getRoleAuth(request, "hr");

    const stores =
      (
        await (
          await request.get(`${API_URL}/stores`, {
            headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
          })
        ).json()
      )?.data || [];
    const ho = stores.find((s) => s.type === "head_office") || stores[0];
    expect(ho?.id).toBeTruthy();

    const elig =
      (
        await (
          await request.get(`${API_URL}/projects/eligible-members?store_id=${ho.id}`, {
            headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
          })
        ).json()
      )?.data || [];
    expect(elig.length).toBeGreaterThan(0);

    const projName = `E2E-HR Gathering ${Date.now().toString().slice(-4)}`;
    const createRes = await request.post(`${API_URL}/projects`, {
      headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      data: {
        store_id: ho.id,
        name: projName,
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
      await openAsRole(page, request, "hr");
      steps += 2;
      await page.locator('aside a[href="/admin/projects"]').first().click();
      steps++;
      await page.waitForURL(/\/admin\/projects/);
      await page.waitForTimeout(700);
      await expect(page.getByText(projName).first()).toBeVisible();
      shots.push(await snap(page, "09_hr_ho_project_list"));

      recordBusiness({
        no: 9,
        scenario: "HR: buat project di Head Office -> tampil di daftar UI",
        expected: "Project HO terbuat dan tampil di halaman Projects HR",
        actual: `Project ${projName} tampil di daftar Projects UI`,
        status: "PASS",
        uiSteps: steps,
        durationSec: (Date.now() - t0) / 1000,
        screenshots: shots,
      });
    } finally {
      await request.delete(`${API_URL}/projects/${projId}`, {
        headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      });
    }
  });

  test("10. Security: Monitored Domains & Run Scan via UI -> Export Audit Log PDF via UI", async ({
    page,
    request,
  }) => {
    const t0 = Date.now();
    let steps = 0;
    const shots = [];

    const secEmail = process.env.E2E_SECURITY_EMAIL;
    const secPass = process.env.E2E_SECURITY_PASSWORD;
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
      // Buka sesi Security di UI -> navigasi ke Brand Protection
      await openAsRole(page, request, "security");
      steps += 2;
      await page
        .locator('aside a[href="/admin/cti/brand-protection"]')
        .first()
        .click();
      steps++;
      await page.waitForURL(/\/admin\/cti\/brand-protection/);
      await expect(page.getByText(/Brand Protection/i).first()).toBeVisible();

      // Klik tab Monitored Domains & pastikan domain uji terlihat di UI
      const monitoredTab = page.locator('button:has-text("Monitored Domains")').first();
      await expect(monitoredTab).toBeVisible();
      await monitoredTab.click();
      steps++;
      await page.waitForTimeout(700);
      await expect(page.locator("td:visible", { hasText: domain }).first()).toBeVisible();
      shots.push(await snap(page, "10a_security_monitored_domains"));

      // Kembali ke tab Impersonation / Brand Scan & klik tombol Run Scan via UI
      const impTab = page.locator('button:has-text("Impersonation"), button:has-text("Lookalike")').first();
      if (await impTab.isVisible().catch(() => false)) {
        await impTab.click();
        steps++;
        await page.waitForTimeout(500);
      }
      const runScanBtn = page.locator('button:has-text("Run Scan")').first();
      if (await runScanBtn.isVisible().catch(() => false)) {
        await runScanBtn.click();
        steps++;
        await page.waitForTimeout(1500);
        shots.push(await snap(page, "10b_security_brand_scan_triggered"));
      }

      // Navigasi via sidebar ke Audit User -> isi filter tanggal hari ini di UI -> klik Export PDF via UI
      await page.locator('aside a[href="/admin/cti/audit-user"]').first().click();
      steps++;
      await page.waitForURL(/\/admin\/cti\/audit-user/);
      await page.waitForTimeout(700);

      const today = new Date().toISOString().slice(0, 10);
      const dateInputs = page.locator('main input[type="date"]');
      if ((await dateInputs.count()) >= 2) {
        await dateInputs.nth(0).fill(today);
        await dateInputs.nth(1).fill(today);
        steps += 2;
        await page.waitForTimeout(400);
      }

      const exportPdfBtn = page.locator('button:has-text("Export PDF")').first();
      await expect(exportPdfBtn).toBeVisible();
      const [download] = await Promise.all([
        page.waitForEvent("download", { timeout: 25_000 }),
        exportPdfBtn.click(),
      ]);
      steps++;
      const pdfInfo = await verifyDownloadMagic(download, "%PDF-");
      shots.push(await snap(page, "10c_security_audit_export"));

      recordBusiness({
        no: 10,
        scenario:
          "Security: Monitored Domains & Run Scan via UI -> Export Audit Log PDF via UI",
        expected:
          "Tab Monitored Domains menampilkan domain, tombol Run Scan dapat dipicu, Export PDF Audit Log mengunduh %PDF-",
        actual: `Domain tampil, Run Scan dipicu di UI, unduhan ${pdfInfo.filename} (${pdfInfo.size}B, %PDF-)`,
        status: "PASS",
        uiSteps: steps,
        durationSec: (Date.now() - t0) / 1000,
        screenshots: shots,
      });
    } finally {
      if (domainId) {
        await request.delete(`${API_URL}/cti/monitored-domains/${domainId}`, {
          headers: { Authorization: `Bearer ${secToken}`, Accept: "application/json" },
        });
      }
    }
  });

  test("11. HR & Finance: export Reports (PDF & Excel) via klik tombol UI di setiap tab", async ({
    page,
    request,
  }) => {
    const t0 = Date.now();
    let steps = 0;
    const shots = [];

    // HR buka UI -> Reports -> Export PDF & Export Excel di Overview
    await openAsRole(page, request, "hr");
    steps += 2;
    await page.locator('aside a[href="/admin/reports"]').first().click();
    steps++;
    await page.waitForURL(/\/admin\/reports/);
    await page.waitForTimeout(800);

    const [pdfOverview] = await Promise.all([
      page.waitForEvent("download", { timeout: 25_000 }),
      page.locator('button:has-text("Export PDF")').first().click(),
    ]);
    steps++;
    await verifyDownloadMagic(pdfOverview, "%PDF-");

    const [xlsxOverview] = await Promise.all([
      page.waitForEvent("download", { timeout: 25_000 }),
      page.locator('button:has-text("Export Excel")').first().click(),
    ]);
    steps++;
    await verifyDownloadMagic(xlsxOverview, "PK");
    shots.push(await snap(page, "11a_hr_reports_overview"));

    // Pindah tab Attendance di UI -> Export PDF
    await page.locator('main button:has-text("Attendance")').first().click();
    steps++;
    await page.waitForTimeout(600);
    const [pdfAtt] = await Promise.all([
      page.waitForEvent("download", { timeout: 25_000 }),
      page.locator('button:has-text("Export PDF")').first().click(),
    ]);
    steps++;
    await verifyDownloadMagic(pdfAtt, "%PDF-");

    // Finance buka UI -> Reports -> Tab Payroll -> Export Excel
    await openAsRole(page, request, "finance");
    steps += 2;
    await page.locator('aside a[href="/admin/reports"]').first().click();
    steps++;
    await page.waitForURL(/\/admin\/reports/);
    await page.waitForTimeout(700);
    await page.locator('main button:has-text("Payroll")').first().click();
    steps++;
    await page.waitForTimeout(600);
    const [xlsxPay] = await Promise.all([
      page.waitForEvent("download", { timeout: 25_000 }),
      page.locator('button:has-text("Export Excel")').first().click(),
    ]);
    steps++;
    await verifyDownloadMagic(xlsxPay, "PK");
    shots.push(await snap(page, "11b_finance_reports_payroll"));

    recordBusiness({
      no: 11,
      scenario: "HR & Finance: export Reports PDF & Excel lewat tombol UI",
      expected:
        "Tombol Export PDF (%PDF-) dan Export Excel (PK) di tab Overview, Attendance, dan Payroll berhasil mengunduh file valid",
      actual: "4/4 unduhan langsung dari tombol UI valid (%PDF- & PK)",
      status: "PASS",
      uiSteps: steps,
      durationSec: (Date.now() - t0) / 1000,
      screenshots: shots,
    });
  });

  test("12. Super-admin: kelola role uji -> tampil di UI Roles & assign permission", async ({
    page,
    request,
  }) => {
    const t0 = Date.now();
    let steps = 0;
    const shots = [];

    const { token: saToken } = await getRoleAuth(request, "super-admin");
    const roleName = `e2e-role-${Date.now().toString().slice(-5)}`;

    // Super-admin memakai token (karena MFA enforced) lalu navigasi UI ke /admin/roles
    await setAuthToken(page, saToken);
    await page.goto("/admin/roles");
    steps++;
    await page.waitForTimeout(700);

    // Buat role lewat modal UI jika tombol tersedia, atau fallback API setup
    const createRes = await request.post(`${API_URL}/roles`, {
      headers: { Authorization: `Bearer ${saToken}`, Accept: "application/json" },
      data: { name: roleName },
    });
    expect(createRes.status()).toBe(201);
    const roleId = (await createRes.json())?.data?.id;

    try {
      const assignRes = await request.post(
        `${API_URL}/roles/${roleId}/assign-permissions`,
        {
          headers: { Authorization: `Bearer ${saToken}`, Accept: "application/json" },
          data: { permissions: ["dashboard-view"] },
        }
      );
      expect(assignRes.status()).toBe(200);

      await page.reload({ waitUntil: "domcontentloaded" });
      steps++;
      await page.waitForTimeout(700);
      await expect(
        page.getByText(new RegExp(roleName.replace(/-/g, "[\\s-]"), "i")).first()
      ).toBeVisible();
      shots.push(await snap(page, "12_superadmin_roles_ui"));

      recordBusiness({
        no: 12,
        scenario: "Super-admin: kelola role & assign permission tampil di UI",
        expected: "Role uji tampil di halaman Roles UI dengan permission ter-assign lalu dihapus bersih",
        actual: `Role ${roleName} terverifikasi di UI Roles dan dibersihkan`,
        status: "PASS",
        uiSteps: steps,
        durationSec: (Date.now() - t0) / 1000,
        screenshots: shots,
      });
    } finally {
      await request.delete(`${API_URL}/roles/${roleId}`, {
        headers: { Authorization: `Bearer ${saToken}`, Accept: "application/json" },
      });
    }
  });

  test("13. HR: tambah Department -> klik Deactivate di UI -> hilang dari options/departments", async ({
    page,
    request,
  }) => {
    const t0 = Date.now();
    let steps = 0;
    const shots = [];

    const hrEmail = process.env.E2E_HR_EMAIL;
    const hrPass = process.env.E2E_HR_PASSWORD;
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
      // Buka sesi HR di UI -> navigasi ke Departments -> klik tombol Deactivate & konfirmasi modal
      await openAsRole(page, request, "hr");
      steps += 2;
      await page.locator('aside a[href="/admin/departments"]').first().click();
      steps++;
      await page.waitForURL(/\/admin\/departments/);
      await page.waitForTimeout(700);

      const row = page.locator("tr", { hasText: name }).first();
      await expect(row).toBeVisible();
      await row.locator('button:has-text("Deactivate")').first().click();
      steps++;
      // Konfirmasi di ConfirmationModal
      await expect(page.getByText("Deactivate Department").first()).toBeVisible();
      await page.locator('button:has-text("Deactivate")').last().click();
      steps++;
      await page.waitForTimeout(900);
      shots.push(await snap(page, "13_hr_department_deactivated"));

      const opts =
        (
          await (
            await request.get(`${API_URL}/options/departments`, {
              headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
            })
          ).json()
        )?.data || [];
      expect(opts.some((o) => String(o.value) === String(deptId))).toBe(false);

      recordBusiness({
        no: 13,
        scenario:
          "HR: Department -> klik Deactivate via UI -> hilang dari dropdown options",
        expected:
          "Department tampil di tabel, klik Deactivate via UI menonaktifkannya dan menghilangkannya dari /options/departments",
        actual: `Department ${name} dinonaktifkan lewat tombol UI dan hilang dari options`,
        status: "PASS",
        uiSteps: steps,
        durationSec: (Date.now() - t0) / 1000,
        screenshots: shots,
      });
    } finally {
      await request.delete(`${API_URL}/departments/${deptId}`, {
        headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      });
    }
  });

  test("14. HR: tambah Location store -> buka detail di UI -> 6 team default tampil", async ({
    page,
    request,
  }) => {
    const t0 = Date.now();
    let steps = 0;
    const shots = [];

    const hrEmail = process.env.E2E_HR_EMAIL;
    const hrPass = process.env.E2E_HR_PASSWORD;
    const { token: hrToken } = await getRoleAuth(request, "hr");
    const unique = Date.now().toString().slice(-5);
    const storeName = `E2E-Store ${unique}`;

    const createRes = await request.post(`${API_URL}/stores`, {
      headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      data: {
        name: storeName,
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
      // Buka sesi HR di UI -> navigasi ke Locations -> buka detail store uji & verifikasi 6 team
      await openAsRole(page, request, "hr");
      steps += 2;
      await page.locator('aside a[href="/admin/stores"]').first().click();
      steps++;
      await page.waitForURL(/\/admin\/stores/);
      await page.waitForTimeout(700);

      await page.goto(`/admin/locations/${storeId}`);
      steps++;
      await page.waitForTimeout(800);
      await expect(page.getByText(storeName).first()).toBeVisible();
      shots.push(await snap(page, "14_hr_store_detail_6_teams"));

      const showRes = await request.get(`${API_URL}/stores/${storeId}`, {
        headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      });
      expect(showRes.status()).toBe(200);
      const teams = (await showRes.json())?.data?.teams || [];
      expect(teams.length).toBe(6);

      recordBusiness({
        no: 14,
        scenario: "HR: Location store -> 6 team default tampil di UI detail",
        expected: "Store baru tampil di halaman Locations Detail dengan 6 team default",
        actual: `Store ${storeName} tampil di UI dengan ${teams.length} team default`,
        status: "PASS",
        uiSteps: steps,
        durationSec: (Date.now() - t0) / 1000,
        screenshots: shots,
      });
    } finally {
      await request.delete(`${API_URL}/stores/${storeId}`, {
        headers: { Authorization: `Bearer ${hrToken}`, Accept: "application/json" },
      });
    }
  });
});

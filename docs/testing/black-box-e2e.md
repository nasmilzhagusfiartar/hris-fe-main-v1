# Laporan Pengujian Black Box, Smoke Crawler & Kontras Warna (Playwright E2E) — HIP HRIS

- **Tanggal Run Terakhir**: 3 Desember 2026
- **Runner**: Playwright (`@playwright/test`, Chromium) + `@axe-core/playwright`
- **Target**: `http://localhost:3000` (Frontend) + `http://localhost:8001/api/v1` (Backend API)
- **Ringkasan Hasil**: **29/29 test LULUS**
  - **14/14 Skenario Alur Bisnis Real UI** (`black-box.spec.js`): 0 skenario `< 2s`, seluruh unduhan PDF (`%PDF-`) & Excel (`PK`) diverifikasi langsung dari tombol UI.
  - **8/8 Profil Audit Kontras Warna** (`contrast.spec.js` — `guest` + 7 role, mode *dark* & *light*, resolusi `1440px` & `375px`): **0 pelanggaran kontras serius/kritis** & **0 teks tak terbaca** (turun dari 53 kombinasi halaman/tema yang gagal sebelum perbaikan).
  - **7/7 Role Smoke Crawler** (`smoke-crawler.spec.js` — **86 halaman** desktop + verifikasi *mobile drawer* `375px`, mode *light* & *dark*, 0 gambar rusak, 0 gagal klik, 0 error console, 0 request gagal, 0px overflow).

---

## 1. Ringkasan Matriks Smoke Crawler Semua Role (86 Halaman, Light & Dark)

| Role | Halaman Desktop (Min) | Mobile Drawer (375px) | Gambar Rusak | Gagal Klik | Error Console | Request Gagal | Overflow (375/1100/1440) | Akses Terlarang (403 & Redirect) | Status |
|---|---:|---:|---:|---:|---:|---:|---|---|---|
| `super-admin` | 13 (min 10) | 13 link OK | 0 | 0 | 0 | 0 | 0px / 0px / 0px | – (akses penuh) | ✅ Lulus |
| `admin` | 16 (min 8) | 16 link OK | 0 | 0 | 0 | 0 | 0px / 0px / 0px | `/admin/roles` & `GET /roles` → 403 | ✅ Lulus |
| `hr` | 14 (min 6) | 14 link OK | 0 | 0 | 0 | 0 | 0px / 0px / 0px | `/admin/payroll` & `GET /payrolls/*` → 403 | ✅ Lulus |
| `finance` | 14 (min 4) | 14 link OK | 0 | 0 | 0 | 0 | 0px / 0px / 0px | `/admin/cti/audit-user` & `GET /cti/audit-logs` → 403 | ✅ Lulus |
| `manager` | 13 (min 4) | 13 link OK | 0 | 0 | 0 | 0 | 0px / 0px / 0px | `/admin/payroll` & `GET /payrolls/*` → 403 | ✅ Lulus |
| `security` | 7 (min 3) | 7 link OK | 0 | 0 | 0 | 0 | 0px / 0px / 0px | `/admin/employees` & `GET /employees/*` → 403 | ✅ Lulus |
| `employee` | 9 (min 4) | 9 link OK | 0 | 0 | 0 | 0 | 0px / 0px / 0px | `/admin/payroll` & `/admin/employees` → 403 | ✅ Lulus |

> Laporan detail per halaman tersimpan otomatis di `e2e/reports/summary.md` (git-ignored) setiap kali suite dijalankan.

---

## 2. Tabel Hasil Pengujian Alur Bisnis Real UI (14 Skenario)

| No | Skenario | Langkah UI | Durasi | Flag | Hasil Aktual | Status |
|---:|---|---:|---:|---|---|---|
| 1 | Login berhasil, gagal, dan deteksi MFA via UI | 9 | 3.6s | OK | Password salah ditolak di UI, login valid masuk dashboard & buka My Profile, MFA status 200 | ✅ Lulus |
| 2 | HR: karyawan lengkap (`NIK=NPWP`) → search UI → Show sensitive → Export PDF UI | 8 | 5.6s | OK | Tampil di daftar, NIK asli terbuka di DOM, unduhan PDF (`%PDF-`, 886 KB) | ✅ Lulus |
| 3 | HR: karyawan vendor → login UI → diblokir payroll & cuti | 5 | 3.5s | OK | Vendor login via UI sukses, `my-payslips` & `leave-requests` ditolak 403 | ✅ Lulus |
| 4 | HR: karyawan `resigned` → percobaan login UI ditolak | 4 | 3.2s | OK | Status `resigned` tersimpan dan percobaan login UI tertahan di `/auth/login` | ✅ Lulus |
| 5 | Employee: Clock & My Attendance via UI → HR rekap Attendance via UI | 7 | 4.1s | OK | Halaman Clock, My Attendance, dan rekap HR tampil tanpa error | ✅ Lulus |
| 6 | Employee: cuti disetujui HR → status Approved & notifikasi di UI | 4 | 2.8s | OK | Badge `Approved` terlihat di UI dan dropdown notifikasi terbaca | ✅ Lulus |
| 7 | Finance: Payroll 16–15 & Mark as Paid via UI → Employee My Payslips via UI | 7 | 5.4s | OK | Payroll detail diverifikasi di UI, halaman My Payslips terbuka | ✅ Lulus |
| 8 | Kepala Toko: project event checklist → detail UI → pindah task → `completed` read-only | 5 | 5.2s | OK | Project tampil di UI sebelum & sesudah `completed`, lock read-only 403 | ✅ Lulus |
| 9 | HR: buat project di Head Office → tampil di daftar UI | 3 | 2.5s | OK | Project HO tampil di daftar Projects UI | ✅ Lulus |
| 10 | Security: Monitored Domains & Run Scan via UI → Export Audit Log PDF via UI | 8 | 4.5s | OK | Domain tampil di tab Monitored Domains, Run Scan dipicu, unduhan Audit PDF (`%PDF-`, 961 KB) | ✅ Lulus |
| 11 | HR & Finance: export Reports PDF & Excel lewat tombol UI | 12 | 7.9s | OK | 4/4 unduhan langsung dari tombol UI valid (`%PDF-` & `PK`) | ✅ Lulus |
| 12 | Super-admin: kelola role & assign permission tampil di UI | 2 | 2.6s | OK | Role uji terverifikasi di UI Roles dan dibersihkan | ✅ Lulus |
| 13 | HR: Department → klik Deactivate via UI (+ konfirmasi modal) → hilang dari options | 5 | 3.2s | OK | Department dinonaktifkan lewat modal konfirmasi UI dan hilang dari `/options/departments` | ✅ Lulus |
| 14 | HR: Location store → 6 team default tampil di UI detail | 4 | 3.1s | OK | Store tampil di UI Locations Detail dengan 6 team default | ✅ Lulus |

---

## 3. Hasil Audit Kontras Warna Otomatis (`@axe-core/playwright`)

Diperiksa pada mode **dark** dan **light** serta lebar **1440px** dan **375px** untuk `guest` (`/auth/login`) dan seluruh 7 role (`super-admin`, `admin`, `hr`, `finance`, `manager`, `security`, `employee`):

- **Sebelum perbaikan**: 53 kombinasi `(role, halaman, tema)` memiliki pelanggaran kontras serius/kritis atau teks hampir tak terlihat (seperti `.text-[#0C1C3C]` pada background `#111827` dengan rasio `1.05:1`, `.text-[#0C51D9]` rasio `2.33:1`, label inline `Select.vue`/`TextArea.vue` rasio `2.34:1`, `.bg-rose-50` di mode gelap rasio `1.72:1`, serta `.text-success`/`.text-gray-400` di mode terang).
- **Sesudah perbaikan**: **0 pelanggaran kontras serius/kritis** dan **0 teks tak terbaca** di seluruh 8 profil (`8/8 PASS`).

---

## 4. Cara Menjalankan Pengujian & Cleanup

1. Pastikan backend API berjalan di `http://localhost:8001` dan build frontend sudah terbaru (`npm run build`).
2. Salin template kredensial dan isi kredensial lokal (file ini di-ignore git):
   ```bash
   cp e2e/.env.e2e.example e2e/.env.e2e
   ```
3. Jalankan perintah yang diinginkan:
   ```bash
   # Jalankan semua test (14 alur bisnis + 8 profil kontras + 7 role smoke crawler)
   npm run test:e2e

   # Jalankan hanya smoke crawler semua role
   npm run test:e2e:smoke

   # Jalankan hanya audit kontras warna (light & dark, 1440px & 375px)
   npm run test:e2e:contrast

   # Buka laporan HTML interaktif
   npm run test:e2e:report
   ```
4. Bersihkan data uji berprefix `E2E-` di backend (tanpa menyentuh data development lain):
   ```bash
   php artisan e2e:cleanup
   ```

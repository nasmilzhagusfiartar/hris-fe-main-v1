# Laporan Pengujian Black Box & Smoke Crawler Otomatis (Playwright E2E) — HIP HRIS

- **Tanggal Run Terakhir**: 3 Desember 2026
- **Runner**: Playwright (`@playwright/test`, Chromium)
- **Target**: `http://localhost:3000` (Frontend) + `http://localhost:8001/api/v1` (Backend API)
- **Ringkasan Hasil**: **21/21 test LULUS** (14 alur bisnis + 7 role smoke crawler = **86 halaman** terverifikasi pada lebar `375px`, `1100px`, dan `1440px`, 0 console error, 0 failed API request, 0px overflow)

---

## 1. Ringkasan Matriks Smoke Crawler Semua Role (86 Halaman)

| Role | Jumlah Menu Sidebar | Buka Halaman | Error Console | Request Gagal | 375px | 1100px | 1440px | Akses Terlarang (403 & Redirect) | Status |
|---|---:|---|---:|---:|---:|---:|---:|---|---|
| `super-admin` | 13 halaman | 13/13 OK | 0 | 0 | 0px | 0px | 0px | – (akses penuh) | ✅ Lulus |
| `admin` | 16 halaman | 16/16 OK | 0 | 0 | 0px | 0px | 0px | `/admin/roles` & `GET /roles` → 403 | ✅ Lulus |
| `hr` | 14 halaman | 14/14 OK | 0 | 0 | 0px | 0px | 0px | `/admin/payroll` & `GET /payrolls/*` → 403 | ✅ Lulus |
| `finance` | 14 halaman | 14/14 OK | 0 | 0 | 0px | 0px | 0px | `/admin/cti/audit-user` & `GET /cti/audit-logs` → 403 | ✅ Lulus |
| `manager` | 13 halaman | 13/13 OK | 0 | 0 | 0px | 0px | 0px | `/admin/payroll` & `GET /payrolls/*` → 403 | ✅ Lulus |
| `security` | 7 halaman | 7/7 OK | 0 | 0 | 0px | 0px | 0px | `/admin/employees` & `GET /employees/*` → 403 | ✅ Lulus |
| `employee` | 9 halaman | 9/9 OK | 0 | 0 | 0px | 0px | 0px | `/admin/payroll` & `/admin/employees` → 403 | ✅ Lulus |

> Laporan detail per halaman tersimpan otomatis di `e2e/reports/summary.md` (git-ignored) setiap kali suite dijalankan.

---

## 2. Tabel Hasil Pengujian Alur Bisnis (14 Skenario)

| No | Skenario | Hasil yang Diharapkan | Hasil Aktual | Status |
|---:|---|---|---|---|
| 1 | Login berhasil, gagal, akun nonaktif ditolak, dan MFA | Login salah tetap di `/auth/login`, login benar masuk dashboard, status MFA enforced terbaca `200` | Login salah ditolak, login valid masuk `/admin/dashboard`, endpoint MFA status `200` | ✅ Lulus |
| 2 | HR: tambah karyawan lengkap (`NIK = NPWP`) → daftar → detail → Show sensitive → Export PDF | Karyawan tersimpan `201`, tampil di daftar/detail, data sensitif terbuka, PDF valid | `201 Created`, detail tampil, NIK asli terbuka, PDF valid (`%PDF-`) | ✅ Lulus |
| 3 | HR: tambah karyawan vendor → diblokir dari payroll & cuti | Karyawan vendor terbuat `201`, `my-payslips` `403`, `leave-requests` `403` | Vendor `201 Created`, `my-payslips` `403`, `leave-requests` `403` | ✅ Lulus |
| 4 | HR: ubah karyawan menjadi `resigned` → login ditolak | Update status ke `resigned` `200` dan login akun tersebut ditolak (`401`/`403`/`422`) | Update `200`, login ditolak (`403`) | ✅ Lulus |
| 5 | Employee: clock in/out → tampil di My Attendance & rekap HR | Clock in/out berhasil, My Attendance tampil, rekap HR `200` | Clock in/out sukses, My Attendance & rekap HR `200` | ✅ Lulus |
| 6 | Employee: ajukan cuti → HR approve → status & notifikasi | Leave `201`, HR approve `200` (`approved`), notifikasi `200` | Leave `approved` & notifikasi terverifikasi | ✅ Lulus |
| 7 | Finance: Payroll & Employee: My Payslips PDF | Payroll dashboard terbuka, `my-payslips` `200`, unduh PDF valid jika slip tersedia | Payroll & My Payslips `200` | ✅ Lulus |
| 8 | Kepala Toko: project event checklist → pindah task → `completed` read-only | Project `201`, task terbuat & berpindah `200`, setelah `completed` edit task `403` | Project `201`, task berpindah `200`, `completed` lock `403` | ✅ Lulus |
| 9 | HR: buat project di Head Office | HR dapat membuat project di Head Office (`201`) | Project HO berhasil dibuat (`201`) dan dibersihkan | ✅ Lulus |
| 10 | Security: monitored domain → brand scan → export Audit Log PDF | Domain `201`, scan terkirim (`202`), Audit Log PDF valid (`%PDF-`) | Domain `201`, scan `202`, Audit PDF `200` (`%PDF-`) | ✅ Lulus |
| 11 | HR & Finance: export Reports PDF & Excel di semua tab | Semua endpoint export PDF (`%PDF-`) dan XLSX (`PK`) mengembalikan `200` | 5/5 export (Overview, Attendance, Employees, Payroll) valid | ✅ Lulus |
| 12 | Super-admin: kelola role & assign permission | Role uji terbuat `201`, assign permission `200`, cleanup `200` | Role uji terbuat, permission ter-assign, dan terhapus bersih | ✅ Lulus |
| 13 | HR: tambah Department → nonaktifkan → hilang dari dropdown options | Department `201`, toggle inactive `200`, tidak muncul di `/options/departments` | Department nonaktif otomatis tidak muncul di options form | ✅ Lulus |
| 14 | HR: tambah Location store → 6 team default otomatis terbentuk | Store `201` dan 6 team default otomatis terbuat | Store uji terbuat dengan 6 team default | ✅ Lulus |

---

## 3. Cara Menjalankan Pengujian & Cleanup

1. Pastikan backend API berjalan di `http://localhost:8001` dan build frontend sudah terbaru (`npm run build`).
2. Salin template kredensial dan isi kredensial lokal (file ini di-ignore git):
   ```bash
   cp e2e/.env.e2e.example e2e/.env.e2e
   ```
3. Jalankan perintah yang diinginkan:
   ```bash
   # Jalankan semua test (14 alur bisnis + 7 role smoke crawler)
   npm run test:e2e

   # Jalankan hanya smoke crawler semua role
   npm run test:e2e:smoke

   # Buka laporan HTML interaktif
   npm run test:e2e:report
   ```
4. Bersihkan data uji berprefix `E2E-` di backend (tanpa menyentuh data development lain):
   ```bash
   php artisan e2e:cleanup
   ```

# Laporan Pengujian Black Box Otomatis (Playwright E2E) — HIP HRIS

- **Tanggal Run Terakhir**: 3 Desember 2026
- **Runner**: Playwright (`@playwright/test`, Chromium Desktop `1280x800`)
- **Target**: `http://localhost:3000` (Frontend) + `http://localhost:8001/api/v1` (Backend API)
- **Ringkasan Hasil**: **8/8 skenario LULUS** (durasi `23.0s`, 0 gagal)

---

## Tabel Hasil Pengujian Black Box

| No | Skenario | Langkah | Hasil yang Diharapkan | Hasil Aktual | Status |
|---|---|---|---|---|---|
| 1 | Login berhasil, login gagal, dan akun nonaktif ditolak | 1. Buka `/auth/login`, masukkan password salah → submit.<br>2. Masukkan kredensial `employee` valid → submit.<br>3. (Opsional) Uji kredensial akun nonaktif ke endpoint login. | Login gagal tetap di `/auth/login`; login valid redirect ke `/admin/dashboard`; akun nonaktif ditolak (`401`/`403`/`422`). | Login gagal bertahan di `/auth/login`; login valid berhasil masuk `/admin/dashboard` (`3.7s`). | **Lulus** |
| 2 | HR: tambah karyawan lengkap → muncul di daftar → lihat detail → export PDF | 1. Login sebagai `hr`, buat karyawan lengkap (NPWP = NIK 16 digit, pendidikan, emergency contact, rekening unik).<br>2. Buka `/admin/employees` dan cari nama karyawan.<br>3. Buka `/admin/employees/{id}`.<br>4. Panggil `/api/v1/employees/{id}/export-pdf` dan cek header `%PDF-`. | Karyawan terbuat (`201`), muncul di daftar & detail UI, dan file PDF valid (`%PDF-`) terunduh (`200`). | Semua langkah berhasil dan data dummy dibersihkan otomatis (`5.1s`). | **Lulus** |
| 3 | Employee: clock in/out → muncul di My Attendance | 1. Login sebagai `employee`.<br>2. Kirim `POST /attendances/check-in` dan `POST /attendances/check-out`.<br>3. Buka `/admin/attendance/my-attendances`. | Clock in/out tercatat dan halaman Attendance Overview tampil tanpa error. | Clock in/out tercatat dan halaman My Attendance tampil normal (`2.1s`). | **Lulus** |
| 4 | Employee: ajukan cuti → HR approve → status berubah | 1. Login sebagai `employee`, kirim `POST /leave-requests`.<br>2. Login sebagai `hr`, panggil `POST /leave-requests/approve/{id}`.<br>3. Buka `/admin/attendance/my-attendances` sebagai `employee`. | Pengajuan cuti terbuat (`201`), HR approve mengembalikan status `approved` (`200`), dan badge `Approved` tampil di halaman employee. | Pengajuan & approval berhasil, status berubah menjadi `approved` dan terlihat di UI (`2.0s`). | **Lulus** |
| 5 | Finance: akses Payroll → employee melihat My Payslips | 1. Login sebagai `finance`, buka `/admin/payroll`.<br>2. Login sebagai `employee`, verifikasi `GET /my-payslips` (`200`) dan buka `/admin/my-payslips`. | Finance melihat dashboard Payroll; employee dapat membuka halaman My Payslips tanpa error. | Dashboard Payroll dan halaman My Payslips tampil normal (`2.6s`). | **Lulus** |
| 6 | Kepala Toko: buat project event dengan checklist template | 1. Login sebagai `manager` (Kepala Toko), ambil `headed_store_id` & eligible members.<br>2. Kirim `POST /projects` (`type: event_exhibition`, `use_checklist_template: true`).<br>3. Buka `/admin/projects/{id}`. | Project terbuat (`201`) dengan PIC & task checklist template, lalu tampil di halaman detail project. | Project berhasil dibuat, tampil di detail UI, dan dibersihkan otomatis (`2.7s`). | **Lulus** |
| 7 | Security: tambah monitored domain → akses Brand Protection | 1. Autentikasi sebagai `security`.<br>2. Tambah domain uji via `POST /cti/monitored-domains`.<br>3. Buka `/admin/cti/brand-protection`. | Monitored domain terbuat (`200`/`201`), halaman Brand Protection tampil normal, lalu domain uji dihapus. | Monitored domain berhasil dibuat, UI Brand Protection tampil, dan cleanup sukses (`2.0s`). | **Lulus** |
| 8 | Hak akses: employee membuka URL `/admin/payroll` → ditolak | 1. Login sebagai `employee`.<br>2. Panggil `GET /payrolls/all/paginated`.<br>3. Akses langsung URL `/admin/payroll` di browser. | API mengembalikan `403 Forbidden` dan router frontend menolak serta me-redirect ke `/admin/dashboard`. | API `403` dan browser otomatis redirect ke `/admin/dashboard` (`1.5s`). | **Lulus** |

---

## Cara Menjalankan Pengujian

1. Pastikan backend API berjalan di `http://localhost:8001` dan build frontend sudah terbaru (`npm run build`).
2. Salin template kredensial dan isi password lokal Anda (file ini di-ignore git dan **jangan** pernah di-commit):
   ```bash
   cp e2e/.env.e2e.example e2e/.env.e2e
   ```
3. Jalankan seluruh suite Black Box E2E:
   ```bash
   npm run test:e2e
   ```
4. Buka laporan HTML interaktif (termasuk screenshot tiap langkah):
   ```bash
   npm run test:e2e:report
   ```

import { test, expect } from '@playwright/test';

test.describe('Autentikasi: Lupa Password & Reset Password', () => {
  test('Navigasi dari Login ke Lupa Password meneruskan email & memvalidasi format email', async ({
    page,
  }) => {
    await page.goto('/login');

    // Isi email di halaman login lalu klik "Lupa password?"
    await page.fill('input[id="email"]', 'pengguna@example.com');
    await page.click('a:has-text("Lupa password?")');

    await expect(page).toHaveURL(/\/forgot-password\?email=pengguna%40example\.com/);
    await expect(page.locator('input[id="email"]')).toHaveValue('pengguna@example.com');

    // Ubah ke format email tidak valid dan uji validasi
    await page.fill('input[id="email"]', 'format_salah');
    await page.locator('input[id="email"]').blur();
    await expect(page.locator('text=Format email tidak valid')).toBeVisible();
  });

  test('Alur lengkap: Kirim email pemulihan -> Verifikasi sesi recovery -> Simpan password baru', async ({
    page,
  }) => {
    let recoverPayload = null;
    let updatedUserPayload = null;

    // 1. Mock endpoint Supabase recover password
    await page.route('**/auth/v1/recover*', async (route) => {
      recoverPayload = JSON.parse(route.request().postData() || '{}');
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({}),
      });
    });

    // 2. Mock endpoint Supabase verify OTP (token_hash recovery)
    await page.route('**/auth/v1/verify*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          access_token: 'mock-recovery-access-token',
          token_type: 'bearer',
          expires_in: 3600,
          refresh_token: 'mock-recovery-refresh-token',
          user: {
            id: 'user-recovery-1',
            aud: 'authenticated',
            role: 'authenticated',
            email: 'reset@example.com',
          },
        }),
      });
    });

    // 3. Mock GET & PUT /auth/v1/user (cek sesi & updateUser password)
    await page.route('**/auth/v1/user*', async (route) => {
      if (route.request().method() === 'PUT') {
        updatedUserPayload = JSON.parse(route.request().postData() || '{}');
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            id: 'user-recovery-1',
            aud: 'authenticated',
            role: 'authenticated',
            email: 'reset@example.com',
          }),
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            id: 'user-recovery-1',
            aud: 'authenticated',
            role: 'authenticated',
            email: 'reset@example.com',
          }),
        });
      }
    });

    // 4. Mock logout setelah reset password selesai
    await page.route('**/auth/v1/logout*', async (route) => {
      await route.fulfill({
        status: 204,
        body: '',
      });
    });

    // Langkah A: Minta tautan reset di /forgot-password
    await page.goto('/forgot-password');
    await page.fill('input[id="email"]', 'reset@example.com');
    await page.click('button[type="submit"]');

    await expect(page.getByTestId('forgot-password-success')).toBeVisible();
    expect(recoverPayload).toMatchObject({ email: 'reset@example.com' });

    // Langkah B: Buka halaman /reset-password dengan token_hash recovery
    await page.goto('/reset-password?token_hash=mock-hash-123&type=recovery');
    await expect(page.locator('h1:has-text("Atur Password Baru")')).toBeVisible();

    // Uji validasi panjang minimal (< 8 karakter)
    await page.fill('input[id="password"]', 'pendek');
    await page.fill('input[id="confirmPassword"]', 'pendek');
    await page.click('button[type="submit"]');
    await expect(
      page.locator('text=Password baru minimal harus terdiri dari 8 karakter.')
    ).toBeVisible();

    // Uji validasi konfirmasi password tidak cocok
    await page.fill('input[id="password"]', 'PasswordBaru123!');
    await page.fill('input[id="confirmPassword"]', 'PasswordBeda123!');
    await expect(page.locator('text=Tidak cocok')).toBeVisible();

    // Submit password baru yang valid
    await page.fill('input[id="confirmPassword"]', 'PasswordBaru123!');
    await expect(page.locator('text=Cocok')).toBeVisible();
    await page.click('button[type="submit"]');

    expect(updatedUserPayload).toMatchObject({ password: 'PasswordBaru123!' });
    await expect(page.getByTestId('reset-password-success')).toBeVisible();

    // Harus diarahkan ke /login?reset=success dan menampilkan banner sukses
    await expect(page).toHaveURL(/\/login\?reset=success/, { timeout: 10000 });
    await expect(
      page.locator('text=Password berhasil diperbarui! Silakan masuk dengan password baru Anda.')
    ).toBeVisible();
  });

  test('Halaman /reset-password tanpa sesi menampilkan pesan tautan tidak valid/kedaluwarsa', async ({
    page,
  }) => {
    await page.goto('/reset-password');
    await expect(page.getByTestId('reset-password-invalid')).toBeVisible();
    await expect(page.locator('a:has-text("Minta Tautan Pemulihan Baru")')).toBeVisible();
  });
});

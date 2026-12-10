import { test, expect } from '@playwright/test';
import {
  calculateLifestyleMetrics,
  calculateWrappedData,
  calculateMediaDistribution,
  formatDurationMinutes,
} from '../src/utils/analytics.js';

test.describe('Unit Test: Lifestyle Analytics Utilities', () => {
  test('memisahkan durasi dan volume, menghitung streak, completion rate, dan insight dengan akurat', () => {
    const now = new Date('2026-12-10T20:00:00+07:00');
    const items = [
      { id: 'm1', title: 'Elden Ring', type: 'game', status: 'completed', rating: 5, genre: 'RPG', units_completed: 0 },
      { id: 'm2', title: 'Atomic Habits', type: 'book', status: 'playing', rating: 4, genre: 'Self-Help', units_completed: 50 },
      { id: 'm3', title: 'Old Show', type: 'tv', status: 'dropped', rating: 2, genre: 'Drama', units_completed: 3 },
      { id: 'm4', title: 'Backlog Movie', type: 'movie', status: 'backlog', rating: null, genre: 'Sci-Fi', units_completed: 0 },
    ];

    const sessionLogs = [
      // Hari ini: 45 menit timer + 10 halaman buku
      { id: 'l1', media_id: 'm1', units_added: 0, time_added_seconds: 2700, created_at: '2026-12-10T19:30:00+07:00' },
      { id: 'l2', media_id: 'm2', units_added: 10, time_added_seconds: 0, created_at: '2026-12-10T20:00:00+07:00' },
      // Kemarin: 30 menit
      { id: 'l3', media_id: 'm1', units_added: 0, time_added_seconds: 1800, created_at: '2026-12-09T21:00:00+07:00' },
      // 2 hari lalu: 20 menit
      { id: 'l4', media_id: 'm2', units_added: 5, time_added_seconds: 1200, created_at: '2026-12-08T20:15:00+07:00' },
    ];

    const metrics = calculateLifestyleMetrics(items, sessionLogs, {
      rangeDays: 7,
      dailyTargetUnits: 10,
      dailyQuotaMinutes: 120,
      now,
    });

    expect(metrics.dailyUnits).toBe(10);
    expect(metrics.dailyMinutes).toBe(45);
    expect(metrics.currentStreak).toBe(3);
    expect(metrics.activeDaysInPeriod).toBe(3);
    expect(metrics.completionRate).toBe(50); // 1 completed / (1 completed + 1 dropped)
    expect(metrics.averageRating).toBeCloseTo(3.67, 2); // (5 + 4 + 2) / 3, excludes null
    expect(metrics.literacyCount).toBe(1);
    expect(metrics.entertainmentCount).toBe(3);
    expect(metrics.literacyPercent).toBe(25);
    expect(metrics.entertainmentPercent).toBe(75);
    expect(metrics.peakTimeOfDay).toBe('Malam');
    expect(metrics.trendSeries).toHaveLength(7);
    expect(metrics.heatmapDays).toHaveLength(28);
    expect(metrics.insights.length).toBeGreaterThan(0);

    expect(formatDurationMinutes(0)).toBe('0m');
    expect(formatDurationMinutes(45)).toBe('45m');
    expect(formatDurationMinutes(125)).toBe('2j 5m');
  });

  test('menangani data kosong tanpa angka dummy atau genre palsu', () => {
    const metrics = calculateLifestyleMetrics([], [], { rangeDays: 7 });
    expect(metrics.dailyUnits).toBe(0);
    expect(metrics.dailyMinutes).toBe(0);
    expect(metrics.currentStreak).toBe(0);
    expect(metrics.completionRate).toBeNull();
    expect(metrics.averageRating).toBe(0);

    const wrapped = calculateWrappedData([]);
    expect(wrapped.topGenres).toEqual(['Belum ada data']);
    expect(wrapped.averageRating).toBe(0);

    expect(calculateMediaDistribution([])).toEqual([]);
  });
});

test.describe('E2E UI: Lifestyle Analytics Tab', () => {
  test.beforeEach(async ({ page }) => {
    await page.context().addCookies([
      { name: 'playwright-test', value: '1', domain: 'localhost', path: '/' },
    ]);

    await page.route('**/auth/v1/user', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'test-user',
          email: 'test@example.com',
          user_metadata: { full_name: 'Penguji Utama' },
        }),
      });
    });

    await page.route('**/rest/v1/media_items*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'item-1',
            title: 'Elden Ring',
            type: 'game',
            status: 'completed',
            rating: 5,
            units_completed: 0,
            time_invested: 4,
            genre: 'RPG',
          },
          {
            id: 'item-2',
            title: 'Atomic Habits',
            type: 'book',
            status: 'playing',
            rating: 4,
            units_completed: 20,
            time_invested: 1,
            genre: 'Self-Help',
          },
        ]),
      });
    });

    const todayIso = new Date().toISOString();
    await page.route('**/rest/v1/session_logs*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'log-1',
            media_id: 'item-1',
            units_added: 0,
            time_added_seconds: 1800,
            created_at: todayIso,
          },
          {
            id: 'log-2',
            media_id: 'item-2',
            units_added: 10,
            time_added_seconds: 0,
            created_at: todayIso,
          },
        ]),
      });
    });
  });

  test('menampilkan KPI cards, target yang bisa diedit, switcher 7/30 hari, dan ekspor Excel/PDF', async ({
    page,
  }) => {
    await page.goto('/dashboard/analytics');

    await expect(page.getByRole('heading', { name: 'Lifestyle Analytics' })).toBeVisible();
    await expect(page.locator('text=Streak Aktif')).toBeVisible();
    await expect(page.locator('text=Completion Rate')).toBeVisible();
    await expect(page.locator('text=Heatmap Konsistensi (28 Hari)')).toBeVisible();
    await expect(page.locator('text=Insight Lifestyle Otomatis')).toBeVisible();

    // Ubah rentang ke 30 Hari
    await page.getByRole('button', { name: '30 Hari' }).click();
    await expect(page.locator('text=Tren Aktivitas 30 Hari')).toBeVisible();

    // Ubah metrik ke Volume
    await page.getByRole('button', { name: 'Volume', exact: true }).click();

    // Edit Target Harian
    await page.getByRole('button', { name: 'Atur Target' }).click();
    await page.fill('#target-units-input', '25');
    await page.fill('#quota-minutes-input', '90');
    await page.getByRole('button', { name: 'Simpan Target' }).click();
    await expect(page.locator('text=/ 25 unit')).toBeVisible();
    await expect(page.locator('text=/ 1j 30m')).toBeVisible();

    // Uji Ekspor Excel & PDF
    const [excelDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Excel' }).click(),
    ]);
    expect(excelDownload.suggestedFilename()).toMatch(/^nowplaying-analytics-\d{4}-\d{2}-\d{2}\.xlsx$/);

    const [pdfDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'PDF' }).click(),
    ]);
    expect(pdfDownload.suggestedFilename()).toMatch(/^nowplaying-analytics-\d{4}-\d{2}-\d{2}\.pdf$/);
  });
});

import { test, expect } from '@playwright/test';
import {
  generateXlsxBytes,
  generatePdfBytes,
  sanitizeSpreadsheetText,
} from '../src/utils/exportData.js';

test.describe('Unit Test: Ekspor Excel (.xlsx) & PDF (.pdf)', () => {
  test('generateXlsxBytes menghasilkan arsip ZIP OOXML valid dan menetralkan formula injection', () => {
    expect(sanitizeSpreadsheetText('=SUM(A1:A5)')).toBe("'=SUM(A1:A5)");
    expect(sanitizeSpreadsheetText('+cmd|calc')).toBe("'+cmd|calc");
    expect(sanitizeSpreadsheetText('Iron Man')).toBe('Iron Man');

    const bytes = generateXlsxBytes([
      {
        name: 'Active Tracker',
        columns: [
          { key: 'no', label: 'No' },
          { key: 'title', label: 'Judul' },
        ],
        rows: [
          { no: 1, title: 'Iron Man' },
          { no: 2, title: '=HYPERLINK("http://evil")' },
        ],
      },
    ]);

    expect(bytes).toBeInstanceOf(Uint8Array);
    // ZIP Local File Header magic bytes: PK\x03\x04
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    expect(bytes[2]).toBe(0x03);
    expect(bytes[3]).toBe(0x04);

    const decoded = new TextDecoder('utf-8').decode(bytes);
    expect(decoded).toContain('xl/worksheets/sheet1.xml');
    expect(decoded).toContain('Iron Man');
    expect(decoded).toContain("&apos;=HYPERLINK(&quot;http://evil&quot;)");
  });

  test('generatePdfBytes menghasilkan dokumen PDF 1.4 valid dengan pagination otomatis', () => {
    const manyRows = Array.from({ length: 35 }, (_, i) => ({
      no: i + 1,
      title: `Film Marvel #${i + 1}`,
      status: i % 2 === 0 ? 'Selesai' : 'Backlog',
    }));

    const bytes = generatePdfBytes({
      title: 'Laporan Uji Multi-Halaman',
      subtitle: 'Pengujian pagination otomatis',
      summary: [{ label: 'Total', value: 35 }],
      columns: [
        { key: 'no', label: 'No', weight: 0.5 },
        { key: 'title', label: 'Judul', weight: 3 },
        { key: 'status', label: 'Status', weight: 1 },
      ],
      rows: manyRows,
    });

    expect(bytes).toBeInstanceOf(Uint8Array);
    const pdfText = new TextDecoder('latin1').decode(bytes);
    expect(pdfText.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfText).toContain('%%EOF');
    expect(pdfText).toContain('Halaman 1 / 2');
    expect(pdfText).toContain('Halaman 2 / 2');
    expect(pdfText).toContain('Film Marvel #35');
  });
});

test.describe('E2E UI: Ekspor Excel & PDF pada Tab Dashboard', () => {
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

    await page.route('**/rest/v1/session_logs*', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) });
    });

    await page.route('**/rest/v1/media_items*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'item-1',
            title: 'Iron Man',
            type: 'movie',
            status: 'playing',
            rating: 5,
            units_completed: 1,
            genre: 'Action',
          },
          {
            id: 'item-2',
            title: 'The Avengers',
            type: 'movie',
            status: 'completed',
            rating: 5,
            time_invested: 2.5,
            review_text: 'Sangat seru!',
          },
        ]),
      });
    });
  });

  test('Tombol Excel & PDF di Active Tracker dan History Journal memicu unduhan file asli', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    await expect(page.locator('text=Iron Man')).toBeVisible();

    const [excelDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Excel' }).click(),
    ]);
    expect(excelDownload.suggestedFilename()).toMatch(/^nowplaying-active-tracker-\d{4}-\d{2}-\d{2}\.xlsx$/);

    const [pdfDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'PDF' }).click(),
    ]);
    expect(pdfDownload.suggestedFilename()).toMatch(/^nowplaying-active-tracker-\d{4}-\d{2}-\d{2}\.pdf$/);

    // Cek juga di tab History Journal
    await page.click('a:has-text("History Journal")');
    await expect(page).toHaveURL(/\/dashboard\/history/, { timeout: 15000 });
    await expect(page.locator('text=The Avengers')).toBeVisible({ timeout: 10000 });

    const [historyPdf] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'PDF' }).click(),
    ]);
    expect(historyPdf.suggestedFilename()).toMatch(/^nowplaying-history-journal-\d{4}-\d{2}-\d{2}\.pdf$/);
  });
});

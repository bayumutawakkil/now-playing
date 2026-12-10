import { test, expect } from '@playwright/test';
import {
  matchCollection,
  calculateFranchiseProgress,
  assignGroupAndSortOrder,
  getTmdbPosterUrl,
} from '../src/utils/franchise.js';
import marvelConfig from '../src/data/franchises/marvel.config.js';

// ============================================================================
// 1. Unit Tests untuk Pure Functions di src/utils/franchise.js
// ============================================================================
test.describe('Unit Test: Logika Koleksi Franchise (src/utils/franchise.js)', () => {
  const sampleCatalog = [
    {
      id: 'entry-1',
      tmdb_id: 1726,
      media_type: 'movie',
      title: 'Iron Man',
      group_name: 'MCU Phase 1',
      sort_order: 1,
      release_date: '2008-04-30',
      poster_path: '/78lPtwv72eTNqFW9COBYI0dWDJa.jpg',
    },
    {
      id: 'entry-2',
      tmdb_id: 24428,
      media_type: 'movie',
      title: 'The Avengers',
      group_name: 'MCU Phase 1',
      sort_order: 2,
      release_date: '2012-04-25',
      poster_path: '/RYMX2wcKCBAr24UyPD7xwmjaTn.jpg',
    },
    {
      id: 'entry-3',
      tmdb_id: 1403,
      media_type: 'tv',
      title: "Marvel's Agents of S.H.I.E.L.D.",
      group_name: 'MCU Phase 2',
      sort_order: 3,
      release_date: '2013-09-24',
      poster_path: '/gHUCCMy1vvj58tzE3dZqeC9SXus.jpg',
    },
    {
      id: 'entry-4',
      tmdb_id: 85271,
      media_type: 'tv',
      title: 'WandaVision',
      group_name: 'MCU Phase 4',
      sort_order: 4,
      release_date: '2021-01-15',
      poster_path: '/glKDfE6btIRcVB5zrjspRIs4r52.jpg',
    },
  ];

  test('matchCollection mencocokkan berdasarkan media_type + external_id (anti tabrakan ID movie vs tv/game)', () => {
    const userItems = [
      // Cocok dengan Iron Man (movie:1726) -> completed
      { id: 'u1', type: 'movie', external_id: '1726', status: 'completed', title: 'Iron Man' },
      // ID angka 1403 sama dengan Agents of S.H.I.E.L.D., tetapi bertipe 'movie' -> TIDAK boleh cocok ke tv:1403!
      { id: 'u2', type: 'movie', external_id: '1403', status: 'completed', title: 'Film Lain ID 1403' },
      // ID angka 24428 tetapi bertipe 'game' -> TIDAK boleh cocok ke movie:24428!
      { id: 'u3', type: 'game', external_id: '24428', status: 'playing', title: 'Game ID 24428' },
      // Cocok dengan WandaVision (tv:85271) -> backlog (owned)
      { id: 'u4', type: 'tv', external_id: '85271', status: 'backlog', title: 'WandaVision' },
    ];

    const matched = matchCollection(sampleCatalog, userItems);
    expect(matched).toHaveLength(4);

    // movie:1726 -> completed
    expect(matched[0].isOwned).toBe(true);
    expect(matched[0].isCompleted).toBe(true);
    expect(matched[0].collectionStatus).toBe('completed');

    // movie:24428 -> tidak cocok dengan game:24428
    expect(matched[1].isOwned).toBe(false);
    expect(matched[1].collectionStatus).toBe('unowned');

    // tv:1403 -> tidak cocok dengan movie:1403
    expect(matched[2].isOwned).toBe(false);
    expect(matched[2].collectionStatus).toBe('unowned');

    // tv:85271 -> owned (backlog)
    expect(matched[3].isOwned).toBe(true);
    expect(matched[3].isCompleted).toBe(false);
    expect(matched[3].collectionStatus).toBe('owned');
  });

  test('calculateFranchiseProgress menghitung total dimiliki, selesai, dan rincian per grup', () => {
    const userItems = [
      { id: 'u1', type: 'movie', external_id: '1726', status: 'completed', title: 'Iron Man' },
      { id: 'u2', type: 'movie', external_id: '24428', status: 'playing', title: 'The Avengers' },
      { id: 'u3', type: 'tv', external_id: '85271', status: 'completed', title: 'WandaVision' },
    ];

    const progress = calculateFranchiseProgress(sampleCatalog, userItems, [
      'MCU Phase 1',
      'MCU Phase 2',
      'MCU Phase 4',
    ]);

    expect(progress.total).toBe(4);
    expect(progress.owned).toBe(3);
    expect(progress.completed).toBe(2);
    expect(progress.inProgress).toBe(1);
    expect(progress.unowned).toBe(1);
    expect(progress.ownedPercentage).toBe(75);
    expect(progress.completedPercentage).toBe(50);

    expect(progress.byGroup['MCU Phase 1']).toMatchObject({
      owned: 2,
      completed: 1,
      total: 2,
      ownedPercentage: 100,
      completedPercentage: 50,
    });
    expect(progress.byGroup['MCU Phase 2']).toMatchObject({
      owned: 0,
      completed: 0,
      total: 1,
    });
    expect(progress.byGroup['MCU Phase 4']).toMatchObject({
      owned: 1,
      completed: 1,
      total: 1,
    });
  });

  test('assignGroupAndSortOrder mengelompokkan entri ke MCU Phase 1-6 & Lainnya serta menjaga keamanan poster URL', () => {
    const raw = [
      { tmdb_id: 1003598, media_type: 'movie', title: 'Avengers: Secret Wars', release_date: '2027-12-15', poster_path: '/sw.jpg' },
      { tmdb_id: 1731190, media_type: 'movie', title: 'Nova', release_date: null, poster_path: null },
      { tmdb_id: 1726, media_type: 'movie', title: 'Iron Man', release_date: '2008-04-30', poster_path: '/im.jpg' },
      { tmdb_id: 617126, media_type: 'movie', title: 'The Fantastic 4: First Steps', release_date: '2025-07-23', poster_path: '/f4.jpg' },
    ];

    const ordered = assignGroupAndSortOrder(raw, marvelConfig);
    expect(ordered.map((e) => ({ title: e.title, group: e.group_name, order: e.sort_order }))).toEqual([
      { title: 'Iron Man', group: 'MCU Phase 1', order: 1 },
      { title: 'The Fantastic 4: First Steps', group: 'MCU Phase 6', order: 2 },
      { title: 'Avengers: Secret Wars', group: 'MCU Phase 6', order: 3 },
      { title: 'Nova', group: 'Lainnya', order: 4 },
    ]);

    expect(getTmdbPosterUrl('/im.jpg', 'Iron Man')).toBe('https://image.tmdb.org/t/p/w500/im.jpg');
    expect(getTmdbPosterUrl('javascript:alert(1)', 'Iron Man')).toContain('https://placehold.co/');
  });
});

// ============================================================================
// 2. End-to-End UI Tests untuk /dashboard/franchise/[slug]
// ============================================================================
test.describe('E2E UI: Halaman Franchise Tracker (/dashboard/franchise/marvel)', () => {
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
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([]),
      });
    });

    await page.addInitScript(() => {
      window.localStorage.setItem(
        'sb-prqzszcegfulthkebtmd-auth-token',
        JSON.stringify({
          access_token: 'fake',
          user: { id: 'test-user', email: 'test@example.com' },
        })
      );
    });
  });

  test('Menampilkan progress bar, 3 status kartu, serta menambah item baru sebagai backlog', async ({ page }) => {
    const mediaItemsStore = [
      {
        id: '11111111-1111-4111-8111-111111111111',
        user_id: 'test-user',
        external_id: '1726',
        title: 'Iron Man',
        type: 'movie',
        status: 'completed',
        rating: 5,
        cover_url: 'https://image.tmdb.org/t/p/w500/78lPtwv72eTNqFW9COBYI0dWDJa.jpg',
      },
      {
        id: '22222222-2222-4222-8222-222222222222',
        user_id: 'test-user',
        external_id: '85271',
        title: 'WandaVision',
        type: 'tv',
        status: 'playing',
        rating: 5,
        cover_url: 'https://image.tmdb.org/t/p/w500/glKDfE6btIRcVB5zrjspRIs4r52.jpg',
      },
    ];

    let lastInsertedPayload = null;

    await page.route('**/rest/v1/media_items*', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(mediaItemsStore),
        });
      } else if (route.request().method() === 'POST') {
        const body = JSON.parse(route.request().postData() || '[]');
        const row = Array.isArray(body) ? body[0] : body;
        lastInsertedPayload = row;
        mediaItemsStore.unshift({
          id: '33333333-3333-4333-8333-333333333333',
          ...row,
        });
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify([row]) });
      } else {
        await route.continue();
      }
    });

    await page.route('**/rest/v1/franchises*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          { id: 'fran-marvel-1', slug: 'marvel', name: 'Marvel', tmdb_company_id: 420 },
        ]),
      });
    });

    await page.route('**/rest/v1/franchise_entries*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'fe-1',
            franchise_id: 'fran-marvel-1',
            tmdb_id: 1726,
            media_type: 'movie',
            title: 'Iron Man',
            group_name: 'MCU Phase 1',
            sort_order: 1,
            release_date: '2008-04-30',
            poster_path: '/78lPtwv72eTNqFW9COBYI0dWDJa.jpg',
          },
          {
            id: 'fe-2',
            franchise_id: 'fran-marvel-1',
            tmdb_id: 24428,
            media_type: 'movie',
            title: 'The Avengers',
            group_name: 'MCU Phase 1',
            sort_order: 2,
            release_date: '2012-04-25',
            poster_path: '/RYMX2wcKCBAr24UyPD7xwmjaTn.jpg',
          },
          {
            id: 'fe-3',
            franchise_id: 'fran-marvel-1',
            tmdb_id: 85271,
            media_type: 'tv',
            title: 'WandaVision',
            group_name: 'MCU Phase 4',
            sort_order: 3,
            release_date: '2021-01-15',
            poster_path: '/glKDfE6btIRcVB5zrjspRIs4r52.jpg',
          },
        ]),
      });
    });

    // Navigasi dari dashboard melalui tab "Franchise"
    await page.goto('/dashboard');
    await page.click('a:has-text("Franchise")');
    await expect(page).toHaveURL(/\/dashboard\/franchise\/marvel$/);

    // Verifikasi progres awal: dimiliki 2 / 3, selesai 1 / 3
    await expect(page.getByTestId('overall-owned-progress')).toContainText('2 / 3');
    await expect(page.getByTestId('overall-completed-progress')).toContainText('1 / 3');

    // Verifikasi ketiga status kartu
    await expect(page.getByTestId('franchise-card-movie-1726')).toHaveAttribute(
      'data-collection-status',
      'completed'
    );
    await expect(page.getByTestId('franchise-card-tv-85271')).toHaveAttribute(
      'data-collection-status',
      'owned'
    );
    const unownedCard = page.getByTestId('franchise-card-movie-24428');
    await expect(unownedCard).toHaveAttribute('data-collection-status', 'unowned');

    // Pastikan kedua tombol konsisten ("Lacak" & "Selesai") tersedia pada kartu
    await expect(unownedCard.getByRole('button', { name: 'Lacak' })).toBeVisible();
    await expect(unownedCard.getByRole('button', { name: 'Selesai' })).toBeVisible();

    // Klik tombol "Lacak" pada The Avengers
    await unownedCard.getByRole('button', { name: 'Lacak' }).click();

    // Pastikan payload insert sesuai spesifikasi: status backlog, external_id = tmdb_id, type = movie, cover_url w500
    expect(lastInsertedPayload).toMatchObject({
      external_id: '24428',
      title: 'The Avengers',
      type: 'movie',
      status: 'backlog',
      cover_url: 'https://image.tmdb.org/t/p/w500/RYMX2wcKCBAr24UyPD7xwmjaTn.jpg',
    });

    // Pastikan toast muncul dan progres langsung naik menjadi 3 / 3 dimiliki
    await expect(
      page.locator('text="The Avengers" berhasil ditambahkan ke rak pelacakan Anda!')
    ).toBeVisible();
    await expect(page.getByTestId('overall-owned-progress')).toContainText('3 / 3');
    await expect(unownedCard).toHaveAttribute('data-collection-status', 'owned');
  });

  test('Menampilkan pesan petunjuk sinkronisasi apabila katalog franchise masih kosong', async ({ page }) => {
    await page.route('**/rest/v1/media_items*', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) });
    });
    await page.route('**/rest/v1/franchises*', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) });
    });

    await page.goto('/dashboard/franchise/marvel');
    await expect(page.getByTestId('franchise-empty-state')).toBeVisible();
    await expect(page.locator('text=node scripts/sync-franchises.mjs marvel')).toBeVisible();
  });
});

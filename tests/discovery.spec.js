import { test, expect } from '@playwright/test';
import {
  findExistingMediaItem,
  filterAndSortRecommendations,
  pickSurpriseMedia,
} from '../src/utils/discovery.js';

test.describe('Unit Test: Discovery Utilities', () => {
  const ownedItems = [
    { id: 'u1', external_id: '101', title: 'Iron Man', type: 'movie', status: 'completed', rating: 5 },
    { id: 'u2', external_id: null, title: 'Dune', type: 'book', status: 'playing', rating: 4 },
    { id: 'u3', external_id: '303', title: 'Low Rated', type: 'game', status: 'dropped', rating: 2 },
  ];

  const recs = [
    { id: '101', external_id: '101', title: 'Iron Man', type: 'movie', rating: '4.5', year: '2008' },
    { id: '102', external_id: '102', title: 'Thor', type: 'movie', rating: '3.8', year: '2011' },
    { id: '103', external_id: '103', title: 'Guardians', type: 'movie', rating: '4.8', year: '2014' },
  ];

  test('findExistingMediaItem mencocokkan berdasarkan external_id maupun judul fallback', () => {
    expect(findExistingMediaItem(recs[0], ownedItems)?.id).toBe('u1');
    expect(findExistingMediaItem(recs[1], ownedItems)).toBeNull();
    expect(
      findExistingMediaItem({ id: 'x', title: 'dune', type: 'book' }, ownedItems)?.id
    ).toBe('u2');
  });

  test('filterAndSortRecommendations menyembunyikan item dimiliki dan mengurutkan rating/tahun', () => {
    const hidden = filterAndSortRecommendations(recs, ownedItems, { hideOwned: true });
    expect(hidden.map((r) => r.title)).toEqual(['Thor', 'Guardians']);

    const byRating = filterAndSortRecommendations(recs, ownedItems, { sortBy: 'rating' });
    expect(byRating.map((r) => r.title)).toEqual(['Guardians', 'Iron Man', 'Thor']);

    const byYear = filterAndSortRecommendations(recs, ownedItems, { sortBy: 'year' });
    expect(byYear.map((r) => r.title)).toEqual(['Guardians', 'Thor', 'Iron Man']);
  });

  test('pickSurpriseMedia memprioritaskan koleksi favorit (rating >= 4) dan menghindari item aktif', () => {
    const picked = pickSurpriseMedia(ownedItems, 'u1', () => 0);
    expect(picked.id).toBe('u2');
  });
});

test.describe('E2E UI: Discovery Tab (Mode, Filter, Preview & Backlog)', () => {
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
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([
            {
              id: 'item-1',
              external_id: '1726',
              title: 'Iron Man',
              type: 'movie',
              status: 'playing',
              rating: 5,
              genre: 'Action',
            },
            {
              id: 'item-2',
              external_id: '24428',
              title: 'The Avengers',
              type: 'movie',
              status: 'completed',
              rating: 5,
              genre: 'Sci-Fi',
            },
          ]),
        });
      } else {
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({}) });
      }
    });
  });

  test('menampilkan mode switcher, kontrol filter/sort, dropdown koleksi, dan mode Trending', async ({
    page,
  }) => {
    await page.goto('/dashboard/discovery');

    await expect(page.getByRole('heading', { name: 'Discovery' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Mirip Koleksimu' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Trending & Populer' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sembunyikan yang Dimiliki' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Acak Favorit' })).toBeVisible();

    // Dropdown koleksi tetap menampilkan judul & badge [Active]
    const dropdownBtn = page.locator('button', { hasText: 'Iron Man' }).first();
    await expect(dropdownBtn).toBeVisible();
    await expect(page.locator('span:has-text("[Active]")').first()).toBeVisible();

    // Toggle filter Sembunyikan yang Dimiliki
    const hideOwnedBtn = page.getByRole('button', { name: 'Sembunyikan yang Dimiliki' });
    await hideOwnedBtn.click();
    await expect(hideOwnedBtn).toHaveAttribute('aria-pressed', 'true');

    // Ganti ke Mode Trending & Populer
    await page.getByRole('button', { name: 'Trending & Populer' }).click();
    await expect(page.getByRole('button', { name: 'Film' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Anime' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Game' })).toBeVisible();
  });
});

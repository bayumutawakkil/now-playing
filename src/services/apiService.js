'use server';
// --- SERVER ACTIONS ---

// Mendapatkan API Keys dari environment variables server
const TMDB_BEARER = process.env.TMDB_ACCESS_TOKEN_KEY || process.env.VITE_TMDB_API_KEY || process.env.NEXT_PUBLIC_TMDB_API_KEY;
const RAWG_KEY = process.env.RAWG_API || process.env.VITE_RAWG_API_KEY || process.env.NEXT_PUBLIC_RAWG_API_KEY;
const GOOGLE_BOOK_KEY = process.env.GOOGLE_BOOK_API;

// Pemetaan ID genre TMDB standar (Movie & TV)
const TMDB_GENRE_MAP = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
  10759: 'Action & Adventure',
  10762: 'Kids',
  10765: 'Sci-Fi & Fantasy',
};

/**
 * 1. TMDB (Film & TV Show)
 * Header Authorization: Bearer <key>
 * Endpoint: https://api.themoviedb.org/3/search/multi
 * 
 * @param {string} query - Kata kunci pencarian judul film atau TV
 * @returns {Promise<Array<Object>>} Daftar hasil pencarian berformat standar aplikasi
 */
export async function searchMovieOrTV(query) {
  if (!query) return [];
  try {
    const url = `https://api.themoviedb.org/3/search/multi?query=${encodeURIComponent(query)}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        accept: 'application/json',
        Authorization: `Bearer ${TMDB_BEARER}`,
      },
    });

    if (!response.ok) {
      throw new Error(`TMDB API error: ${response.status}`);
    }

    const data = await response.json();
    const results = data.results || [];

    // Filter hanya film (movie) dan acara TV (tv)
    return results
      .filter((item) => item.media_type === 'movie' || item.media_type === 'tv')
      .slice(0, 5)
      .map((item) => {
        const isMovie = item.media_type === 'movie';
        const title = isMovie ? item.title : item.name;
        const coverUrl = item.poster_path 
          ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
          : `https://placehold.co/500x750?text=${encodeURIComponent(title || 'No Cover')}`;

        const firstGenreId = Array.isArray(item.genre_ids) ? item.genre_ids[0] : null;
        const genre = firstGenreId ? (TMDB_GENRE_MAP[firstGenreId] || null) : null;

        return {
          id: String(item.id),
          external_id: String(item.id),
          title: title || 'Tanpa Judul',
          type: isMovie ? 'movie' : 'tv',
          coverUrl,
          authorOrStudio: isMovie ? 'TMDB Movie' : 'TMDB TV',
          totalLength: null, // Episode/durasi detail perlu request terpisah, default null
          progressType: isMovie ? 'percentage' : 'episodes',
          description: item.overview || 'Tidak ada deskripsi.',
          genre,
        };
      });
  } catch (error) {
    console.error('[Server Action Error] searchMovieOrTV:', error.message);
    return [];
  }
}

/**
 * 2. Anilist (Anime)
 * Menggunakan Anilist GraphQL API (sebagai pengganti Jikan API yang tidak stabil)
 * Endpoint: https://graphql.anilist.co
 * 
 * @param {string} query - Judul anime yang dicari
 * @returns {Promise<Array<Object>>} Daftar anime hasil pencarian
 */
export async function searchAnime(query) {
  if (!query) return [];
  try {
    const url = 'https://graphql.anilist.co';
    const graphqlQuery = `
      query ($query: String) {
        Page(page: 1, perPage: 5) {
          media(search: $query, type: ANIME, sort: SEARCH_MATCH) {
            id
            title {
              english
              romaji
            }
            coverImage {
              large
            }
            studios(isMain: true) {
              nodes {
                name
              }
            }
            episodes
            genres
            description
            averageScore
            seasonYear
          }
        }
      }
    `;

    const variables = { query };

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        query: graphqlQuery,
        variables: variables
      })
    });

    if (!response.ok) {
      throw new Error(`Anilist API error: ${response.status}`);
    }

    const json = await response.json();
    if (!json.data || !json.data.Page || !json.data.Page.media) return [];

    return json.data.Page.media.map((item) => {
      const title = item.title.english || item.title.romaji || "Judul Tidak Diketahui";
      const coverUrl = item.coverImage?.large || `https://placehold.co/400x600?text=${encodeURIComponent(title)}`;
      const studio = item.studios?.nodes?.[0]?.name || "Unknown Studio";

      return {
        id: item.id.toString(),
        external_id: item.id.toString(),
        title,
        type: 'anime',
        coverUrl,
        authorOrStudio: studio,
        totalLength: item.episodes || null,
        progressType: 'episodes',
        description: item.description?.replace(/<[^>]*>?/gm, '') || 'Tidak ada deskripsi.',
        genre: Array.isArray(item.genres) && item.genres.length > 0 ? item.genres[0] : null,
        score: item.averageScore ? (item.averageScore / 10).toFixed(1) : null,
        year: item.seasonYear || null
      };
    });
  } catch (error) {
    console.error('[Server Action Error] searchAnime:', error.message);
    return [];
  }
}

/**
 * 3. RAWG (Video Games)
 * Query Param key=<key>
 * Endpoint: https://api.rawg.io/api/games
 * 
 * @param {string} query - Judul video game yang dicari
 * @returns {Promise<Array<Object>>} Daftar game hasil pencarian
 */
export async function searchGame(query) {
  if (!query) return [];
  try {
    const url = `https://api.rawg.io/api/games?key=${RAWG_KEY}&search=${encodeURIComponent(query)}&page_size=5`;
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`RAWG API error: ${response.status}`);
    }

    const data = await response.json();
    const results = data.results || [];

    return results.map((item) => {
      const coverUrl = item.background_image || `https://placehold.co/600x400?text=${encodeURIComponent(item.name || 'No Image')}`;
      
      return {
        id: String(item.id),
        external_id: String(item.id),
        title: item.name || 'Tanpa Judul',
        type: 'game',
        coverUrl,
        authorOrStudio: 'RAWG Database',
        totalLength: null,
        progressType: 'percentage',
        description: 'Detail game dapat dilihat lebih lanjut.',
        genre: Array.isArray(item.genres) && item.genres.length > 0 ? item.genres[0].name : null,
        score: item.rating ? item.rating.toFixed(1) : null,
        year: item.released ? item.released.substring(0,4) : null
      };
    });
  } catch (error) {
    console.error('[Server Action Error] searchGame:', error.message);
    return [];
  }
}

/**
 * 4. Google Books (Buku)
 * Query Param q=<query>&key=<key>
 * Endpoint: https://www.googleapis.com/books/v1/volumes
 * 
 * @param {string} query - Judul atau ISBN buku yang dicari
 * @returns {Promise<Array<Object>>} Daftar buku hasil pencarian
 */
export async function searchBooks(query) {
  if (!query) return [];
  try {
    const keyParam = GOOGLE_BOOK_KEY ? `&key=${GOOGLE_BOOK_KEY}` : '';
    const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&printType=books&maxResults=5${keyParam}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'NowPlayingMediaTracker/1.0.0 (Contact: baramutawakkil1701@gmail.com)',
      },
    });

    if (!response.ok) {
      throw new Error(`Google Books API error: ${response.status}`);
    }

    const json = await response.json();
    if (!json.items || !Array.isArray(json.items)) return [];

    return json.items.map((item) => {
      const info = item.volumeInfo || {};
      const title = info.title || "Judul Tidak Diketahui";
      let coverUrl = info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail || "";
      if (coverUrl) {
        coverUrl = coverUrl.replace("http://", "https://");
      } else {
        coverUrl = `https://placehold.co/400x600?text=${encodeURIComponent(title)}`;
      }

      return {
        id: item.id,
        external_id: item.id,
        title: info.title || 'Tanpa Judul',
        type: 'book',
        coverUrl,
        authorOrStudio: info.authors ? info.authors.join(', ') : 'Penulis Tidak Diketahui',
        totalLength: info.pageCount || null,
        progressType: 'pages',
        description: info.description || 'Tidak ada deskripsi.',
        genre: Array.isArray(info.categories) && info.categories.length > 0 ? info.categories[0] : null,
        year: info.publishedDate ? info.publishedDate.substring(0,4) : null
      };
    });
  } catch (error) {
    console.error('[Server Action Error] searchBooks:', error.message);
    return [];
  }
}

// Alias untuk kompatibilitas ke belakang
export async function searchBook(query) {
  return searchBooks(query);
}

/**
 * 5. MangaDex (Komik/Manga/Manhwa)
 * Endpoint: https://api.mangadex.org/manga
 * 
 * @param {string} query - Judul komik yang dicari
 * @returns {Promise<Array<Object>>} Daftar komik hasil pencarian
 */
export async function searchComics(query) {
  if (!query) return [];
  try {
    const url = `https://api.mangadex.org/manga?title=${encodeURIComponent(query)}&limit=5&includes[]=cover_art&includes[]=author`;
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`MangaDex API error: ${response.status}`);
    }

    const json = await response.json();
    const data = json.data || [];

    return data.map((item) => {
      const attributes = item.attributes;
      const title = attributes.title?.en || Object.values(attributes.title)[0] || "Judul Tidak Diketahui";
      const coverRel = item.relationships.find(rel => rel.type === 'cover_art');
      const filename = coverRel?.attributes?.fileName;
      const coverUrl = filename ? `https://uploads.mangadex.org/covers/${item.id}/${filename}` : `https://placehold.co/400x600?text=${encodeURIComponent(title)}`;
      const desc = attributes.description?.en || 'Tidak ada deskripsi.';
      const genreTag = Array.isArray(attributes.tags)
        ? attributes.tags.find((t) => t.attributes?.group === 'genre')
        : null;
      const genre = genreTag?.attributes?.name?.en || null;

      return {
        id: item.id,
        external_id: item.id,
        title,
        type: 'comic',
        coverUrl,
        authorOrStudio: 'MangaDex', // Author detail requires separate relationship fetching
        totalLength: null, // MangaDex rarely provides total chapters for ongoing
        progressType: 'chapters',
        description: desc,
        genre,
        year: attributes.year || null
      };
    });
  } catch (error) {
    console.error('[Server Action Error] searchComics:', error.message);
    return [];
  }
}

/**
 * 6. Recommendations API
 * Mendapatkan rekomendasi berdasarkan tipe, external_id/ID, judul, dan genre (dengan fallback otomatis)
 */
export async function getRecommendations(type, id, title, options = {}) {
  if (!title && !id) return [];

  const limit = Math.max(1, Math.min(20, Number(options.limit) || 12));
  const seedGenre = typeof options.genre === 'string' ? options.genre.trim() : '';

  try {
    let apiId = id ? String(id).trim() : '';

    // Jika ID adalah UUID dari database (bukan ID asli dari API) atau tipe comic (MangaDex UUID -> AniList Int)
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(apiId);
    const needsLookup = (!apiId || isUuid || (type === 'comic' && !/^\d+$/.test(apiId))) && Boolean(title);

    if (needsLookup) {
      if (type === 'movie' || type === 'tv') {
        const results = await searchMovieOrTV(title);
        const matched = results.find((r) => r.type === type) || results[0];
        if (matched) apiId = matched.id;
      } else if (type === 'game') {
        const results = await searchGame(title);
        if (results.length > 0) apiId = results[0].id;
      } else if (type === 'anime') {
        const results = await searchAnime(title);
        if (results.length > 0) apiId = results[0].id;
      } else if (type === 'comic') {
        const graphqlQuery = `
          query ($query: String) {
            Page(page: 1, perPage: 1) {
              media(search: $query, type: MANGA, sort: SEARCH_MATCH) {
                id
              }
            }
          }
        `;
        const res = await fetch('https://graphql.anilist.co', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ query: graphqlQuery, variables: { query: title } }),
        });
        if (res.ok) {
          const json = await res.json();
          if (json.data?.Page?.media?.[0]?.id) {
            apiId = String(json.data.Page.media[0].id);
          }
        }
      }
    }

    if (type === 'movie' || type === 'tv') {
      if (!apiId) return [];
      const headers = {
        accept: 'application/json',
        Authorization: `Bearer ${TMDB_BEARER}`,
      };

      const fetchTmdbList = async (endpoint) => {
        const res = await fetch(`https://api.themoviedb.org/3/${type}/${apiId}/${endpoint}`, {
          method: 'GET',
          headers,
        });
        if (!res.ok) return [];
        const json = await res.json();
        return Array.isArray(json.results) ? json.results : [];
      };

      let results = await fetchTmdbList('recommendations');
      if (results.length === 0) {
        results = await fetchTmdbList('similar');
      }

      return results.slice(0, limit).map((item) => {
        const firstGenreId = Array.isArray(item.genre_ids) ? item.genre_ids[0] : null;
        const releaseStr = item.release_date || item.first_air_date || '';
        return {
          id: String(item.id),
          external_id: String(item.id),
          title: item.title || item.name || 'Tanpa Judul',
          type,
          coverUrl: item.poster_path
            ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
            : `https://placehold.co/500x750?text=No+Cover`,
          authorOrStudio: type === 'movie' ? 'TMDB Movie' : 'TMDB TV',
          progressType: type === 'movie' ? 'percentage' : 'episodes',
          description: item.overview || 'Belum ada sinopsis untuk judul ini.',
          genre: firstGenreId ? TMDB_GENRE_MAP[firstGenreId] || null : null,
          year: releaseStr ? releaseStr.substring(0, 4) : null,
          rating: item.vote_average ? (item.vote_average / 2).toFixed(1) : null,
        };
      });
    } else if (type === 'game') {
      if (!apiId && !seedGenre) return [];
      let results = [];

      // 1. Coba endpoint /suggested terlebih dahulu
      if (apiId) {
        const suggestedRes = await fetch(
          `https://api.rawg.io/api/games/${apiId}/suggested?key=${RAWG_KEY}&page_size=${limit}`
        );
        if (suggestedRes.ok) {
          const suggestedData = await suggestedRes.json();
          results = Array.isArray(suggestedData.results) ? suggestedData.results : [];
        }
      }

      // 2. Fallback RAWG: ambil genre dari detail game / seedGenre lalu cari game ber-rating tinggi di genre tersebut
      if (results.length === 0) {
        let genreSlug = seedGenre ? seedGenre.toLowerCase().replace(/[^a-z0-9]+/g, '-') : '';
        if (!genreSlug && apiId) {
          const detailRes = await fetch(`https://api.rawg.io/api/games/${apiId}?key=${RAWG_KEY}`);
          if (detailRes.ok) {
            const detail = await detailRes.json();
            genreSlug = detail.genres?.[0]?.slug || '';
          }
        }

        const genreParam = genreSlug ? `&genres=${encodeURIComponent(genreSlug)}` : '';
        const fallbackRes = await fetch(
          `https://api.rawg.io/api/games?key=${RAWG_KEY}${genreParam}&ordering=-rating&page_size=${limit + 2}`
        );
        if (fallbackRes.ok) {
          const fallbackData = await fallbackRes.json();
          results = (fallbackData.results || []).filter(
            (g) =>
              String(g.id) !== String(apiId) &&
              g.name?.toLowerCase() !== (title || '').toLowerCase()
          );
        }
      }

      return results.slice(0, limit).map((item) => ({
        id: String(item.id),
        external_id: String(item.id),
        title: item.name || 'Tanpa Judul',
        type: 'game',
        coverUrl: item.background_image || `https://placehold.co/600x400?text=No+Image`,
        authorOrStudio: item.genres?.[0]?.name || 'RAWG Games',
        progressType: 'percentage',
        description: item.genres?.length
          ? `Game bergenre ${item.genres.map((g) => g.name).join(', ')}.`
          : 'Rekomendasi game pilihan dari katalog RAWG.',
        genre: item.genres?.[0]?.name || seedGenre || null,
        year: item.released ? item.released.substring(0, 4) : null,
        rating: item.rating ? Number(item.rating).toFixed(1) : null,
      }));
    } else if (type === 'anime' || type === 'comic') {
      if (!apiId || Number.isNaN(parseInt(apiId, 10))) return [];
      const anilistType = type === 'anime' ? 'ANIME' : 'MANGA';
      const graphqlQuery = `
        query ($id: Int, $perPage: Int) {
          Media(id: $id, type: ${anilistType}) {
            recommendations(sort: RATING_DESC, perPage: $perPage) {
              nodes {
                mediaRecommendation {
                  id
                  title {
                    english
                    romaji
                  }
                  coverImage {
                    large
                  }
                  description(asHtml: false)
                  genres
                  seasonYear
                  startDate {
                    year
                  }
                  averageScore
                  studios(isMain: true) {
                    nodes {
                      name
                    }
                  }
                }
              }
            }
          }
        }
      `;
      const response = await fetch('https://graphql.anilist.co', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          query: graphqlQuery,
          variables: { id: parseInt(apiId, 10), perPage: limit },
        }),
      });
      if (!response.ok) return [];
      const json = await response.json();
      const nodes = json.data?.Media?.recommendations?.nodes || [];
      return nodes
        .filter((n) => n.mediaRecommendation)
        .slice(0, limit)
        .map((n) => {
          const item = n.mediaRecommendation;
          const recTitle = item.title.english || item.title.romaji || 'Tanpa Judul';
          const cleanDesc = item.description
            ? item.description.replace(/<[^>]*>?/gm, '').trim()
            : 'Belum ada sinopsis untuk judul ini.';
          return {
            id: item.id.toString(),
            external_id: item.id.toString(),
            title: recTitle,
            type,
            coverUrl: item.coverImage?.large || `https://placehold.co/400x600?text=No+Cover`,
            authorOrStudio: item.studios?.nodes?.[0]?.name || (type === 'anime' ? 'AniList Anime' : 'AniList Manga'),
            progressType: type === 'anime' ? 'episodes' : 'chapters',
            description: cleanDesc,
            genre: Array.isArray(item.genres) && item.genres.length > 0 ? item.genres[0] : null,
            year: item.seasonYear || item.startDate?.year ? String(item.seasonYear || item.startDate.year) : null,
            rating: item.averageScore ? (item.averageScore / 20).toFixed(1) : null,
          };
        });
    } else if (type === 'book') {
      const normalizedSeedTitle = (title || '').trim().toLowerCase();
      const queryTerm = seedGenre
        ? `subject:${seedGenre}`
        : title
          ? title.split(' ').slice(0, 3).join(' ')
          : 'subject:fiction';
      const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(queryTerm)}&printType=books&orderBy=relevance&maxResults=${Math.min(20, limit + 4)}${GOOGLE_BOOK_KEY ? `&key=${GOOGLE_BOOK_KEY}` : ''}`;
      const response = await fetch(url);
      if (!response.ok) return [];
      const json = await response.json();
      return (json.items || [])
        .filter((item) => {
          const itemTitle = (item.volumeInfo?.title || '').trim().toLowerCase();
          return item.id !== apiId && itemTitle !== normalizedSeedTitle;
        })
        .slice(0, limit)
        .map((item) => {
          const info = item.volumeInfo || {};
          let coverUrl = info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail || '';
          if (coverUrl) coverUrl = coverUrl.replace('http://', 'https://');
          else coverUrl = `https://placehold.co/400x600?text=No+Cover`;
          return {
            id: item.id,
            external_id: item.id,
            title: info.title || 'Tanpa Judul',
            type: 'book',
            coverUrl,
            authorOrStudio: info.authors?.[0] || 'Penulis Tidak Diketahui',
            progressType: 'pages',
            description: info.description || 'Belum ada sinopsis untuk buku ini.',
            genre: Array.isArray(info.categories) && info.categories.length > 0 ? info.categories[0] : seedGenre || null,
            year: info.publishedDate ? info.publishedDate.substring(0, 4) : null,
            rating: info.averageRating ? Number(info.averageRating).toFixed(1) : null,
          };
        });
    }

    return [];
  } catch (error) {
    console.error('Error fetching recommendations:', error);
    throw new Error('Gagal memuat rekomendasi dari layanan eksternal.', { cause: error });
  }
}

/**
 * 7. Trending & Populer API (untuk mode eksplorasi lintas kategori / cold start)
 * @param {'movie'|'tv'|'anime'|'game'|'book'} mediaType
 * @param {number} [limit=12]
 */
export async function getTrendingMedia(mediaType = 'movie', limit = 12) {
  const safeLimit = Math.max(1, Math.min(20, Number(limit) || 12));

  try {
    if (mediaType === 'movie' || mediaType === 'tv') {
      const response = await fetch(
        `https://api.themoviedb.org/3/trending/${mediaType}/week`,
        {
          method: 'GET',
          headers: {
            accept: 'application/json',
            Authorization: `Bearer ${TMDB_BEARER}`,
          },
        }
      );
      if (!response.ok) throw new Error(`TMDB trending error: ${response.status}`);
      const data = await response.json();
      return (data.results || []).slice(0, safeLimit).map((item) => {
        const firstGenreId = Array.isArray(item.genre_ids) ? item.genre_ids[0] : null;
        const releaseStr = item.release_date || item.first_air_date || '';
        return {
          id: String(item.id),
          external_id: String(item.id),
          title: item.title || item.name || 'Tanpa Judul',
          type: mediaType,
          coverUrl: item.poster_path
            ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
            : `https://placehold.co/500x750?text=No+Cover`,
          authorOrStudio: mediaType === 'movie' ? 'TMDB Trending Movie' : 'TMDB Trending TV',
          progressType: mediaType === 'movie' ? 'percentage' : 'episodes',
          description: item.overview || 'Belum ada sinopsis untuk judul ini.',
          genre: firstGenreId ? TMDB_GENRE_MAP[firstGenreId] || null : null,
          year: releaseStr ? releaseStr.substring(0, 4) : null,
          rating: item.vote_average ? (item.vote_average / 2).toFixed(1) : null,
        };
      });
    }

    if (mediaType === 'anime') {
      const graphqlQuery = `
        query ($perPage: Int) {
          Page(page: 1, perPage: $perPage) {
            media(type: ANIME, sort: TRENDING_DESC) {
              id
              title { english romaji }
              coverImage { large }
              description(asHtml: false)
              genres
              seasonYear
              averageScore
              studios(isMain: true) { nodes { name } }
            }
          }
        }
      `;
      const response = await fetch('https://graphql.anilist.co', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ query: graphqlQuery, variables: { perPage: safeLimit } }),
      });
      if (!response.ok) throw new Error(`AniList trending error: ${response.status}`);
      const json = await response.json();
      return (json.data?.Page?.media || []).map((item) => ({
        id: String(item.id),
        external_id: String(item.id),
        title: item.title?.english || item.title?.romaji || 'Tanpa Judul',
        type: 'anime',
        coverUrl: item.coverImage?.large || `https://placehold.co/400x600?text=No+Cover`,
        authorOrStudio: item.studios?.nodes?.[0]?.name || 'AniList Trending',
        progressType: 'episodes',
        description: item.description ? item.description.replace(/<[^>]*>?/gm, '').trim() : 'Belum ada sinopsis.',
        genre: Array.isArray(item.genres) && item.genres.length > 0 ? item.genres[0] : null,
        year: item.seasonYear ? String(item.seasonYear) : null,
        rating: item.averageScore ? (item.averageScore / 20).toFixed(1) : null,
      }));
    }

    if (mediaType === 'game') {
      const response = await fetch(
        `https://api.rawg.io/api/games?key=${RAWG_KEY}&ordering=-added&page_size=${safeLimit}`
      );
      if (!response.ok) throw new Error(`RAWG trending error: ${response.status}`);
      const data = await response.json();
      return (data.results || []).map((item) => ({
        id: String(item.id),
        external_id: String(item.id),
        title: item.name || 'Tanpa Judul',
        type: 'game',
        coverUrl: item.background_image || `https://placehold.co/600x400?text=No+Image`,
        authorOrStudio: item.genres?.[0]?.name || 'RAWG Popular',
        progressType: 'percentage',
        description: item.genres?.length
          ? `Game populer bergenre ${item.genres.map((g) => g.name).join(', ')}.`
          : 'Game populer pilihan di katalog RAWG.',
        genre: item.genres?.[0]?.name || null,
        year: item.released ? item.released.substring(0, 4) : null,
        rating: item.rating ? Number(item.rating).toFixed(1) : null,
      }));
    }

    if (mediaType === 'book') {
      const response = await fetch(
        `https://www.googleapis.com/books/v1/volumes?q=subject:fiction&orderBy=relevance&printType=books&maxResults=${safeLimit}${GOOGLE_BOOK_KEY ? `&key=${GOOGLE_BOOK_KEY}` : ''}`
      );
      if (!response.ok) throw new Error(`Google Books trending error: ${response.status}`);
      const json = await response.json();
      return (json.items || []).map((item) => {
        const info = item.volumeInfo || {};
        let coverUrl = info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail || '';
        if (coverUrl) coverUrl = coverUrl.replace('http://', 'https://');
        else coverUrl = `https://placehold.co/400x600?text=No+Cover`;
        return {
          id: item.id,
          external_id: item.id,
          title: info.title || 'Tanpa Judul',
          type: 'book',
          coverUrl,
          authorOrStudio: info.authors?.[0] || 'Penulis Tidak Diketahui',
          progressType: 'pages',
          description: info.description || 'Belum ada sinopsis untuk buku ini.',
          genre: Array.isArray(info.categories) && info.categories.length > 0 ? info.categories[0] : 'Fiction',
          year: info.publishedDate ? info.publishedDate.substring(0, 4) : null,
          rating: info.averageRating ? Number(info.averageRating).toFixed(1) : null,
        };
      });
    }

    return [];
  } catch (error) {
    console.error('Error fetching trending media:', error);
    throw new Error('Gagal memuat daftar trending saat ini.', { cause: error });
  }
}

// Alias untuk kompatibilitas ke belakang
export async function searchComic(query) {
  return searchComics(query);
}

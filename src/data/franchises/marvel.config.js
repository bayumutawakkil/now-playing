/**
 * @file marvel.config.js
 * @description Konfigurasi katalog otomatis untuk franchise Marvel (movie & tv).
 * tmdb_company_id = 420 diverifikasi melalui endpoint GET /3/company/420 -> "Marvel Studios".
 */

const marvelConfig = {
  slug: 'marvel',
  name: 'Marvel',
  tmdb_company_id: 420,
  fallback_group: 'Lainnya',

  /**
   * Pengelompokan fase berdasarkan rentang release_date / first_air_date di TMDB.
   * Catatan: TMDB menyimpan tanggal rilis internasional paling awal
   * (misal Iron Man tercatat 2008-04-30 di TMDB sebelum rilis AS 2008-05-02).
   */
  groups: [
    {
      name: 'MCU Phase 1',
      start_date: '2008-04-01',
      end_date: '2012-12-31',
    },
    {
      name: 'MCU Phase 2',
      start_date: '2013-01-01',
      end_date: '2015-12-31',
    },
    {
      name: 'MCU Phase 3',
      start_date: '2016-01-01',
      end_date: '2019-12-31',
    },
    {
      name: 'MCU Phase 4',
      start_date: '2021-01-01',
      end_date: '2022-12-31',
    },
    {
      name: 'MCU Phase 5',
      start_date: '2023-01-01',
      end_date: '2025-06-30',
    },
    {
      name: 'MCU Phase 6',
      start_date: '2025-07-01',
      end_date: '2027-12-31',
    },
  ],

  /**
   * Daftar ID TMDB tambahan yang tidak terambil dari filter with_companies=420
   * (khususnya serial live-action Marvel Television / ABC / Netflix / Hulu / Freeform).
   */
  include_tmdb_ids: {
    movie: [],
    tv: [
      1403,  // Marvel's Agents of S.H.I.E.L.D. (2013 - ABC / Marvel Television)
      61550, // Marvel's Agent Carter (2015 - ABC / Marvel Television)
      61889, // Marvel's Daredevil (2015 - Netflix / Marvel Television)
      38472, // Marvel's Jessica Jones (2015 - Netflix / Marvel Television)
      62126, // Marvel's Luke Cage (2016 - Netflix / Marvel Television)
      62127, // Marvel's Iron Fist (2017 - Netflix / Marvel Television)
      62285, // Marvel's The Defenders (2017 - Netflix / Marvel Television)
      68716, // Marvel's Inhumans (2017 - ABC / Marvel Television)
      67178, // Marvel's The Punisher (2017 - Netflix / Marvel Television)
      67466, // Marvel's Runaways (2017 - Hulu / Marvel Television)
      66190, // Marvel's Cloak & Dagger (2018 - Freeform / Marvel Television)
    ],
  },

  /**
   * Daftar ID TMDB yang dikecualikan karena bukan film/serial naratif utama
   * (dokumenter making-of, podcast, rekap klip, prasekolah, LEGO, duplikat episode pendek,
   * serta produksi pra-MCU non-Marvel Studios yang salah tertaut ke company 420 di TMDB).
   */
  exclude_tmdb_ids: {
    movie: [
      // Dokumenter behind-the-scenes, making-of (Assembled), & podcast
      244888,  // Jack Kirby: Story Teller
      259910,  // Marvel Studios: Assembling a Universe
      379040,  // Marvel's Captain America: 75 Heroic Years
      647375,  // Marvel Studios: Expanding the Universe
      877188,  // Marvel Studios' 2021 Disney+ Day Special
      936643,  // Marvel Studios Assembled: The Making of Hawkeye
      939356,  // Marvel Studios Assembled: The Making of Eternals
      964943,  // Marvel Studios Assembled: The Making of Moon Knight
      979160,  // A Fan's Guide to Ms. Marvel
      980017,  // Marvel Studios Assembled: The Making of Doctor Strange in the Multiverse of Madness
      1001912, // Marvel Studios Assembled: The Making of Ms. Marvel
      1015595, // Marvel Studios Assembled: The Making of Thor: Love and Thunder
      1026208, // Marvel Studios Assembled: The Making of She-Hulk: Attorney at Law
      1036996, // Director by Night
      1076032, // Marvel Studios Assembled: The Making of Black Panther: Wakanda Forever
      717082,  // Stan Lee (2023 documentary)
      1127361, // Marvel Studios Assembled: The Making of Ant-Man and the Wasp: Quantumania
      1165487, // Marvel Studios Assembled: The Making of the Guardians of the Galaxy Vol. 3
      1165500, // Marvel Studios Assembled: The Making of Secret Invasion
      1192825, // Marvel Studios Assembled: The Making of Loki Season 2
      1220337, // Marvel Studios Assembled: The Making of Echo
      1235525, // Marvel Studios Assembled: The Making of The Marvels
      1275606, // Marvel Studios Assembled: The Making of X-Men '97
      1386628, // Marvel Studios Assembled: The Making of Deadpool & Wolverine
      1387507, // Marvel Studios Assembled: The Making of Agatha All Along
      1823245, // VisionQuest Official Podcast

      // Episode pendek I Am Groot yang sudah diwakili oleh serial TV I Am Groot (tv:232125)
      1010818, // Groot's First Steps
      1010819, // The Little Guy
      1010820, // Groot's Pursuit
      1010821, // Groot Takes a Bath
      1010823, // Magnum Opus

      // Spesial LEGO & animasi prasekolah Disney Junior
      1154598, // LEGO Marvel Avengers: Code Red
      1359227, // LEGO Marvel Avengers: Mission Demolition
      1564058, // Spidey and Iron Man: Avengers Team Up!
      1750432, // Spidey and the Avengers: Halloween Team-Up!

      // Produksi pra-MCU / non-MCU yang ikut tercantum pada company 420 di TMDB
      1730724, // The Origin of the Silver Surfer (1999)
      14611,   // Ultimate Avengers 2 (2006)
      1250,    // Ghost Rider (2007)
      13647,   // The Invincible Iron Man (2007 animated)
      559,     // Spider-Man 3 (2007)
      1979,    // Fantastic Four: Rise of the Silver Surfer (2007)
      14830,   // Doctor Strange (2007 animated)
      14613,   // Next Avengers: Heroes of Tomorrow (2008 animated)
      13056,   // Punisher: War Zone (2008)
      15257,   // Hulk vs. Wolverine (2009 animated)
      101907,  // Hulk vs. Thor (2009 animated)
    ],
    tv: [
      // Dokumenter, rekap klip, & podcast
      114695,  // Marvel Studios Legends
      118924,  // Marvel Studios Assembled
      218437,  // Voices Rising: The Music of Wakanda Forever
      318417,  // Daredevil: Born Again Official Podcast
      332379,  // Countdown to Avengers: Doomsday Official Podcast

      // Animasi prasekolah Disney Junior & LEGO
      127635,  // Spidey and His Amazing Friends
      294895,  // Meet Iron Man and His Awesome Friends
      274388,  // Iron Man and His Awesome Friends
      305165,  // LEGO Marvel Avengers: Strange Tails
      297767,  // Marvel's Avengers: Mightiest Friends

      // Serial lama pra-MCU (1990-an / 2000-an) & entri tidak diproduksi
      6332,    // The Incredible Hulk (1996 animated)
      1130,    // Silver Surfer (1998 animated)
      10079,   // Spider-Man Unlimited (1999)
      668,     // X-Men: Evolution (2000)
      1449,    // Mutant X (2001)
      6549,    // Wolverine and the X-Men (2009)
      337844,  // Zodiac (unproduced)
    ],
  },
};

export { marvelConfig };
export default marvelConfig;

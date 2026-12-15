/**
 * Awards: who won the big ones, year by year – the Oscars for Best Picture and
 * for Best International Feature, the Czech Lion for Best Film, and the Emmys
 * for the best drama and comedy series – and, for the latest year, who else
 * was nominated.
 *
 * TMDB keeps no awards, so the lists are written here, from Wikipedia's tables
 * of winners and nominees (each award's own article, December 2026), with
 * each title's TMDB id read from Wikidata and checked against TMDB's own name
 * and year for it. They change once a year per award, which is why this is a
 * file rather than a fetch: a new year is a line under `winners` and a new
 * `nominees`, and a wrong id is something a reviewer can see.
 *
 * - The Oscars count by the year of the ceremony: the 2026 Oscars, in March,
 *   honoured the films of 2025. (There were two Oscar ceremonies in 1930 and
 *   none in 1933.)
 * - The Emmys count by their own year, as Wikipedia's tables do: each
 *   September's ceremony honours the season before – except the 2023 Emmys,
 *   which the strikes put off until January 2024 and are still 2023.
 * - The Czech Lion counts by the year of the films (its ročník): the Czech Lion
 *   for 2025 was handed out in 2026.
 *
 * A title TMDB keeps as the other kind than the award's – "Hořící keř", a
 * three-part series that won the Czech Lion for Best Film – says so.
 * The Emmys of the 1950s gave several series awards a year, by genre – drama,
 * western, mystery, action on the drama side – and those years list each, in
 * the list their genre belongs to. 1957 went by length instead ("Best Series –
 * Half Hour or Less", "– One Hour or More") and both went to comedies, The Phil
 * Silvers Show and Caesar's Hour: Wikipedia lists the two under drama and
 * comedy alike, here they are comedy winners only, so that no answer calls a
 * sitcom a drama winner, and the drama list has no 1957. 1965, when the
 * categories gave way to "program achievements" that were not series, is
 * left out of both.
 */

import type { Locale } from "@/i18n/locale";
import type { MediaType } from "@/types/tmdb";

export type AwardFamily = "oscar" | "emmy" | "czech-lion";

export interface AwardWinner {
  year: number;
  id: number;
  mediaType: MediaType;
}

export interface Award {
  slug: string;
  family: AwardFamily;
  /** What it honours; a winner may still be the other kind (`AwardWinner`). */
  mediaType: MediaType;
  /** "Oscar for Best Picture" / „Oscar za nejlepší film“. */
  name: Record<Locale, string>;
  /** The Czech name after „získal“: „Oscara za nejlepší film“. */
  nameCsAccusative: string;
  /** The page's heading and title. */
  title: Record<Locale, string>;
  /** What the years mean, under the list. */
  yearNote: Record<Locale, string>;
  /** Oldest first, as written; several in a year where there were several. */
  winners: readonly AwardWinner[];
  /** The latest year's other nominees – the winner is in `winners`. */
  nominees: { year: number; ids: readonly number[] };
}

type Row = readonly [year: number, id: number, mediaType?: MediaType];

function rows(mediaType: MediaType, list: readonly Row[]): AwardWinner[] {
  return list.map(([year, id, kind]) => ({ year, id, mediaType: kind ?? mediaType }));
}

const OSCAR_YEARS = {
  en: "Years are those of the ceremony: the 2026 Oscars, held in March, honoured the films of 2025.",
  cs: "Roky jsou roky udílení: Oscary 2026, předávané v březnu, ocenily filmy roku 2025.",
};

const EMMY_YEARS = {
  en: "Years are the Emmys' own, each for the season before: the ceremony is held in September, though the 2023 Emmys, delayed by the strikes, took place in January 2024.",
  cs: "Roky jsou ročníky cen Emmy, vždy za uplynulou sezónu: předávají se v září, jen Emmy 2023 se kvůli stávkám předávaly až v lednu 2024.",
};


export const AWARDS: readonly Award[] = [
  {
    slug: "oscar-best-picture",
    family: "oscar",
    mediaType: "movie",
    name: { en: "Oscar for Best Picture", cs: "Oscar za nejlepší film" },
    nameCsAccusative: "Oscara za nejlepší film",
    title: { en: "Every Best Picture Oscar Winner", cs: "Všechny filmy s Oscarem za nejlepší film" },
    yearNote: OSCAR_YEARS,
    winners: rows("movie", [
      [1929, 28966], // Wings
      [1930, 65203], // The Broadway Melody
      [1930, 143], // All Quiet on the Western Front
      [1931, 42861], // Cimarron
      [1932, 33680], // Grand Hotel
      [1934, 56164], // Cavalcade
      [1935, 3078], // It Happened One Night
      [1936, 12311], // Mutiny on the Bounty
      [1937, 43277], // The Great Ziegfeld
      [1938, 43278], // The Life of Emile Zola
      [1939, 34106], // You Can't Take It with You
      [1940, 770], // Gone with the Wind
      [1941, 223], // Rebecca
      [1942, 43266], // How Green Was My Valley
      [1943, 27367], // Mrs. Miniver
      [1944, 289], // Casablanca
      [1945, 17661], // Going My Way
      [1946, 28580], // The Lost Weekend
      [1947, 887], // The Best Years of Our Lives
      [1948, 33667], // Gentleman's Agreement
      [1949, 23383], // Hamlet
      [1950, 25430], // All the King's Men
      [1951, 705], // All About Eve
      [1952, 2769], // An American in Paris
      [1953, 27191], // The Greatest Show on Earth
      [1954, 11426], // From Here to Eternity
      [1955, 654], // On the Waterfront
      [1956, 15919], // Marty
      [1957, 2897], // Around the World in 80 Days
      [1958, 826], // The Bridge on the River Kwai
      [1959, 17281], // Gigi
      [1960, 665], // Ben-Hur
      [1961, 284], // The Apartment
      [1962, 1725], // West Side Story
      [1963, 947], // Lawrence of Arabia
      [1964, 5769], // Tom Jones
      [1965, 11113], // My Fair Lady
      [1966, 15121], // The Sound of Music
      [1967, 874], // A Man for All Seasons
      [1968, 10633], // In the Heat of the Night
      [1969, 17917], // Oliver!
      [1970, 3116], // Midnight Cowboy
      [1971, 11202], // Patton
      [1972, 1051], // The French Connection
      [1973, 238], // The Godfather
      [1974, 9277], // The Sting
      [1975, 240], // The Godfather Part II
      [1976, 510], // One Flew Over the Cuckoo's Nest
      [1977, 1366], // Rocky
      [1978, 703], // Annie Hall
      [1979, 11778], // The Deer Hunter
      [1980, 12102], // Kramer vs. Kramer
      [1981, 16619], // Ordinary People
      [1982, 9443], // Chariots of Fire
      [1983, 783], // Gandhi
      [1984, 11050], // Terms of Endearment
      [1985, 279], // Amadeus
      [1986, 606], // Out of Africa
      [1987, 792], // Platoon
      [1988, 746], // The Last Emperor
      [1989, 380], // Rain Man
      [1990, 403], // Driving Miss Daisy
      [1991, 581], // Dances with Wolves
      [1992, 274], // The Silence of the Lambs
      [1993, 33], // Unforgiven
      [1994, 424], // Schindler's List
      [1995, 13], // Forrest Gump
      [1996, 197], // Braveheart
      [1997, 409], // The English Patient
      [1998, 597], // Titanic
      [1999, 1934], // Shakespeare in Love
      [2000, 14], // American Beauty
      [2001, 98], // Gladiator
      [2002, 453], // A Beautiful Mind
      [2003, 1574], // Chicago
      [2004, 122], // The Lord of the Rings: The Return of the King
      [2005, 70], // Million Dollar Baby
      [2006, 1640], // Crash
      [2007, 1422], // The Departed
      [2008, 6977], // No Country for Old Men
      [2009, 12405], // Slumdog Millionaire
      [2010, 12162], // The Hurt Locker
      [2011, 45269], // The King's Speech
      [2012, 74643], // The Artist
      [2013, 68734], // Argo
      [2014, 76203], // 12 Years a Slave
      [2015, 194662], // Birdman or (The Unexpected Virtue of Ignorance)
      [2016, 314365], // Spotlight
      [2017, 376867], // Moonlight
      [2018, 399055], // The Shape of Water
      [2019, 490132], // Green Book
      [2020, 496243], // Parasite
      [2021, 581734], // Nomadland
      [2022, 776503], // CODA
      [2023, 545611], // Everything Everywhere All at Once
      [2024, 872585], // Oppenheimer
      [2025, 1064213], // Anora
      [2026, 1054867], // One Battle After Another
    ]),
    // Bugonia, F1, Frankenstein, Hamnet, Marty Supreme, The Secret Agent, Sentimental Value, Sinners, Train Dreams
    nominees: { year: 2026, ids: [701387, 911430, 1062722, 858024, 1317288, 1220564, 1124566, 1233413, 1241983] },
  },
  {
    slug: "oscar-international-feature",
    family: "oscar",
    mediaType: "movie",
    name: { en: "Oscar for Best International Feature", cs: "Oscar za nejlepší mezinárodní film" },
    nameCsAccusative: "Oscara za nejlepší mezinárodní film",
    title: { en: "Every Best International Feature Oscar Winner", cs: "Všechny filmy s Oscarem za nejlepší mezinárodní film" },
    yearNote: {
    en: "Years are those of the ceremony: the 2026 Oscars, held in March, honoured the films of 2025. Until 1956 the award was an honorary one, and until 2020 it was called Best Foreign Language Film.",
    cs: "Roky jsou roky udílení: Oscary 2026, předávané v březnu, ocenily filmy roku 2025. Do roku 1956 šlo o čestnou cenu a do roku 2020 se jmenovala Oscar za nejlepší cizojazyčný film.",
  },
    winners: rows("movie", [
      [1948, 43469], // Shoeshine
      [1949, 43460], // Monsieur Vincent
      [1950, 5156], // Bicycle Thieves
      [1951, 65718], // The Walls of Malapaga
      [1952, 548], // Rashomon
      [1953, 5000], // Forbidden Games
      [1955, 43349], // Gate of Hell
      [1956, 31372], // Samurai I: Musashi Miyamoto
      [1957, 405], // La Strada
      [1958, 19426], // Nights of Cabiria
      [1959, 427], // Mon Oncle
      [1960, 40423], // Black Orpheus
      [1961, 11656], // The Virgin Spring
      [1962, 11602], // Through a Glass Darkly
      [1963, 43001], // Sundays and Cybele
      [1964, 422], // 8½
      [1965, 42801], // Yesterday, Today and Tomorrow
      [1966, 25905], // The Shop on Main Street
      [1967, 42726], // A Man and a Woman
      [1968, 789], // Closely Watched Trains
      [1969, 29266], // War and Peace
      [1970, 2721], // Z
      [1971, 26451], // Investigation of a Citizen Above Suspicion
      [1972, 4789], // The Garden of the Finzi-Continis
      [1973, 4593], // The Discreet Charm of the Bourgeoisie
      [1974, 1675], // Day for Night
      [1975, 7857], // Amarcord
      [1976, 9764], // Dersu Uzala
      [1977, 42238], // Black and White in Color
      [1978, 42223], // Madame Rosa
      [1979, 4267], // Get Out Your Handkerchiefs
      [1980, 659], // The Tin Drum
      [1981, 21028], // Moscow Does Not Believe in Tears
      [1982, 11911], // Mephisto
      [1983, 81346], // Begin the Beguine
      [1984, 5961], // Fanny and Alexander
      [1985, 46088], // Dangerous Moves
      [1986, 29263], // The Official Story
      [1987, 2753], // The Assault
      [1988, 11832], // Babette's Feast
      [1989, 11174], // Pelle the Conqueror
      [1990, 11216], // Cinema Paradiso
      [1991, 41834], // Journey of Hope
      [1992, 38251], // Mediterraneo
      [1993, 2731], // Indochine
      [1994, 2470], // Belle Époque
      [1995, 50797], // Burnt by the Sun
      [1996, 880], // Antonia's Line
      [1997, 784], // Kolya
      [1998, 17139], // Character
      [1999, 637], // Life Is Beautiful
      [2000, 99], // All About My Mother
      [2001, 146], // Crouching Tiger, Hidden Dragon
      [2002, 8342], // No Man's Land
      [2003, 1591], // Nowhere in Africa
      [2004, 11042], // The Barbarian Invasions
      [2005, 1913], // The Sea Inside
      [2006, 868], // Tsotsi
      [2007, 582], // The Lives of Others
      [2008, 7862], // The Counterfeiters
      [2009, 16804], // Departures
      [2010, 25376], // The Secret in Their Eyes
      [2011, 44716], // In a Better World
      [2012, 60243], // A Separation
      [2013, 86837], // Amour
      [2014, 179144], // The Great Beauty
      [2015, 209274], // Ida
      [2016, 336050], // Son of Saul
      [2017, 375315], // The Salesman
      [2018, 429191], // A Fantastic Woman
      [2019, 426426], // Roma
      [2020, 496243], // Parasite
      [2021, 580175], // Another Round
      [2022, 758866], // Drive My Car
      [2023, 49046], // All Quiet on the Western Front
      [2024, 467244], // The Zone of Interest
      [2025, 1000837], // I'm Still Here
      [2026, 1124566], // Sentimental Value
    ]),
    // It Was Just an Accident, The Secret Agent, Sirāt, The Voice of Hind Rajab
    nominees: { year: 2026, ids: [1456349, 1220564, 1151272, 1480382] },
  },
  {
    slug: "czech-lion-best-film",
    family: "czech-lion",
    mediaType: "movie",
    name: { en: "Czech Lion for Best Film", cs: "Český lev za nejlepší film" },
    nameCsAccusative: "Českého lva za nejlepší film",
    title: { en: "Every Czech Lion for Best Film", cs: "Všechny filmy s Českým lvem za nejlepší film" },
    yearNote: {
    en: "Years are the award's own: the Czech Lions for 2025 honoured the films of 2025 and were handed out the year after.",
    cs: "Rok je ročník ceny: Čeští lvi za rok 2025 ocenili filmy roku 2025 a předávali se o rok později.",
  },
    winners: rows("movie", [
      [1993, 74199], // Big Beat
      [1994, 123390], // Thanks for Every New Morning
      [1995, 19008], // The Garden
      [1996, 784], // Kolya
      [1997, 65896], // Buttoners
      [1998, 136896], // Sekal Has to Die
      [1999, 46804], // The Idiot Returns
      [2000, 29937], // Divided We Fall
      [2001, 18939], // Little Otik
      [2002, 101801], // Year of the Devil
      [2003, 80159], // Boredom in Brno
      [2004, 65967], // Up and Down
      [2005, 33682], // Something Like Happiness
      [2006, 12555], // I Served the King of England
      [2007, 47392], // Little Girl Blue
      [2008, 122794], // The Karamazov Brothers
      [2009, 37630], // The Protector
      [2010, 51507], // Walking Too Fast
      [2011, 119896], // Flower Buds
      [2012, 136190], // In the Shadow
      [2013, 59149, "tv"], // Hořící keř
      [2014, 326072], // The Way Out
      [2015, 324820], // The Snake Brothers
      [2016, 432560], // A Prominent Patient
      [2017, 453204], // Ice Mother
      [2018, 532498], // Winter Flies
      [2019, 477428], // The Painted Bird
      [2020, 501738], // Charlatan
      [2021, 653936], // Zátopek
      [2022, 669653], // The Bohemian
      [2023, 768089], // Brothers
      [2024, 1251621], // Waves
      [2025, 1461539], // Caravan
    ]),
    // "Franz"; "Summer School, 2001"; "Promise, I'll Be Fine" (Hore je nebo, v doline som ja); "Broken Voices"
    nominees: { year: 2025, ids: [1157322, 1481097, 1361935, 1483477] },
  },
  {
    slug: "emmy-drama-series",
    family: "emmy",
    mediaType: "tv",
    name: { en: "Emmy for Outstanding Drama Series", cs: "Emmy za nejlepší dramatický seriál" },
    nameCsAccusative: "cenu Emmy za nejlepší dramatický seriál",
    title: { en: "Every Emmy Winner for Outstanding Drama Series", cs: "Všechny seriály s cenou Emmy za nejlepší drama" },
    yearNote: EMMY_YEARS,
    winners: rows("tv", [
      [1951, 15562], // Pulitzer Prize Playhouse
      [1952, 4259], // Studio One
      [1953, 14944], // Robert Montgomery Presents
      [1953, 3716], // Dragnet
      [1954, 12450], // The United States Steel Hour
      [1954, 3716], // Dragnet
      [1955, 12450], // The United States Steel Hour
      [1955, 3716], // Dragnet
      [1955, 21560], // Stories of the Century
      [1956, 14668], // Producers' Showcase
      [1956, 4231], // The Wonderful World of Disney
      // 1957: both series awards went to comedies, listed with them.
      [1958, 3713], // Gunsmoke
      [1958, 11168], // Playhouse 90
      [1959, 11477], // Alcoa Theatre
      [1959, 11168], // Playhouse 90
      [1959, 953], // Maverick
      [1960, 11168], // Playhouse 90
      [1961, 4779], // Hallmark Hall of Fame
      [1962, 11515], // The Defenders
      [1963, 11515], // The Defenders
      [1964, 11515], // The Defenders
      [1966, 10083], // The Fugitive
      [1967, 4357], // Mission: Impossible
      [1968, 4357], // Mission: Impossible
      [1969, 15560], // NET Playhouse
      [1970, 3213], // Marcus Welby, M.D.
      [1971, 14346], // The Bold Ones: The Senator
      [1972, 1103], // Elizabeth R
      [1973, 5021], // The Waltons
      [1974, 492], // Upstairs, Downstairs
      [1975, 492], // Upstairs, Downstairs
      [1976, 9855], // Police Story
      [1977, 492], // Upstairs, Downstairs
      [1978, 954], // The Rockford Files
      [1979, 480], // Lou Grant
      [1980, 480], // Lou Grant
      [1981, 3828], // Hill Street Blues
      [1982, 3828], // Hill Street Blues
      [1983, 3828], // Hill Street Blues
      [1984, 3828], // Hill Street Blues
      [1985, 4223], // Cagney & Lacey
      [1986, 4223], // Cagney & Lacey
      [1987, 732], // L.A. Law
      [1988, 1448], // thirtysomething
      [1989, 732], // L.A. Law
      [1990, 732], // L.A. Law
      [1991, 732], // L.A. Law
      [1992, 4396], // Northern Exposure
      [1993, 206], // Picket Fences
      [1994, 206], // Picket Fences
      [1995, 194], // NYPD Blue
      [1996, 4588], // ER
      [1997, 549], // Law & Order
      [1998, 3050], // The Practice
      [1999, 3050], // The Practice
      [2000, 688], // The West Wing
      [2001, 688], // The West Wing
      [2002, 688], // The West Wing
      [2003, 688], // The West Wing
      [2004, 1398], // The Sopranos
      [2005, 4607], // Lost
      [2006, 1973], // 24
      [2007, 1398], // The Sopranos
      [2008, 1104], // Mad Men
      [2009, 1104], // Mad Men
      [2010, 1104], // Mad Men
      [2011, 1104], // Mad Men
      [2012, 1407], // Homeland
      [2013, 1396], // Breaking Bad
      [2014, 1396], // Breaking Bad
      [2015, 1399], // Game of Thrones
      [2016, 1399], // Game of Thrones
      [2017, 69478], // The Handmaid's Tale
      [2018, 1399], // Game of Thrones
      [2019, 1399], // Game of Thrones
      [2020, 76331], // Succession
      [2021, 65494], // The Crown
      [2022, 76331], // Succession
      [2023, 76331], // Succession
      [2024, 126308], // Shōgun
      [2025, 250307], // The Pitt
      [2026, 250307], // The Pitt
    ]),
    // The Diplomat, The Gilded Age, A Knight of the Seven Kingdoms, Paradise, Pluribus, Slow Horses, Your Friends & Neighbors
    nominees: { year: 2026, ids: [203857, 81723, 224372, 245927, 225171, 95480, 241609] },
  },
  {
    slug: "emmy-comedy-series",
    family: "emmy",
    mediaType: "tv",
    name: { en: "Emmy for Outstanding Comedy Series", cs: "Emmy za nejlepší komediální seriál" },
    nameCsAccusative: "cenu Emmy za nejlepší komediální seriál",
    title: { en: "Every Emmy Winner for Outstanding Comedy Series", cs: "Všechny seriály s cenou Emmy za nejlepší komedii" },
    yearNote: EMMY_YEARS,
    winners: rows("tv", [
      [1952, 10534], // The Red Skelton Show
      [1953, 2730], // I Love Lucy
      [1954, 2730], // I Love Lucy
      [1955, 981], // The Danny Thomas Show
      [1956, 11747], // The Phil Silvers Show
      [1957, 11747], // The Phil Silvers Show
      [1957, 11389], // Caesar's Hour
      [1958, 11747], // The Phil Silvers Show
      [1959, 10151], // The Jack Benny Program
      [1960, 33281], // Art Carney Special
      [1961, 10151], // The Jack Benny Program
      [1962, 35226], // The Bob Newhart Show
      [1963, 2132], // The Dick Van Dyke Show
      [1964, 2132], // The Dick Van Dyke Show
      [1966, 2132], // The Dick Van Dyke Show
      [1967, 7626], // The Monkees
      [1968, 4455], // Get Smart
      [1969, 4455], // Get Smart
      [1970, 582], // My World and Welcome to It
      [1971, 1922], // All in the Family
      [1972, 1922], // All in the Family
      [1973, 1922], // All in the Family
      [1974, 918], // M*A*S*H
      [1975, 2962], // The Mary Tyler Moore Show
      [1976, 2962], // The Mary Tyler Moore Show
      [1977, 2962], // The Mary Tyler Moore Show
      [1978, 1922], // All in the Family
      [1979, 2251], // Taxi
      [1980, 2251], // Taxi
      [1981, 2251], // Taxi
      [1982, 3253], // Barney Miller
      [1983, 141], // Cheers
      [1984, 141], // Cheers
      [1985, 1759], // The Cosby Show
      [1986, 1678], // The Golden Girls
      [1987, 1678], // The Golden Girls
      [1988, 4500], // The Wonder Years
      [1989, 141], // Cheers
      [1990, 3219], // Murphy Brown
      [1991, 141], // Cheers
      [1992, 3219], // Murphy Brown
      [1993, 1400], // Seinfeld
      [1994, 3452], // Frasier
      [1995, 3452], // Frasier
      [1996, 3452], // Frasier
      [1997, 3452], // Frasier
      [1998, 3452], // Frasier
      [1999, 1480], // Ally McBeal
      [2000, 4454], // Will & Grace
      [2001, 105], // Sex and the City
      [2002, 1668], // Friends
      [2003, 2140], // Everybody Loves Raymond
      [2004, 4589], // Arrested Development
      [2005, 2140], // Everybody Loves Raymond
      [2006, 2316], // The Office
      [2007, 4608], // 30 Rock
      [2008, 4608], // 30 Rock
      [2009, 4608], // 30 Rock
      [2010, 1421], // Modern Family
      [2011, 1421], // Modern Family
      [2012, 1421], // Modern Family
      [2013, 1421], // Modern Family
      [2014, 1421], // Modern Family
      [2015, 2947], // Veep
      [2016, 2947], // Veep
      [2017, 2947], // Veep
      [2018, 70796], // The Marvelous Mrs. Maisel
      [2019, 67070], // Fleabag
      [2020, 61662], // Schitt's Creek
      [2021, 97546], // Ted Lasso
      [2022, 97546], // Ted Lasso
      [2023, 136315], // The Bear
      [2024, 124101], // Hacks
      [2025, 247767], // The Studio
      [2026, 270476], // Widow's Bay
    ]),
    // Abbott Elementary, The Bear, Hacks, Margo's Got Money Troubles, Nobody Wants This, Only Murders in the Building, Shrinking
    nominees: { year: 2026, ids: [125935, 136315, 124101, 245318, 250923, 107113, 136311] },
  },
];

/** The order the index lists them in: each tree's own award first among the films. */
export function awardsFor(locale: Locale): readonly Award[] {
  if (locale === "en") return AWARDS;
  const lion = AWARDS.filter((award) => award.family === "czech-lion");
  return [AWARDS[0], ...lion, ...AWARDS.slice(1).filter((award) => award.family !== "czech-lion")];
}

export function findAward(slug: string): Award | undefined {
  return AWARDS.find((award) => award.slug === slug);
}

/** The latest year an award lists – its winner's, and its nominees'. */
export function latestYear(award: Award): number {
  return Math.max(award.nominees.year, ...award.winners.map((winner) => winner.year));
}

/** What one title won, or was up for in the latest year, award by award. */
export interface TitleAward {
  award: Award;
  /** The years it won, oldest first; empty where it was only nominated. */
  won: number[];
  /** The latest year, where it was a nominee then and did not win. */
  nominated: number | null;
}

export function titleAwards(mediaType: MediaType, id: number): TitleAward[] {
  const found: TitleAward[] = [];
  for (const award of AWARDS) {
    const won = award.winners
      .filter((winner) => winner.id === id && winner.mediaType === mediaType)
      .map((winner) => winner.year);
    // A nominee is the award's own kind: the lists of the latest year carry
    // no exceptions.
    const nominated =
      award.mediaType === mediaType && award.nominees.ids.includes(id) ? award.nominees.year : null;
    if (won.length > 0 || nominated !== null) found.push({ award, won, nominated });
  }
  return found;
}

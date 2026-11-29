/**
 * The 66 books of the Protestant canon, with chapter counts, in canonical order.
 * `slug` is used in our URLs (/bible/1-samuel/3); `name` is what the Bible API
 * and readers expect.
 */
export interface BibleBook {
  slug: string;
  name: string;
  chapters: number;
  testament: "OT" | "NT";
}

const OT: [string, number][] = [
  ["Genesis", 50],
  ["Exodus", 40],
  ["Leviticus", 27],
  ["Numbers", 36],
  ["Deuteronomy", 34],
  ["Joshua", 24],
  ["Judges", 21],
  ["Ruth", 4],
  ["1 Samuel", 31],
  ["2 Samuel", 24],
  ["1 Kings", 22],
  ["2 Kings", 25],
  ["1 Chronicles", 29],
  ["2 Chronicles", 36],
  ["Ezra", 10],
  ["Nehemiah", 13],
  ["Esther", 10],
  ["Job", 42],
  ["Psalms", 150],
  ["Proverbs", 31],
  ["Ecclesiastes", 12],
  ["Song of Solomon", 8],
  ["Isaiah", 66],
  ["Jeremiah", 52],
  ["Lamentations", 5],
  ["Ezekiel", 48],
  ["Daniel", 12],
  ["Hosea", 14],
  ["Joel", 3],
  ["Amos", 9],
  ["Obadiah", 1],
  ["Jonah", 4],
  ["Micah", 7],
  ["Nahum", 3],
  ["Habakkuk", 3],
  ["Zephaniah", 3],
  ["Haggai", 2],
  ["Zechariah", 14],
  ["Malachi", 4],
];

const NT: [string, number][] = [
  ["Matthew", 28],
  ["Mark", 16],
  ["Luke", 24],
  ["John", 21],
  ["Acts", 28],
  ["Romans", 16],
  ["1 Corinthians", 16],
  ["2 Corinthians", 13],
  ["Galatians", 6],
  ["Ephesians", 6],
  ["Philippians", 4],
  ["Colossians", 4],
  ["1 Thessalonians", 5],
  ["2 Thessalonians", 3],
  ["1 Timothy", 6],
  ["2 Timothy", 4],
  ["Titus", 3],
  ["Philemon", 1],
  ["Hebrews", 13],
  ["James", 5],
  ["1 Peter", 5],
  ["2 Peter", 3],
  ["1 John", 5],
  ["2 John", 1],
  ["3 John", 1],
  ["Jude", 1],
  ["Revelation", 22],
];

export const toSlug = (name: string) => name.toLowerCase().replace(/\s+/g, "-");

export const BIBLE_BOOKS: BibleBook[] = [
  ...OT.map(([name, chapters]) => ({
    name,
    chapters,
    slug: toSlug(name),
    testament: "OT" as const,
  })),
  ...NT.map(([name, chapters]) => ({
    name,
    chapters,
    slug: toSlug(name),
    testament: "NT" as const,
  })),
];

const BY_SLUG = new Map(BIBLE_BOOKS.map((b) => [b.slug, b]));
const BY_NAME = new Map(BIBLE_BOOKS.map((b) => [b.name.toLowerCase(), b]));

export const findBook = (slug: string) => BY_SLUG.get(slug.toLowerCase());
export const findBookByName = (name: string) => BY_NAME.get(name.toLowerCase());

export interface ChapterRef {
  book: BibleBook;
  chapter: number;
}

/** The chapter before/after this one, crossing book boundaries; null at the ends. */
export function adjacentChapter(
  book: BibleBook,
  chapter: number,
  step: 1 | -1,
): ChapterRef | null {
  const next = chapter + step;
  if (next >= 1 && next <= book.chapters) return { book, chapter: next };
  const idx = BIBLE_BOOKS.indexOf(book) + step;
  const neighbour = BIBLE_BOOKS[idx];
  if (!neighbour) return null;
  return { book: neighbour, chapter: step === 1 ? 1 : neighbour.chapters };
}

export const chapterHref = (book: BibleBook, chapter: number) =>
  `/bible/${book.slug}/${chapter}`;

/**
 * Split "Proverbs 3:5-6" / "1 John 1:9" / "Psalms 23" into the book and chapter,
 * so a verse can link to its chapter in the reader.
 */
export function parseReference(ref: string): ChapterRef | null {
  const m = /^(.+?)\s+(\d+)(?::\d+(?:-\d+)?)?$/.exec(ref.trim());
  if (!m?.[1] || !m[2]) return null;
  const book = findBookByName(m[1]);
  const chapter = Number(m[2]);
  if (!book || chapter < 1 || chapter > book.chapters) return null;
  return { book, chapter };
}

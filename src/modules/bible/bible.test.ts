import { describe, it, expect } from "vitest";
import {
  BIBLE_BOOKS,
  adjacentChapter,
  findBook,
  parseReference,
} from "./books";
import { DAILY_VERSES, referenceForDay } from "./daily-verses";

describe("BIBLE_BOOKS", () => {
  it("has the 66 books and 1,189 chapters of the Protestant canon", () => {
    expect(BIBLE_BOOKS).toHaveLength(66);
    expect(BIBLE_BOOKS.filter((b) => b.testament === "OT")).toHaveLength(39);
    expect(BIBLE_BOOKS.reduce((n, b) => n + b.chapters, 0)).toBe(1189);
  });

  it("has unique slugs that round-trip", () => {
    expect(new Set(BIBLE_BOOKS.map((b) => b.slug)).size).toBe(66);
    expect(findBook("song-of-solomon")?.name).toBe("Song of Solomon");
    expect(findBook("1-JOHN")?.name).toBe("1 John");
    expect(findBook("nope")).toBeUndefined();
  });
});

describe("adjacentChapter", () => {
  const gen = findBook("genesis")!;
  const mal = findBook("malachi")!;
  const rev = findBook("revelation")!;

  it("moves within a book and across book boundaries", () => {
    expect(adjacentChapter(gen, 1, 1)).toMatchObject({ book: gen, chapter: 2 });
    expect(adjacentChapter(mal, 4, 1)?.book.name).toBe("Matthew");
    expect(adjacentChapter(findBook("matthew")!, 1, -1)).toMatchObject({
      book: mal,
      chapter: 4,
    });
  });

  it("stops at the very beginning and end", () => {
    expect(adjacentChapter(gen, 1, -1)).toBeNull();
    expect(adjacentChapter(rev, 22, 1)).toBeNull();
  });
});

describe("parseReference", () => {
  it("parses single verses, ranges and whole chapters", () => {
    expect(parseReference("Proverbs 3:5-6")).toMatchObject({ chapter: 3 });
    expect(parseReference("1 John 1:9")?.book.slug).toBe("1-john");
    expect(parseReference("Psalms 23")).toMatchObject({ chapter: 23 });
  });

  it("rejects unknown books and impossible chapters", () => {
    expect(parseReference("Hezekiah 1:1")).toBeNull();
    expect(parseReference("Jude 2:1")).toBeNull();
  });
});

describe("DAILY_VERSES", () => {
  it("contains only valid, unique references", () => {
    expect(new Set(DAILY_VERSES).size).toBe(DAILY_VERSES.length);
    for (const ref of DAILY_VERSES) {
      expect(parseReference(ref), ref).not.toBeNull();
      expect(ref, ref).toMatch(/:\d+(-\d+)?$/);
    }
  });

  it("gives the same verse all day and a different one the next day", () => {
    const morning = new Date("2026-12-01T06:00:00Z");
    const evening = new Date("2026-12-01T22:30:00Z");
    const tomorrow = new Date("2026-12-02T06:00:00Z");
    expect(referenceForDay(morning)).toBe(referenceForDay(evening));
    expect(referenceForDay(tomorrow)).not.toBe(referenceForDay(morning));
  });
});

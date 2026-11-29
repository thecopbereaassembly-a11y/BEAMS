import "server-only";
import { referenceForDay } from "./daily-verses";
import { parseReference, type BibleBook, type ChapterRef } from "./books";

/**
 * Scripture text comes from bible-api.com, a free service serving the King
 * James Version (public domain). Responses are cached by Next.js — chapters
 * for 30 days (the text never changes), the daily verse for a day — so the
 * service is called rarely, and only from our server. No user data is sent:
 * the request is just the reference.
 */

const API = "https://bible-api.com";
const TRANSLATION = "kjv";
export const TRANSLATION_LABEL = "King James Version";

interface ApiVerse {
  book_name: string;
  chapter: number;
  verse: number;
  text: string;
}
interface ApiResponse {
  reference: string;
  verses: ApiVerse[];
}

export interface Verse {
  number: number;
  text: string;
}

const clean = (t: string) => t.replace(/\s+/g, " ").trim();

async function fetchPassage(
  reference: string,
  revalidateSeconds: number,
): Promise<ApiResponse | null> {
  try {
    const res = await fetch(
      `${API}/${encodeURIComponent(reference)}?translation=${TRANSLATION}`,
      {
        next: { revalidate: revalidateSeconds },
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<ApiResponse>;
    return Array.isArray(data.verses) && data.verses.length > 0
      ? (data as ApiResponse)
      : null;
  } catch {
    return null; // offline, slow or unavailable — callers show a friendly fallback
  }
}

export async function getChapter(
  book: BibleBook,
  chapter: number,
): Promise<Verse[] | null> {
  const data = await fetchPassage(`${book.name} ${chapter}`, 60 * 60 * 24 * 30);
  return (
    data?.verses.map((v) => ({ number: v.verse, text: clean(v.text) })) ?? null
  );
}

export interface VerseOfTheDay {
  reference: string;
  text: string | null;
  chapter: ChapterRef | null;
}

export async function getVerseOfTheDay(
  now = new Date(),
): Promise<VerseOfTheDay> {
  const reference = referenceForDay(now);
  const data = await fetchPassage(reference, 60 * 60 * 24);
  return {
    reference,
    text: data ? clean(data.verses.map((v) => v.text).join(" ")) : null,
    chapter: parseReference(reference),
  };
}

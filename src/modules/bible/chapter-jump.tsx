"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BIBLE_BOOKS } from "./books";

/** Two dropdowns (book, chapter) that jump straight to a passage. */
export function ChapterJump({
  bookSlug,
  chapter,
}: {
  bookSlug: string;
  chapter: number;
}) {
  const router = useRouter();
  const [slug, setSlug] = useState(bookSlug);
  const book = BIBLE_BOOKS.find((b) => b.slug === slug) ?? BIBLE_BOOKS[0]!;

  const go = (s: string, c: number) => router.push(`/bible/${s}/${c}`);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor="jump-book">
        Book
      </label>
      <select
        id="jump-book"
        value={slug}
        onChange={(e) => {
          setSlug(e.target.value);
          go(e.target.value, 1);
        }}
        className="h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm sm:flex-none"
      >
        <optgroup label="Old Testament">
          {BIBLE_BOOKS.filter((b) => b.testament === "OT").map((b) => (
            <option key={b.slug} value={b.slug}>
              {b.name}
            </option>
          ))}
        </optgroup>
        <optgroup label="New Testament">
          {BIBLE_BOOKS.filter((b) => b.testament === "NT").map((b) => (
            <option key={b.slug} value={b.slug}>
              {b.name}
            </option>
          ))}
        </optgroup>
      </select>
      <label className="sr-only" htmlFor="jump-chapter">
        Chapter
      </label>
      <select
        id="jump-chapter"
        value={slug === bookSlug ? chapter : 1}
        onChange={(e) => go(slug, Number(e.target.value))}
        className="h-10 w-24 rounded-md border border-input bg-background px-2 text-sm"
      >
        {Array.from({ length: book.chapters }, (_, i) => i + 1).map((n) => (
          <option key={n} value={n}>
            Ch. {n}
          </option>
        ))}
      </select>
    </div>
  );
}

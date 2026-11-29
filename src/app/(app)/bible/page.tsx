import type { Metadata } from "next";
import Link from "next/link";
import { Card, PageHeader } from "@/components/ui/primitives";
import { BIBLE_BOOKS } from "@/modules/bible/books";
import {
  TRANSLATION_LABEL,
  getVerseOfTheDay,
} from "@/modules/bible/bible.service";
import { VerseOfTheDayCard } from "@/modules/home/verse-of-the-day-card";

export const metadata: Metadata = { title: "Read the Bible" };

function BookGrid({
  testament,
  title,
}: {
  testament: "OT" | "NT";
  title: string;
}) {
  const books = BIBLE_BOOKS.filter((b) => b.testament === testament);
  return (
    <Card className="p-4 sm:p-5">
      <h2 className="text-sm font-semibold">{title}</h2>
      <ul className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
        {books.map((b) => (
          <li key={b.slug}>
            <Link
              href={
                b.chapters === 1 ? `/bible/${b.slug}/1` : `/bible/${b.slug}`
              }
              className="flex min-h-10 items-center rounded-md px-2.5 py-2 text-sm hover:bg-muted"
            >
              {b.name}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default async function BiblePage() {
  const verse = await getVerseOfTheDay();

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Read the Bible"
        description={`${TRANSLATION_LABEL} · choose a book to begin`}
      />
      <div className="mb-5">
        <VerseOfTheDayCard verse={verse} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <BookGrid testament="OT" title="Old Testament" />
        <BookGrid testament="NT" title="New Testament" />
      </div>
    </div>
  );
}

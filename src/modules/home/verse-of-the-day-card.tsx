import Link from "next/link";
import { BookOpen } from "lucide-react";
import { Card } from "@/components/ui/primitives";
import { chapterHref } from "@/modules/bible/books";
import type { VerseOfTheDay } from "@/modules/bible/bible.service";

export function VerseOfTheDayCard({ verse }: { verse: VerseOfTheDay }) {
  return (
    <Card className="relative h-full overflow-hidden border-primary/20 bg-gradient-to-br from-primary/10 via-card to-card p-5 sm:p-6">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
        <BookOpen aria-hidden className="h-4 w-4" />
        Verse of the day
      </p>
      {verse.text ? (
        <blockquote className="mt-3">
          <p className="font-serif text-lg leading-relaxed sm:text-xl">
            &ldquo;{verse.text}&rdquo;
          </p>
          <footer className="mt-3 text-sm font-medium text-muted-foreground">
            — {verse.reference} <span className="font-normal">(KJV)</span>
          </footer>
        </blockquote>
      ) : (
        <p className="mt-3 font-serif text-lg">
          Today&apos;s verse: {verse.reference}
        </p>
      )}
      {verse.chapter && (
        <Link
          href={chapterHref(verse.chapter.book, verse.chapter.chapter)}
          className="mt-4 inline-flex min-h-10 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Read the full chapter →
        </Link>
      )}
    </Card>
  );
}

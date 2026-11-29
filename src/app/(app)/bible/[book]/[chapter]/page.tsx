import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, Card } from "@/components/ui/primitives";
import { buttonVariants } from "@/components/ui/button";
import { adjacentChapter, chapterHref, findBook } from "@/modules/bible/books";
import { TRANSLATION_LABEL, getChapter } from "@/modules/bible/bible.service";
import { ChapterJump } from "@/modules/bible/chapter-jump";

type Params = Promise<{ book: string; chapter: string }>;

async function resolve(params: Params) {
  const p = await params;
  const book = findBook(p.book);
  const chapter = Number(p.chapter);
  if (
    !book ||
    !Number.isInteger(chapter) ||
    chapter < 1 ||
    chapter > book.chapters
  )
    return null;
  return { book, chapter };
}

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const r = await resolve(params);
  return { title: r ? `${r.book.name} ${r.chapter}` : "Bible" };
}

export default async function BibleChapterPage({ params }: { params: Params }) {
  const r = await resolve(params);
  if (!r) notFound();
  const { book, chapter } = r;

  const verses = await getChapter(book, chapter);
  const prev = adjacentChapter(book, chapter, -1);
  const next = adjacentChapter(book, chapter, 1);

  const Nav = () => (
    <nav
      aria-label="Chapter navigation"
      className="flex items-center justify-between gap-2"
    >
      {prev ? (
        <Link
          href={chapterHref(prev.book, prev.chapter)}
          className={buttonVariants({ variant: "outline", size: "sm" })}
          aria-label={`Previous: ${prev.book.name} ${prev.chapter}`}
        >
          ← <span className="hidden sm:inline">{prev.book.name}</span>{" "}
          {prev.chapter}
        </Link>
      ) : (
        <span />
      )}
      {next ? (
        <Link
          href={chapterHref(next.book, next.chapter)}
          className={buttonVariants({ variant: "outline", size: "sm" })}
          aria-label={`Next: ${next.book.name} ${next.chapter}`}
        >
          <span className="hidden sm:inline">{next.book.name}</span>{" "}
          {next.chapter} →
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/bible"
          className="text-sm text-muted-foreground hover:text-foreground hover:underline"
        >
          ← All books
        </Link>
        <ChapterJump bookSlug={book.slug} chapter={chapter} />
      </div>

      <Card className="p-5 sm:p-8">
        <header className="mb-5 text-center">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {book.name} {chapter}
          </h1>
          <p className="mt-1 text-xs uppercase tracking-wide text-muted-foreground">
            {TRANSLATION_LABEL}
          </p>
        </header>

        <div className="mb-6">
          <Nav />
        </div>

        {verses ? (
          <div className="font-serif text-[1.05rem] leading-8 sm:text-lg sm:leading-9">
            {verses.map((v) => (
              <p
                key={v.number}
                id={`v${v.number}`}
                className="mb-2 scroll-mt-20"
              >
                <sup className="mr-1 select-none font-sans text-xs font-semibold text-primary">
                  {v.number}
                </sup>
                {v.text}
              </p>
            ))}
          </div>
        ) : (
          <Alert tone="warning">
            We couldn&apos;t load this chapter just now. Please check your
            internet connection and try again in a moment.
          </Alert>
        )}

        <div className="mt-8 border-t pt-5">
          <Nav />
        </div>
      </Card>
    </div>
  );
}

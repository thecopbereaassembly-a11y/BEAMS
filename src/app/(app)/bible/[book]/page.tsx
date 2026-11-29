import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, PageHeader } from "@/components/ui/primitives";
import { findBook } from "@/modules/bible/books";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ book: string }>;
}): Promise<Metadata> {
  const book = findBook((await params).book);
  return { title: book ? book.name : "Bible" };
}

export default async function BibleBookPage({
  params,
}: {
  params: Promise<{ book: string }>;
}) {
  const book = findBook((await params).book);
  if (!book) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/bible"
        className="mb-3 inline-block text-sm text-muted-foreground hover:text-foreground hover:underline"
      >
        ← All books
      </Link>
      <PageHeader
        title={book.name}
        description={`${book.chapters} chapters · choose one to read`}
      />
      <Card className="p-4 sm:p-5">
        <ul className="grid grid-cols-5 gap-2 sm:grid-cols-8 md:grid-cols-10">
          {Array.from({ length: book.chapters }, (_, i) => i + 1).map((n) => (
            <li key={n}>
              <Link
                href={`/bible/${book.slug}/${n}`}
                className="flex h-11 items-center justify-center rounded-md border text-sm tabular-nums hover:border-primary hover:bg-primary/5"
              >
                {n}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

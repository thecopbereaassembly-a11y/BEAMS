import Image from "next/image";
import type { MemberCardData } from "./member-card.service";

const STATUS: Record<string, { label: string; className: string }> = {
  member: { label: "Active", className: "text-emerald-300" },
  new_convert: { label: "New convert", className: "text-emerald-300" },
  visitor: { label: "Visitor", className: "text-sky-300" },
  inactive: { label: "Inactive", className: "text-amber-300" },
  transferred_out: { label: "Transferred", className: "text-amber-300" },
  deceased: { label: "Deceased", className: "text-slate-300" },
};

/**
 * The membership card, in the church's navy and gold. Lays out side-by-side on
 * wider screens; on phones the QR code moves below and gets bigger, which is
 * also what makes it quick for an usher to scan.
 */
export function MemberCard({ card }: { card: MemberCardData }) {
  const status = STATUS[card.status] ?? {
    label: card.status,
    className: "text-slate-200",
  };

  return (
    <div
      className="member-card mx-auto [print-color-adjust:exact] [-webkit-print-color-adjust:exact] w-full max-w-2xl overflow-hidden rounded-2xl border-2 border-[#d4b25c] bg-[#0b1f3a] p-4 text-white shadow-xl sm:p-6"
      aria-label={`Membership card for ${card.name}`}
    >
      <header className="border-b border-[#d4b25c]/70 pb-3">
        <p className="text-lg font-bold uppercase leading-tight tracking-wide sm:text-2xl">
          The Church of Pentecost
        </p>
        <p className="text-sm font-semibold uppercase tracking-wide text-[#e3c46f] sm:text-base">
          {card.assemblyName}
        </p>
      </header>

      <p className="mt-3 text-[11px] font-semibold uppercase tracking-widest text-[#e3c46f]">
        Digital membership card
      </p>

      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          {card.photoUrl ? (
            <Image
              src={card.photoUrl}
              alt=""
              width={112}
              height={140}
              unoptimized
              className="h-28 w-[5.5rem] shrink-0 rounded-lg border border-white/20 object-cover sm:h-36 sm:w-28"
            />
          ) : (
            <div
              aria-hidden
              className="flex h-28 w-[5.5rem] shrink-0 flex-col items-center justify-center rounded-lg border border-white/20 bg-white/10 sm:h-36 sm:w-28"
            >
              <span className="h-10 w-10 rounded-full bg-white/60" />
              <span className="mt-1.5 h-6 w-16 rounded-t-full bg-white/60" />
            </div>
          )}

          <dl className="min-w-0 space-y-2">
            <div>
              <dt className="text-[10px] uppercase tracking-widest text-white/60">
                Full name
              </dt>
              <dd className="break-words text-lg font-bold leading-snug sm:text-xl">
                {card.name}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase tracking-widest text-white/60">
                Membership number
              </dt>
              <dd className="font-mono text-xl font-bold tracking-wide text-[#e3c46f] sm:text-2xl">
                {card.memberNo ?? "Pending"}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase tracking-widest text-white/60">
                Status
              </dt>
              <dd className={`font-semibold ${status.className}`}>
                {status.label}
              </dd>
            </div>
          </dl>
        </div>

        <div className="mx-auto shrink-0 rounded-xl bg-white p-2 sm:mx-0">
          <div
            className="h-48 w-48 sm:h-36 sm:w-36 [&>svg]:h-full [&>svg]:w-full"
            role="img"
            aria-label="QR code for attendance"
            // Generated on our server from our own link — not user content.
            dangerouslySetInnerHTML={{ __html: card.qrSvg }}
          />
        </div>
      </div>

      <footer className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#d4b25c]/70 pt-3 text-xs">
        <span className="text-[#e3c46f]">Possessing the Nations</span>
        <span className="uppercase tracking-wide text-white/70">
          Show at the entrance
        </span>
      </footer>
    </div>
  );
}

import Link from "next/link";
import { Clock } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import type { Counsellor } from "../counselling.service";
import { PersonAvatar } from "./person-avatar";

/** One counsellor in the directory, with a button to start talking. */
export function CounsellorCard({
  counsellor: c,
  showAction = true,
}: {
  counsellor: Counsellor;
  showAction?: boolean;
}) {
  const firstName = c.name.replace(/^(Elder|Deacon|Deaconess|Pastor|Rev\.?|Dr\.?|Mr\.?|Mrs\.?|Ms\.?)\s+/i, "").split(/\s+/)[0] || c.name;

  return (
    <Card className="flex h-full flex-col p-5">
      <div className="flex items-start gap-4">
        <PersonAvatar name={c.name} url={c.photoUrl} size={64} />
        <div className="min-w-0">
          <h3 className="break-words font-semibold leading-tight">{c.name}</h3>
          {c.title && <p className="mt-0.5 text-sm text-muted-foreground">{c.title}</p>}
          {!c.isAccepting && (
            <Badge tone="warning" className="mt-2">
              Not taking new conversations
            </Badge>
          )}
        </div>
      </div>

      {c.expertise.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Can help with">
          {c.expertise.map((e) => (
            <li key={e}>
              <Badge tone="primary">{e}</Badge>
            </li>
          ))}
        </ul>
      )}

      {c.bio && (
        <p className="mt-3 whitespace-pre-line break-words text-sm text-foreground/80">{c.bio}</p>
      )}
      {c.availability && (
        <p className="mt-3 flex items-start gap-1.5 text-sm text-muted-foreground">
          <Clock aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="break-words">{c.availability}</span>
        </p>
      )}

      {showAction && (
        <div className="mt-auto pt-5">
          {c.isMe ? (
            <p className="text-sm text-muted-foreground">This is you.</p>
          ) : c.isAccepting ? (
            <Link
              href={`/counselling/start/${c.profileId}`}
              className={cn(buttonVariants(), "w-full")}
            >
              Talk to {firstName}
            </Link>
          ) : null}
        </div>
      )}
    </Card>
  );
}

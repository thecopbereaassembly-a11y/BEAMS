import Link from "next/link";
import { Badge, Card } from "@/components/ui/primitives";
import type { ConversationSummary } from "../counselling.service";
import { PersonAvatar } from "./person-avatar";

const when = (iso: string) => {
  const d = new Date(iso);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Accra" }).format(new Date());
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Accra" }).format(d);
  return day === today
    ? d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Accra" })
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Accra" });
};

export function ConversationList({ items }: { items: ConversationSummary[] }) {
  return (
    <ul className="space-y-2">
      {items.map((c) => (
        <li key={c.id}>
          <Link href={`/counselling/c/${c.id}`} className="group block">
            <Card className="flex items-center gap-3 p-3 transition-colors group-hover:border-primary/40 sm:p-4">
              <PersonAvatar name={c.name} url={c.photoUrl} size={44} />
              <div className="min-w-0 flex-1">
                <p className={`break-words leading-tight ${c.unread ? "font-semibold" : "font-medium"}`}>{c.name}</p>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {[c.topic, c.subtitle].filter(Boolean).join(" · ") || "Conversation"}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className="text-xs text-muted-foreground">{when(c.lastMessageAt)}</span>
                {c.unread ? (
                  <Badge tone="primary">New</Badge>
                ) : c.status === "closed" ? (
                  <Badge>Ended</Badge>
                ) : null}
              </div>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
}

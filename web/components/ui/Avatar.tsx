import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar as HumationAvatar } from "@humation/react";
import { humation1 } from "@humation/assets-humation-1";
import { tr } from "@/lib/i18n";

const sizeMap = { xs: 18, sm: 24, md: 32, lg: 36, xl: 56, "2xl": 80 } as const;
type AvatarSize = keyof typeof sizeMap;

function parseHumationUri(uri: string) {
  const withoutScheme = uri.slice("humation://".length);
  const [seedPart, queryPart] = withoutScheme.split("?");
  const params = new URLSearchParams(queryPart ?? "");
  const selections: Record<string, string> = {};
  const colors: Record<string, string> = {};
  for (const slot of ["head", "body", "item", "face", "hat", "glasses"]) {
    const v = params.get(slot);
    if (v) selections[slot] = v;
  }
  for (const c of ["hair", "skin", "outfit", "bg"]) {
    const v = params.get(c);
    if (v) colors[c] = v;
  }
  return {
    seed: seedPart || "kairso",
    selections: Object.keys(selections).length ? selections : undefined,
    colors: Object.keys(colors).length ? colors : undefined,
  };
}

export interface Person {
  id?: string;
  name?: string | null;
  avatar?: string | null;
}

/** Opens a workspace member's profile. Never inside another link or a button. */
export function ProfileLink({ person, className = "", children }: { person: Person; className?: string; children: ReactNode }) {
  if (!person.id) return children;
  return (
    <Link
      href={`/profile/${person.id}`}
      // The card or row around it may be draggable or clickable itself.
      draggable={false}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      aria-label={tr().profilePage.viewOf(person.name ?? "")}
      className={`pointer-events-auto rounded-full hover:opacity-85 ${className || "inline-flex shrink-0"}`}
    >
      {children}
    </Link>
  );
}

export function Avatar({
  person,
  size = "sm",
  ring = false,
  link = false,
}: {
  person: Person;
  size?: AvatarSize;
  ring?: boolean;
  /** Click to open the member's profile. */
  link?: boolean;
}) {
  if (link) return <ProfileLink person={person}><Avatar person={person} size={size} ring={ring} /></ProfileLink>;
  const px = sizeMap[size];
  const name = person.name ?? "";
  const style = { width: px, height: px, boxShadow: ring ? "0 0 0 2px var(--surface)" : undefined };
  if (person.avatar && !person.avatar.startsWith("humation://")) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={person.avatar} alt="" title={name} style={style} className="inline-block shrink-0 rounded-full object-cover" />;
  }
  const hum = person.avatar?.startsWith("humation://")
    ? parseHumationUri(person.avatar)
    : { seed: person.id || name || "kairso", selections: undefined, colors: undefined };
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full"
      style={style}
      title={name}
    >
      <HumationAvatar
        assets={humation1}
        seed={hum.seed}
        selections={hum.selections}
        colors={hum.colors}
        size={px}
      />
    </span>
  );
}

export function AvatarPlaceholder({ size = "sm" }: { size?: AvatarSize }) {
  const px = sizeMap[size];
  return (
    <span
      className="inline-flex shrink-0 rounded-full border border-dashed border-line-strong"
      style={{ width: px, height: px }}
      role="img"
      aria-label={tr().ui.unassigned}
    />
  );
}

export function AvatarGroup({ people, max = 3, size = "sm", link = false }: { people: Person[]; max?: number; size?: AvatarSize; link?: boolean }) {
  if (people.length === 0) return <AvatarPlaceholder size={size} />;
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;
  const px = sizeMap[size];
  return (
    <span className="flex items-center" aria-label={people.map((p) => p.name).join(", ")}>
      {shown.map((p, i) => (
        <span key={p.id ?? i} style={{ marginLeft: i === 0 ? 0 : -7 }}>
          <Avatar person={p} size={size} ring link={link} />
        </span>
      ))}
      {rest > 0 && (
        <span
          className="inline-flex items-center justify-center rounded-full bg-hover text-[11px] font-semibold text-ink-2"
          style={{ width: px, height: px, marginLeft: -6, boxShadow: "0 0 0 2px var(--surface)" }}
        >
          +{rest}
        </span>
      )}
    </span>
  );
}

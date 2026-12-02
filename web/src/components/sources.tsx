import { ArrowUpRight } from "lucide-react";

/** Les sources d'une réponse, en liens cliquables (US-3.2), partagées par les questions et les parcours. */
export function Sources({ urls }: { urls: string[] }) {
  if (urls.length === 0) {
    return (
      <p className="mt-4 rounded-xl bg-warn-soft p-3 text-sm text-warn">
        Aucune source citée : le tuteur préfère ne rien inventer.
      </p>
    );
  }
  return (
    <section className="mt-4 border-t border-border pt-3">
      <h2 className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Sources</h2>
      <ul>
        {urls.map((url) => (
          <li key={url}>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center gap-1 font-semibold break-all text-primary underline-offset-4 hover:underline"
            >
              <ArrowUpRight className="size-4 shrink-0" aria-hidden />
              {displayUrl(url)}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** URL lisible : sans « https:// » ni accents encodés. */
function displayUrl(url: string): string {
  const short = url.replace(/^https?:\/\//, "");
  try {
    return decodeURI(short);
  } catch {
    return short;
  }
}

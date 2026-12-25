import { ChevronDown } from "lucide-react";
import type { PublicEpic, PublicMilestone, PublicStory, StoryStatus } from "../../../src/cockpit/types.ts";
import { InlineText } from "@/components/rich-text";
import { countDone, formatDate } from "@/lib/cockpit";

const STATUS: Record<StoryStatus, { label: string; className: string }> = {
  done: { label: "Fait", className: "bg-success-soft text-success" },
  in_progress: { label: "En cours", className: "bg-warn-soft text-warn" },
  todo: { label: "À faire", className: "border border-border text-muted-foreground" },
};

/** Un jalon : son but, son avancement, et ses EPIC à déplier. */
export function Milestone({ milestone }: { milestone: PublicMilestone }) {
  const { done, total } = countDone(milestone.epics);
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h3 className="text-xl font-bold">
          {milestone.id} · {milestone.title}
        </h3>
        <p className="text-muted-foreground">{milestone.goal}</p>
        <p className="mt-1 text-sm font-semibold">
          {total > 0 ? `${done} US terminée${done > 1 ? "s" : ""} sur ${total}` : "Pas encore découpé en US"}
          {milestone.targetDate && ` · prévu le ${formatDate(milestone.targetDate)}`}
        </p>
      </div>
      {milestone.epics.map((epic) => (
        <Epic key={epic.id} epic={epic} />
      ))}
    </section>
  );
}

/** Un EPIC replié par défaut. <details> est natif : il marche au clavier et sans JavaScript. */
function Epic({ epic }: { epic: PublicEpic }) {
  const { done, total } = countDone([epic]);
  return (
    <details className="group rounded-2xl border border-border bg-card shadow-card">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-2xl p-4 focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        <span className="flex-1">
          <span className="block font-bold">{epic.title}</span>
          <span className="block text-sm text-muted-foreground">{epic.description}</span>
        </span>
        <span className="text-sm font-semibold whitespace-nowrap">
          {done}/{total}
          <span className="sr-only"> US terminées</span>
        </span>
        <ChevronDown className="size-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <ul className="divide-y divide-border border-t border-border px-4">
        {epic.stories.map((story) => (
          <Story key={story.id} story={story} />
        ))}
      </ul>
    </details>
  );
}

function Story({ story }: { story: PublicStory }) {
  const status = STATUS[story.status];
  return (
    <li className="flex flex-col gap-2 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2 py-1 text-xs font-semibold ${status.className}`}>{status.label}</span>
        <span className="text-xs text-muted-foreground">
          {story.id} · taille {story.size}
          {story.doneAt && ` · ${formatDate(story.doneAt)}`}
        </span>
      </div>
      <h4 className="font-bold">{story.title}</h4>
      <p className="text-sm text-muted-foreground">
        <InlineText text={story.story} />
      </p>
      {story.criteria.length > 0 && (
        <div className="text-sm">
          <p className="font-semibold">Critères d&apos;acceptation</p>
          <ul className="mt-1 flex list-disc flex-col gap-1 pl-5">
            {story.criteria.map((criterion) => (
              <li key={criterion} className="break-words">
                <InlineText text={criterion} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

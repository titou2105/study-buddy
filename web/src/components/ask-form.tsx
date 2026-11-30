"use client";

import { ArrowUpRight, LoaderCircle } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_QUESTION_LENGTH, type AskResponse } from "@/lib/ask-types";

export interface SubjectChip {
  id: string;
  label: string;
  /** Une question d'exemple, mise dans le champ quand on clique sur le sujet. */
  example: string;
}

/** Ce que la zone de réponse affiche : rien, chargement, erreur, ou la réponse. */
type State =
  | { kind: "idle" }
  | { kind: "loading"; question: string }
  | { kind: "error"; message: string }
  | { kind: "answer"; question: string; text: string; sources: string[] };

/** Le champ de question et la réponse sourcée (US-3.2). */
export function AskForm({ subjects }: { subjects: SubjectChip[] }) {
  const [question, setQuestion] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });
  const loading = state.kind === "loading";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const asked = question.trim();
    if (!asked || loading) return;
    setState({ kind: "loading", question: asked });
    setState(await ask(asked));
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={onSubmit} className="glass flex gap-2 rounded-2xl p-2">
        <label htmlFor="question" className="sr-only">
          Ta question
        </label>
        <Input
          id="question"
          name="question"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={MAX_QUESTION_LENGTH}
          placeholder="Ex. : comment annuler mon dernier commit ?"
          autoComplete="off"
          className="h-11 rounded-xl text-base"
        />
        <Button type="submit" disabled={loading || !question.trim()} className="h-11 rounded-xl px-4 font-bold shadow-glow">
          {loading ? <LoaderCircle className="animate-spin" aria-hidden /> : null}
          Demander
        </Button>
      </form>

      <ul className="flex flex-wrap gap-2" aria-label="Sujets disponibles (un clic propose une question d'exemple)">
        {subjects.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => setQuestion(s.example)}
              className="glass-2 min-h-9 rounded-full px-3 text-xs font-medium text-muted-foreground transition hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
            >
              {s.label}
            </button>
          </li>
        ))}
      </ul>

      <AnswerArea state={state} />
    </div>
  );
}

/** Envoie la question à la route serveur et traduit le résultat en état d'affichage. */
async function ask(question: string): Promise<State> {
  try {
    const res = await fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    });
    const data = (await res.json()) as AskResponse;
    if ("error" in data) return { kind: "error", message: data.error };
    return { kind: "answer", question, ...data };
  } catch {
    return { kind: "error", message: "Impossible de joindre le tuteur. Vérifie ta connexion et réessaie." };
  }
}

function AnswerArea({ state }: { state: State }) {
  if (state.kind === "idle") {
    return (
      <p className="px-1 text-sm text-muted-foreground">
        Choisis un sujet pour un exemple, ou écris ta propre question.
      </p>
    );
  }
  if (state.kind === "loading") {
    return (
      <article className="glass rounded-2xl p-4" aria-busy="true">
        <p className="mb-2 font-bold">{state.question}</p>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" aria-hidden />
          Le tuteur lit ses sources…
        </p>
      </article>
    );
  }
  if (state.kind === "error") {
    return (
      <p role="alert" className="rounded-2xl bg-danger-soft p-4 text-sm text-destructive">
        {state.message}
      </p>
    );
  }
  return (
    <article className="glass rounded-2xl p-4" aria-live="polite">
      <p className="mb-2 font-bold">{state.question}</p>
      <p className="whitespace-pre-wrap break-words">{state.text}</p>
      <Sources urls={state.sources} />
    </article>
  );
}

function Sources({ urls }: { urls: string[] }) {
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

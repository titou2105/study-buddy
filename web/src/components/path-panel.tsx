"use client";

import { LoaderCircle, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Notice } from "@/components/notice";
import { Sources } from "@/components/sources";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_QUESTION_LENGTH, PATH_MAX_TURNS, type AskResponse, type PathTurn, type TutorAnswer } from "@/lib/ask-types";
import { clearPath, loadPath, savePath, type SavedPath } from "@/lib/path-storage";

export interface PathSubject {
  id: string;
  label: string;
}

/** Ce qui est en train de se passer : rien, ou une étape envoyée au tuteur (avec le message du visiteur). */
type Pending = { kind: "none" } | { kind: "start"; label: string } | { kind: "message"; text: string };

/** Le mode parcours dans la page (US-3.5) : un fil qui survit au rechargement de la page. */
export function PathPanel({ subjects }: { subjects: PathSubject[] }) {
  const [path, setPath] = useState<SavedPath | undefined>();
  const [pending, setPending] = useState<Pending>({ kind: "none" });
  const [error, setError] = useState<string | undefined>();
  /** Plan refusé faute de source : affiché, jamais ajouté au fil ni enregistré (US-5.1). */
  const [refusedPlan, setRefusedPlan] = useState<PathTurn | undefined>();
  const [message, setMessage] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const busy = pending.kind !== "none";

  // Le stockage n'existe que dans le navigateur : on le relit après le premier affichage.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- synchronisation unique avec localStorage
    setPath(loadPath());
  }, []);

  // Après chaque nouveau message, on garde le bas du fil visible.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [path?.turns.length, pending.kind]);

  function update(next: SavedPath | undefined) {
    setPath(next);
    if (next) savePath(next);
    else clearPath();
  }

  async function start(subject: PathSubject) {
    if (busy) return;
    setError(undefined);
    setRefusedPlan(undefined);
    setPending({ kind: "start", label: subject.label });
    const result = await callPath({ topic: subject.id, history: [] });
    setPending({ kind: "none" });
    if ("error" in result) return setError(result.error);
    if (result.planRefused) return setRefusedPlan(tutorTurn(result));
    update({ topic: subject.id, label: subject.label, turns: [tutorTurn(result)] });
  }

  async function send(text: string) {
    const sent = text.trim();
    if (!path || !sent || busy) return;
    if (path.turns.length + 2 > PATH_MAX_TURNS) {
      return setError("Ce parcours est arrivé au bout de sa mémoire. Lance un nouveau parcours.");
    }
    setError(undefined);
    setRefusedPlan(undefined);
    setPending({ kind: "message", text: sent });
    const history = path.turns.map(({ role, text }) => ({ role, text }));
    const result = await callPath({ topic: path.topic, history, message: sent });
    setPending({ kind: "none" });
    if ("error" in result) return setError(result.error);
    // Un parcours commencé en démo redemande un plan quand le vrai tuteur revient : il peut donc être refusé ici.
    if (result.planRefused) return setRefusedPlan(tutorTurn(result));
    setMessage("");
    update({ ...path, turns: [...path.turns, { role: "user", text: sent }, tutorTurn(result)] });
  }

  function reset() {
    update(undefined);
    setError(undefined);
    setRefusedPlan(undefined);
    setMessage("");
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(message);
  }

  if (!path) {
    return (
      <div className="flex flex-col gap-4">
        <p className="px-1 text-sm text-muted-foreground">
          Choisis un sujet : le tuteur te propose un plan, puis une leçon à la fois, chacune avec sa source.
        </p>
        <ul className="flex flex-wrap gap-2" aria-label="Lancer un parcours sur un sujet">
          {subjects.map((s) => (
            <li key={s.id}>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => void start(s)}
                className="min-h-11 rounded-xl px-4 font-semibold"
              >
                Parcours {s.label}
              </Button>
            </li>
          ))}
        </ul>
        {pending.kind === "start" && <Loading text={`Le tuteur prépare le parcours ${pending.label}…`} />}
        {refusedPlan && <TurnView turn={refusedPlan} />}
        {error && <ErrorAlert message={error} />}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Parcours : {path.label}</h2>
        <Button variant="outline" onClick={reset} disabled={busy} className="min-h-11 rounded-xl px-4">
          <RotateCcw aria-hidden />
          Nouveau parcours
        </Button>
      </div>

      <ol className="flex flex-col gap-3" aria-label="Fil du parcours">
        {path.turns.map((turn, i) => (
          <li key={i}>
            <TurnView turn={turn} />
          </li>
        ))}
        {pending.kind === "message" && (
          <li className="flex flex-col gap-3">
            <TurnView turn={{ role: "user", text: pending.text }} />
            <Loading text="Le tuteur lit ses sources…" />
          </li>
        )}
      </ol>
      {refusedPlan && <TurnView turn={refusedPlan} />}
      {error && <ErrorAlert message={error} />}

      <form onSubmit={onSubmit} className="glass flex flex-wrap gap-2 rounded-2xl p-2">
        <label htmlFor="path-message" className="sr-only">
          Ton message au tuteur
        </label>
        <Input
          id="path-message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={MAX_QUESTION_LENGTH}
          placeholder="Ta réponse ou ta question…"
          autoComplete="off"
          className="h-11 min-w-0 flex-1 basis-48 rounded-xl text-base"
        />
        <div className="flex gap-2">
          <Button type="submit" variant="outline" disabled={busy || !message.trim()} className="h-11 rounded-xl px-4">
            Envoyer
          </Button>
          <Button
            type="button"
            disabled={busy}
            onClick={() => void send("suivant")}
            className="h-11 rounded-xl px-4 font-bold shadow-glow"
          >
            {busy ? <LoaderCircle className="animate-spin" aria-hidden /> : null}
            Suivant
          </Button>
        </div>
      </form>
      <div ref={bottomRef} />
    </div>
  );
}

function TurnView({ turn }: { turn: PathTurn }) {
  if (turn.role === "user") {
    return (
      <p className="ml-auto w-fit max-w-[85%] rounded-2xl bg-accent-soft px-4 py-2 break-words text-foreground">
        {turn.text}
      </p>
    );
  }
  return (
    <article className="glass rounded-2xl p-4">
      <Notice text={turn.notice} />
      <p className="whitespace-pre-wrap break-words">{turn.text}</p>
      <Sources urls={turn.sources ?? []} />
    </article>
  );
}

function Loading({ text }: { text: string }) {
  return (
    <p className="flex items-center gap-2 px-1 text-sm text-muted-foreground" aria-busy="true">
      <LoaderCircle className="size-4 animate-spin" aria-hidden />
      {text}
    </p>
  );
}

function ErrorAlert({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-2xl bg-danger-soft p-4 text-sm text-destructive">
      {message}
    </p>
  );
}

function tutorTurn(answer: TutorAnswer): PathTurn {
  return { role: "tutor", text: answer.text, sources: answer.sources, notice: answer.notice };
}

/** Envoie une étape à la route serveur ; une panne réseau devient un message lisible. */
async function callPath(body: { topic: string; history: { role: string; text: string }[]; message?: string }) {
  try {
    const res = await fetch("/api/path", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return (await res.json()) as AskResponse;
  } catch {
    return { error: "Impossible de joindre le tuteur. Vérifie ta connexion et réessaie." };
  }
}

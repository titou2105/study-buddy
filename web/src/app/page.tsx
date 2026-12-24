import type { SubjectChip } from "@/components/ask-form";
import { HomeTabs } from "@/components/home-tabs";
import { ModeBanner } from "@/components/mode-banner";
import { ThemeToggle } from "@/components/theme-toggle";
import { DAILY_QUESTION_LIMIT, readOnlineConfig, SUBJECTS } from "@/lib/engine";

/** Une question d'exemple par sujet (cliquer sur un sujet la met dans le champ). */
const EXAMPLES: Record<string, string> = {
  git: "Comment créer une branche git ?",
  aws: "À quoi sert S3 sur AWS ?",
  maths: "Qu'est-ce qu'une dérivée en maths ?",
  histoire: "Qu'est-ce que la Révolution française ?",
};

/** Page d'accueil : poser une question (US-3.2) ou suivre un parcours (US-3.5), toujours avec les sources. */
export default function Home() {
  const { engine } = readOnlineConfig(process.env);
  const subjects: SubjectChip[] = SUBJECTS.map((s) => ({
    id: s.id,
    label: s.label,
    example: EXAMPLES[s.id] ?? `Une question sur ${s.label} ?`,
  }));

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pb-12">
      <header className="flex items-center justify-between py-4">
        <p className="text-lg font-extrabold tracking-tight">Study Buddy</p>
        <ThemeToggle />
      </header>

      <main className="flex flex-col gap-6 pt-6 sm:pt-12">
        <div className="flex flex-col items-start gap-3">
          <ModeBanner mode={engine.llm} dailyLimit={DAILY_QUESTION_LIMIT} />
          <h1 className="text-3xl leading-tight sm:text-4xl">
            Pose ta question.
            <br />
            <span className="text-primary">Je cite mes sources.</span>
          </h1>
          <p className="text-muted-foreground">
            Un tuteur qui ne t&apos;invente rien : chaque réponse s&apos;appuie sur un site de confiance, avec son lien.
          </p>
        </div>
        <HomeTabs subjects={subjects} />
      </main>
    </div>
  );
}

import { guessSubject } from "../config/subjects.ts";
import { MOCK_PAGES } from "../mocks/pages.ts";
import type { DocPage, SourceProvider } from "./types.ts";

/** Renvoie une page fictive du bon sujet, sans aucun accès réseau. */
export class MockSourceProvider implements SourceProvider {
  async fetchPage(url: string): Promise<DocPage> {
    const exact = Object.values(MOCK_PAGES).find((p) => p.url === url);
    if (exact) return exact;

    const subject = guessSubject(url);
    const page = subject ? MOCK_PAGES[subject.id] : undefined;
    if (!page) throw new Error(`Aucune page mock pour : ${url}`);
    return page;
  }
}

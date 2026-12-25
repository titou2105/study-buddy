import type { PublicSection } from "../../../src/cockpit/types.ts";

/** Affiche le **gras** et le `code` du markdown. React échappe le reste : aucun HTML n'est injecté. */
export function InlineText({ text }: { text: string }) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, index) => {
    if (part.startsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`")) {
      return (
        <code key={index} className="font-mono text-sm break-words">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

/** Les paragraphes et les listes d'une section de la vision. */
export function RichText({ blocks }: Pick<PublicSection, "blocks">) {
  return (
    <div className="flex flex-col gap-3">
      {blocks.map((block, index) => {
        if (block.kind === "paragraph") {
          return (
            <p key={index}>
              <InlineText text={block.text} />
            </p>
          );
        }
        const List = block.kind === "numbers" ? "ol" : "ul";
        return (
          <List key={index} className={`flex flex-col gap-2 pl-5 ${block.kind === "numbers" ? "list-decimal" : "list-disc"}`}>
            {block.items.map((item) => (
              <li key={item}>
                <InlineText text={item} />
              </li>
            ))}
          </List>
        );
      })}
    </div>
  );
}

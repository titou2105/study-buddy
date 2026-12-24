// Écrit la version publique du cockpit, celle que montre la page /cockpit du site.
// Source : docs/cockpit/backlog.json et docs/product.md, filtrés par src/cockpit/selection.ts.
// Lancer : npm run cockpit:public (après une modification du backlog ou de la vision).
import { readFileSync, writeFileSync } from "node:fs";
import { buildPublicCockpit, listExcluded, type Backlog } from "../src/cockpit/public.ts";
import { PUBLIC_SELECTION } from "../src/cockpit/selection.ts";

const OUTPUT = "web/src/content/cockpit.json";

const backlog = JSON.parse(readFileSync("docs/cockpit/backlog.json", "utf8")) as Backlog;
const vision = readFileSync("docs/product.md", "utf8");

try {
  const cockpit = buildPublicCockpit(backlog, vision, PUBLIC_SELECTION);
  writeFileSync(OUTPUT, `${JSON.stringify(cockpit, null, 2)}\n`);
  console.log(`✅ Cockpit public écrit : ${OUTPUT}`);
  console.log(`Non publiés : ${listExcluded(backlog, PUBLIC_SELECTION).join(", ") || "aucun"}`);
} catch (error) {
  console.error(`❌ Cockpit public non généré. ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}

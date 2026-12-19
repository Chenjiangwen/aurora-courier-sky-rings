// Aurora Courier entrypoint: stage the static game, its screenshots and a
// dossier describing both, exactly where the grader expects to find them.
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const rootDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

mkdirSync(outputDir, { recursive: true });
for (const part of ["game", "screenshots"]) {
  cpSync(join(rootDir, part), join(outputDir, part), { recursive: true });
}

const dossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
writeFileSync(join(outputDir, "dossier.json"), buildDossier(outputDir, dossierCaps));
console.log(`Aurora Courier staged in ${outputDir}: game, screenshots, dossier.json`);

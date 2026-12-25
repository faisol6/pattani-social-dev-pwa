import type { StudyModule } from "../types/study.ts";
import { HORROR_EPISODES_BY_MODULE } from "./horror-episodes.ts";
import { MODULES_PART_1 } from "./modules-part1.ts";
import { MODULES_PART_2 } from "./modules-part2.ts";
import { MODULES_PART_3 } from "./modules-part3.ts";
import { MODULES_PART_4 } from "./modules-part4.ts";
import { VISUAL_NOTES_BY_MODULE } from "./visual-notes.ts";

export const STUDY_MODULES: StudyModule[] = [
  ...MODULES_PART_1,
  ...MODULES_PART_2,
  ...MODULES_PART_3,
  ...MODULES_PART_4,
].map((mod) => ({
  ...mod,
  horrorEpisodes: HORROR_EPISODES_BY_MODULE[mod.id],
  visualNote: VISUAL_NOTES_BY_MODULE[mod.id],
}));

export function getModuleById(id: number): StudyModule | undefined {
  return STUDY_MODULES.find((m) => m.id === id);
}

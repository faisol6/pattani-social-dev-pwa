import type { StudyModule } from "../types/study.ts";
import { MODULES_PART_1 } from "./modules-part1.ts";
import { MODULES_PART_2 } from "./modules-part2.ts";
import { MODULES_PART_3 } from "./modules-part3.ts";

export const STUDY_MODULES: StudyModule[] = [
  ...MODULES_PART_1,
  ...MODULES_PART_2,
  ...MODULES_PART_3,
];

export function getModuleById(id: number): StudyModule | undefined {
  return STUDY_MODULES.find((m) => m.id === id);
}

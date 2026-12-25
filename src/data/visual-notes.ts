import type { VisualNotePage } from "../types/study.ts";
import { VISUAL_NOTES_PART_1 } from "./visual-notes-part1.ts";
import { VISUAL_NOTES_PART_2 } from "./visual-notes-part2.ts";
import { VISUAL_NOTES_PART_3 } from "./visual-notes-part3.ts";
import { VISUAL_NOTES_PART_4 } from "./visual-notes-part4.ts";

export const VISUAL_NOTES_BY_MODULE: Record<number, VisualNotePage> = {
  ...VISUAL_NOTES_PART_1,
  ...VISUAL_NOTES_PART_2,
  ...VISUAL_NOTES_PART_3,
  ...VISUAL_NOTES_PART_4,
};

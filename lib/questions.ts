import data from "@/data/questions.json";

export type Question = { id: number; category: string; text: string };
export const QUESTIONS = data as Question[];

export const CATEGORY_LABEL: Record<string, string> = {
  vtipna: "Pro zasmání",
  hluboka: "Do hloubky",
  vzpominka: "Vzpomínka",
  hypoteticka: "Co kdyby…",
  radeji: "Co bys raději",
};

export function questionAt(index: number): Question {
  return QUESTIONS[((index % QUESTIONS.length) + QUESTIONS.length) % QUESTIONS.length];
}

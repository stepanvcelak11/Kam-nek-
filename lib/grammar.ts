import type { Profile } from "./types";

/** Rodový tvar: g(p, "odpověděl", "odpověděla") → podle profilu, jinak "odpověděl(a)". */
export function g(p: Pick<Profile, "gender">, masculine: string, feminine: string) {
  if (p.gender === "f") return feminine;
  if (p.gender === "m") return masculine;
  return feminine.startsWith(masculine) ? `${masculine}(${feminine.slice(masculine.length)})` : `${masculine}/${feminine}`;
}

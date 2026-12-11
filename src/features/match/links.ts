import { buildQuery } from "@/features/format";
import type { MatchResponse } from "@/server/api-types";

/** Needs Board link pre-filled from an unmatched (or partially matched) search. */
export function needBoardHref(result: MatchResponse): string {
  const draft = result.suggestedNeed;
  return `/potrzeby${buildQuery({
    tytul: draft?.title,
    opis: draft?.description ?? result.query,
    kategoria: draft?.subcategories[0] ?? result.interpretation.subcategories[0],
    dla: draft?.audiences[0] ?? result.interpretation.audiences[0],
  })}#nowa-potrzeba`;
}

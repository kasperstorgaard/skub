// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/** Capped, pure walks over the solver's solution DAGs. */
import type { SolutionDag } from "../../src/game/solver.ts";
import type { Move } from "../../src/game/types.ts";

/** `enumerateSolutions` that stops at `cap` instead of exploding. */
export function walkSolutions(
  dag: SolutionDag,
  cap: number,
): { solutions: Move[][]; capped: boolean } {
  const solutions: Move[][] = [];
  const reversed: Move[] = [];
  let capped = false;

  const walk = (node: number): void => {
    const edges = dag.predecessors.get(node);
    if (!edges) {
      if (solutions.length < cap) solutions.push(reversed.toReversed());
      else capped = true;
      return;
    }
    for (const edge of edges) {
      if (capped) return;
      reversed.push(edge.move);
      walk(edge.from);
      reversed.pop();
    }
  };

  for (const goal of dag.goals) walk(goal);
  return { solutions, capped };
}

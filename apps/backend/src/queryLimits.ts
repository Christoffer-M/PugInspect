import { GraphQLError } from "graphql";
import type { FragmentDefinitionNode, SelectionSetNode, ValidationRule } from "graphql";

type Limits = {
  /** Top-level fields. Each is a lookup of its own and can cost many upstream
   *  requests (a Forever character: nine), so this is the limit that protects
   *  the API budgets. Our own queries all use one. */
  lookups: number;
  /** Every field, nested ones included: a plain size limit. */
  fields: number;
  depth: number;
};

type Cost = { lookups: number; fields: number; depth: number };

/**
 * Rejects oversized queries before anything resolves. Aliases count one by one
 * and fragments count wherever they are used, so neither gets around a limit.
 *
 * Fields starting with `__` are free: they cost nothing upstream, and
 * introspection (off in production) is deeper than any real query.
 */
export function queryLimits(limits: Limits): ValidationRule {
  return (context) => ({
    Document(document) {
      const fragments = new Map<string, FragmentDefinitionNode>();
      for (const d of document.definitions) if (d.kind === "FragmentDefinition") fragments.set(d.name.value, d);

      // Each fragment is measured once: nested spreads would otherwise take
      // exponential time to walk.
      const measured = new Map<string, Cost>();
      const fragmentCost = (name: string): Cost => {
        const known = measured.get(name);
        if (known) return known;
        // Also what a cycle gets; graphql's own rules reject those.
        measured.set(name, { lookups: 0, fields: 0, depth: 0 });
        const cost = selectionCost(fragments.get(name)?.selectionSet);
        measured.set(name, cost);
        return cost;
      };

      const selectionCost = (set: SelectionSetNode | undefined): Cost => {
        const total: Cost = { lookups: 0, fields: 0, depth: 0 };
        for (const s of set?.selections ?? []) {
          let cost: Cost;
          if (s.kind === "Field") {
            if (s.name.value.startsWith("__")) continue;
            const inner = selectionCost(s.selectionSet);
            cost = { lookups: 1, fields: 1 + inner.fields, depth: 1 + inner.depth };
          } else {
            cost = s.kind === "InlineFragment" ? selectionCost(s.selectionSet) : fragmentCost(s.name.value);
          }
          total.lookups += cost.lookups;
          total.fields += cost.fields;
          total.depth = Math.max(total.depth, cost.depth);
        }
        return total;
      };

      for (const operation of document.definitions) {
        if (operation.kind !== "OperationDefinition") continue;
        const cost = selectionCost(operation.selectionSet);
        const reject = (what: string) =>
          context.reportError(new GraphQLError(`Query exceeds maximum ${what}`, { nodes: operation }));
        if (cost.lookups > limits.lookups) reject(`of ${limits.lookups} top-level fields`);
        if (cost.fields > limits.fields) reject(`field count of ${limits.fields}`);
        if (cost.depth > limits.depth) reject(`depth of ${limits.depth}`);
      }
    },
  });
}

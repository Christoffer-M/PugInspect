import { describe, expect, it } from "vitest";
import { buildSchema, getIntrospectionQuery, parse, validate } from "graphql";
import { queryLimits } from "./queryLimits.js";

const schema = buildSchema(`
  type Query { node(id: Int): Node }
  type Node { a: Int b: Int c: Int node: Node }
`);
const errors = (query: string) =>
  validate(schema, parse(query), [queryLimits({ lookups: 2, fields: 10, depth: 4 })]).map((e) => e.message);

const TOO_MANY_LOOKUPS = "Query exceeds maximum of 2 top-level fields";
const TOO_MANY_FIELDS = "Query exceeds maximum field count of 10";
const TOO_DEEP = "Query exceeds maximum depth of 4";

describe("queryLimits", () => {
  it("allows a query on every limit", () => {
    expect(errors("{ x: node { a b c node { a node { a } } } y: node { a } }")).toEqual([]);
  });

  it("counts aliased lookups one by one", () => {
    expect(errors("{ x: node { a } y: node { a } z: node { a } }")).toEqual([TOO_MANY_LOOKUPS]);
  });

  it("counts lookups inside named and inline fragments", () => {
    const lookups = "x: node { a } y: node { a } z: node { a }";
    expect(errors(`{ ...F } fragment F on Query { ${lookups} }`)).toEqual([TOO_MANY_LOOKUPS]);
    expect(errors(`{ ... on Query { ${lookups} } }`)).toEqual([TOO_MANY_LOOKUPS]);
  });

  it("counts a fragment's fields every time it is used", () => {
    const query = (uses: number) =>
      `{ node { ${Array.from({ length: uses }, (_, i) => `n${i}: node { ...F }`).join(" ")} } } fragment F on Node { a b c }`;
    expect(errors(query(2))).toEqual([]); // 1 + 2 * 4
    expect(errors(query(3))).toEqual([TOO_MANY_FIELDS]);
  });

  it("measures depth through fragments", () => {
    expect(errors("{ node { node { ...F } } } fragment F on Node { node { node { a } } }")).toEqual([TOO_DEEP]);
  });

  it("measures doubling fragments quickly, and survives a cycle", () => {
    const doubling = Array.from({ length: 60 }, (_, i) => `fragment F${i} on Node { ...F${i + 1} ...F${i + 1} }`).join(" ");
    expect(errors(`{ node { ...F0 } } ${doubling} fragment F60 on Node { a }`)).toEqual([TOO_MANY_FIELDS]);
    expect(errors("{ node { ...A } } fragment A on Node { ...B } fragment B on Node { a ...A }")).toEqual([]);
  });

  it("leaves introspection alone", () => {
    expect(errors(getIntrospectionQuery())).toEqual([]);
    expect(errors("{ __typename node { __typename a } }")).toEqual([]);
  });
});

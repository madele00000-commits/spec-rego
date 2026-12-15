// L069-graph: graph.reachable. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/graph.go: the graph is an object or array of neighbours — each node's value the collection of
// nodes it reaches directly — and the answer is the set of every node reachable from the initial set, the
// initial nodes included when the graph's own edges reach them.

import { operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isArray, isObject, isSet, setOf } from '../core/value.js';

defineBuiltin('graph.reachable', {
  fn: ([graph, initial]) => {
    if (!isObject(graph) && !isArray(graph)) throw operandTypeError('graph.reachable', 1, graph, 'object', 'array');
    if (!isArray(initial) && !isSet(initial)) throw operandTypeError('graph.reachable', 2, initial, 'set', 'array');
    const collected = [];
    const queue = [];
    const seen = new Set();
    const keyOf = (v) => JSON.stringify(v && v.text !== undefined ? { n: v.text } : v);
    for (const start of isArray(initial) ? initial : initial.values()) {
      queue.push(start);
    }
    while (queue.length > 0) {
      const node = queue.shift();
      const key = keyOf(node);
      if (seen.has(key)) continue;
      seen.add(key);
      collected.push(node);
      let neighbours;
      if (isObject(graph)) neighbours = graph.get(node);
      else if (typeof node === 'object' && node !== null && node.text !== undefined && /^[0-9]+$/.test(node.text)) neighbours = graph[Number(node.text)];
      if (isArray(neighbours) || isSet(neighbours)) {
        for (const next of isArray(neighbours) ? neighbours : neighbours.values()) queue.push(next);
      }
    }
    return setOf(collected);
  },
});

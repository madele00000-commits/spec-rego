// L069-graph: graph.reachable. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/graph.go: the graph is an object or array of neighbours — each node's value the collection of
// nodes it reaches directly — and the answer is the set of every node reachable from the initial set, the
// initial nodes included when the graph's own edges reach them.

import { operandError, operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { arrayOf, isArray, isObject, isSet, objectOf, setOf, typeName } from '../core/value.js';

defineBuiltin('graph.reachable', {
  fn: ([graph, initial]) => {
    if (!isObject(graph)) throw operandTypeError('graph.reachable', 1, graph, 'object');
    if (!isArray(initial) && !isSet(initial)) throw operandError('graph.reachable', 2, `must be {array, set} but got ${typeName(initial)}`);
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
      const neighbours = graph.get(node);
      if (neighbours === undefined) continue;
      collected.push(node);
      if (isArray(neighbours) || isSet(neighbours)) {
        for (const next of isArray(neighbours) ? neighbours : neighbours.values()) queue.push(next);
      }
    }
    return setOf(collected);
  },
});

defineBuiltin('graph.reachable_paths', {
  fn: ([graph, initial]) => {
    if (!isObject(graph)) throw operandTypeError('graph.reachable_paths', 1, graph, 'object');
    if (!isArray(initial) && !isSet(initial)) {
      throw operandError('graph.reachable_paths', 2, `must be {array, set} but got ${typeName(initial)}`);
    }
    const paths = new Map();
    const keyOfV = (v) => JSON.stringify(v && v.text !== undefined ? { n: v.text } : v);
    const queue = [];
    for (const start of isArray(initial) ? initial : initial.values()) {
      if (graph.get(start) !== undefined) {
        queue.push([start, [start]]);
      }
    }
    const visited = new Set();
    while (queue.length > 0) {
      const [node, path] = queue.shift();
      const key = keyOfV(node);
      if (visited.has(key)) continue;
      visited.add(key);
      if (!paths.has(key)) paths.set(key, { node, list: [] });
      paths.get(key).list.push(arrayOf(path));
      const neighbours = graph.get(node);
      if (isArray(neighbours) || isSet(neighbours)) {
        for (const next of isArray(neighbours) ? neighbours : neighbours.values()) {
          queue.push([next, [...path, next]]);
        }
      }
    }
    return objectOf([...paths.values()].map(({ node, list }) => [node, arrayOf(list)]));
  },
});

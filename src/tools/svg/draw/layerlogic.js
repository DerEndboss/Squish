// Pure helpers of the layer list.

/** Flat rows of the tree, top layer first. Collapsed groups hide their children. */
export function layerRows(nodes, collapsed, depth = 0, out = []) {
  for (const n of [...nodes].reverse()) {
    out.push({ node: n, depth });
    if (n.type === "group" && !collapsed.has(n.id)) layerRows(n.children, collapsed, depth + 1, out);
  }
  return out;
}

/** Where a pointer at (y) inside a row of the given box would drop: above the row, into a group, or below it. */
export function dropWhere(y, rect, isGroup) {
  const f = (y - rect.top) / rect.height;
  if (isGroup && f > 0.3 && f < 0.7) return "into";
  return f < 0.5 ? "after" : "before";
}

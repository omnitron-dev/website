// Lumen emits quoted attributes. Accept both quoting styles and any attribute order.
export function attributes(tag) {
  const result = Object.create(null);
  for (const [, name, value, single] of tag.matchAll(/\s([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    result[name.toLowerCase()] = value ?? single;
  }
  return result;
}

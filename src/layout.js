export function frameOffsets(count, step) {
  return Array.from({ length: count }, (_, frame) => frame * step);
}

export function stripOffset(offsets, position) {
  const index = Math.floor(position);
  const start = offsets[index];
  return start + (position - index) * ((offsets[index + 1] ?? start) - start);
}

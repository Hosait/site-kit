/** A section marker's box on screen (viewport coordinates). */
export type MarkerBox = { top: number; left: number; width: number; height: number }

/** A marker (`[data-vb-block]`) is `display: contents`, so its box is the union of its children's boxes. */
export function boxOf(marker: HTMLElement): MarkerBox | null {
  let top = Infinity, left = Infinity, right = -Infinity, bottom = -Infinity
  for (const child of Array.from(marker.children)) {
    const r = child.getBoundingClientRect()
    if (!r.width && !r.height) continue
    top = Math.min(top, r.top); left = Math.min(left, r.left); right = Math.max(right, r.right); bottom = Math.max(bottom, r.bottom)
  }
  return top === Infinity ? null : { top, left, width: right - left, height: bottom - top }
}

/** The whole button becomes a red square with the number, because the browser's own badges are tiny. */
export function numberIcon(count, size) {
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#d3150f';
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, size * 0.2);
  ctx.fill();
  const label = count > 99 ? '99+' : String(count);
  ctx.fillStyle = '#fff';
  ctx.font = '700 100px "Segoe UI", system-ui, sans-serif';
  const m = ctx.measureText(label);
  const wide = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  const high = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  const tall = (size * 0.74) / high;
  ctx.translate(size / 2, size / 2);
  ctx.scale(Math.min(tall, (size * 0.9) / wide), tall);
  ctx.fillText(label, (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  return ctx.getImageData(0, 0, size, size);
}

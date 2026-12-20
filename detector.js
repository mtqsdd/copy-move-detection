"use strict";

// Quantized grayscale signatures for 8x8 windows sampled every two pixels.
function detect(pixels, width, height) {
  const block = 8;
  const step = 2;
  const gray = new Uint8Array(width * height);
  for (let i = 0; i < gray.length; i++) {
    const p = i * 4;
    gray[i] = Math.floor((77 * pixels[p] + 150 * pixels[p + 1] + 29 * pixels[p + 2]) / 2048);
  }

  const buckets = new Map();
  for (let y = 0; y <= height - block; y += step) {
    for (let x = 0; x <= width - block; x += step) {
      let signature = "";
      let min = 31;
      let max = 0;
      for (let row = 0; row < block; row++) {
        for (let col = 0; col < block; col++) {
          const value = gray[(y + row) * width + x + col];
          signature += String.fromCharCode(65 + value);
          min = Math.min(min, value);
          max = Math.max(max, value);
        }
      }
      if (max - min < 4) continue;
      if (!buckets.has(signature)) buckets.set(signature, []);
      const points = buckets.get(signature);
      if (points.length <= 12) points.push({ x, y });
    }
  }

  const votes = new Map();
  for (const points of buckets.values()) {
    if (points.length > 12) continue;
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      for (let j = i + 1; j < points.length; j++) {
        const dx = points[j].x - a.x;
        const dy = points[j].y - a.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) continue;
        const key = dx + "," + dy;
        if (!votes.has(key)) votes.set(key, { dx, dy, points: [] });
        votes.get(key).points.push(a);
      }
    }
  }

  let result = null;
  for (const { dx, dy, points } of votes.values()) {
    if (points.length < 12 || points.length <= (result?.count || 0)) continue;
    const positions = new Map(points.map(p => [p.y * width + p.x, p]));
    while (positions.size) {
      const first = positions.values().next().value;
      positions.delete(first.y * width + first.x);
      const region = [first];
      let left = first.x;
      let top = first.y;
      let right = left + block;
      let bottom = top + block;
      for (const { x, y } of region) {
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x + block);
        bottom = Math.max(bottom, y + block);
        for (const [nx, ny] of [[x - step, y], [x + step, y], [x, y - step], [x, y + step]]) {
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
          const index = ny * width + nx;
          if (positions.has(index)) {
            region.push(positions.get(index));
            positions.delete(index);
          }
        }
      }
      if (region.length < 12 || region.length <= (result?.count || 0)) continue;
      const w = right - left;
      const h = bottom - top;
      result = { count: region.length, dx, dy, boxes: [
        { x: left, y: top, w, h },
        { x: left + dx, y: top + dy, w, h }
      ] };
    }
  }
  return result;
}

if (typeof module === "object") module.exports = detect;


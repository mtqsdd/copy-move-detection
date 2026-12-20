"use strict";

const file = document.querySelector("#image");
const sample = document.querySelector("#sample");
const run = document.querySelector("#run");
const save = document.querySelector("#save");
const statusLine = document.querySelector("#result");
const preview = document.querySelector("#preview");
const context = preview.getContext("2d", { willReadFrequently: true });
let source = null;
let selection = 0;

async function loadImage(url) {
  const current = ++selection;
  source = null;
  preview.hidden = true;
  run.disabled = true;
  save.disabled = true;
  statusLine.textContent = url ? "正在读取图片…" : "请选择待检图片。";
  if (!url) return;
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch {
    if (current === selection) statusLine.textContent = "无法读取图片，请选择有效的图片文件。";
    return;
  }
  if (current !== selection) return;

  const scale = Math.min(1, 640 / Math.max(image.naturalWidth, image.naturalHeight));
  preview.width = Math.max(1, Math.round(image.naturalWidth * scale));
  preview.height = Math.max(1, Math.round(image.naturalHeight * scale));
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, preview.width, preview.height);
  context.drawImage(image, 0, 0, preview.width, preview.height);
  preview.hidden = false;
  if (Math.min(preview.width, preview.height) < 8 || Math.max(preview.width, preview.height) < 24) {
    statusLine.textContent = "图片太小，无法进行分块匹配。";
    return;
  }
  source = context.getImageData(0, 0, preview.width, preview.height);
  run.disabled = false;
  statusLine.textContent = "已载入 " + preview.width + " × " + preview.height + " 像素" +
    (scale < 1 ? "（已按比例缩放）" : "") + "。";
}

file.addEventListener("change", async () => {
  sample.value = "";
  const chosen = file.files[0];
  if (!chosen) {
    await loadImage("");
    return;
  }
  const url = URL.createObjectURL(chosen);
  try {
    await loadImage(url);
  } finally {
    URL.revokeObjectURL(url);
  }
});

sample.addEventListener("change", () => {
  file.value = "";
  loadImage(sample.value ? "samples/" + sample.value + ".png" : "");
});

run.addEventListener("click", () => {
  const match = detect(source.data, source.width, source.height);
  context.putImageData(source, 0, 0);
  save.disabled = !match;
  if (!match) {
    statusLine.textContent = "未检测到满足条件的重复区域。";
    return;
  }
  const colors = ["#ff922b", "#15d9e5"];
  match.boxes.forEach(({ x, y, w, h }, i) => {
    context.strokeStyle = "#111827";
    context.lineWidth = 5;
    context.strokeRect(x, y, w, h);
    context.strokeStyle = colors[i];
    context.lineWidth = 3;
    context.strokeRect(x, y, w, h);
  });
  const locations = match.boxes.map(({ x, y, w, h }) =>
    "(" + x + ", " + y + ")，" + w + " × " + h);
  statusLine.textContent = "检测到一对疑似重复区域，包含 " + match.count + " 个相邻匹配块。" +
    "\n橙框 " + locations[0] + "\n青框 " + locations[1];
});

save.addEventListener("click", () => {
  const link = document.createElement("a");
  link.href = preview.toDataURL("image/png");
  link.download = "检测标注.png";
  link.click();
});

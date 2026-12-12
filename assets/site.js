// Moves the download for the visitor's device to the front.
function detectPlatform() {
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return "android";
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  if (/Macintosh/i.test(ua)) return navigator.maxTouchPoints > 1 ? "ios" : "mac";
  if (/Windows/i.test(ua)) return "windows";
  return null;
}

const mine = document.querySelector(`.dl[data-platform="${detectPlatform()}"]`);
if (mine) {
  mine.classList.add("mine");
  mine.parentElement.prepend(mine);
}

// Phones can drop an image request, and browsers then show it broken until a reload.
const retries = new WeakMap();

function retryImage(image) {
  const attempt = (retries.get(image) || 0) + 1;
  if (attempt > 4) return;
  retries.set(image, attempt);
  const url = new URL(image.src);
  url.searchParams.set("retry", attempt);
  setTimeout(() => { image.src = url.href; }, attempt * 1000);
}

document.addEventListener("error", (event) => {
  if (event.target.tagName === "IMG") retryImage(event.target);
}, true);

document.querySelectorAll("img").forEach((image) => {
  if (image.complete && image.naturalWidth === 0) retryImage(image);
});

// Screenshot collage: a thumbnail becomes the large picture, and any picture opens the viewer.
const stageImage = document.querySelector(".stage img");
const thumbs = [...document.querySelectorAll(".thumbs a")];
const shots = thumbs.length ? thumbs.map((t) => t.getAttribute("href")) : stageImage ? [stageImage.getAttribute("src")] : [];
let current = 0;

function showOnStage(index) {
  current = index;
  const thumb = thumbs[index];
  if (!thumb) return;
  stageImage.src = thumb.getAttribute("href");
  stageImage.width = thumb.dataset.width;
  stageImage.height = thumb.dataset.height;
  thumbs.forEach((t) => t.removeAttribute("aria-current"));
  thumb.setAttribute("aria-current", "true");
}

thumbs.forEach((thumb, index) => {
  thumb.addEventListener("click", (event) => {
    event.preventDefault();
    showOnStage(index);
    openViewer(index);
  });
});

// Full-size viewer: buttons either side, arrow keys, Esc or a click outside to close, swipe on phones.
let viewer, viewerImage, viewerCount;

function buildViewer() {
  viewer = document.createElement("dialog");
  viewer.className = "viewer";
  viewer.setAttribute("aria-label", "Screenshot");
  const many = shots.length > 1;
  viewer.innerHTML = `
    <button class="viewer-close" type="button" aria-label="Close">✕</button>
    ${many ? '<button class="viewer-prev" type="button" aria-label="Previous screenshot">‹</button>' : ""}
    <img alt="">
    ${many ? '<button class="viewer-next" type="button" aria-label="Next screenshot">›</button>' : ""}
    ${many ? '<p class="viewer-count" aria-live="polite"></p>' : ""}`;
  document.body.append(viewer);
  viewerImage = viewer.querySelector("img");
  viewerCount = viewer.querySelector(".viewer-count");
  viewer.querySelector(".viewer-close").addEventListener("click", () => viewer.close());
  viewer.querySelector(".viewer-prev")?.addEventListener("click", () => step(-1));
  viewer.querySelector(".viewer-next")?.addEventListener("click", () => step(1));
  // A click on the dark backdrop closes; a click on the picture or a button doesn't.
  viewer.addEventListener("click", (event) => { if (event.target === viewer) viewer.close(); });
  viewer.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") { event.preventDefault(); step(-1); }
    if (event.key === "ArrowRight") { event.preventDefault(); step(1); }
  });
  let startX = null;
  viewer.addEventListener("touchstart", (event) => { startX = event.touches[0].clientX; }, { passive: true });
  viewer.addEventListener("touchend", (event) => {
    if (startX === null) return;
    const dx = event.changedTouches[0].clientX - startX;
    startX = null;
    if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
  });
  viewer.addEventListener("close", () => { document.documentElement.classList.remove("viewing"); showOnStage(current); });
}

function showInViewer(index) {
  current = (index + shots.length) % shots.length;
  viewerImage.src = shots[current];
  if (viewerCount) viewerCount.textContent = `${current + 1} / ${shots.length}`;
  // Fetch the neighbours so the next turn is instant.
  [current - 1, current + 1].forEach((i) => { new Image().src = shots[(i + shots.length) % shots.length]; });
}

function step(direction) { showInViewer(current + direction); }

function openViewer(index) {
  if (!viewer) buildViewer();
  showInViewer(index);
  document.documentElement.classList.add("viewing");
  viewer.showModal();
}

if (stageImage) {
  stageImage.tabIndex = 0;
  stageImage.setAttribute("role", "button");
  stageImage.setAttribute("aria-label", "Open screenshot full size");
  stageImage.addEventListener("click", () => openViewer(current));
  stageImage.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openViewer(current); }
  });
}

// Magic theme: sparkles trail the pointer.
if (document.body.classList.contains("theme-magic") && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const colors = ["#ffd36b", "#fff3c4", "#c9a6ff", "#ffffff"];
  let last = 0;
  document.addEventListener("pointermove", (event) => {
    const now = performance.now();
    if (now - last < 45) return;
    last = now;
    const star = document.createElement("span");
    star.className = "sparkle";
    star.textContent = Math.random() < .7 ? "✦" : "✧";
    star.style.left = `${event.clientX}px`;
    star.style.top = `${event.clientY}px`;
    star.style.setProperty("--size", `${8 + Math.random() * 12}px`);
    star.style.setProperty("--dx", `${(Math.random() - .5) * 40}px`);
    star.style.setProperty("--color", colors[Math.floor(Math.random() * colors.length)]);
    star.addEventListener("animationend", () => star.remove());
    document.body.append(star);
  }, { passive: true });
}

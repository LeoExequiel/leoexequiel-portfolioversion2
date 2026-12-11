const frameCount = 120;
const minimumPreloaderDuration = 3000;
const preloaderProgressDelay = 150;
const preloaderProgressDuration =
  minimumPreloaderDuration - preloaderProgressDelay - 200;
const preloaderStartedAt = performance.now();
const preloader = document.querySelector("#preloader");
const preloaderTitle = document.querySelector("#preloader-title");
const preloaderProgress = document.querySelector("#preloader-progress");
const preloaderProgressFill = document.querySelector(
  ".preloader-progress-fill"
);
const preloaderPercent = document.querySelector("#preloader-percent");
const canvas = document.querySelector(".parallax-background");
const context = canvas.getContext("2d", { alpha: false });
const navigationLinks = [...document.querySelectorAll(".site-nav a")];
const siteHeader = document.querySelector(".site-header");
const headerHideThreshold = 80;
let lastScrollY = window.scrollY;
let loadedFrameCount = 0;
let displayedProgress = 1;
let progressAnimationRequested = false;
const failedFrames = [];
const frames = Array.from({ length: frameCount }, (_, index) => {
  const image = new Image();
  image.src = `ezgif-frame-${String(index + 1).padStart(3, "0")}.jpg`;
  return image;
});

let targetFrame = 0;
let currentFrame = 0;
let drawnFrame = -1;
let animationRequested = false;

function drawFrame(frameIndex) {
  const image = frames[frameIndex];
  if (!image.complete || !image.naturalWidth) return;

  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.round(window.innerWidth * pixelRatio);
  const height = Math.round(window.innerHeight * pixelRatio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  const scale = Math.max(
    canvas.width / image.naturalWidth,
    canvas.height / image.naturalHeight
  );
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  const left = (canvas.width - drawWidth) / 2;
  const top = (canvas.height - drawHeight) / 2;

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, left, top, drawWidth, drawHeight);
  drawnFrame = frameIndex;
}

function animate() {
  animationRequested = false;
  currentFrame += (targetFrame - currentFrame) * 0.16;
  if (Math.abs(targetFrame - currentFrame) < 0.05) {
    currentFrame = targetFrame;
  }

  const frameIndex = Math.round(currentFrame);
  if (frameIndex !== drawnFrame) drawFrame(frameIndex);

  if (currentFrame !== targetFrame) {
    animationRequested = true;
    requestAnimationFrame(animate);
  }
}

function updateScrollFrame() {
  const scrollRange = Math.max(
    1,
    document.documentElement.scrollHeight - window.innerHeight
  );
  const progress = window.scrollY / scrollRange;
  targetFrame =
    Math.max(0, Math.min(1, progress)) * (frameCount - 1);

  if (!animationRequested) {
    animationRequested = true;
    requestAnimationFrame(animate);
  }
}

function updateHeaderVisibility() {
  const currentScrollY = window.scrollY;

  if (currentScrollY <= headerHideThreshold || currentScrollY < lastScrollY) {
    siteHeader.classList.remove("is-hidden");
  } else if (
    currentScrollY > lastScrollY ||
    currentScrollY > headerHideThreshold
  ) {
    siteHeader.classList.add("is-hidden");
  }

  lastScrollY = currentScrollY;
}

function resizeCanvas() {
  drawnFrame = -1;
  if (!animationRequested) {
    animationRequested = true;
    requestAnimationFrame(animate);
  }
}

function hidePreloader() {
  preloader.setAttribute("aria-busy", "false");
  preloader.classList.add("is-hidden");
}

function hidePreloaderAfterMinimum(delay = 0) {
  const remaining = Math.max(
    0,
    minimumPreloaderDuration - (performance.now() - preloaderStartedAt)
  );
  window.setTimeout(hidePreloader, remaining + delay);
}

function updatePreloaderProgress() {
  progressAnimationRequested = false;
  const elapsed = performance.now() - preloaderStartedAt;
  const loadingProgress = (loadedFrameCount / frameCount) * 100;
  const progressElapsed = Math.max(0, elapsed - preloaderProgressDelay);
  const timedProgress =
    1 +
    99 * Math.min(1, progressElapsed / preloaderProgressDuration);
  const targetProgress = Math.min(
    Math.max(1, loadingProgress),
    timedProgress
  );

  displayedProgress = Math.max(displayedProgress, targetProgress);
  preloaderProgressFill.style.width = `${displayedProgress}%`;
  preloaderPercent.textContent = `${Math.floor(displayedProgress)}%`;
  preloaderProgress.setAttribute(
    "aria-valuenow",
    String(Math.floor(displayedProgress))
  );

  if (
    displayedProgress < 100 &&
    (progressElapsed < preloaderProgressDuration ||
      displayedProgress < loadingProgress)
  ) {
    progressAnimationRequested = true;
    requestAnimationFrame(updatePreloaderProgress);
  }
}

function schedulePreloaderProgressUpdate() {
  if (progressAnimationRequested) return;
  progressAnimationRequested = true;
  requestAnimationFrame(updatePreloaderProgress);
}

const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      entry.target.classList.toggle("is-visible", entry.isIntersecting);
    });
  },
  { threshold: 0.16 }
);
document.querySelectorAll(".reveal").forEach((section) => {
  revealObserver.observe(section);
});

const sectionObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      navigationLinks.forEach((link) => {
        if (link.hash === `#${entry.target.id}`) {
          link.setAttribute("aria-current", "location");
        } else {
          link.removeAttribute("aria-current");
        }
      });
    });
  },
  { rootMargin: "-35% 0px -55% 0px" }
);
document.querySelectorAll("main > section[id]").forEach((section) => {
  sectionObserver.observe(section);
});

window.addEventListener("scroll", updateScrollFrame, { passive: true });
window.addEventListener("scroll", updateHeaderVisibility, {
  passive: true,
});
window.addEventListener("resize", resizeCanvas);
updateHeaderVisibility();
resizeCanvas();
updateScrollFrame();
schedulePreloaderProgressUpdate();

Promise.all(
  frames.map(
    (image) =>
      new Promise((resolve) => {
        const finishLoading = (error) => {
          loadedFrameCount += 1;
          schedulePreloaderProgressUpdate();
          if (error) failedFrames.push(error);
          resolve();
        };

        image.onload = () => finishLoading();
        image.onerror = () =>
          finishLoading(new Error(`Unable to load ${image.src}`));
      })
  )
)
  .then(() => {
    drawnFrame = -1;
    updateScrollFrame();
    if (failedFrames.length > 0) {
      console.error(
        `${failedFrames.length} animation frame(s) failed to load.`,
        failedFrames
      );
      preloaderTitle.textContent = "Some frames couldn't load";
      hidePreloaderAfterMinimum(1200);
      return;
    }
    hidePreloaderAfterMinimum();
  })
  .catch((error) => {
    console.error("Preloader failed to finish.", error);
    preloaderTitle.textContent = "Unable to load animation";
    hidePreloaderAfterMinimum(1200);
  });

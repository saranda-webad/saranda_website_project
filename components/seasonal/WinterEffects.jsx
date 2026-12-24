"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  WINTER_STORAGE_KEY,
  getWinterOverride,
  isWinterSeason,
  readWinterPreference,
  writeWinterPreference,
} from "@/lib/winter";

const TAU = Math.PI * 2;
const SPRITE_SIZE = 64;
const VIEWPORT_AREA_PER_FLAKE = 16000;
const MIN_FLAKES = 36;
const MAX_FLAKES = 140;

// Three depths give the snow a little parallax: tiny far flakes drift slowly,
// while larger near flakes fall faster and carry more shine.
const DEPTHS = [
  {
    share: 0.55,
    minRadius: 0.65,
    maxRadius: 1.25,
    minSpeed: 18,
    maxSpeed: 34,
    minSway: 5,
    maxSway: 12,
    minAlpha: 0.34,
    maxAlpha: 0.56,
    crispChance: 0,
  },
  {
    share: 0.32,
    minRadius: 1.25,
    maxRadius: 2.2,
    minSpeed: 38,
    maxSpeed: 66,
    minSway: 9,
    maxSway: 18,
    minAlpha: 0.5,
    maxAlpha: 0.76,
    crispChance: 0.18,
  },
  {
    share: 0.13,
    minRadius: 2.1,
    maxRadius: 3.4,
    minSpeed: 68,
    maxSpeed: 104,
    minSway: 12,
    maxSway: 24,
    minAlpha: 0.68,
    maxAlpha: 0.94,
    crispChance: 0.55,
  },
];

const rand = (min, max) => min + Math.random() * (max - min);

function createFlakeSprite({ crisp = false } = {}) {
  const sprite = document.createElement("canvas");
  sprite.width = SPRITE_SIZE;
  sprite.height = SPRITE_SIZE;

  const ctx = sprite.getContext("2d");
  if (!ctx) return sprite;

  const center = SPRITE_SIZE / 2;
  const gradient = ctx.createRadialGradient(
    center,
    center,
    0,
    center,
    center,
    center
  );

  if (crisp) {
    gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
    gradient.addColorStop(0.16, "rgba(250, 253, 255, 0.98)");
    gradient.addColorStop(0.3, "rgba(219, 238, 253, 0.58)");
    gradient.addColorStop(0.62, "rgba(196, 226, 248, 0.16)");
    gradient.addColorStop(1, "rgba(190, 222, 246, 0)");
  } else {
    gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
    gradient.addColorStop(0.2, "rgba(246, 251, 255, 0.96)");
    gradient.addColorStop(0.44, "rgba(211, 233, 250, 0.48)");
    gradient.addColorStop(1, "rgba(190, 222, 246, 0)");
  }

  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(center, center, center, 0, TAU);
  ctx.fill();

  if (crisp) {
    // A small six-armed glint reads as a snow crystal on the nearest flakes.
    ctx.save();
    ctx.translate(center, center);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.62)";
    ctx.lineWidth = 1.4;
    ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.lineTo(13, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  return sprite;
}

function getFlakeCount(width, height) {
  const areaCount = Math.round(
    (width * height) / VIEWPORT_AREA_PER_FLAKE
  );
  let count = Math.min(MAX_FLAKES, Math.max(MIN_FLAKES, areaCount));

  if (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches
  ) {
    count = Math.round(count * 0.72);
  }

  return Math.max(24, count);
}

function SnowflakeIcon() {
  return (
    <svg
      className="winter-toggle-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 2v20M3.34 7l17.32 10M20.66 7 3.34 17" />
      <path d="m12 5-2.2-2.2M12 5l2.2-2.2M12 19l-2.2 2.2M12 19l2.2 2.2" />
      <path d="m5.2 8.7-.1-3M5.2 8.7l2.9-.6M18.8 15.3l.1 3M18.8 15.3l-2.9.6" />
      <path d="m18.8 8.7.1-3M18.8 8.7l-2.9-.6M5.2 15.3l-.1 3M5.2 15.3l2.9.6" />
    </svg>
  );
}

export default function WinterEffects() {
  const canvasRef = useRef(null);
  const [mounted, setMounted] = useState(false);
  const [inSeason, setInSeason] = useState(false);
  const [motionAllowed, setMotionAllowed] = useState(true);
  const [enabled, setEnabled] = useState(true);

  // Decide whether winter is active after mounting so server and client markup match.
  useEffect(() => {
    const override = getWinterOverride(window.location.search);
    setInSeason(override ?? isWinterSeason());
    setEnabled(readWinterPreference() !== "off");
    setMounted(true);

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotionPreference = () => setMotionAllowed(!motionQuery.matches);
    syncMotionPreference();
    motionQuery.addEventListener("change", syncMotionPreference);

    const syncSavedPreference = (event) => {
      if (event.key === WINTER_STORAGE_KEY) {
        setEnabled(event.newValue !== "off");
      }
    };
    window.addEventListener("storage", syncSavedPreference);

    return () => {
      motionQuery.removeEventListener("change", syncMotionPreference);
      window.removeEventListener("storage", syncSavedPreference);
    };
  }, []);

  const active = mounted && inSeason && motionAllowed && enabled;

  useEffect(() => {
    document.documentElement.classList.toggle("winter-theme", active);
    return () => document.documentElement.classList.remove("winter-theme");
  }, [active]);

  const handleToggle = useCallback(() => {
    setEnabled((previous) => {
      const next = !previous;
      writeWinterPreference(next);
      return next;
    });
  }, []);

  // Canvas snowfall. Only runs while winter effects are actually active.
  useEffect(() => {
    if (!active) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const sprites = {
      soft: createFlakeSprite(),
      crisp: createFlakeSprite({ crisp: true }),
    };

    let width = 0;
    let height = 0;
    let flakes = [];
    let frameId = null;
    let resizeFrame = null;
    let lastTime = 0;
    let elapsed = 0;

    function createFlake(layer, initial) {
      const depth = DEPTHS[layer];
      return {
        layer,
        radius: rand(depth.minRadius, depth.maxRadius),
        x: rand(-20, width + 20),
        y: initial
          ? rand(-20, height + 20)
          : rand(-depth.maxRadius * 4 - 30, -depth.maxRadius * 2),
        vy: rand(depth.minSpeed, depth.maxSpeed),
        vx: rand(-5, 7),
        sway: rand(depth.minSway, depth.maxSway),
        swayFreq: rand(0.006, 0.014),
        phase: rand(0, TAU),
        alpha: rand(depth.minAlpha, depth.maxAlpha),
        twinklePhase: rand(0, TAU),
        twinkleSpeed: rand(0.7, 1.8),
        crisp: Math.random() < depth.crispChance,
      };
    }

    function createFlakes() {
      const total = getFlakeCount(width, height);
      const nextFlakes = [];
      let remaining = total;

      DEPTHS.forEach((depth, layer) => {
        const count =
          layer === DEPTHS.length - 1
            ? remaining
            : Math.round(total * depth.share);
        remaining -= count;

        for (let i = 0; i < count; i++) {
          nextFlakes.push(createFlake(layer, true));
        }
      });

      return nextFlakes;
    }

    function resize() {
      const nextWidth = Math.max(window.innerWidth, 1);
      const nextHeight = Math.max(window.innerHeight, 1);
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);

      const widthChanged = nextWidth !== width;
      const heightChangedSignificantly = Math.abs(nextHeight - height) > 180;

      width = nextWidth;
      height = nextHeight;

      canvas.width = Math.round(width * nextDpr);
      canvas.height = Math.round(height * nextDpr);
      ctx.setTransform(nextDpr, 0, 0, nextDpr, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      // Mobile browser bars change the height slightly while scrolling; keep the
      // same flakes for those small changes so the snow does not jump.
      if (widthChanged || heightChangedSignificantly || flakes.length === 0) {
        flakes = createFlakes();
      }
    }

    function render(now) {
      if (!lastTime) lastTime = now;
      const delta = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += delta;

      ctx.clearRect(0, 0, width, height);

      for (const flake of flakes) {
        flake.y += flake.vy * delta;
        flake.x +=
          (flake.vx +
            Math.sin(flake.y * flake.swayFreq + flake.phase) * flake.sway) *
          delta;

        const wrapMargin = flake.radius * 5 + 10;

        if (flake.y - flake.radius * 3 > height) {
          flake.y = -flake.radius * 4 - Math.random() * 40;
          flake.x = rand(-20, width + 20);
        }

        if (flake.x < -wrapMargin) {
          flake.x += width + wrapMargin * 2;
        } else if (flake.x > width + wrapMargin) {
          flake.x -= width + wrapMargin * 2;
        }

        const size = flake.radius * 4.8;
        const twinkle =
          0.82 + 0.18 * Math.sin(flake.twinklePhase + elapsed * flake.twinkleSpeed);

        ctx.globalAlpha = Math.min(1, flake.alpha * twinkle);
        ctx.drawImage(
          sprites[flake.crisp ? "crisp" : "soft"],
          flake.x - size / 2,
          flake.y - size / 2,
          size,
          size
        );
      }

      ctx.globalAlpha = 1;
      frameId = window.requestAnimationFrame(render);
    }

    function start() {
      if (frameId !== null || document.hidden) return;
      lastTime = 0;
      frameId = window.requestAnimationFrame(render);
    }

    function stop() {
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
        frameId = null;
      }
    }

    function handleResize() {
      if (resizeFrame !== null) return;
      resizeFrame = window.requestAnimationFrame(() => {
        resizeFrame = null;
        resize();
      });
    }

    function handleVisibility() {
      if (document.hidden) {
        stop();
      } else {
        start();
      }
    }

    resize();
    start();

    window.addEventListener("resize", handleResize);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      stop();
      if (resizeFrame !== null) window.cancelAnimationFrame(resizeFrame);
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [active]);

  const showToggle = mounted && inSeason && motionAllowed;

  return (
    <>
      {active && <div className="winter-frost-layer" aria-hidden="true" />}
      {active && (
        <canvas
          ref={canvasRef}
          className="winter-snow-layer"
          aria-hidden="true"
        />
      )}
      {showToggle && (
        <button
          type="button"
          className={
            process.env.NODE_ENV === "production"
              ? "winter-toggle"
              : "winter-toggle winter-toggle--dev"
          }
          aria-pressed={enabled}
          aria-label={
            enabled
              ? "Turn off snow and winter effects"
              : "Turn on snow and winter effects"
          }
          title={enabled ? "Turn off winter effects" : "Turn on winter effects"}
          onClick={handleToggle}
        >
          <SnowflakeIcon />
        </button>
      )}
    </>
  );
}

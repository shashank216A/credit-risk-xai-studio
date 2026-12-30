import React, { useEffect, useRef } from "react";

const PLANETS = [
  {
    name: "Mercury",
    orbitR: 88,
    size: 4.5,
    speed: 0.0185,
    tiltX: 0.12,
    phase: 0.4,
    cLight: "#e2e8f0",
    cMid: "#94a3b8",
    cDark: "#334155",
  },
  {
    name: "Venus",
    orbitR: 132,
    size: 7.5,
    speed: 0.0135,
    tiltX: 0.08,
    phase: 1.9,
    cLight: "#fef3c7",
    cMid: "#f59e0b",
    cDark: "#78350f",
    atmo: "rgba(251, 191, 36, 0.35)",
  },
  {
    name: "Earth",
    orbitR: 186,
    size: 8.8,
    speed: 0.0102,
    tiltX: 0.05,
    phase: 3.1,
    cLight: "#7dd3fc",
    cMid: "#0284c7",
    cDark: "#0c4a6e",
    atmo: "rgba(56, 189, 248, 0.55)",
    hasMoon: true,
    hasContinents: true,
  },
  {
    name: "Mars",
    orbitR: 238,
    size: 6.4,
    speed: 0.0082,
    tiltX: 0.09,
    phase: 4.7,
    cLight: "#fca5a5",
    cMid: "#dc2626",
    cDark: "#450a0a",
    atmo: "rgba(248, 113, 113, 0.25)",
  },
  {
    name: "Jupiter",
    orbitR: 325,
    size: 20,
    speed: 0.0046,
    tiltX: 0.04,
    phase: 0.9,
    cLight: "#fde68a",
    cMid: "#d97706",
    cDark: "#451a03",
    atmo: "rgba(251, 191, 36, 0.22)",
    hasBands: true,
  },
  {
    name: "Saturn",
    orbitR: 420,
    size: 16.5,
    speed: 0.0033,
    tiltX: 0.06,
    phase: 2.5,
    cLight: "#fef08a",
    cMid: "#ca8a04",
    cDark: "#422006",
    atmo: "rgba(253, 224, 71, 0.2)",
    hasRings: true,
    hasBands: true,
  },
  {
    name: "Uranus",
    orbitR: 505,
    size: 11.5,
    speed: 0.0023,
    tiltX: 0.11,
    phase: 5.2,
    cLight: "#cffafe",
    cMid: "#22d3ee",
    cDark: "#164e63",
    atmo: "rgba(34, 211, 238, 0.38)",
    hasThinRing: true,
  },
  {
    name: "Neptune",
    orbitR: 575,
    size: 11,
    speed: 0.0017,
    tiltX: 0.07,
    phase: 3.9,
    cLight: "#a5b4fc",
    cMid: "#4f46e5",
    cDark: "#1e1b4b",
    atmo: "rgba(99, 102, 241, 0.45)",
  },
];

export function SolarSystem3D({
  decision = null,
  paused = false,
  speedMultiplier = 1,
  zoom = 1,
  showcaseMode = false,
  onWheelZoom,
}) {
  const canvasRef = useRef(null);
  const propsRef = useRef({
    decision,
    paused,
    speedMultiplier,
    zoom,
    showcaseMode,
    onWheelZoom,
  });

  useEffect(() => {
    propsRef.current = {
      decision,
      paused,
      speedMultiplier,
      zoom,
      showcaseMode,
      onWheelZoom,
    };
  }, [decision, paused, speedMultiplier, zoom, showcaseMode, onWheelZoom]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    // Smooth camera state (parallax + drag-to-orbit + smooth zoom)
    let targetMouseX = 0;
    let targetMouseY = 0;
    let mouseX = 0;
    let mouseY = 0;

    let currentZoom = propsRef.current.zoom;
    let isDragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let camYaw = 0;
    let targetYaw = 0;
    let dragTiltOffset = 0;
    let targetTiltOffset = 0;

    const handleMouseMove = (e) => {
      targetMouseX = (e.clientX / width - 0.5) * 2;
      targetMouseY = (e.clientY / height - 0.5) * 2;

      if (isDragging) {
        const dx = e.clientX - dragStartX;
        const dy = e.clientY - dragStartY;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        targetYaw += dx * 0.0055;
        targetTiltOffset = Math.max(
          -0.65,
          Math.min(0.45, targetTiltOffset + dy * 0.0045)
        );
      }
    };

    const handleMouseDown = (e) => {
      if (!propsRef.current.showcaseMode) return;
      isDragging = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
    };

    const handleMouseUp = () => {
      isDragging = false;
    };

    const handleWheel = (e) => {
      // Allow smooth scroll-to-zoom whenever in 3D Space showcase mode,
      // or anywhere on the page while holding Ctrl.
      if (!propsRef.current.showcaseMode && !e.ctrlKey) return;
      e.preventDefault();
      const delta = -Math.sign(e.deltaY) * 0.22;
      propsRef.current.onWheelZoom?.(delta);
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    window.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("mouseup", handleMouseUp);
    window.addEventListener("wheel", handleWheel, { passive: false });

    // Generate crisp multi-layer starfield with radial depth for warp zoom
    const stars = Array.from({ length: 320 }, () => ({
      nx: (Math.random() - 0.5) * 2.2,
      ny: (Math.random() - 0.5) * 2.2,
      r: Math.random() * 1.65 + 0.25,
      depth: 0.4 + Math.random() * 1.4,
      baseAlpha: Math.random() * 0.72 + 0.25,
      twinkleSpeed: Math.random() * 2.2 + 0.6,
      phase: Math.random() * Math.PI * 2,
      hue:
        Math.random() > 0.8
          ? "#a5b4fc"
          : Math.random() > 0.6
            ? "#bae6fd"
            : "#f8fafc",
    }));

    // Generate asteroid belt between Mars & Jupiter
    const asteroids = Array.from({ length: 210 }, () => ({
      angle: Math.random() * Math.PI * 2,
      radius: 268 + Math.random() * 36,
      yOffset: (Math.random() - 0.5) * 14,
      size: Math.random() * 1.8 + 0.45,
      speed: 0.0042 + Math.random() * 0.0022,
      alpha: 0.28 + Math.random() * 0.44,
    }));

    // Shooting comets
    const comets = [];
    const spawnComet = () => {
      const startLeft = Math.random() > 0.5;
      comets.push({
        x: startLeft ? -40 : width + 40,
        y: Math.random() * height * 0.45,
        vx: (startLeft ? 1 : -1) * (5 + Math.random() * 4),
        vy: 1.5 + Math.random() * 2.2,
        life: 0,
        maxLife: 85 + Math.random() * 45,
        len: 70 + Math.random() * 55,
      });
    };

    // 3D perspective projector with yaw + tilt + dynamic camera zoom
    const project3D = (x, y, z, yaw, camTilt, centerX, centerY, scaleBase) => {
      // Rotate around Y axis (yaw from drag-to-orbit)
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const yx = x * cosY - z * sinY;
      const yz = x * sinY + z * cosY;

      // Rotate around X axis (orbital plane tilt)
      const cosT = Math.cos(camTilt);
      const sinT = Math.sin(camTilt);
      const ry = y * cosT - yz * sinT;
      const rz = y * sinT + yz * cosT;

      // Pull camera closer as currentZoom rises so you fly *into* the solar system
      const fov = 940;
      const camZ = 940 / Math.max(currentZoom, 0.35);
      const depth = camZ + rz;
      const clippedDepth = Math.max(depth, 70);
      const pScale = fov / clippedDepth;

      return {
        sx: centerX + yx * pScale * scaleBase,
        sy: centerY + ry * pScale * scaleBase,
        z: rz,
        depth,
        scale: pScale * scaleBase,
      };
    };

    const drawRingEllipse = (
      cx,
      cy,
      radiusX,
      radiusY,
      rot,
      innerColor,
      outerColor,
      lineWidth,
      half = "all"
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.beginPath();
      if (half === "back") {
        ctx.ellipse(0, 0, radiusX, radiusY, 0, Math.PI, Math.PI * 2);
      } else if (half === "front") {
        ctx.ellipse(0, 0, radiusX, radiusY, 0, 0, Math.PI);
      } else {
        ctx.ellipse(0, 0, radiusX, radiusY, 0, 0, Math.PI * 2);
      }
      const grad = ctx.createLinearGradient(-radiusX, 0, radiusX, 0);
      grad.addColorStop(0, outerColor);
      grad.addColorStop(0.5, innerColor);
      grad.addColorStop(1, outerColor);
      ctx.strokeStyle = grad;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
      ctx.restore();
    };

    let t = 0;
    let lastTime = performance.now();
    let frameId = null;

    const render = (now) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const {
        decision: curDecision,
        paused: isPaused,
        speedMultiplier: speedMul,
        zoom: targetZoom,
        showcaseMode: inShowcase,
      } = propsRef.current;

      if (!isPaused) {
        // Calm, cinematic orbital pace (independent of 60Hz / 120Hz / 144Hz refresh rates)
        t += dt * 7.5 * speedMul;
      }

      // Smooth interpolation for silky flying feel
      const prevZoom = currentZoom;
      currentZoom += (targetZoom - currentZoom) * 0.08;
      const zoomVelocity = currentZoom - prevZoom;

      mouseX += (targetMouseX - mouseX) * 0.04;
      mouseY += (targetMouseY - mouseY) * 0.04;
      camYaw += (targetYaw - camYaw) * 0.08;
      dragTiltOffset += (targetTiltOffset - dragTiltOffset) * 0.08;

      const centerX = width * 0.5 + mouseX * (inShowcase ? 18 : 26);
      const centerY = height * 0.5 + mouseY * (inShowcase ? 14 : 18);
      const scaleBase = Math.max(0.58, Math.min(width, height) / 760);
      const camTilt = Math.max(
        0.35,
        Math.min(1.52, 1.12 + mouseY * 0.1 + dragTiltOffset)
      );

      // Deep space background gradient
      const bgGrad = ctx.createRadialGradient(
        centerX,
        centerY,
        40,
        centerX,
        centerY,
        Math.max(width, height) * 0.85
      );
      if (curDecision === "APPROVED") {
        bgGrad.addColorStop(0, "#0b1e29");
        bgGrad.addColorStop(0.45, "#071320");
        bgGrad.addColorStop(1, "#03060f");
      } else if (curDecision === "REJECTED") {
        bgGrad.addColorStop(0, "#24111c");
        bgGrad.addColorStop(0.45, "#110a1a");
        bgGrad.addColorStop(1, "#03060f");
      } else {
        bgGrad.addColorStop(0, "#111834");
        bgGrad.addColorStop(0.45, "#090f22");
        bgGrad.addColorStop(1, "#03060f");
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Volumetric nebula clouds (scale subtly with zoom)
      const nebulaScale = 0.85 + Math.min(currentZoom, 3) * 0.18;
      const nebulaA = ctx.createRadialGradient(
        width * 0.22 - mouseX * 15,
        height * 0.25 - mouseY * 15,
        10,
        width * 0.22,
        height * 0.25,
        width * 0.36 * nebulaScale
      );
      nebulaA.addColorStop(
        0,
        curDecision === "APPROVED"
          ? "rgba(16, 185, 129, 0.14)"
          : curDecision === "REJECTED"
            ? "rgba(244, 63, 94, 0.14)"
            : "rgba(99, 102, 241, 0.14)"
      );
      nebulaA.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = nebulaA;
      ctx.fillRect(0, 0, width, height);

      const nebulaB = ctx.createRadialGradient(
        width * 0.78 + mouseX * 15,
        height * 0.72 + mouseY * 15,
        10,
        width * 0.78,
        height * 0.72,
        width * 0.34 * nebulaScale
      );
      nebulaB.addColorStop(0, "rgba(6, 182, 212, 0.12)");
      nebulaB.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = nebulaB;
      ctx.fillRect(0, 0, width, height);

      // Twinkling stars with radial warp expansion when zooming in/out
      const timeSec = t * 0.03;
      const warpAmount = Math.min(Math.abs(zoomVelocity) * 420, 45);
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const alpha =
          s.baseAlpha * (0.65 + 0.35 * Math.sin(timeSec * s.twinkleSpeed + s.phase));
        const starZoom = 1 + (currentZoom - 1) * 0.28 * s.depth;
        const px = centerX + s.nx * (width * 0.56) * starZoom - mouseX * (s.r * 5);
        const py = centerY + s.ny * (height * 0.56) * starZoom - mouseY * (s.r * 5);

        if (warpAmount > 2.2) {
          const dx = px - centerX;
          const dy = py - centerY;
          const d = Math.hypot(dx, dy) || 1;
          const tail = (warpAmount * s.depth) * 0.65;
          ctx.globalAlpha = alpha * 0.75;
          ctx.strokeStyle = s.hue;
          ctx.lineWidth = Math.max(0.8, s.r * 0.85);
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - (dx / d) * tail, py - (dy / d) * tail);
          ctx.stroke();
        } else {
          ctx.globalAlpha = alpha;
          ctx.fillStyle = s.hue;
          ctx.beginPath();
          ctx.arc(px, py, s.r * (0.85 + starZoom * 0.15), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // Occasional shooting comet
      if (!isPaused && Math.random() < 0.008 && comets.length < 2) {
        spawnComet();
      }
      for (let i = comets.length - 1; i >= 0; i--) {
        const c = comets[i];
        if (!isPaused) {
          c.x += c.vx;
          c.y += c.vy;
          c.life += 1;
        }
        const fade = Math.sin((c.life / c.maxLife) * Math.PI);
        const mag = Math.hypot(c.vx, c.vy);
        const tx = c.x - (c.vx / mag) * c.len;
        const ty = c.y - (c.vy / mag) * c.len;
        const cGrad = ctx.createLinearGradient(c.x, c.y, tx, ty);
        cGrad.addColorStop(0, `rgba(224, 242, 254, ${0.85 * fade})`);
        cGrad.addColorStop(0.35, `rgba(125, 211, 252, ${0.4 * fade})`);
        cGrad.addColorStop(1, "rgba(125, 211, 252, 0)");
        ctx.strokeStyle = cGrad;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        if (c.life >= c.maxLife) comets.splice(i, 1);
      }

      // Draw crisp 3D orbital rings
      for (let i = 0; i < PLANETS.length; i++) {
        const p = PLANETS[i];
        ctx.beginPath();
        const segments = 96;
        let started = false;
        for (let s = 0; s <= segments; s++) {
          const ang = (s / segments) * Math.PI * 2;
          const x = Math.cos(ang) * p.orbitR;
          const z = Math.sin(ang) * p.orbitR;
          const y = Math.sin(ang) * p.orbitR * p.tiltX;
          const proj = project3D(x, y, z, camYaw, camTilt, centerX, centerY, scaleBase);
          if (proj.depth < 60) {
            started = false;
            continue;
          }
          if (!started) {
            ctx.moveTo(proj.sx, proj.sy);
            started = true;
          } else {
            ctx.lineTo(proj.sx, proj.sy);
          }
        }
        ctx.strokeStyle = inShowcase
          ? "rgba(148, 163, 184, 0.22)"
          : "rgba(148, 163, 184, 0.14)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Build depth-sorted draw queue (Sun + Planets + Asteroids)
      const queue = [];

      // Asteroids
      for (let i = 0; i < asteroids.length; i++) {
        const a = asteroids[i];
        const ang = a.angle + t * a.speed;
        const x = Math.cos(ang) * a.radius;
        const z = Math.sin(ang) * a.radius;
        const proj = project3D(x, a.yOffset, z, camYaw, camTilt, centerX, centerY, scaleBase);
        if (proj.depth > 60) {
          queue.push({
            type: "asteroid",
            z: proj.z,
            proj,
            size: a.size,
            alpha: a.alpha,
          });
        }
      }

      // Sun
      const sunProj = project3D(0, 0, 0, camYaw, camTilt, centerX, centerY, scaleBase);
      if (sunProj.depth > 50) {
        queue.push({
          type: "sun",
          z: sunProj.z,
          proj: sunProj,
        });
      }

      // Planets
      for (let i = 0; i < PLANETS.length; i++) {
        const p = PLANETS[i];
        const ang = p.phase + t * p.speed;
        const x = Math.cos(ang) * p.orbitR;
        const z = Math.sin(ang) * p.orbitR;
        const y = Math.sin(ang) * p.orbitR * p.tiltX;
        const proj = project3D(x, y, z, camYaw, camTilt, centerX, centerY, scaleBase);
        if (proj.depth > 60) {
          queue.push({
            type: "planet",
            z: proj.z,
            planet: p,
            proj,
            worldX: x,
            worldY: y,
            worldZ: z,
          });
        }
      }

      // Sort back-to-front (largest z farthest away)
      queue.sort((a, b) => b.z - a.z);

      for (let i = 0; i < queue.length; i++) {
        const item = queue[i];

        if (item.type === "asteroid") {
          const r = Math.min(8, Math.max(0.4, item.size * item.proj.scale));
          ctx.fillStyle = `rgba(203, 213, 225, ${item.alpha})`;
          ctx.beginPath();
          ctx.arc(item.proj.sx, item.proj.sy, r, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }

        if (item.type === "sun") {
          const r = Math.min(260, 38 * item.proj.scale);
          const pulse = 1 + Math.sin(t * 0.04) * 0.045;

          const haloColor =
            curDecision === "APPROVED"
              ? ["rgba(253, 224, 71, 0.5)", "rgba(52, 211, 153, 0.16)"]
              : curDecision === "REJECTED"
                ? ["rgba(251, 146, 60, 0.58)", "rgba(244, 63, 94, 0.18)"]
                : ["rgba(251, 191, 36, 0.52)", "rgba(249, 115, 22, 0.14)"];

          // Outer volumetric corona
          const corona = ctx.createRadialGradient(
            item.proj.sx,
            item.proj.sy,
            r * 0.45,
            item.proj.sx,
            item.proj.sy,
            r * 4.1 * pulse
          );
          corona.addColorStop(0, haloColor[0]);
          corona.addColorStop(0.35, haloColor[1]);
          corona.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = corona;
          ctx.beginPath();
          ctx.arc(item.proj.sx, item.proj.sy, r * 4.1 * pulse, 0, Math.PI * 2);
          ctx.fill();

          // Sun sphere core
          const sunGrad = ctx.createRadialGradient(
            item.proj.sx - r * 0.25,
            item.proj.sy - r * 0.25,
            r * 0.1,
            item.proj.sx,
            item.proj.sy,
            r
          );
          sunGrad.addColorStop(0, "#ffffff");
          sunGrad.addColorStop(0.28, "#fef08a");
          sunGrad.addColorStop(0.68, "#f59e0b");
          sunGrad.addColorStop(1, "#c2410c");

          ctx.save();
          ctx.shadowColor = "rgba(251, 191, 36, 0.85)";
          ctx.shadowBlur = Math.min(75, 42 * item.proj.scale);
          ctx.fillStyle = sunGrad;
          ctx.beginPath();
          ctx.arc(item.proj.sx, item.proj.sy, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          continue;
        }

        // Planet rendering with realistic directional lighting toward the Sun
        const { planet: p, proj, worldX, worldY, worldZ } = item;
        const r = Math.min(130, Math.max(2, p.size * proj.scale));
        const dirX = -worldX;
        const dirZ = -worldZ;
        const mag = Math.hypot(dirX, dirZ) || 1;
        const lx = (dirX / mag) * r * 0.55;
        const ly = -r * 0.22;

        // Back half of Saturn / Uranus rings
        if (p.hasRings) {
          drawRingEllipse(
            proj.sx,
            proj.sy,
            r * 2.4,
            r * 0.72,
            -0.32,
            "rgba(253, 230, 138, 0.65)",
            "rgba(180, 130, 70, 0.2)",
            r * 0.42,
            "back"
          );
          drawRingEllipse(
            proj.sx,
            proj.sy,
            r * 1.9,
            r * 0.56,
            -0.32,
            "rgba(254, 240, 138, 0.45)",
            "rgba(202, 138, 4, 0.15)",
            r * 0.16,
            "back"
          );
        } else if (p.hasThinRing) {
          drawRingEllipse(
            proj.sx,
            proj.sy,
            r * 1.95,
            r * 0.45,
            0.42,
            "rgba(165, 243, 252, 0.45)",
            "rgba(34, 211, 238, 0.1)",
            Math.max(1, r * 0.1),
            "back"
          );
        }

        // Atmospheric glow
        if (p.atmo) {
          const atmoGrad = ctx.createRadialGradient(
            proj.sx,
            proj.sy,
            r * 0.8,
            proj.sx,
            proj.sy,
            r * 1.65
          );
          atmoGrad.addColorStop(0, p.atmo);
          atmoGrad.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = atmoGrad;
          ctx.beginPath();
          ctx.arc(proj.sx, proj.sy, r * 1.65, 0, Math.PI * 2);
          ctx.fill();
        }

        // 3D shaded sphere
        ctx.save();
        ctx.beginPath();
        ctx.arc(proj.sx, proj.sy, r, 0, Math.PI * 2);
        ctx.clip();

        const pGrad = ctx.createRadialGradient(
          proj.sx + lx,
          proj.sy + ly,
          r * 0.08,
          proj.sx,
          proj.sy,
          r * 1.15
        );
        pGrad.addColorStop(0, p.cLight);
        pGrad.addColorStop(0.45, p.cMid);
        pGrad.addColorStop(1, p.cDark);
        ctx.fillStyle = pGrad;
        ctx.fillRect(proj.sx - r, proj.sy - r, r * 2, r * 2);

        // Gas giant bands
        if (p.hasBands) {
          ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
          ctx.fillRect(proj.sx - r, proj.sy - r * 0.45, r * 2, r * 0.22);
          ctx.fillStyle = "rgba(120, 53, 15, 0.22)";
          ctx.fillRect(proj.sx - r, proj.sy + r * 0.05, r * 2, r * 0.24);
          ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
          ctx.fillRect(proj.sx - r, proj.sy + r * 0.42, r * 2, r * 0.16);
        }

        // Earth continents
        if (p.hasContinents) {
          ctx.fillStyle = "rgba(52, 211, 153, 0.48)";
          ctx.beginPath();
          ctx.ellipse(
            proj.sx - r * 0.22,
            proj.sy - r * 0.1,
            r * 0.34,
            r * 0.22,
            0.4,
            0,
            Math.PI * 2
          );
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(
            proj.sx + r * 0.28,
            proj.sy + r * 0.25,
            r * 0.26,
            r * 0.18,
            -0.3,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        ctx.restore();

        // Front half of Saturn / Uranus rings
        if (p.hasRings) {
          drawRingEllipse(
            proj.sx,
            proj.sy,
            r * 2.4,
            r * 0.72,
            -0.32,
            "rgba(253, 230, 138, 0.72)",
            "rgba(180, 130, 70, 0.25)",
            r * 0.42,
            "front"
          );
          drawRingEllipse(
            proj.sx,
            proj.sy,
            r * 1.9,
            r * 0.56,
            -0.32,
            "rgba(254, 240, 138, 0.52)",
            "rgba(202, 138, 4, 0.18)",
            r * 0.16,
            "front"
          );
        } else if (p.hasThinRing) {
          drawRingEllipse(
            proj.sx,
            proj.sy,
            r * 1.95,
            r * 0.45,
            0.42,
            "rgba(165, 243, 252, 0.52)",
            "rgba(34, 211, 238, 0.12)",
            Math.max(1, r * 0.1),
            "front"
          );
        }

        // Orbiting Moon for Earth
        if (p.hasMoon) {
          const moonAng = t * 0.055;
          const mx = worldX + Math.cos(moonAng) * 20;
          const mz = worldZ + Math.sin(moonAng) * 20;
          const my = worldY + Math.sin(moonAng) * 4;
          const mProj = project3D(mx, my, mz, camYaw, camTilt, centerX, centerY, scaleBase);
          if (mProj.depth > 55) {
            const mr = Math.min(18, Math.max(1.4, 2.3 * mProj.scale));
            ctx.fillStyle = "#e2e8f0";
            ctx.beginPath();
            ctx.arc(mProj.sx, mProj.sy, mr, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Crisp planet labels when inside 3D Space showcase mode or zoomed in
        if (inShowcase || currentZoom > 1.35) {
          ctx.save();
          ctx.globalAlpha = Math.min(0.92, inShowcase ? 0.85 : (currentZoom - 1.25) * 0.9);
          ctx.font = "600 10px 'Plus Jakarta Sans', sans-serif";
          ctx.fillStyle = "#e2e8f0";
          ctx.textAlign = "center";
          ctx.fillText(p.name.toUpperCase(), proj.sx, proj.sy - r - 8);
          ctx.restore();
        }
      }

      frameId = requestAnimationFrame(render);
    };

    frameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("wheel", handleWheel);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`fixed inset-0 z-0 h-full w-full ${
        showcaseMode ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"
      }`}
    />
  );
}

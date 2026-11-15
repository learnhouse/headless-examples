"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import * as THREE from "three";
import {
  CSS3DRenderer,
  CSS3DObject,
} from "three/examples/jsm/renderers/CSS3DRenderer.js";

/**
 * Apple Vision Pro-style VR experience.
 * WebGL renders a cozy modern living room in first person.
 * CSS3DRenderer projects a live DOM "glass pane" (visionOS style) into
 * 3D space at eye level. The user can drag on the empty room to orbit
 * and scroll to zoom; interactive elements inside the pane stay usable.
 */
export default function VRScene({ children }: { children: ReactNode }) {
  const webglRef = useRef<HTMLDivElement>(null);
  const cssRef = useRef<HTMLDivElement>(null);
  const [mountNode, setMountNode] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    const webglContainer = webglRef.current;
    const cssContainer = cssRef.current;
    if (!webglContainer || !cssContainer) return;

    const w = window.innerWidth;
    const h = window.innerHeight;

    // ── Scene & Camera ──────────────────────────────
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xe8dcc8);
    scene.fog = new THREE.Fog(0xe8dcc8, 10, 28);

    const camera = new THREE.PerspectiveCamera(58, w / h, 0.05, 80);

    // ── WebGL renderer ──────────────────────────────
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const canvas = renderer.domElement;
    canvas.style.display = "block";
    canvas.style.pointerEvents = "auto";
    canvas.style.touchAction = "none";
    canvas.style.cursor = "grab";
    webglContainer.appendChild(canvas);

    // ── CSS3D renderer ──────────────────────────────
    const cssRenderer = new CSS3DRenderer();
    cssRenderer.setSize(w, h);
    const cssDom = cssRenderer.domElement;
    cssDom.style.position = "absolute";
    cssDom.style.top = "0";
    cssDom.style.left = "0";
    cssDom.style.pointerEvents = "none";
    cssContainer.appendChild(cssDom);

    // ── Lighting ────────────────────────────────────
    scene.add(new THREE.AmbientLight(0xfff2dc, 0.55));

    // Warm sunlight through the window.
    const sun = new THREE.DirectionalLight(0xfff0d0, 2.2);
    sun.position.set(6, 5, 3);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -8;
    sun.shadow.camera.right = 8;
    sun.shadow.camera.top = 8;
    sun.shadow.camera.bottom = -8;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 30;
    scene.add(sun);

    // Cool fill from the opposite side.
    const fill = new THREE.DirectionalLight(0xbcd4ff, 0.4);
    fill.position.set(-4, 3, -2);
    scene.add(fill);

    // Warm bounce from the floor.
    scene.add(new THREE.HemisphereLight(0xfff0d0, 0x6a4a2a, 0.35));

    // ── Room geometry (cozy living room) ────────────
    const ROOM_W = 10;
    const ROOM_D = 10;
    const ROOM_H = 3.2;

    // Wood floor.
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(ROOM_W, ROOM_D),
      new THREE.MeshStandardMaterial({
        color: 0xa8754a,
        roughness: 0.75,
        metalness: 0.02,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Plank seams on the floor.
    const plankLineMat = new THREE.LineBasicMaterial({
      color: 0x6b4220,
      transparent: true,
      opacity: 0.55,
    });
    for (let i = -5; i <= 5; i++) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-ROOM_W / 2, 0.002, i * 0.5),
        new THREE.Vector3(ROOM_W / 2, 0.002, i * 0.5),
      ]);
      scene.add(new THREE.Line(geo, plankLineMat));
    }

    // Area rug in front of the sofa.
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 2.4),
      new THREE.MeshStandardMaterial({ color: 0x6d4f7a, roughness: 0.9 })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.003, 0.5);
    rug.receiveShadow = true;
    scene.add(rug);

    const rugBorder = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x8b6cae, roughness: 0.9 })
    );
    rugBorder.rotation.x = -Math.PI / 2;
    rugBorder.position.set(0, 0.0035, 0.5);
    scene.add(rugBorder);

    // Cream-painted walls.
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xf0e6d2,
      roughness: 0.95,
    });
    const backWall = new THREE.Mesh(
      new THREE.PlaneGeometry(ROOM_W, ROOM_H),
      wallMat
    );
    backWall.position.set(0, ROOM_H / 2, -ROOM_D / 2);
    backWall.receiveShadow = true;
    scene.add(backWall);

    const leftWall = new THREE.Mesh(
      new THREE.PlaneGeometry(ROOM_D, ROOM_H),
      wallMat
    );
    leftWall.position.set(-ROOM_W / 2, ROOM_H / 2, 0);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.receiveShadow = true;
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(
      new THREE.PlaneGeometry(ROOM_D, ROOM_H),
      wallMat
    );
    rightWall.position.set(ROOM_W / 2, ROOM_H / 2, 0);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.receiveShadow = true;
    scene.add(rightWall);

    // Flat cream ceiling.
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(ROOM_W, ROOM_D),
      new THREE.MeshStandardMaterial({ color: 0xfff8ec, roughness: 1 })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = ROOM_H;
    scene.add(ceiling);

    // ── Window on the right wall ────────────────────
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0xf8f3e6,
      roughness: 0.4,
    });
    const windowFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 2.2, 3),
      frameMat
    );
    windowFrame.position.set(ROOM_W / 2 - 0.02, 1.5, -1.5);
    scene.add(windowFrame);

    const sky = new THREE.Mesh(
      new THREE.PlaneGeometry(2.9, 2.1),
      new THREE.MeshBasicMaterial({ color: 0xc4dcf5 })
    );
    sky.position.set(ROOM_W / 2 - 0.04, 1.5, -1.5);
    sky.rotation.y = -Math.PI / 2;
    scene.add(sky);

    const sunGlow = new THREE.Mesh(
      new THREE.CircleGeometry(0.4, 32),
      new THREE.MeshBasicMaterial({ color: 0xfff8e0 })
    );
    sunGlow.position.set(ROOM_W / 2 - 0.05, 2.2, -1.2);
    sunGlow.rotation.y = -Math.PI / 2;
    scene.add(sunGlow);

    const mullionMat = new THREE.MeshStandardMaterial({
      color: 0xf8f3e6,
      roughness: 0.4,
    });
    const mullionV = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 2.1, 0.04),
      mullionMat
    );
    mullionV.position.set(ROOM_W / 2 - 0.04, 1.5, -1.5);
    scene.add(mullionV);
    const mullionH = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.04, 2.9),
      mullionMat
    );
    mullionH.position.set(ROOM_W / 2 - 0.04, 1.5, -1.5);
    scene.add(mullionH);

    // ── Art on back wall ────────────────────────────
    const artFrame = (
      x: number,
      y: number,
      aw: number,
      ah: number,
      color: number
    ) => {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(aw + 0.08, ah + 0.08, 0.03),
        new THREE.MeshStandardMaterial({ color: 0x2a1e14, roughness: 0.6 })
      );
      frame.position.set(x, y, -ROOM_D / 2 + 0.02);
      scene.add(frame);
      const art = new THREE.Mesh(
        new THREE.PlaneGeometry(aw, ah),
        new THREE.MeshBasicMaterial({ color })
      );
      art.position.set(x, y, -ROOM_D / 2 + 0.04);
      scene.add(art);
    };
    artFrame(-2.6, 2.0, 0.8, 1.0, 0xd9a066);
    artFrame(-1.4, 2.0, 0.8, 1.0, 0x6a8ea0);
    artFrame(-2.0, 0.85, 1.4, 0.2, 0x4a3a2a);

    // ── Sofa ────────────────────────────────────────
    const sofa = new THREE.Group();
    const sofaMat = new THREE.MeshStandardMaterial({
      color: 0x3a4050,
      roughness: 0.85,
    });
    const sofaBase = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.45, 0.9),
      sofaMat
    );
    sofaBase.position.y = 0.225;
    sofaBase.castShadow = true;
    sofaBase.receiveShadow = true;
    sofa.add(sofaBase);
    const sofaBack = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.75, 0.18),
      sofaMat
    );
    sofaBack.position.set(0, 0.68, -0.36);
    sofaBack.castShadow = true;
    sofa.add(sofaBack);
    const leftArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.55, 0.9),
      sofaMat
    );
    leftArm.position.set(-1.21, 0.42, 0);
    leftArm.castShadow = true;
    sofa.add(leftArm);
    const rightArm = leftArm.clone();
    rightArm.position.x = 1.21;
    sofa.add(rightArm);
    const cushionMat = new THREE.MeshStandardMaterial({
      color: 0x4d5566,
      roughness: 0.9,
    });
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(
        new THREE.BoxGeometry(0.78, 0.12, 0.7),
        cushionMat
      );
      c.position.set(-0.82 + i * 0.82, 0.51, 0.08);
      c.castShadow = true;
      sofa.add(c);
    }
    const pillow = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 0.28, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xc27ba0, roughness: 0.9 })
    );
    pillow.position.set(-0.9, 0.72, 0.25);
    pillow.rotation.z = 0.2;
    pillow.castShadow = true;
    sofa.add(pillow);
    sofa.position.set(0, 0, -2.6);
    scene.add(sofa);

    // ── Coffee table ────────────────────────────────
    const tableMat = new THREE.MeshStandardMaterial({
      color: 0x8b5a2b,
      roughness: 0.5,
    });
    const tableTop = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.06, 0.7),
      tableMat
    );
    tableTop.position.set(0, 0.42, -1.2);
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    scene.add(tableTop);
    const legMat = new THREE.MeshStandardMaterial({
      color: 0x1a1a1a,
      roughness: 0.5,
    });
    [
      [-0.6, -0.25],
      [0.6, -0.25],
      [-0.6, 0.25],
      [0.6, 0.25],
    ].forEach(([x, z]) => {
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.4, 0.04),
        legMat
      );
      leg.position.set(x, 0.2, -1.2 + z);
      leg.castShadow = true;
      scene.add(leg);
    });
    const book1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.04, 0.22),
      new THREE.MeshStandardMaterial({ color: 0xc85a30 })
    );
    book1.position.set(-0.3, 0.47, -1.25);
    book1.castShadow = true;
    scene.add(book1);
    const book2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.035, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x2a4a6a })
    );
    book2.position.set(-0.3, 0.51, -1.22);
    book2.rotation.y = 0.15;
    book2.castShadow = true;
    scene.add(book2);
    const vase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.08, 0.22, 16),
      new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.3 })
    );
    vase.position.set(0.4, 0.56, -1.2);
    vase.castShadow = true;
    scene.add(vase);
    const flower = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xe67a9a, roughness: 0.7 })
    );
    flower.position.set(0.4, 0.78, -1.2);
    scene.add(flower);

    // ── Floor lamp ──────────────────────────────────
    const lampPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 1.7, 8),
      new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.6 })
    );
    lampPole.position.set(-3.2, 0.85, -2.6);
    lampPole.castShadow = true;
    scene.add(lampPole);
    const lampBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.2, 0.04, 24),
      new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.7 })
    );
    lampBase.position.set(-3.2, 0.02, -2.6);
    scene.add(lampBase);
    const lampShade = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.35, 24, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0xfff0cc,
        side: THREE.DoubleSide,
        emissive: 0xffd070,
        emissiveIntensity: 0.5,
        roughness: 0.7,
      })
    );
    lampShade.position.set(-3.2, 1.75, -2.6);
    scene.add(lampShade);
    const lampLight = new THREE.PointLight(0xffdcb0, 1.2, 5, 2);
    lampLight.position.set(-3.2, 1.7, -2.6);
    scene.add(lampLight);

    // ── Potted plant ────────────────────────────────
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.22, 0.4, 20),
      new THREE.MeshStandardMaterial({ color: 0x8b5a3c, roughness: 0.8 })
    );
    pot.position.set(3.5, 0.2, -3.2);
    pot.castShadow = true;
    scene.add(pot);

    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x3f7a3a,
      roughness: 0.8,
    });
    for (let i = 0; i < 14; i++) {
      const leaf = new THREE.Mesh(
        new THREE.SphereGeometry(0.22 + Math.random() * 0.12, 8, 8),
        leafMat
      );
      leaf.position.set(
        3.5 + (Math.random() - 0.5) * 0.5,
        0.55 + Math.random() * 0.9,
        -3.2 + (Math.random() - 0.5) * 0.5
      );
      leaf.scale.y = 1.3;
      leaf.castShadow = true;
      scene.add(leaf);
    }

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.05, 0.8, 6),
      new THREE.MeshStandardMaterial({ color: 0x5a3e24 })
    );
    trunk.position.set(3.5, 0.7, -3.2);
    scene.add(trunk);

    // ── Bookshelf on the left wall ──────────────────
    const shelfMat = new THREE.MeshStandardMaterial({
      color: 0x6b4220,
      roughness: 0.5,
    });
    const shelfFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 2.4, 1.6),
      shelfMat
    );
    shelfFrame.position.set(-ROOM_W / 2 + 0.16, 1.2, -1.5);
    shelfFrame.castShadow = true;
    scene.add(shelfFrame);
    for (let row = 0; row < 4; row++) {
      const shelf = new THREE.Mesh(
        new THREE.BoxGeometry(0.25, 0.02, 1.55),
        new THREE.MeshStandardMaterial({ color: 0x3a2410 })
      );
      shelf.position.set(-ROOM_W / 2 + 0.16, 0.3 + row * 0.55, -1.5);
      scene.add(shelf);
      for (let b = 0; b < 10; b++) {
        const bh = 0.35 + Math.random() * 0.12;
        const book = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, bh, 0.1 + Math.random() * 0.04),
          new THREE.MeshStandardMaterial({
            color: new THREE.Color().setHSL(Math.random(), 0.55, 0.45),
            roughness: 0.8,
          })
        );
        book.position.set(
          -ROOM_W / 2 + 0.16,
          0.3 + row * 0.55 + bh / 2 + 0.015,
          -2.1 + b * 0.13
        );
        scene.add(book);
      }
    }

    // ── CSS3D floating pane (visionOS glass) ─────────
    type S = Partial<CSSStyleDeclaration>;
    const el = <K extends keyof HTMLElementTagNameMap>(
      tag: K,
      styles: S = {},
      text?: string
    ) => {
      const n = document.createElement(tag);
      Object.assign(n.style, styles);
      if (text !== undefined) n.textContent = text;
      return n;
    };
    const svgNS = "http://www.w3.org/2000/svg";
    const svgEl = <K extends keyof SVGElementTagNameMap>(
      tag: K,
      attrs: Record<string, string> = {}
    ) => {
      const n = document.createElementNS(svgNS, tag);
      for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
      return n;
    };
    const baseIconAttrs = {
      width: "16",
      height: "16",
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.8",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
    };

    // Layout: a fixed-size pane with an absolutely-positioned scroll
    // region and an absolutely-positioned status bar. Absolute sizing
    // avoids any flexbox sizing ambiguity so uiInner always has a
    // concrete, non-zero, bounded clientHeight regardless of content.
    const FOOTER_H = 56;

    const uiMount = document.createElement("div");
    uiMount.className = "vr-window-mount";
    Object.assign(uiMount.style, {
      width: "1280px",
      height: "720px",
      background: "rgba(18, 18, 22, 0.58)",
      borderRadius: "44px",
      padding: "0",
      boxSizing: "border-box",
      color: "#f5f5f7",
      overflow: "hidden",
      pointerEvents: "auto",
      position: "relative",
      border: "1px solid rgba(255, 255, 255, 0.16)",
      boxShadow: [
        "inset 0 1px 0 rgba(255, 255, 255, 0.18)",
        "inset 0 0 0 1px rgba(255, 255, 255, 0.04)",
        "0 60px 140px rgba(0, 0, 0, 0.55)",
        "0 20px 60px rgba(0, 0, 0, 0.35)",
      ].join(", "),
      backdropFilter: "blur(48px) saturate(180%)",
      WebkitBackdropFilter: "blur(48px) saturate(180%)",
    } as S);

    // Scrollable inner region — the portal target for the page content.
    // Pinned via top/left/right/bottom so its height is always concrete
    // (820px - footer). Native wheel is still flaky inside CSS3D, so
    // we ALSO forward wheel deltas in the shared window handler below.
    const uiInner = el("div", {
      position: "absolute",
      top: "0",
      left: "0",
      right: "0",
      bottom: `${FOOTER_H}px`,
      overflow: "auto",
      overscrollBehavior: "contain",
      scrollbarWidth: "thin",
      scrollbarColor: "rgba(255,255,255,0.25) transparent",
    } as S);
    uiMount.appendChild(uiInner);

    // ── Bottom status bar inside the pane (visionOS-style). ──
    const uiFooter = el("div", {
      position: "absolute",
      left: "0",
      right: "0",
      bottom: "0",
      height: `${FOOTER_H}px`,
      display: "flex",
      alignItems: "center",
      gap: "18px",
      padding: "0 26px",
      borderTop: "1px solid rgba(255, 255, 255, 0.1)",
      background: "rgba(10, 10, 14, 0.42)",
      color: "rgba(255, 255, 255, 0.85)",
      fontFamily: '-apple-system, "SF Pro Text", system-ui, sans-serif',
      fontSize: "13px",
      fontWeight: "500",
      letterSpacing: "-0.005em",
      userSelect: "none",
      boxSizing: "border-box",
    } as S);
    uiFooter.className = "vr-pane-footer";

    const brand = el("div", {
      display: "flex",
      alignItems: "center",
      gap: "8px",
    } as S);
    brand.appendChild(
      el("span", {
        width: "8px",
        height: "8px",
        borderRadius: "50%",
        background: "#4ade80",
        boxShadow: "0 0 10px rgba(74,222,128,0.7)",
      } as S)
    );
    brand.appendChild(
      el("span", { color: "#fff", fontWeight: "600" } as S, "Living Room")
    );
    uiFooter.appendChild(brand);

    uiFooter.appendChild(
      el("div", {
        width: "1px",
        height: "16px",
        background: "rgba(255,255,255,0.14)",
      } as S)
    );

    const hintGroup = el("div", {
      display: "flex",
      alignItems: "center",
      gap: "18px",
      color: "rgba(255,255,255,0.62)",
    } as S);

    const makeHint = (iconNode: SVGElement, label: string) => {
      const wrap = el("span", {
        display: "inline-flex",
        alignItems: "center",
        gap: "7px",
      } as S);
      wrap.appendChild(iconNode);
      wrap.appendChild(document.createTextNode(label));
      return wrap;
    };

    // Hand / drag icon.
    const dragSvg = svgEl("svg", baseIconAttrs);
    dragSvg.appendChild(svgEl("path", { d: "M9 11V6a2 2 0 1 1 4 0v4" }));
    dragSvg.appendChild(svgEl("path", { d: "M13 10V4a2 2 0 1 1 4 0v8" }));
    dragSvg.appendChild(
      svgEl("path", {
        d: "M17 10V6a2 2 0 1 1 4 0v8a8 8 0 0 1-8 8h-2a8 8 0 0 1-6.657-3.562l-1.343-2.018a2 2 0 0 1 3.515-1.907L7 14.5V5a2 2 0 1 1 4 0v6",
      })
    );
    hintGroup.appendChild(makeHint(dragSvg, "Drag to look"));

    // Mouse / scroll icon.
    const scrollSvg = svgEl("svg", baseIconAttrs);
    scrollSvg.appendChild(
      svgEl("rect", { x: "7", y: "3", width: "10", height: "18", rx: "5" })
    );
    scrollSvg.appendChild(svgEl("path", { d: "M12 7v4" }));
    hintGroup.appendChild(makeHint(scrollSvg, "Scroll to zoom"));

    uiFooter.appendChild(hintGroup);

    uiFooter.appendChild(el("div", { flex: "1" } as S));

    // Clock cluster (right aligned).
    const clockWrap = el("div", {
      display: "inline-flex",
      alignItems: "center",
      gap: "8px",
      color: "rgba(255,255,255,0.55)",
      fontVariantNumeric: "tabular-nums",
    } as S);
    const clockSvg = svgEl("svg", { ...baseIconAttrs, width: "14", height: "14" });
    clockSvg.appendChild(svgEl("circle", { cx: "12", cy: "12", r: "9" }));
    clockSvg.appendChild(svgEl("path", { d: "M12 7v5l3 2" }));
    clockWrap.appendChild(clockSvg);
    const clockEl = el("span", {} as S, "--:--");
    clockWrap.appendChild(clockEl);
    uiFooter.appendChild(clockWrap);

    uiMount.appendChild(uiFooter);

    const tickClock = () => {
      const d = new Date();
      clockEl.textContent = d
        .toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        .replace(/\s?(AM|PM)/i, "");
    };
    tickClock();
    const clockTimer = window.setInterval(tickClock, 15_000);

    const css3d = new CSS3DObject(uiMount);
    // 1280px at 0.0018 = 2.3m wide. Fits comfortably in the room.
    const S = 0.0018;
    css3d.scale.set(S, S, S);
    css3d.position.set(0, 1.62, -0.3);
    scene.add(css3d);

    // The portal target is DOM that three.js just created, so it can only
    // be handed to React from inside this effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMountNode(uiInner);

    // ── Camera orbit/zoom state ─────────────────────
    // Start pulled back + slightly off-angle, then ease into a tight
    // framing on arrival so the window fills most of the viewport.
    const target = new THREE.Vector3(0, 1.62, -0.3);
    const cam = {
      yaw: 0.2,
      pitch: 0.06,
      distance: 4.2,
      tYaw: 0,
      tPitch: 0,
      tDistance: 1.95,
    };

    const MIN_DIST = 1.35;
    const MAX_DIST: number = 4.6;
    const YAW_LIMIT = 0.9;
    const PITCH_LIMIT = 0.55;

    const applyCamera = () => {
      cam.yaw += (cam.tYaw - cam.yaw) * 0.14;
      cam.pitch += (cam.tPitch - cam.pitch) * 0.14;
      cam.distance += (cam.tDistance - cam.distance) * 0.14;
      const cp = Math.cos(cam.pitch);
      const x = target.x + Math.sin(cam.yaw) * cp * cam.distance;
      const y = target.y + Math.sin(cam.pitch) * cam.distance;
      const z = target.z + Math.cos(cam.yaw) * cp * cam.distance;
      camera.position.set(x, y, z);
      camera.lookAt(target);
    };
    applyCamera();

    // ── Input: drag to orbit, wheel to zoom ──────────
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.style.cursor = "grabbing";
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      cam.tYaw = Math.max(
        -YAW_LIMIT,
        Math.min(YAW_LIMIT, cam.tYaw - dx * 0.005)
      );
      cam.tPitch = Math.max(
        -PITCH_LIMIT,
        Math.min(PITCH_LIMIT, cam.tPitch + dy * 0.005)
      );
    };
    const onPointerUp = (e: PointerEvent) => {
      dragging = false;
      canvas.style.cursor = "grab";
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {}
    };
    // Single wheel handler on window that routes based on whether
    // the event target is inside the floating pane or not. Native wheel
    // scrolling inside a CSS3D-transformed element is flaky, so we
    // always forward pane-targeted wheel deltas to uiInner.scrollTop
    // manually and reserve the rest for camera zoom.
    const onWheel = (e: WheelEvent) => {
      const t = e.target as Node | null;
      if (t && uiMount.contains(t)) {
        const max = uiInner.scrollHeight - uiInner.clientHeight;
        if (max > 0) {
          e.preventDefault();
          const delta =
            e.deltaMode === 1
              ? e.deltaY * 20
              : e.deltaMode === 2
                ? e.deltaY * uiInner.clientHeight
                : e.deltaY;
          uiInner.scrollTop = Math.max(
            0,
            Math.min(max, uiInner.scrollTop + delta)
          );
        }
        return;
      }
      e.preventDefault();
      const step = e.deltaY * 0.0025;
      cam.tDistance = Math.max(
        MIN_DIST,
        Math.min(MAX_DIST, cam.tDistance + step)
      );
    };
    const onKey = (e: KeyboardEvent) => {
      switch (e.key) {
        case "ArrowLeft":
        case "a":
        case "A":
          cam.tYaw = Math.max(-YAW_LIMIT, cam.tYaw - 0.08);
          break;
        case "ArrowRight":
        case "d":
        case "D":
          cam.tYaw = Math.min(YAW_LIMIT, cam.tYaw + 0.08);
          break;
        case "ArrowUp":
        case "w":
        case "W":
          cam.tDistance = Math.max(MIN_DIST, cam.tDistance - 0.2);
          break;
        case "ArrowDown":
        case "s":
        case "S":
          cam.tDistance = Math.min(MAX_DIST, cam.tDistance + 0.2);
          break;
        default:
          return;
      }
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    // One wheel listener on window, in the CAPTURE phase so it runs
    // before any descendant handler has a chance to consume or modify
    // the event. Routes pane-targeted wheel events to uiInner scroll
    // and everything else to camera zoom.
    window.addEventListener("wheel", onWheel, {
      passive: false,
      capture: true,
    });
    window.addEventListener("keydown", onKey);

    // ── Animation loop ──────────────────────────────
    let frameId = 0;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      applyCamera();
      renderer.render(scene, camera);
      cssRenderer.render(scene, camera);
    };
    animate();

    // ── Resize ──────────────────────────────────────
    const onResize = () => {
      const W = window.innerWidth;
      const H = window.innerHeight;
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
      renderer.setSize(W, H);
      cssRenderer.setSize(W, H);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(frameId);
      window.clearInterval(clockTimer);
      window.removeEventListener("resize", onResize);
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("wheel", onWheel, { capture: true } as EventListenerOptions);
      window.removeEventListener("keydown", onKey);
      renderer.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material)
            ? obj.material
            : [obj.material];
          mats.forEach((m) => m.dispose());
        }
      });
      if (canvas.parentNode === webglContainer) {
        webglContainer.removeChild(canvas);
      }
      if (cssDom.parentNode === cssContainer) {
        cssContainer.removeChild(cssDom);
      }
      setMountNode(null);
    };
  }, []);

  return (
    <>
      <div ref={webglRef} className="vr-webgl" aria-hidden="true" />
      <div ref={cssRef} className="vr-css3d" />
      {mountNode && createPortal(children, mountNode)}
    </>
  );
}

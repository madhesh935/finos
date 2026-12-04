import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Layers,
  Pause,
  Play,
  Waves,
} from 'lucide-react';
import { useFinNexusStore } from '../../store/useFinNexusStore';
import { formatPaise, formatPaiseCompact } from '../../lib/money';
import { PanelFrame } from '../ui/PanelFrame';
import { EChartsView } from '../ui/EChartsView';

type CameraPreset = 'overview' | 'upstream' | 'pillars';

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  overview: { pos: [0, 7.5, 13.5], target: [0, 0.5, 0] },
  upstream: { pos: [-11.5, 4.8, 7.2], target: [2.5, 0.4, 0] },
  pillars: { pos: [8.8, 5.2, 8.8], target: [0, 1.0, 0] },
};

// Reusable scratch math objects outside the animation loop (zero GC per frame)
const _scratchPos = new THREE.Vector3();
const _scratchTan = new THREE.Vector3();
const _scratchMatrix = new THREE.Matrix4();
const _scratchQuat = new THREE.Quaternion();
const _scratchScale = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#090E1A';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
    ctx.lineWidth = 1;
    for (let i = 32; i < 256; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Composite multi-part 3D account terminal pylon (grounded at y=0). */
function buildAccountPylon(accentHex: number, heightScale: number): THREE.Group {
  const group = new THREE.Group();

  // 1. Base plinth (dark brushed slate metal)
  const plinthGeo = new THREE.CylinderGeometry(0.95, 1.15, 0.36, 24);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.8,
    roughness: 0.35,
  });
  const plinth = new THREE.Mesh(plinthGeo, plinthMat);
  plinth.position.y = 0.18;
  group.add(plinth);

  // 2. Illuminated collar ring
  const collarGeo = new THREE.TorusGeometry(0.88, 0.06, 12, 32);
  const collarMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.9,
    metalness: 0.3,
    roughness: 0.2,
  });
  const collar = new THREE.Mesh(collarGeo, collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.4;
  group.add(collar);

  // 3. Primary core column
  const colHeight = 1.6 + heightScale * 2.1;
  const coreGeo = new THREE.CylinderGeometry(0.55, 0.65, colHeight, 24);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.45,
    roughness: 0.18,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  core.position.y = 0.36 + colHeight / 2;
  group.add(core);

  // 4. Translucent inner energy sleeve
  const sleeveGeo = new THREE.CylinderGeometry(0.62, 0.68, colHeight * 0.68, 24, 1, true);
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.35,
    roughness: 0.15,
    metalness: 0.1,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const sleeve = new THREE.Mesh(sleeveGeo, sleeveMat);
  sleeve.position.y = 0.36 + colHeight * 0.46;
  group.add(sleeve);

  // 5. Crown bezel cap
  const capGeo = new THREE.CylinderGeometry(0.45, 0.62, 0.24, 24);
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.9,
    roughness: 0.22,
  });
  const cap = new THREE.Mesh(capGeo, capMat);
  cap.position.y = 0.36 + colHeight + 0.12;
  group.add(cap);

  // 6. Contact shadow disc grounded at y=0.015
  const shadowGeo = new THREE.CircleGeometry(1.5, 24);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x020617,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
  group.add(shadowDisc);

  return group;
}

export function CashFlowRiverScreen() {
  const accounts = useFinNexusStore((s) => s.accounts);
  const cashflow = useFinNexusStore((s) => s.businessCashflow);
  const anomalies = useFinNexusStore((s) => s.anomalies);
  const expenseSummary = useFinNexusStore((s) => s.expenseSummary);

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const [renderMode, setRenderMode] = useState<'3d' | '2d'>(
    prefersReducedMotion ? '2d' : '3d',
  );
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [flowSpeed, setFlowSpeed] = useState<number>(1.0);
  const [paused, setPaused] = useState<boolean>(false);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({
    speed: flowSpeed,
    paused,
    preset: cameraPreset,
    transitionActive: false,
    anomalyCount: anomalies.length,
  });

  useEffect(() => {
    stateRef.current.speed = flowSpeed;
    stateRef.current.paused = paused;
    stateRef.current.anomalyCount = anomalies.length;
  }, [flowSpeed, paused, anomalies.length]);

  useEffect(() => {
    stateRef.current.preset = cameraPreset;
    stateRef.current.transitionActive = true;
  }, [cameraPreset]);

  // Mount Three.js WebGL scene once when in 3D mode
  useEffect(() => {
    if (renderMode !== '3d') return;
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL is unavailable in this browser; switched to 2D cash-flow view.');
      setRenderMode('2d');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(380, container.clientHeight);
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090d16);
    scene.fog = new THREE.FogExp2(0x090d16, 0.036);

    // Mandatory studio environment reflection
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 120);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2.15;
    controls.minDistance = 5;
    controls.maxDistance = 28;
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.addEventListener('start', () => {
      stateRef.current.transitionActive = false;
    });

    // Warm/Cool studio 3-point lighting rig
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.0);
    keyLight.position.set(10, 14, 9);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rimLight.position.set(-10, 7, -8);
    scene.add(rimLight);

    // Ground plane with procedural calibrated grid
    const gridTex = createGridTexture(renderer.capabilities.getMaxAnisotropy());
    const floorGeo = new THREE.PlaneGeometry(70, 70);
    const floorMat = new THREE.MeshStandardMaterial({
      map: gridTex,
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.15,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    scene.add(floor);

    // Three curved spline channels representing Inflow -> Accounts -> Outflow
    const inflowCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-12, 0.55, -2.6),
      new THREE.Vector3(-7, 0.65, -1.0),
      new THREE.Vector3(-2.5, 0.55, -0.4),
      new THREE.Vector3(0, 0.55, 0),
    ]);

    const mainRiverCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-12, 0.45, 0.4),
      new THREE.Vector3(-6, 0.5, 1.2),
      new THREE.Vector3(0, 0.5, 0),
      new THREE.Vector3(6, 0.5, -1.1),
      new THREE.Vector3(12, 0.45, -0.2),
    ]);

    const outflowCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.55, 0),
      new THREE.Vector3(3.2, 0.65, 1.4),
      new THREE.Vector3(7.6, 0.55, 2.3),
      new THREE.Vector3(12, 0.5, 2.8),
    ]);

    const curves = [inflowCurve, mainRiverCurve, outflowCurve];
    const channelColors = [0x34d399, 0x38bdf8, 0xfb7185];
    const disposableGeos: THREE.BufferGeometry[] = [floorGeo];
    const disposableMats: THREE.Material[] = [floorMat];

    curves.forEach((curve, idx) => {
      const tubeGeo = new THREE.TubeGeometry(curve, 64, idx === 1 ? 0.42 : 0.24, 14, false);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: channelColors[idx],
        emissive: channelColors[idx],
        emissiveIntensity: 0.32,
        roughness: 0.22,
        metalness: 0.4,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      });
      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      scene.add(tube);
      disposableGeos.push(tubeGeo);
      disposableMats.push(tubeMat);
    });

    // Composite account terminal pylons grounded along the river
    const pylonConfigs: Array<{ pos: [number, number, number]; color: number; h: number }> = [
      { pos: [-5.8, 0, -2.5], color: 0x34d399, h: 0.85 }, // Inflows / Studio Sales
      { pos: [0, 0, -2.4], color: 0x38bdf8, h: 1.0 },     // Core Business & Wealth Hub
      { pos: [0.4, 0, 2.8], color: 0x2dd4bf, h: 0.65 },   // Family Treasury & Teens
      { pos: [6.4, 0, 2.4], color: 0xfb7185, h: 0.72 },   // Categorized Outflows
    ];
    pylonConfigs.forEach((cfg) => {
      const pylon = buildAccountPylon(cfg.color, cfg.h);
      pylon.position.set(...cfg.pos);
      scene.add(pylon);
    });

    // Instanced cash-flow particles (180 glowing capsules gliding along river splines)
    const PARTICLE_COUNT = 180;
    const particleGeo = new THREE.SphereGeometry(0.14, 10, 10);
    const particleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.2,
      metalness: 0.2,
      emissive: 0x1e293b,
      emissiveIntensity: 0.5,
    });
    const instancedParticles = new THREE.InstancedMesh(particleGeo, particleMat, PARTICLE_COUNT);
    instancedParticles.frustumCulled = false;

    const particleMeta = Array.from({ length: PARTICLE_COUNT }, (_, i) => {
      const lane = i % 3;
      const isAnomaly = i % 29 === 0;
      return {
        lane,
        t: (i / PARTICLE_COUNT + (i % 7) * 0.03) % 1,
        speed: 0.08 + (i % 5) * 0.022,
        radialOffset: ((i % 9) - 4) * 0.08,
        yJitter: ((i % 5) - 2) * 0.06,
        scale: isAnomaly ? 1.45 : 0.75 + (i % 4) * 0.18,
        isAnomaly,
      };
    });

    const cInflow = new THREE.Color(0x34d399);
    const cTransfer = new THREE.Color(0x38bdf8);
    const cOutflow = new THREE.Color(0xfb7185);
    const cAnomaly = new THREE.Color(0xf43f5e);

    particleMeta.forEach((p, idx) => {
      const col = p.isAnomaly
        ? cAnomaly
        : p.lane === 0
          ? cInflow
          : p.lane === 1
            ? cTransfer
            : cOutflow;
      instancedParticles.setColorAt(idx, col);
    });
    if (instancedParticles.instanceColor) {
      instancedParticles.instanceColor.needsUpdate = true;
    }
    scene.add(instancedParticles);
    disposableGeos.push(particleGeo);
    disposableMats.push(particleMat);

    // ResizeObserver for responsive viewport
    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(380, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Paced loop following software-WebGL afterDraw rule
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

    const targetCamPos = new THREE.Vector3();
    const targetLookAt = new THREE.Vector3();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      // Smooth damped camera preset transitions
      if (stateRef.current.transitionActive) {
        const presetCfg = CAMERA_PRESETS[stateRef.current.preset];
        targetCamPos.set(...presetCfg.pos);
        targetLookAt.set(...presetCfg.target);
        const damp = 1 - Math.exp(-5 * dt);
        camera.position.lerp(targetCamPos, damp);
        controls.target.lerp(targetLookAt, damp);
        if (camera.position.distanceTo(targetCamPos) < 0.05) {
          stateRef.current.transitionActive = false;
        }
      }

      controls.update();

      // Advance particles along their cash-flow spline channels
      const speedMult = stateRef.current.paused ? 0 : stateRef.current.speed;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const p = particleMeta[i];
        p.t = (p.t + dt * p.speed * speedMult) % 1;
        const curve = curves[p.lane];
        curve.getPointAt(p.t, _scratchPos);
        curve.getTangentAt(p.t, _scratchTan);

        _scratchPos.z += p.radialOffset;
        _scratchPos.y += p.yJitter + Math.sin(now * 0.002 + i) * 0.05;

        _scratchQuat.setFromUnitVectors(_upVec, _scratchTan);
        _scratchScale.set(p.scale * 0.85, p.scale * 1.5, p.scale * 0.85);
        _scratchMatrix.compose(_scratchPos, _scratchQuat, _scratchScale);
        instancedParticles.setMatrixAt(i, _scratchMatrix);
      }
      instancedParticles.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.dispose();
      gridTex.dispose();
      envTex.dispose();
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      renderer.dispose();
    };
  }, [renderMode]);

  // Animated 2D Area Chart Fallback Option (Apache ECharts)
  const fallback2dOption = useMemo(() => {
    const pts = cashflow?.series ?? [];
    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#0F172A',
        borderColor: '#334155',
        textStyle: { color: '#F1F5F9', fontSize: 12 },
      },
      legend: {
        top: 6,
        right: 12,
        textStyle: { color: '#CBD5E1', fontSize: 12 },
      },
      grid: { top: 44, left: 74, right: 24, bottom: 32 },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: pts.map((p) => p.date.slice(5)),
        axisLine: { lineStyle: { color: '#334155' } },
        axisLabel: { color: '#94A3B8', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: 'rgba(148,163,184,0.12)' } },
        axisLabel: {
          color: '#94A3B8',
          fontFamily: 'IBM Plex Mono, monospace',
          formatter: (v: number) => formatPaiseCompact(v * 100),
        },
      },
      series: [
        {
          name: 'Inflow Stream',
          type: 'line',
          smooth: true,
          areaStyle: { color: 'rgba(52, 211, 153, 0.22)' },
          lineStyle: { color: '#34D399', width: 2.5 },
          data: pts.map((p) => Math.round(p.inflow_paise / 100)),
        },
        {
          name: 'Outflow Stream',
          type: 'line',
          smooth: true,
          areaStyle: { color: 'rgba(251, 113, 133, 0.18)' },
          lineStyle: { color: '#FB7185', width: 2.5 },
          data: pts.map((p) => Math.round(p.outflow_paise / 100)),
        },
        {
          name: 'Net Liquidity Flow',
          type: 'line',
          smooth: true,
          lineStyle: { color: '#38BDF8', width: 2, type: 'dashed' },
          data: pts.map((p) => Math.round(p.net_paise / 100)),
        },
      ],
    };
  }, [cashflow]);

  return (
    <div className="space-y-5">
      {/* Legend & Stream Totals Bar */}
      <div className="fn-panel rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-5">
          <span className="inline-flex items-center gap-2 text-emerald-300 font-medium">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" aria-hidden="true" />
            Inflow Stream ({formatPaise(expenseSummary?.total_credit_paise ?? 0, false)})
          </span>
          <span className="inline-flex items-center gap-2 text-sky-300 font-medium">
            <span className="w-2.5 h-2.5 rounded-sm bg-sky-400" aria-hidden="true" />
            Core Ledger ({accounts.length} accounts)
          </span>
          <span className="inline-flex items-center gap-2 text-rose-300 font-medium">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-400" aria-hidden="true" />
            Outflow Stream ({formatPaise(expenseSummary?.total_debit_paise ?? 0, false)})
          </span>
          <span className="inline-flex items-center gap-2 text-rose-400 font-semibold">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" aria-hidden="true" />
            Anomaly Pulses ({anomalies.length})
          </span>
        </div>

        <div className="flex items-center gap-1 bg-[#0B1120] p-1 rounded-lg border border-slate-800">
          <button
            type="button"
            onClick={() => setRenderMode('3d')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
              renderMode === '3d'
                ? 'bg-sky-500/20 text-sky-300 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Waves className="w-3.5 h-3.5" aria-hidden="true" />
            3D Particle River
          </button>
          <button
            type="button"
            onClick={() => setRenderMode('2d')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
              renderMode === '2d'
                ? 'bg-sky-500/20 text-sky-300 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            2D Area Fallback
          </button>
        </div>
      </div>

      {webglError && (
        <div role="status" className="p-3 rounded-lg bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200">
          {webglError}
        </div>
      )}

      {renderMode === '3d' ? (
        <div
          className="relative rounded-xl border border-slate-800 bg-[#090D16] overflow-hidden"
          style={{ height: '620px' }}
          data-testid="cashflow-river-3d-viewport"
        >
          {/* Isolated WebGL canvas mount — never re-mounted on React HUD updates */}
          <div ref={mountRef} className="w-full h-full" />

          {/* Minimal Top-Left Spec Label (solid dark fill, no backdrop-filter over WebGL) */}
          <div className="absolute top-4 left-4 px-3.5 py-2 rounded-lg bg-[#0C1322]/90 border border-slate-800 text-xs pointer-events-none">
            <div className="font-semibold text-slate-100">FinNexus 3D Cash-Flow River</div>
            <div className="text-slate-400 mt-0.5">
              Drag to orbit · Scroll to zoom · 180 live flow particles
            </div>
          </div>

          {/* Collapsible Bottom Control Dock (zero viewport occlusion) */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center max-w-[94%]">
            <button
              type="button"
              onClick={() => setDockCollapsed((c) => !c)}
              className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#0E1628] border border-slate-700/80 text-xs text-slate-300 hover:text-slate-100 cursor-pointer"
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  Show Controls
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  Hide Controls
                </>
              )}
            </button>

            {!dockCollapsed && (
              <div className="px-4 py-2.5 rounded-xl bg-[#0D1526]/95 border border-slate-700/80 flex flex-wrap md:flex-nowrap items-center justify-center gap-3 text-xs shadow-2xl">
                <div className="flex items-center gap-1 shrink-0">
                  {(
                    [
                      ['overview', 'Overview'],
                      ['upstream', 'Inflow Source'],
                      ['pillars', 'Account Pillars'],
                    ] as const
                  ).map(([preset, label]) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCameraPreset(preset)}
                      className={`px-2.5 py-1.5 rounded-md font-medium whitespace-nowrap cursor-pointer ${
                        cameraPreset === preset
                          ? 'bg-sky-500/20 text-sky-300 border border-sky-400/35'
                          : 'text-slate-300 hover:bg-slate-800 border border-transparent'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="h-5 w-px bg-slate-700/80 hidden md:block shrink-0" aria-hidden="true" />

                <div className="flex items-center gap-2 shrink-0">
                  <label htmlFor="river-speed" className="text-slate-400 whitespace-nowrap">
                    Speed
                  </label>
                  <input
                    id="river-speed"
                    type="range"
                    min={0.25}
                    max={2.5}
                    step={0.25}
                    value={flowSpeed}
                    onChange={(e) => setFlowSpeed(Number(e.target.value))}
                    className="w-24 accent-sky-400 cursor-pointer"
                  />
                  <span className="font-mono tabular-nums text-slate-200 w-10">
                    {flowSpeed.toFixed(2)}x
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-800 text-slate-100 border border-slate-700 hover:border-sky-400/50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {paused ? (
                    <>
                      <Play className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                      Resume
                    </>
                  ) : (
                    <>
                      <Pause className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                      Pause
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <PanelFrame
          title="Animated 2D Cash-Flow Area Stream (Fallback)"
          subtitle="Accessible reduced-motion & low-GPU representation of inflows, outflows, and net flow"
        >
          <EChartsView
            option={fallback2dOption}
            height={460}
            ariaLabel="2D area chart showing inflow stream, outflow stream, and net cashflow"
            testId="cashflow-river-2d-fallback"
          />
        </PanelFrame>
      )}
    </div>
  );
}

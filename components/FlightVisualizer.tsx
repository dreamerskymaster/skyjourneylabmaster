
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export interface City {
  lat: number;
  lon: number;
  label: string;
  color: number;
}

export interface Path {
  from: City;
  to: City;
  duration: number;
  altitude: number;
}

interface FlightVisualizerProps {
  initialPaths: Path[];
  onReset: () => void;
}

/**
 * Standard Latitude/Longitude to Vector3 for a sphere.
 */
const latLonToVector3 = (lat: number, lon: number, radius: number) => {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const y = radius * Math.cos(phi);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  return new THREE.Vector3(x, y, z);
};

export const FlightVisualizer: React.FC<FlightVisualizerProps> = ({ initialPaths, onReset }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [activeLeg, setActiveLeg] = useState<{from: string, to: string, alt: number} | null>(null);
  
  // Playback State
  const [isPaused, setIsPaused] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [progressPercent, setProgressPercent] = useState(0);

  // Playback Timing Refs
  const virtualTimeRef = useRef(0);
  const lastFrameTimeRef = useRef<number>(0);

  // Total journey time including a pause at the end
  const totalDuration = initialPaths.reduce((acc, p) => acc + p.duration, 0);
  const endBuffer = 3000;
  const cycleDuration = totalDuration + endBuffer;

  useEffect(() => {
    if (!containerRef.current || !canvasRef.current || initialPaths.length === 0) return;

    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x02040a);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 1000);
    camera.position.set(0, 20, 45);

    const renderer = new THREE.WebGLRenderer({ 
      canvas: canvasRef.current, 
      antialias: true,
      powerPreference: "high-performance"
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;

    const globeRadius = 10;
    const textureLoader = new THREE.TextureLoader();
    const earthMap = textureLoader.load('https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg');
    const earthBump = textureLoader.load('https://unpkg.com/three-globe/example/img/earth-topology.png');

    // Starfield
    const starCount = 8000;
    const starGeom = new THREE.BufferGeometry();
    const starPos = new Float32Array(starCount * 3);
    for(let i=0; i<starCount*3; i++) starPos[i] = (Math.random() - 0.5) * 1500;
    starGeom.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const stars = new THREE.Points(starGeom, new THREE.PointsMaterial({ color: 0xffffff, size: 0.15, transparent: true, opacity: 0.3 }));
    scene.add(stars);

    // Earth Mesh
    const earthGeom = new THREE.SphereGeometry(globeRadius, 64, 64);
    const earthMat = new THREE.MeshStandardMaterial({
      map: earthMap,
      bumpMap: earthBump,
      bumpScale: 0.15,
      roughness: 0.9,
      metalness: 0.1
    });
    const earth = new THREE.Mesh(earthGeom, earthMat);
    scene.add(earth);

    // Atmosphere
    const atmosphereGeom = new THREE.SphereGeometry(globeRadius * 1.025, 64, 64);
    const atmosphereMat = new THREE.MeshBasicMaterial({ color: 0x6366f1, transparent: true, opacity: 0.05, side: THREE.BackSide });
    scene.add(new THREE.Mesh(atmosphereGeom, atmosphereMat));

    scene.add(new THREE.AmbientLight(0xffffff, 0.4));
    const sun = new THREE.DirectionalLight(0xffffff, 3.0);
    sun.position.set(100, 50, 100);
    scene.add(sun);

    const markersGroup = new THREE.Group();
    earth.add(markersGroup);

    const cityMarkersMap: { mesh: THREE.Group, appearanceTime: number }[] = [];
    
    const createMarker = (city: City) => {
      const g = new THREE.Group();
      const pos = latLonToVector3(city.lat, city.lon, globeRadius);
      const pin = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 16), new THREE.MeshBasicMaterial({ color: city.color }));
      pin.position.copy(pos);
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.5, 32), new THREE.MeshBasicMaterial({ color: city.color, transparent: true, opacity: 0.3, side: THREE.DoubleSide }));
      halo.position.copy(pos.clone().multiplyScalar(1.005));
      halo.lookAt(pos.clone().multiplyScalar(2));
      g.add(pin);
      g.add(halo);
      g.userData = { halo };
      return g;
    };

    const origin = initialPaths[0].from;
    const originMarker = createMarker(origin);
    markersGroup.add(originMarker);
    cityMarkersMap.push({ mesh: originMarker, appearanceTime: 0 });

    let currentAccTime = 0;
    initialPaths.forEach((path) => {
      const destMarker = createMarker(path.to);
      markersGroup.add(destMarker);
      cityMarkersMap.push({ mesh: destMarker, appearanceTime: currentAccTime });
      currentAccTime += path.duration;
    });

    const createGlowTexture = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 64; canvas.height = 64;
      const context = canvas.getContext('2d')!;
      const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
      gradient.addColorStop(0.2, 'rgba(129, 140, 248, 0.8)');
      gradient.addColorStop(0.5, 'rgba(99, 102, 241, 0.3)');
      gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
      context.fillStyle = gradient; context.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(canvas);
    };
    const glowTexture = createGlowTexture();

    const aircraftGroup = new THREE.Group();
    const aircraftMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.5, 12), aircraftMat);
    fuselage.rotation.x = Math.PI / 2;
    aircraftGroup.add(fuselage);
    const wings = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.015, 0.16), aircraftMat);
    wings.position.set(0, 0, 0.08);
    aircraftGroup.add(wings);
    const glowSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color: 0x818cf8, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending }));
    glowSprite.scale.set(1.6, 1.6, 1);
    aircraftGroup.add(glowSprite);
    aircraftGroup.visible = false;
    earth.add(aircraftGroup);

    const pathLineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, linewidth: 2 });
    const pathLine = new THREE.Line(new THREE.BufferGeometry(), pathLineMat);
    earth.add(pathLine);
    const pathGlowMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, linewidth: 8 });
    const pathGlow = new THREE.Line(new THREE.BufferGeometry(), pathGlowMat);
    earth.add(pathGlow);

    let frameId: number;

    const animate = (time: number) => {
      frameId = requestAnimationFrame(animate);

      if (lastFrameTimeRef.current === 0) lastFrameTimeRef.current = time;
      const deltaTime = time - lastFrameTimeRef.current;
      lastFrameTimeRef.current = time;

      if (!isPaused) {
        virtualTimeRef.current += deltaTime * playbackSpeed;
        if (virtualTimeRef.current > cycleDuration) virtualTimeRef.current = 0;
        if (virtualTimeRef.current < 0) virtualTimeRef.current = cycleDuration;
      }

      const elapsed = virtualTimeRef.current;
      setProgressPercent((elapsed / cycleDuration) * 100);

      const pulse = 1 + Math.sin(time * 0.004) * 0.2;
      cityMarkersMap.forEach(({ mesh }) => { if (mesh.userData.halo) mesh.userData.halo.scale.set(pulse, pulse, pulse); });
      glowSprite.scale.set(1.6 * pulse, 1.6 * pulse, 1);

      let currentStepElapsed = 0;
      let stepFound = false;

      cityMarkersMap.forEach(({ mesh, appearanceTime }) => {
        mesh.visible = elapsed >= appearanceTime;
      });

      for (const path of initialPaths) {
        if (elapsed >= currentStepElapsed && elapsed < currentStepElapsed + path.duration) {
          const progress = (elapsed - currentStepElapsed) / path.duration;
          updateFlight(path, progress, currentStepElapsed);
          stepFound = true;
          break;
        }
        currentStepElapsed += path.duration;
      }

      if (!stepFound) {
        aircraftGroup.visible = false;
        setActiveLeg(null);
        const t = time * 0.00008;
        const orbitRadius = 45;
        const lon = t * 30 + (elapsed * 0.01);
        const idlePos = latLonToVector3(20, lon, orbitRadius);
        camera.position.lerp(idlePos, 0.04);
        camera.lookAt(0, 0, 0);
        earth.rotation.y += 0.0003;
        if (elapsed >= totalDuration) {
          cityMarkersMap.forEach(m => m.mesh.visible = true);
        }
      }

      renderer.render(scene, camera);
    };

    const updateFlight = (path: Path, progress: number, stepStart: number) => {
      const startPos = latLonToVector3(path.from.lat, path.from.lon, globeRadius);
      const endPos = latLonToVector3(path.to.lat, path.to.lon, globeRadius);
      const startNorm = startPos.clone().normalize();
      const endNorm = endPos.clone().normalize();
      const pathQuat = new THREE.Quaternion().setFromUnitVectors(startNorm, endNorm);
      const slerpQuat = new THREE.Quaternion().setFromUnitVectors(startNorm, startNorm).slerp(pathQuat, progress);
      const currentPoint = startPos.clone().applyQuaternion(slerpQuat);

      aircraftGroup.visible = true;
      aircraftGroup.position.copy(currentPoint.clone().multiplyScalar(1.03));
      aircraftGroup.lookAt(endPos.clone().multiplyScalar(1.03));

      pathLineMat.color.setHex(path.from.color);
      pathGlowMat.color.setHex(path.from.color);
      
      const trailPoints: THREE.Vector3[] = [];
      const segments = 100; 
      for(let i = 0; i <= segments * progress; i++) {
        const p = i / segments;
        const ptQuat = new THREE.Quaternion().setFromUnitVectors(startNorm, startNorm).slerp(pathQuat, p);
        const pt = startPos.clone().applyQuaternion(ptQuat).multiplyScalar(1.01);
        trailPoints.push(pt);
      }
      trailPoints.push(currentPoint.clone().multiplyScalar(1.01));
      pathLine.geometry.setFromPoints(trailPoints);
      pathGlow.geometry.setFromPoints(trailPoints);

      const worldAircraftPos = new THREE.Vector3();
      aircraftGroup.getWorldPosition(worldAircraftPos);
      const camTarget = worldAircraftPos.clone().normalize().multiplyScalar(32);
      camera.position.lerp(camTarget, 0.07);
      camera.lookAt(0, 0, 0);

      if (!activeLeg || activeLeg.from !== path.from.label) {
        setActiveLeg({ from: path.from.label, to: path.to.label, alt: path.altitude });
      }
    };

    frameId = requestAnimationFrame(animate);

    const handleResize = () => {
      if (!containerRef.current) return;
      camera.aspect = containerRef.current.clientWidth / containerRef.current.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
      scene.clear();
    };
  }, [initialPaths, isPaused, playbackSpeed, cycleDuration]);

  const togglePause = () => setIsPaused(!isPaused);
  const handleSpeedChange = (s: number) => setPlaybackSpeed(s);

  return (
    <div ref={containerRef} className="w-full h-full relative group">
      <canvas ref={canvasRef} className="w-full h-full" />
      
      {/* HUD Overlays - Positioned to avoid branding overlap */}
      <div className="absolute top-32 left-8 pointer-events-none select-none animate-in fade-in slide-in-from-left duration-1000">
        {activeLeg && (
          <div className="bg-black/60 border border-white/10 p-6 rounded-3xl backdrop-blur-xl shadow-2xl">
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-indigo-400 mb-2">Live Flight Data</p>
            <div className="flex items-center gap-6">
              <div>
                <p className="text-2xl font-black tracking-tighter">{activeLeg.from}</p>
                <p className="text-[10px] uppercase tracking-widest text-gray-500">Departure</p>
              </div>
              <div className="h-0.5 w-12 bg-white/20 relative">
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 bg-indigo-500 rounded-full animate-ping"></div>
              </div>
              <div>
                <p className="text-2xl font-black tracking-tighter">{activeLeg.to}</p>
                <p className="text-[10px] uppercase tracking-widest text-gray-500">Arrival</p>
              </div>
            </div>
            <div className="mt-6 flex gap-6 border-t border-white/5 pt-4">
              <div>
                <p className="text-sm font-mono font-bold">{(activeLeg.alt / 1000).toFixed(1)}K FT</p>
                <p className="text-[9px] uppercase tracking-widest text-gray-500">Altitude</p>
              </div>
              <div>
                <p className="text-sm font-mono font-bold">842 KM/H</p>
                <p className="text-[9px] uppercase tracking-widest text-gray-500">Velocity</p>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="absolute bottom-12 left-1/2 -translate-x-1/2 w-[90%] max-w-2xl bg-black/60 border border-white/10 p-6 rounded-[2rem] backdrop-blur-xl shadow-2xl transition-transform hover:scale-[1.02]">
        <div className="flex items-center gap-6">
          <button onClick={onReset} className="p-3 bg-white/5 hover:bg-white/10 rounded-2xl transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
          </button>
          
          <button onClick={togglePause} className="p-4 bg-indigo-600 hover:bg-indigo-500 rounded-full transition-all shadow-xl shadow-indigo-600/30">
            {isPaused ? (
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
            ) : (
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
            )}
          </button>

          <div className="flex-1 space-y-2">
            <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-indigo-500 transition-all duration-300" style={{ width: `${progressPercent}%` }}></div>
            </div>
            <div className="flex justify-between text-[9px] font-black uppercase tracking-widest text-gray-500">
              <span>00:00</span>
              <span>{(totalDuration / 1000).toFixed(0)}S Journey</span>
            </div>
          </div>

          <div className="flex gap-2">
            {[1, 2, 4].map(s => (
              <button 
                key={s} 
                onClick={() => handleSpeedChange(s)}
                className={`w-10 h-10 rounded-xl text-[10px] font-black border transition-all ${playbackSpeed === s ? 'bg-white text-black border-white' : 'border-white/10 text-gray-500 hover:border-white/30'}`}
              >
                {s}X
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

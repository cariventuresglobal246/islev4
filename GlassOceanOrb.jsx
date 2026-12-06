import { useEffect, useRef } from 'react';
import * as THREE from 'three';

const WATER_TEXTURE = '/orb-assets/ocean-water-texture.png';

// Keep the rotating WebGL orb on every capable device, including iPad Safari.
// The CSS treatment in orbAvatar.css remains available only if WebGL itself is
// unavailable or the renderer cannot be created.
const shouldUseWebglOrb = () => {
  return Boolean(window.WebGLRenderingContext);
};

/**
 * A self-contained WebGL avatar. The inner ocean sphere rotates separately
 * from the physical glass shell, which gives the Orb real depth rather than
 * a flat CSS-only effect.
 */
export default function GlassOceanOrb({ className = '', style, ...props }) {
  const hostRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !shouldUseWebglOrb()) return undefined;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    camera.position.set(0, 0, 3.35);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);

    const oceanGroup = new THREE.Group();
    scene.add(oceanGroup);
    const geometry = new THREE.SphereGeometry(1, 56, 56);
    let disposed = false;
    let foamTexture = null;
    const texture = new THREE.TextureLoader().load(WATER_TEXTURE, (loadedTexture) => {
      if (disposed) { loadedTexture.dispose(); return; }
      // Cloning before the image loads marks an empty source for GPU upload.
      foamTexture = loadedTexture.clone();
      foam.material.alphaMap = foamTexture;
      foam.material.needsUpdate = true;
      foam.visible = true;
    }, undefined, () => {
      if (!disposed) { water.visible = false; foam.visible = false; }
    });
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.repeat.set(1.45, 1.15);

    // Keep the supplied ocean image unlit and un-tinted. The glass is the
    // separate outer mesh below, so it cannot turn the image into a planet.
    const water = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({
        map: texture,
        color: '#ffffff',
      }),
    );
    oceanGroup.add(water);

    // The water image's brightest wave crests become a separate white foam
    // layer, so the surface reads as ocean rather than a dark planet.
    const foam = new THREE.Mesh(
      new THREE.SphereGeometry(1.012, 56, 56),
      new THREE.MeshBasicMaterial({
        color: '#f4fdff',
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    foam.visible = false;
    oceanGroup.add(foam);

    const glass = new THREE.Mesh(
      new THREE.SphereGeometry(1.035, 56, 56),
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#e5fbff'),
        roughness: 0.05,
        metalness: 0,
        transmission: 0.32,
        thickness: 0.55,
        transparent: true,
        opacity: 0.38,
        clearcoat: 1,
        clearcoatRoughness: 0.02,
        ior: 1.34,
      }),
    );
    scene.add(glass);

    const rim = new THREE.Mesh(
      new THREE.SphereGeometry(1.065, 56, 56),
      new THREE.MeshBasicMaterial({ color: '#bdf4ff', transparent: true, opacity: 0.22, side: THREE.BackSide }),
    );
    scene.add(rim);

    scene.add(new THREE.HemisphereLight('#e8fbff', '#035586', 2.4));
    const key = new THREE.DirectionalLight('#ffffff', 2.8);
    key.position.set(-3, 4, 5);
    scene.add(key);
    const blueLight = new THREE.PointLight('#20c6ef', 2.5, 6);
    blueLight.position.set(2.5, -1.5, 2.5);
    scene.add(blueLight);

    const resize = () => {
      const rect = host.getBoundingClientRect();
      const size = Math.max(1, Math.min(rect.width, rect.height));
      renderer.setSize(size, size, false);
      camera.aspect = 1;
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
    observer?.observe(host);

    let frameId;
    const timer = new THREE.Timer();
    timer.connect(document);
    const animate = () => {
      timer.update();
      const elapsed = timer.getElapsed();
      texture.offset.x = (elapsed * 0.018) % 1;
      texture.offset.y = 0.035 + Math.sin(elapsed * 0.55) * 0.018;
      foamTexture?.offset.copy(texture.offset);
      water.rotation.y = elapsed * 0.15;
      water.rotation.z = Math.sin(elapsed * 0.35) * 0.025;
      oceanGroup.rotation.y = Math.sin(elapsed * 0.22) * 0.12;
      glass.rotation.y = -elapsed * 0.045;
      rim.rotation.y = elapsed * 0.032;
      renderer.render(scene, camera);
      frameId = window.requestAnimationFrame(animate);
    };
    animate();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      timer.dispose();
      observer?.disconnect();
      geometry.dispose();
      water.material.dispose();
      foam.geometry.dispose();
      foam.material.dispose();
      foamTexture?.dispose();
      glass.geometry.dispose();
      glass.material.dispose();
      rim.geometry.dispose();
      rim.material.dispose();
      texture.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={hostRef} className={`orb-avatar glass-ocean-orb ${className}`.trim()} style={style} {...props} />;
}

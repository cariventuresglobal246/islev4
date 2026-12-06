import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import './voiceChat.css';

export default function VoiceAvatarCharacter() {
  const mountRef = useRef(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
    camera.position.set(0, 0, 8);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0xffffff, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    mount.appendChild(renderer.domElement);

    const character = new THREE.Group();
    scene.add(character);

    let artwork = null;
    let artworkMaterial = null;
    let artworkTexture = null;
    let disposed = false;

    const textureLoader = new THREE.TextureLoader();
    textureLoader.load('/isle-human-avatar-red-floral.png', (texture) => {
      if (disposed) {
        texture.dispose();
        return;
      }

      texture.colorSpace = THREE.SRGBColorSpace;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.generateMipmaps = true;
      artworkTexture = texture;

      const imageAspect = texture.image.width / texture.image.height;
      const height = 3.25;
      artworkMaterial = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        alphaTest: 0.01,
        depthWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide,
      });
      artwork = new THREE.Mesh(new THREE.PlaneGeometry(height * imageAspect, height), artworkMaterial);
      artwork.position.y = -0.08;
      character.add(artwork);
    });

    let pointerX = 0;
    let pointerY = 0;
    const handlePointerMove = (event) => {
      const bounds = mount.getBoundingClientRect();
      pointerX = ((event.clientX - bounds.left) / bounds.width - 0.5) * 2;
      pointerY = ((event.clientY - bounds.top) / bounds.height - 0.5) * 2;
    };
    const resetPointer = () => {
      pointerX = 0;
      pointerY = 0;
    };
    mount.addEventListener('pointermove', handlePointerMove);
    mount.addEventListener('pointerleave', resetPointer);

    const resize = () => {
      const width = mount.clientWidth;
      const height = mount.clientHeight;
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(height, 1);
      camera.updateProjectionMatrix();
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(mount);
    resize();

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const clock = new THREE.Clock();
    let animationFrame;
    const animate = () => {
      const time = clock.getElapsedTime();
      const targetRotationY = reducedMotion ? 0 : pointerX * 0.07;
      const targetRotationX = reducedMotion ? 0 : -pointerY * 0.035;
      character.rotation.y += (targetRotationY - character.rotation.y) * 0.045;
      character.rotation.x += (targetRotationX - character.rotation.x) * 0.045;
      character.position.y = reducedMotion ? 0 : Math.sin(time * 1.25) * 0.045;
      const breath = reducedMotion ? 1 : 1 + Math.sin(time * 1.7) * 0.006;
      character.scale.setScalar(breath);
      renderer.render(scene, camera);
      animationFrame = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      mount.removeEventListener('pointermove', handlePointerMove);
      mount.removeEventListener('pointerleave', resetPointer);
      artwork?.geometry.dispose();
      artworkMaterial?.dispose();
      artworkTexture?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <main className="voice-page exact-avatar-page" ref={mountRef} aria-label="ISLE animated human voice assistant" />;
}

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getColonyConditions } from '../sect/ColonyClock';
import { seededRandom } from '../world/Noise';

export function WeatherAtmosphere({ elapsedSeconds }: { elapsedSeconds: number }) {
  const { scene } = useThree();
  const group = useRef<THREE.Group>(null);
  const time = useRef(elapsedSeconds);
  time.current = elapsedSeconds;
  const material = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uMode: { value: 0 }, uHeight: { value: 1 } },
    vertexShader: `
      uniform float uTime; uniform float uMode; uniform float uHeight;
      varying float alpha;
      void main() {
        vec3 p = position;
        float speed = mix(17.0, 2.0, uMode);
        p.y = mod(p.y - uTime * speed * (0.8 + fract(position.x * 3.1) * 0.4), 28.0) - 6.0;
        p.x += sin(uTime * 0.8 + position.z) * uMode * 1.4 + mod(uTime * 2.0, 6.0) * (1.0-uMode);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        alpha = (1.0 - smoothstep(15.0, 31.0, length(mv.xyz))) * uHeight;
        gl_PointSize = clamp(mix(85.0, 35.0, uMode) / max(1.0, -mv.z), 1.0, 12.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uMode; varying float alpha;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float shape = mix(1.0 - smoothstep(0.08, 0.20, abs(p.x + p.y * 0.12)),
          1.0 - smoothstep(0.22, 0.5, length(p)), uMode);
        gl_FragColor = vec4(0.78, 0.86, 0.91, alpha * shape * mix(0.45, 0.85, uMode));
      }`
  }), []);
  const geometry = useMemo(() => {
    const random = seededRandom(972);
    const positions = new Float32Array(1100 * 3);
    for (let i = 0; i < 1100; i++) {
      positions[i * 3] = (random() - 0.5) * 52;
      positions[i * 3 + 1] = random() * 28;
      positions[i * 3 + 2] = (random() - 0.5) * 52;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);
  const fogColor = useRef(new THREE.Color());
  const nightColor = useRef(new THREE.Color(0x142337));
  const originalFog = useRef<THREE.Color | null>(null);
  useEffect(() => {
    originalFog.current = scene.fog?.color.clone() ?? null;
    return () => {
      if (scene.fog && originalFog.current) scene.fog.color.copy(originalFog.current);
    };
  }, [scene]);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  useFrame(({ camera }, dt) => {
    const conditions = getColonyConditions(time.current);
    if (group.current) {
      group.current.position.set(camera.position.x, 0, camera.position.z);
      group.current.visible = conditions.weather !== 'Clear';
    }
    material.uniforms.uTime.value = time.current;
    material.uniforms.uMode.value = conditions.weather === 'Snow' || conditions.weather === 'Cold snap' ? 1 : 0;
    material.uniforms.uHeight.value = 1;
    if (scene.fog) {
      const night = Math.max(0, Math.cos((conditions.hour - 1) * Math.PI / 12));
      fogColor.current.set(conditions.weather === 'Rain' ? 0x526776 :
        conditions.weather === 'Snow' || conditions.weather === 'Cold snap' ? 0xaabcc8 : 0x294454);
      fogColor.current.lerp(nightColor.current, night * 0.55);
      scene.fog.color.lerp(fogColor.current, Math.min(1, dt * 0.8));
    }
  });
  return <group ref={group}><points geometry={geometry} material={material} frustumCulled={false} /></group>;
}

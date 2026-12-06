import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Only fixed station details are baked. Animations, highlights, labels and items
// retain their original objects, so station interactions can keep updating them.
export function batchStationMeshes(root, stations) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  const transform = new THREE.Matrix4();
  const buckets = new Map();
  for (const station of stations) {
    const dynamic = new Set([station.highlight, ...Object.values(station.anim)]);
    station.mesh.traverse(mesh => {
      if (!mesh.isMesh || mesh.isInstancedMesh || !mesh.visible || mesh.children.length || Array.isArray(mesh.material)
        || mesh.material.transparent || dynamic.has(mesh.material)) return;
      for (let ancestor = mesh; ancestor !== station.mesh; ancestor = ancestor.parent) {
        if (dynamic.has(ancestor)) return;
      }
      const attributes = Object.entries(mesh.geometry.attributes).map(([name, value]) =>
        `${name}:${value.itemSize}:${value.normalized}:${value.array.constructor.name}`).sort().join(',');
      const key = `${mesh.material.id}/${mesh.castShadow}/${mesh.receiveShadow}/${!!mesh.geometry.index}/${attributes}`;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(mesh);
    });
  }
  for (const meshes of buckets.values()) {
    if (meshes.length < 2) continue;
    const parts = meshes.map(mesh => mesh.geometry.clone().applyMatrix4(transform.multiplyMatrices(inverse, mesh.matrixWorld)));
    const geometry = mergeGeometries(parts);
    for (const part of parts) part.dispose();
    if (!geometry) continue;
    const first = meshes[0];
    const batch = new THREE.Mesh(geometry, first.material);
    batch.name = 'station-static-batch';
    batch.castShadow = first.castShadow;
    batch.receiveShadow = first.receiveShadow;
    batch.updateMatrix();
    batch.matrixAutoUpdate = false;
    root.add(batch);
    for (const mesh of meshes) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
    }
  }
}

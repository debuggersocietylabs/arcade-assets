// Run three.js's FBXLoader and GLTFExporter in Node: stub the few browser APIs they touch.
import * as THREE from 'three';
globalThis.window = globalThis;
globalThis.self = globalThis;
THREE.TextureLoader.prototype.load = () => new THREE.Texture(); // textures are applied later with gltf-transform
globalThis.FileReader = class {
  readAsArrayBuffer(blob) { blob.arrayBuffer().then((b) => { this.result = b; this.onloadend?.(); }); }
  readAsDataURL(blob) { blob.arrayBuffer().then((b) => { this.result = `data:${blob.type};base64,${Buffer.from(b).toString('base64')}`; this.onloadend?.(); }); }
};
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');
const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
export { THREE };
export const parseFbx = (buf) => new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
export const toGlb = (object, animations = []) =>
  new GLTFExporter().parseAsync(object, { binary: true, animations, onlyVisible: false }).then((ab) => new Uint8Array(ab));

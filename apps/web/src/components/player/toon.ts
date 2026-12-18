/**
 * Sombreado toon de los personajes cómic (I4, D-I4-03). MISMA fórmula que tools/avatars/render_comic.py:
 *   color = vértice × rampa(half-Lambert(N·L)) + rim·(1−|N·V|)^p, con L fija en el espacio de la cámara.
 * Sin tone mapping (colores planos idénticos a Blender "Standard"). Contorno: casco invertido en tiempo de ejecución
 * (malla gemela que comparte geometría, esqueleto y morph targets; se infla por la normal y se dibuja por detrás),
 * más fino en dedos y cara (atributo por vértice según los pesos de piel).
 */
import * as THREE from "three";

export interface ToonCfg { ramp: [number, number, number]; light_dir: [number, number, number]; rim: [number, number]; outline: { width: number; finger: number; face: number; color: string } }

const FORCE_NORMALS = (sh: { vertexShader: string }) => {
  sh.vertexShader = sh.vertexShader.replace("#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )", "#if 1");
};

export function toonMaterial(src: THREE.Material & { map?: THREE.Texture | null; alphaTest?: number }, cfg: ToonCfg) {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, map: src.map ?? null });
  if (src.map) { m.alphaTest = 0.5; m.side = THREE.DoubleSide; }
  const L = new THREE.Vector3(...cfg.light_dir).normalize();
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLight = { value: L };
    sh.uniforms.uRamp = { value: new THREE.Vector3(...cfg.ramp) };
    sh.uniforms.uRim = { value: new THREE.Vector2(...cfg.rim) };
    FORCE_NORMALS(sh);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vTN;\nvarying vec3 vVP;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvTN = normalize(transformedNormal);\nvVP = -mvPosition.xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vTN;\nvarying vec3 vVP;\nuniform vec3 uLight;\nuniform vec3 uRamp;\nuniform vec2 uRim;")
      .replace("#include <opaque_fragment>", `{
        vec3 n = normalize(vTN); if (!gl_FrontFacing) n = -n;
        float h = dot(n, uLight) * 0.5 + 0.5;
        float r = h < 1.0 / 3.0 ? uRamp.x : (h < 2.0 / 3.0 ? uRamp.y : uRamp.z);
        outgoingLight = diffuseColor.rgb * r + uRim.x * pow(1.0 - abs(dot(n, normalize(vVP))), uRim.y);
      }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `toon-${!!src.map}`;
  m.name = `toon:${src.name}`;
  return m;
}

/** malla gemela de contorno: comparte geometría, esqueleto y morphs; grosor por vértice (dedos y cara más finos) */
export function addOutline(mesh: THREE.SkinnedMesh, cfg: ToonCfg, fingerBones: Set<number>, headBones: Set<number>) {
  const g = mesh.geometry;
  if (!g.getAttribute("outlineW")) {
    const si = g.getAttribute("skinIndex"), sw = g.getAttribute("skinWeight"), n = g.getAttribute("position").count;
    const w = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let wf = 0, wh = 0;
      for (let k = 0; k < 4; k++) {
        const b = si ? si.getComponent(i, k) : -1, x = sw ? sw.getComponent(i, k) : 0;
        if (fingerBones.has(b)) wf += x; else if (headBones.has(b)) wh += x;
      }
      w[i] = cfg.outline.width * (1 - wf - wh) + cfg.outline.finger * wf + cfg.outline.face * wh;
    }
    g.setAttribute("outlineW", new THREE.BufferAttribute(w, 1));
  }
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(cfg.outline.color), side: THREE.BackSide, toneMapped: false });
  m.onBeforeCompile = (sh) => {
    FORCE_NORMALS(sh);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float outlineW;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed += normalize(objectNormal) * outlineW;");
  };
  m.customProgramCacheKey = () => "toon-outline";
  const o = new THREE.SkinnedMesh(g, m);
  o.name = `${mesh.name}_outline`;
  o.frustumCulled = false;
  o.bind(mesh.skeleton, mesh.bindMatrix);
  o.position.copy(mesh.position); o.quaternion.copy(mesh.quaternion); o.scale.copy(mesh.scale);
  if (mesh.morphTargetInfluences) { o.morphTargetInfluences = mesh.morphTargetInfluences; o.morphTargetDictionary = mesh.morphTargetDictionary; }
  o.renderOrder = -1;
  mesh.parent?.add(o);
  return o;
}

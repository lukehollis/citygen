import { MeshStandardMaterial, type Material, type WebGLProgramParametersWithUniforms } from "three";

const cloudCache = new WeakMap<Material, Material>();
const windCache = new WeakMap<Material, Material>();
const styledCloudCache = new WeakMap<Material, Material>();
const styledWindCache = new WeakMap<Material, Material>();
const time = { value: 0 };

export const isVegetation = (asset: string): boolean =>
  /empire-(tree|palm|bush|grass|ivy|flowers)|cozy-(grove-tree|rice-parcel|border-garden|shade-tree|acacia|shrub|meadow|steppe-tuft|grain-bed|herb-bed|reeds|flowers)/.test(
    asset
  );

/** Slow, coherent cloud shade crosses the whole world, including instanced props. */
export function cloudShader(
  shader: WebGLProgramParametersWithUniforms,
  wind = false
): void {
  shader.uniforms.uLandscapeTime = time;
  shader.vertexShader =
    "uniform float uLandscapeTime; varying vec3 vLandscapeWorld;\n" +
    shader.vertexShader;
  shader.vertexShader = shader.vertexShader.replace(
    "#include <begin_vertex>",
    `#include <begin_vertex>
    vec4 landscapePosition=vec4(transformed,1.);
    vec4 landscapeRoot=vec4(0.,0.,0.,1.);
    #ifdef USE_INSTANCING
      landscapePosition=instanceMatrix*landscapePosition;
      landscapeRoot=instanceMatrix*landscapeRoot;
    #endif
    landscapePosition=modelMatrix*landscapePosition;
    landscapeRoot=modelMatrix*landscapeRoot;
    ${
      wind
        ? `float flex=smoothstep(.15,3.8,landscapePosition.y-landscapeRoot.y);
    transformed.x+=sin(uLandscapeTime*1.05+landscapePosition.x*.17+landscapePosition.z*.12)*flex*.075;`
        : ""
    }
    vLandscapeWorld=landscapePosition.xyz;`
  );
  shader.fragmentShader =
    `uniform float uLandscapeTime; varying vec3 vLandscapeWorld;
    float landscapeHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float landscapeNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(landscapeHash(i),landscapeHash(i+vec2(1,0)),f.x),mix(landscapeHash(i+vec2(0,1)),landscapeHash(i+vec2(1,1)),f.x),f.y);}
    ` + shader.fragmentShader;
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <opaque_fragment>",
    `
    float cloudShade=smoothstep(.42,.72,landscapeNoise(vLandscapeWorld.xz*.012+vec2(uLandscapeTime*.007,.13)));
    outgoingLight*=mix(vec3(1.),vec3(.84,.85,.93),cloudShade);
    #include <opaque_fragment>`
  );
}

export function landscapeMaterial(
  material: Material | Material[],
  wind = false,
  original = false
): Material | Material[] {
  if (Array.isArray(material)) {
    return material.map(
      (m) => landscapeMaterial(m, wind, original) as Material
    );
  }
  const cache = original
    ? wind
      ? styledWindCache
      : styledCloudCache
    : wind
      ? windCache
      : cloudCache;
  const saved = cache.get(material);
  if (saved) return saved;

  const m = material.clone();
  const standard = m as MeshStandardMaterial;
  const surface =
    original && !wind && !standard.map
      ? /brick/.test(m.name)
        ? "brick"
        : /plaster|earth/.test(m.name)
          ? "plaster"
          : "none"
      : "none";

  m.onBeforeCompile = (shader) => {
    cloudShader(shader, wind);
    if (surface === "none") return;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      vec3 surfaceNormal=normalize(cross(dFdx(vLandscapeWorld),dFdy(vLandscapeWorld)));
      float isWall=1.-smoothstep(.35,.7,abs(surfaceNormal.y));
      float wallWash=landscapeNoise(vLandscapeWorld.xz*.7+vLandscapeWorld.y*.31);
      float wallGrain=landscapeNoise(vec2(vLandscapeWorld.x+vLandscapeWorld.z,vLandscapeWorld.y)*18.);
      ${
        surface === "brick"
          ? `
        float masonryAxis=abs(surfaceNormal.x)>abs(surfaceNormal.z)?vLandscapeWorld.z:vLandscapeWorld.x;
        vec2 bond=vec2(masonryAxis/.28,vLandscapeWorld.y/.115);
        bond.x+=mod(floor(bond.y),2.)*.5;
        vec2 edge=min(fract(bond),1.-fract(bond)),aa=fwidth(bond);
        vec2 joints=smoothstep(vec2(.015)-aa,vec2(.06)+aa,edge);
        float mortar=1.-joints.x*joints.y;
        float masonryShade=.97+landscapeHash(floor(bond))*.05-mortar*.09;
        outgoingLight*=mix(1.,masonryShade*(.965+wallWash*.055),isWall);
      `
          : `outgoingLight*=mix(1.,.955+wallWash*.035+wallGrain*.035,isWall);`
      }
      #include <opaque_fragment>`
    );
  };
  m.customProgramCacheKey = () =>
    `mused-landscape-v3-${wind ? "wind" : "still"}-${surface}`;
  cache.set(material, m);
  return m;
}

export const animateVegetation = (
  material: Material | Material[]
): Material | Material[] => landscapeMaterial(material, true);

export function tickVegetation(elapsed: number): void {
  time.value = elapsed;
}

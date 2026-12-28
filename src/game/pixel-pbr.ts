import { BufferImageSource, Filter, defaultFilterVert } from "pixi.js";
import type { DayPhase } from "./store";

const fragment = `
in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform sampler2D uNormalMap;
uniform sampler2D uMaterialMap;
uniform vec4 uLightDirection;
uniform float uLightIntensity;
uniform float uAmbientIntensity;
uniform float uSpecularIntensity;

const float PI = 3.14159265359;

float distributionGgx(vec3 normal, vec3 halfDirection, float roughness) {
  float alpha = roughness * roughness;
  float alphaSquared = alpha * alpha;
  float nDotH = max(dot(normal, halfDirection), 0.0);
  float nDotHSquared = nDotH * nDotH;
  float denominator = nDotHSquared * (alphaSquared - 1.0) + 1.0;
  return alphaSquared / max(PI * denominator * denominator, 0.0001);
}

float geometrySchlickGgx(float nDotV, float roughness) {
  float r = roughness + 1.0;
  float k = (r * r) / 8.0;
  return nDotV / max(nDotV * (1.0 - k) + k, 0.0001);
}

vec3 fresnelSchlick(float cosine, vec3 f0) {
  return f0 + (1.0 - f0) * pow(1.0 - cosine, 5.0);
}

void main(void) {
  vec4 albedo = texture(uTexture, vTextureCoord);
  if (albedo.a <= 0.0) {
    finalColor = albedo;
    return;
  }

  vec3 encodedNormal = texture(uNormalMap, vTextureCoord).rgb;
  vec3 normal = normalize(encodedNormal * 2.0 - 1.0);
  vec3 material = texture(uMaterialMap, vTextureCoord).rgb;
  float roughness = clamp(material.r, 0.12, 1.0);
  float specularLevel = material.g;
  float ambientOcclusion = material.b;

  vec3 lightDirection = normalize(uLightDirection.xyz);
  vec3 viewDirection = vec3(0.0, 0.0, 1.0);
  vec3 halfDirection = normalize(lightDirection + viewDirection);
  float nDotL = max(dot(normal, lightDirection), 0.0);
  float nDotV = max(dot(normal, viewDirection), 0.001);
  float vDotH = max(dot(viewDirection, halfDirection), 0.0);

  vec3 f0 = mix(vec3(0.04), vec3(0.22), specularLevel);
  vec3 fresnel = fresnelSchlick(vDotH, f0);
  float distribution = distributionGgx(normal, halfDirection, roughness);
  float geometry = geometrySchlickGgx(nDotV, roughness)
    * geometrySchlickGgx(nDotL, roughness);
  vec3 specular = distribution * geometry * fresnel
    / max(4.0 * nDotV * nDotL, 0.001);
  specular *= uSpecularIntensity;

  vec3 linearAlbedo = pow(max(albedo.rgb, vec3(0.0)), vec3(2.2));
  vec3 diffuseWeight = vec3(1.0) - fresnel;
  vec3 ambient = linearAlbedo * vec3(0.62, 0.76, 0.70)
    * uAmbientIntensity * ambientOcclusion;
  vec3 direct = (
    diffuseWeight * linearAlbedo / PI + specular
  ) * vec3(2.2, 2.08, 1.86) * uLightIntensity * nDotL;

  vec3 color = pow(max(ambient + direct, vec3(0.0)), vec3(0.454545));
  finalColor = vec4(color, albedo.a);
}
`;

const wgsl = `
struct GlobalFilterUniforms {
  uInputSize: vec4<f32>,
  uInputPixel: vec4<f32>,
  uInputClamp: vec4<f32>,
  uOutputFrame: vec4<f32>,
  uGlobalFrame: vec4<f32>,
  uOutputTexture: vec4<f32>,
};

struct PixelPbrUniforms {
  uLightDirection: vec4<f32>,
  uLightIntensity: f32,
  uAmbientIntensity: f32,
  uSpecularIntensity: f32,
  uPadding: f32,
};

@group(0) @binding(0) var<uniform> gfu: GlobalFilterUniforms;
@group(0) @binding(1) var uTexture: texture_2d<f32>;
@group(0) @binding(2) var uSampler: sampler;

@group(1) @binding(0) var<uniform> pixelPbrUniforms: PixelPbrUniforms;
@group(1) @binding(1) var uNormalMap: texture_2d<f32>;
@group(1) @binding(2) var uNormalMapSampler: sampler;
@group(1) @binding(3) var uMaterialMap: texture_2d<f32>;
@group(1) @binding(4) var uMaterialMapSampler: sampler;

struct VertexOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

@vertex
fn mainVertex(@location(0) aPosition: vec2<f32>) -> VertexOutput {
  var position = aPosition * gfu.uOutputFrame.zw + gfu.uOutputFrame.xy;
  position.x = position.x * (2.0 / gfu.uOutputTexture.x) - 1.0;
  position.y = position.y * (2.0 * gfu.uOutputTexture.z / gfu.uOutputTexture.y)
    - gfu.uOutputTexture.z;
  let uv = aPosition * (gfu.uOutputFrame.zw * gfu.uInputSize.zw);
  return VertexOutput(vec4<f32>(position, 0.0, 1.0), uv);
}

fn distributionGgx(normal: vec3<f32>, halfDirection: vec3<f32>, roughness: f32) -> f32 {
  let alpha = roughness * roughness;
  let alphaSquared = alpha * alpha;
  let nDotH = max(dot(normal, halfDirection), 0.0);
  let nDotHSquared = nDotH * nDotH;
  let denominator = nDotHSquared * (alphaSquared - 1.0) + 1.0;
  return alphaSquared / max(3.14159265359 * denominator * denominator, 0.0001);
}

fn geometrySchlickGgx(nDotV: f32, roughness: f32) -> f32 {
  let r = roughness + 1.0;
  let k = (r * r) / 8.0;
  return nDotV / max(nDotV * (1.0 - k) + k, 0.0001);
}

fn fresnelSchlick(cosine: f32, f0: vec3<f32>) -> vec3<f32> {
  return f0 + (vec3<f32>(1.0) - f0) * pow(1.0 - cosine, 5.0);
}

@fragment
fn mainFragment(@location(0) uv: vec2<f32>) -> @location(0) vec4<f32> {
  let albedo = textureSample(uTexture, uSampler, uv);
  if (albedo.a <= 0.0) {
    return albedo;
  }

  let encodedNormal = textureSample(uNormalMap, uNormalMapSampler, uv).rgb;
  let normal = normalize(encodedNormal * 2.0 - vec3<f32>(1.0));
  let material = textureSample(uMaterialMap, uMaterialMapSampler, uv).rgb;
  let roughness = clamp(material.r, 0.12, 1.0);
  let specularLevel = material.g;
  let ambientOcclusion = material.b;

  let lightDirection = normalize(pixelPbrUniforms.uLightDirection.xyz);
  let viewDirection = vec3<f32>(0.0, 0.0, 1.0);
  let halfDirection = normalize(lightDirection + viewDirection);
  let nDotL = max(dot(normal, lightDirection), 0.0);
  let nDotV = max(dot(normal, viewDirection), 0.001);
  let vDotH = max(dot(viewDirection, halfDirection), 0.0);

  let f0 = mix(vec3<f32>(0.04), vec3<f32>(0.22), specularLevel);
  let fresnel = fresnelSchlick(vDotH, f0);
  let distribution = distributionGgx(normal, halfDirection, roughness);
  let geometry = geometrySchlickGgx(nDotV, roughness)
    * geometrySchlickGgx(nDotL, roughness);
  var specular = distribution * geometry * fresnel
    / max(4.0 * nDotV * nDotL, 0.001);
  specular *= pixelPbrUniforms.uSpecularIntensity;

  let linearAlbedo = pow(max(albedo.rgb, vec3<f32>(0.0)), vec3<f32>(2.2));
  let diffuseWeight = vec3<f32>(1.0) - fresnel;
  let ambient = linearAlbedo * vec3<f32>(0.62, 0.76, 0.70)
    * pixelPbrUniforms.uAmbientIntensity * ambientOcclusion;
  let direct = (
    diffuseWeight * linearAlbedo / 3.14159265359 + specular
  ) * vec3<f32>(2.2, 2.08, 1.86)
    * pixelPbrUniforms.uLightIntensity * nDotL;

  let color = pow(max(ambient + direct, vec3<f32>(0.0)), vec3<f32>(0.454545));
  return vec4<f32>(color, albedo.a);
}
`;

const phaseLighting: Record<DayPhase, {
  light: number;
  ambient: number;
  specular: number;
}> = {
  dawn: { light: 0.88, ambient: 0.45, specular: 0.72 },
  noon: { light: 0.92, ambient: 0.52, specular: 0.88 },
  dusk: { light: 0.74, ambient: 0.40, specular: 0.68 },
  night: { light: 0.22, ambient: 0.30, specular: 0.24 }
};

export interface PixelPbrLighting {
  filter: Filter;
  applyPhase: (phase: DayPhase) => void;
  destroy: () => void;
}

export function createPixelPbrLighting(
  normalPixels: Uint8Array,
  materialPixels: Uint8Array,
  width: number,
  height: number
): PixelPbrLighting {
  const normalMap = new BufferImageSource({
    resource: normalPixels,
    width,
    height,
    format: "rgba8unorm",
    alphaMode: "no-premultiply-alpha"
  });
  const materialMap = new BufferImageSource({
    resource: materialPixels,
    width,
    height,
    format: "rgba8unorm",
    alphaMode: "no-premultiply-alpha"
  });
  normalMap.scaleMode = "nearest";
  materialMap.scaleMode = "nearest";

  const filter = Filter.from({
    gl: { vertex: defaultFilterVert, fragment },
    gpu: {
      vertex: { source: wgsl, entryPoint: "mainVertex" },
      fragment: { source: wgsl, entryPoint: "mainFragment" }
    },
    resources: {
      pixelPbrUniforms: {
        uLightDirection: {
          value: [-0.38, -0.46, 0.80, 0.0],
          type: "vec4<f32>"
        },
        uLightIntensity: { value: 0.92, type: "f32" },
        uAmbientIntensity: { value: 0.52, type: "f32" },
        uSpecularIntensity: { value: 0.88, type: "f32" },
        uPadding: { value: 0.0, type: "f32" }
      },
      uNormalMap: normalMap,
      uNormalMapSampler: normalMap.style,
      uMaterialMap: materialMap,
      uMaterialMapSampler: materialMap.style
    },
    resolution: 1,
    antialias: false
  });

  return {
    filter,
    applyPhase(phase) {
      const lighting = phaseLighting[phase];
      const uniforms = filter.resources.pixelPbrUniforms.uniforms;
      uniforms.uLightIntensity = lighting.light;
      uniforms.uAmbientIntensity = lighting.ambient;
      uniforms.uSpecularIntensity = lighting.specular;
    },
    destroy() {
      filter.destroy(true);
      normalMap.destroy();
      materialMap.destroy();
    }
  };
}

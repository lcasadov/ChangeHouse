/**
 * Coloca cada vértice según su cercanía: con la cámara avanzada `uTravel`, lo cercano se aparta de
 * `uCentre` más deprisa que lo lejano, y el balanceo `uSway` lo desplaza más.
 */
export const VERTEX_SHADER = `#version 300 es
in vec3 aPoint;
uniform vec2 uFocus, uScale, uCentre, uSway;
uniform float uTravel;
out vec2 vPhoto;
void main() {
  vPhoto = aPoint.xy;
  float near = max(aPoint.z, .02);
  float distance = 1. / near - uTravel;
  vec2 seen = uCentre + (aPoint.xy - uCentre) / (near * max(distance, .0001)) + uSway * near;
  vec2 screen = (seen - uFocus) * uScale;
  gl_Position = vec4(screen.x * distance, -screen.y * distance, distance - .5, distance);
}`;

/** Foto con agua en movimiento, fuego en la chimenea y cristales que se vuelven transparentes. */
export const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 vPhoto;
out vec4 color;
uniform sampler2D uPhoto;
uniform float uTime, uAlpha, uHole, uFire;
uniform vec2 uCorners[16];
uniform int uHoles;
uniform vec4 uHearthTop;
uniform vec2 uHearthBottom;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float turbulence(vec2 p) {
  float weight = .5, sum = 0.;
  for (int i = 0; i < 4; i++) { sum += weight * noise(p); p = p * 2.03 + 7.1; weight *= .5; }
  return sum;
}
float flame(vec2 u, float seed) {
  float x = u.x + (turbulence(vec2(u.x * 4. + seed, u.y * 2. - uTime * 1.2)) - .5) * .2 * u.y;
  float body = turbulence(vec2(x * 9. + seed, u.y * 2.6 - uTime * 1.8));
  float tongue = turbulence(vec2(x * 6. + seed * 2., uTime * .5));
  float side = abs(x - .5) * 2.;
  float top = (1. - pow(side, 2.6)) * (.3 + .85 * tongue);
  return smoothstep(0., .45, top - u.y * (.72 + body * .8)) * smoothstep(0., .1, u.y)
    * (1. - smoothstep(.75, 1., side)) * (.5 + .75 * body);
}
vec3 water(vec3 base) {
  float amount = smoothstep(.12, .3, base.b - base.r) * smoothstep(.02, .12, base.g - base.r)
    * smoothstep(.54, .58, vPhoto.y);
  if (amount <= 0.) return base;
  vec2 ripple = vec2(sin(vPhoto.y * 520. + uTime * 2.1) + sin(vPhoto.x * 160. - uTime * 1.6),
                     sin(vPhoto.x * 210. + uTime * 1.9)) * vec2(.0011, .0007) * amount;
  float glint = pow(noise(vec2(vPhoto.x * 190. + uTime * .7, vPhoto.y * 520. - uTime * .9)), 5.);
  return mix(base, texture(uPhoto, vPhoto + ripple).rgb, .9) + amount * .09 * glint;
}
vec3 fire(vec3 base) {
  vec3 lit = base;
  float left = uHearthTop.x, right = uHearthTop.y;
  float x = (vPhoto.x - left) / (right - left);
  float top = mix(uHearthTop.z, uHearthTop.w, x), bottom = mix(uHearthBottom.x, uHearthBottom.y, x);
  vec2 u = vec2(x, (bottom - vPhoto.y) / (bottom - top));
  if (u.x > 0. && u.x < 1. && u.y > 0. && u.y < 1.) {
    float heat = clamp(flame(u, 0.) + .6 * flame(vec2(u.x, u.y * 1.35), 5.3), 0., 1.);
    vec3 glow = mix(vec3(.8, .14, .02), vec3(1., .5, .1), smoothstep(.1, .5, heat));
    glow = mix(glow, vec3(1., .9, .62), smoothstep(.5, .95, heat));
    float edge = smoothstep(0., .04, u.x) * (1. - smoothstep(.96, 1., u.x))
      * (1. - smoothstep(.9, 1., u.y));
    lit = lit * .62 + vec3(.3, .1, .02) * (1. - u.y) * edge;
    lit = 1. - (1. - clamp(lit, 0., 1.)) * (1. - glow * heat * edge);
  }
  vec2 hearth = vec2((left + right) * .5, (uHearthBottom.x + uHearthBottom.y) * .5 + .02);
  float reach = exp(-length((vPhoto - hearth) * vec2(6., 14.)));
  return lit + vec3(.2, .075, .01) * reach * (.85 + .15 * sin(uTime * 9.) * sin(uTime * 5.3));
}
float glass(int hole) {
  float inside = 1.;
  for (int side = 0; side < 4; side++) {
    vec2 from = uCorners[hole * 4 + side], to = uCorners[hole * 4 + (side + 1) % 4];
    vec2 edge = to - from, point = vPhoto - from;
    inside = min(inside, (edge.x * point.y - edge.y * point.x) / length(edge));
  }
  return smoothstep(-.0004, .0012, inside);
}
void main() {
  vec3 photo = water(texture(uPhoto, vPhoto).rgb);
  if (uFire > 0.) photo = fire(photo);
  float alpha = uAlpha;
  for (int hole = 0; hole < uHoles; hole++) alpha *= 1. - uHole * glass(hole);
  color = vec4(photo, alpha);
}`;

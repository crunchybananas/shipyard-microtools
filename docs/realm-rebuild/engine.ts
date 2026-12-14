import { height } from "./terrain.js";
export type V = [number, number, number];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const unit = (a: V) => a.map((v) => v / (Math.hypot(...a) || 1)) as V;
export const canvas = document.querySelector("canvas")!;
const gl = canvas.getContext("webgl2", { antialias: true })!;
if (!gl) {
  document.body.innerText = "Enable WebGL 2 to visit the valley.";
  throw Error("WebGL2");
}
const head = `#version 300 es
precision highp float;
uniform vec3 eye,R,U,F;
uniform float aspect,t,nearPlane; uniform vec4 placement; uniform float cutoff;
uniform highp int mode;
const vec3 L=vec3(-.68,.64,.36);
vec3 light(vec3 p){
 vec3 r=normalize(cross(L,vec3(0,1,0)));
 return vec3(dot(p,r),dot(p,cross(r,L)),-dot(p,L))/vec3(32,32,80);
}
`;
const program = gl.createProgram()!;
function shader(type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, head + src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
    throw Error(gl.getShaderInfoLog(s)!);
  gl.attachShader(program, s);
}
shader(
  gl.VERTEX_SHADER,
  `
layout(location=0) in vec3 p;
layout(location=1) in vec3 n;
layout(location=2) in vec3 c;
out vec3 P,N,C;
void main(){
 mat2 rot=mat2(placement.z,placement.w,-placement.w,placement.z);
 P=p;P.xz=rot*p.xz+placement.xy;N=n;N.xz=rot*n.xz;C=c;
 vec3 d=P-eye;
 float z=dot(d,F);
 gl_Position=mode==1?vec4(light(P),1.):vec4(dot(d,R)*2.1/aspect,dot(d,U)*2.1,(z*(360.+nearPlane)-720.*nearPlane)/(360.-nearPlane),z);
 if(mode==2){gl_Position=vec4(p.xy,1,1);P=F+(R*p.x*aspect+U*p.y)/2.1;}
}`,
);
shader(
  gl.FRAGMENT_SHADER,
  `
in vec3 P,N,C;
uniform highp sampler2DShadow tex;
out vec4 frag;
void main(){
 vec3 d=normalize(mode==2?P:P-eye);
 float glow=pow(max(dot(d,normalize(vec3(-.65,.28,-1))),0.),12.);
 vec3 mist=mix(vec3(.81,.85,.84),vec3(1.,.84,.63),glow);
 vec3 sky=mix(mist,vec3(.22,.55,.72),smoothstep(-.05,.72,d.y));
 if(mode==2){frag=vec4(sky+pow(glow,500.),1);return;}
 if(P.y>cutoff)discard;
 if(mode==1){frag=vec4(1);return;}
 vec3 q=light(P)*.5+.5;
 float sh=1.;
 if(max(abs(q.x-.5),abs(q.y-.5))<.498){
 q.z-=.00065;
 sh=texture(tex,q);
 }
 vec3 col=C*(vec3(.61,.69,.83)+vec3(.62,.47,.24)*max(dot(N,L),0.)*sh);
 if(C.r<0.){
 float wave=sin(P.z*9.+t*1.8+sin(P.x*1.7+t))+sin(P.z*17.-t+P.x*.6);
 col=mix(vec3(.08,.46,.53),mist,pow(1.-abs(d.y),3.));
 col+=.035*wave+.26*smoothstep(1.81,2.,wave);
 }
 if(C.r>1.)col=C;
 float fog=1.-exp(-pow(max(length(P-eye)-23.,0.)*.011,1.45));
 frag=vec4(mix(col,mist,fog),1);
}`,
);
gl.linkProgram(program);
if (!gl.getProgramParameter(program, gl.LINK_STATUS))
  throw Error(gl.getProgramInfoLog(program)!);
gl.useProgram(program);
gl.enable(gl.DEPTH_TEST);
gl.depthFunc(gl.LEQUAL);
const loc = (n: string) => gl.getUniformLocation(program, n);
const tex = gl.createTexture(),
  fb = gl.createFramebuffer();
gl.bindTexture(gl.TEXTURE_2D, tex);
gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 2048, 2048);
for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
  gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
gl.texParameteri(
  gl.TEXTURE_2D,
  gl.TEXTURE_COMPARE_MODE,
  gl.COMPARE_REF_TO_TEXTURE,
);
gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
gl.framebufferTexture2D(
  gl.FRAMEBUFFER,
  gl.DEPTH_ATTACHMENT,
  gl.TEXTURE_2D,
  tex,
  0,
);
gl.drawBuffers([gl.NONE]);
gl.readBuffer(gl.NONE);
export class Mesh {
  buffer = gl.createBuffer();
  count = 0;
  upload(data: number[]) {
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
    this.count = data.length / 9;
  }
  draw() {
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12);
    }
    gl.drawArrays(gl.TRIANGLES, 0, this.count);
  }
}
const sky = new Mesh();
sky.upload([
  -1, -1, 0, 0, 0, 0, 0, 0, 0, 3, -1, 0, 0, 0, 0, 0, 0, 0, -1, 3, 0, 0, 0, 0, 0,
  0, 0,
]);
export const cam = { x: 0, z: 0, yaw: 0.22, pitch: 0.343, dist: 22 };
function basis() {
  const { x, z, yaw, pitch, dist } = cam,
    c = Math.cos(yaw),
    s = Math.sin(yaw),
    h = Math.cos(pitch);
  const F: V = [-s * h, -Math.sin(pitch), -c * h],
    R: V = [c, 0, -s],
    U = cross(R, F),
    eye = sub([x, 1.85, z], F.map((v) => v * dist) as V);
  eye[1] += Math.max(
    0,
    Math.min(3, (-z - 14) * 0.25),
    height(x, z),
    height(eye[0], eye[2]) + 1.6 - eye[1],
  );
  return { R, U, F, eye };
}
export function pick(x: number, y: number) {
  const { R, U, F, eye } = basis();
  const d = F.map(
    (v, i) =>
      v +
      (R[i] * (2 * x - innerWidth) + U[i] * (innerHeight - 2 * y)) /
        innerHeight /
        2.1,
  );
  const at = (i: number) => (d[1] >= 0 ? 999 : eye[i] - (eye[1] * d[i]) / d[1]);
  return { x: at(0), z: at(2) };
}
export const instances: {
  mesh: Mesh;
  x: number;
  z: number;
  angle: number;
  limit: number;
}[] = [];
function pose(x = 0, z = 0, angle = 0, limit = 500) {
  gl.uniform4f(loc("placement"), x, z, Math.cos(angle), Math.sin(angle));
  gl.uniform1f(loc("cutoff"), limit);
}
function drawAll(meshes: Mesh[]) {
  pose();
  for (const m of meshes) m.draw();
  for (const m of instances) {
    pose(m.x, m.z, m.angle, m.limit);
    m.mesh.draw();
  }
  pose();
}
export function render(time: number, meshes: Mesh[]) {
  const scale = Math.min(
    devicePixelRatio,
    1.5,
    Math.sqrt(2500000 / (innerWidth * innerHeight)),
  );
  const w = Math.round(innerWidth * scale),
    h = Math.round(innerHeight * scale);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  for (const [k, v] of Object.entries(basis())) gl.uniform3fv(loc(k), v);
  gl.uniform1f(loc("aspect"), w / h);
  gl.uniform1f(loc("nearPlane"), Math.min(6, cam.dist * 0.22));
  gl.uniform1f(loc("t"), time);
  gl.bindTexture(gl.TEXTURE_2D, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.viewport(0, 0, 2048, 2048);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.uniform1i(loc("mode"), 1);
  drawAll(meshes);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, w, h);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.uniform1i(loc("mode"), 2);
  sky.draw();
  gl.uniform1i(loc("mode"), 0);
  drawAll(meshes);
}

import { age, firstSnow, whiteout, cold } from "./frost.js";
import type { State } from "./sim.js";

// Coverage and wind are functions of simulation time, including after reload.
// Flakes drift in render time so they keep moving while the council is open.
export function snowfall(s: State) {
  if (!cold(s)) return [0, 0];
  const t = age(s);
  const ramp = (start: number, duration: number) =>
    Math.max(0, Math.min(1, (t - start) / duration));
  return [
    ramp(firstSnow, 320),
    0.38 + 0.12 * Math.cos(t * 0.011) + 0.5 * ramp(whiteout - 100, 135),
  ];
}

// World-anchored flakes wrap in a box about the point where the camera
// meets the terrain. Keep depth testing so roofs and trees shelter streets.
export const flakes = `
 if(mode==8 && winter.y>0.){
   float seed=float(gl_InstanceID);
   vec4 j=fract(vec4(seed)*vec4(.1031,.1030,.0973,.1099));
   j+=dot(j,j.wzxy+33.33);
   j=fract((j.xxyz+j.yzzw)*j.zywx);
   vec2 uv=corners[gl_VertexID];
   vec2 centre=eye.xz+F.xz*min(39.,eye.y/max(.24,-F.y));
   float age=fract(j.z+t*(.077+.069*j.w));
   float high=17.*(1.-age);
   float gust=sin(t*1.35+14.*j.y);
   vec2 size=vec2(68.,53.);
   vec2 shift=vec2(-high*(.44+j.w*.38+smoothstep(.48,.86,winter.y)*1.53)+.49*gust,cos(t*1.68+j.x*24.)*.36+high*.17);
   vec2 landing=centre+mod(j.xy*size+shift-centre,size)-size*.5;
   P=vec3(landing.x,high,landing.y);
   vec3 ray=P-eye;
   float z=dot(ray,F);
   float scale=(.45+.88*j.w)*max(.056,.00328*z);
   P+=scale*((uv.x-.5)*R+(uv.y-.5)*(U-R*.44*winter.y));
   vec3 delta=P-eye;
   gl_Position=vec4(dot(delta,R)*2.1/aspect,dot(delta,U)*2.1,(z*(360.+nearPlane)-720.*nearPlane)/(360.-nearPlane),z);
   N=vec3(uv,(.48+.50*j.w)*smoothstep(1.,6.,z)*(1.-smoothstep(32.,67.,z))*smoothstep(0.,.09,age)*smoothstep(0.,.1,1.-age));
   C=vec3(.9,.98,1.)*(.79+.34*weather.x);
   return;
 }
`;

// Roads are ploughed, foot traffic breaks through snow and the wind leaves
// some of each roof exposed. Retain silhouettes and colours on verticals.
export const snowfields = `
 if(winter.x>0. && mode!=4 && C.r>=0. && C.r<=1. && subject==0){
    float drift=noise(P.xz*.64+P.y*.41);
    float layer=.84*winter.x+.42*drift+.20*grain-.25;
    float facing=smoothstep(.12,.79,normalLit.y+.31*(drift-.5));
    float dusting=smoothstep(.23,.70,layer)*facing;
    vec3 snow=mix(vec3(.58,.708,.814),vec3(.884,.939,.966),drift*.59+grain*.41);
    if(isGround){
      dusting*=1.-.88*cleared;
    }else if(floraKind!=0){
      albedo=mix(albedo,vec3(.21,.325,.343)*(.61+grain*.72),winter.x*.66);
      dusting*=.84;
    }else{
      dusting*=mix(.87,.63,smoothstep(.1,1.6,P.y));
    }
    albedo=mix(albedo,snow,dusting);
 }
`;
export const iceEdge = `
 if(winter.x>0.){
   float rim=bank+gravel*.36+noise(P.xz*1.4)*1.25;
   float sheet=1.-smoothstep(1.66,2.,rim-1.15*winter.x);
   vec3 glaze=mix(vec3(.219,.521,.621),vec3(.71,.852,.913),.84-.61*smoothstep(.43,3.14,rim)+gravel*.23);
   glaze+=.24*(smoothstep(.78,.9,gravel)+smoothstep(1.64,1.73,rim-1.15*winter.x));
   col=mix(col,glaze*(ambient+direct*sh*.68),sheet*winter.x);
 }
`;

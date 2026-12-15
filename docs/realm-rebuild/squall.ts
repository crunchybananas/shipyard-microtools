// Short-lived local weather follows an accepted Storm order. Reloads
// retain the structural damage but never restart thunder or precipitation.
export type Shower = { rain: number; wet: number };
const dry = { rain: 0, wet: 0 };
const ramp = (n: number) => {
  const k = Math.max(0, Math.min(1, n));
  return k * k * (3 - 2 * k);
};
export class Squall {
  private start = -Infinity;
  strike(t: number) {
    const { rain, wet } = this.sample(t);
    this.start = t;
    this.level = { rain, wet };
  }
  private level = dry;
  sample(t: number): Shower {
    if (t < this.start || t - this.start >= 13) return dry;
    const dt = t - this.start;
    return {
      rain:
        (this.level.rain + (1 - this.level.rain) * ramp(dt / 0.68)) *
        (1 - ramp((dt - 2.75) / 3.35)),
      wet:
        (this.level.wet + (1 - this.level.wet) * ramp(dt / 1.62)) *
        (1 - ramp((dt - 4.2) / 8.8)),
    };
  }
}
// One slanting, world-space streak per instance. The end ties to a
// repeating patch of meadow, so turning the view changes the angle of rain.
export const drops = `
 if(mode==8){
   float seed=float(gl_InstanceID);
   vec4 j=fract(vec4(seed)*vec4(.1031,.1030,.0973,.1099));
   j+=dot(j,j.wzxy+33.33);
   j=fract((j.xxyz+j.yzzw)*j.zywx);
   vec2 uv=corners[gl_VertexID];
   float age=fract(t*(.63+.26*j.z)+j.w);
   float lengthM=.119+.193*j.w;
   float h=13.*(1.-age)+uv.y*lengthM;
   vec2 landing=j.xy*vec2(66.,54.)-vec2(33.,21.);
   vec2 slant=vec2(.344+.116*sin(t*1.93+landing.y*.21),.133);
   P=vec3(landing.x-h*slant.x,h,landing.y-h*slant.y);
   vec3 ray=P-eye;
   float z=dot(ray,F);
   vec3 axis=vec3(-slant.x,1.,-slant.y);
   vec2 width=vec2(dot(axis,U),-dot(axis,R));
   width/=max(length(width),.1);
   P+=(uv.x-.5)*max(.009,.00122*z)*(width.x*R+width.y*U);
   vec3 delta=P-eye;
   gl_Position=vec4(dot(delta,R)*2.1/aspect,dot(delta,U)*2.1,(z*(360.+nearPlane)-720.*nearPlane)/(360.-nearPlane),z);
   N=vec3(uv,((.22+.28*j.z)*(1.06+.76*(1.-smoothstep(5.,18.,z))))*smoothstep(1.2,4.8,z)*(1.-smoothstep(25.,63.,z))*smoothstep(0.,.09,age));
   C=vec3(.78,.896,1.)*(.78+.22*weather.x);
   return;
 }
`;
export const damp = `
 if(shower.y>0.&&mode!=4&&C.r>=0.){
   // Slates, newly wet paving and worn wheel tracks catch the cold sky.
   float tilt=smoothstep(.35,.92,normalLit.y);
   float water=shower.y*tilt;
   if(isGround){
     vec4 street=surface(P.xz);
     float patches=smoothstep(.36,.64,noise(P.xz*1.36)+.15*(grain-.5));
     water*=min(1.,.17+patches*(.18+street.r*.6+street.g*.67));
     float wetRoad=water*max(street.g,street.r);
     if(wetRoad>.05){
       // The first ring of an impact spreads then breaks up at the
       // joints. Use the small ripple slope to disturb the lamp image.
       vec2 cell=P.xz*2.71;
       vec2 key=floor(cell);
       float shift=hash(key);
       float cycle=shift+t*2.18;
       vec2 q=fract(cell)-.5+.16*vec2(sin(shift*57.+floor(cycle)),cos(shift*119.-floor(cycle)));
       float r=length(q),age=fract(cycle);
       float ring=1.-smoothstep(.004,.064,abs(r-.33*sqrt(age)));
       ring*=shower.x*(1.-age)*(1.-smoothstep(6.,18.,distance(P,eye)));
       col+=vec3(.17,.205,.22)*ring*wetRoad;
       if(d.y<-.045){
         vec2 slopes=.025*normalLit.xz+.052*ring*q;
         vec3 up=normalize(vec3(slopes.x,1.,slopes.y));
         vec3 bounce=reflect(d,up);
         vec2 ray=bounce.xz/max(.127,bounce.y);
         // Estimate the dominant lantern height then resample its pool
         // at the projected point. Reject light far above the paving.
         vec2 probe=texture(lights,(P.xz+40.+ray*2.24)/80.).rg;
         float y=clamp(probe.g*5.1,.63,3.7);
         vec2 lamp=texture(lights,(P.xz+40.+ray*y)/80.).rg;
         float streak=pow(lamp.r,7.)*smoothstep(.13,.32,lamp.g);
         float strength=wetRoad*clamp(1.-day+.44*dusk,0.,1.);
         col+=vec3(1.,.56,.204)*streak*strength*(.16+.59*(1.+d.y))*(.41+.88*grain);
       }
     }
   }
   vec3 halfVector=normalize(L-d);
   float gloss=pow(max(.0,dot(normalLit,halfVector)),54.);
   float grazing=pow(1.-clamp(abs(dot(d,normalLit)),.0,1.),3.);
   col*=1.-water*.183;
   col+=vec3(.56,.74,.93)*water*(.52*grazing+.49*gloss*sh)*(.4+.6*day);
 }
`;

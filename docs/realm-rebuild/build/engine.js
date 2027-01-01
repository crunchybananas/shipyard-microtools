import { snowfall, flakes, snowfields, iceEdge } from "./snow.js";
import { Volume, PlantSelection, plantBounds } from "./visibility.js";
import { cloudBank, cloudLight, gust, rainMist, squallRiver } from "./atmosphere.js";
import { drops, damp } from "./squall.js";
import { survey, clearance } from "./survey.js";
import { foundations } from "./mesh.js";
import { finish } from "./surfaces.js";
import { fieldPaths } from "./fields.js";
import { foliageAtlas } from "./foliage.js";
import { kerbs } from "./avenue.js";
import { RutMap } from "./ruts.js";
import { passScale, passX, passZ, roadAtlas, roadWidth, roadHeight, spacing, } from "./cartroad.js";
import { plotRays, revealPlots, woodland, floorSize, } from "./flora.js";
import { emberKey, hearths, smokeVertices } from "./houses.js";
import { footHeight, riverWindow, waterLevel, orbitLevel } from "./terrain.js";
import { daylight, lamps, lanternFade } from "./lighting.js";
import { edge, paved, activePlazas, square, } from "./sim.js";
import { orbitPitch } from "./terrain.js";
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
];
export const unit = (a) => a.map((v) => v / (Math.hypot(...a) || 1));
export const canvas = document.querySelector("canvas");
const gl = canvas.getContext("webgl2", { antialias: true });
if (!gl) {
    document.body.innerText = "Enable WebGL 2 to visit the valley.";
    throw Error("WebGL2");
}
const head = `#version 300 es
precision highp float;
uniform vec3 eye,R,U,F;
uniform vec4 watching;
uniform float aspect,t,nearPlane,galleryY; uniform vec4 placement;uniform vec4 joint;uniform vec3 hinge;uniform vec3 expression;uniform vec2 growth; uniform float cutoff,dissolve;uniform bool preview,gatePreview,cold,limestone;
uniform int subject; // 0 scenery, 1 tracked, 2 other workers and carried goods
uniform highp int mode;
uniform highp sampler2D paths,oldRoad,grooves;
float wheelWear(vec2 p){return texture(grooves,(p+vec2(23.5,11.5))/vec2(48.,36.)).r;}
vec4 road(vec2 p){
 bool north=p.y< -21.;
 vec2 pos=north?(p-vec2(${passX}.,${passZ}.))*${passScale}.:p*${spacing}.;
 vec2 uv=.5+pos/vec2(${roadWidth}.,${roadHeight}.);
 vec2 sampleUV=clamp(uv,.0,1.);
 sampleUV.y=sampleUV.y*.5+(north?.5:0.);
 vec4 r=texture(oldRoad,sampleUV);
 float verge=1.-smoothstep(.416,.5,max(abs(uv.x-.5),abs(uv.y-.5)));
 r.ra=mix(vec2(0.),r.ra,verge);
 return r;
}
vec4 surface(vec2 p){return texture(paths,(p+vec2(23.5,71.5))/vec2(56.,96.));}
uniform highp int floraKind;
uniform vec3 L,weather;
uniform vec2 shower,winter;
uniform vec3 storm;
uniform vec4 ferry;
uniform bool overflowBank;
uniform float depths[14];
float floodAt(ivec2 cell){
 if(cell.x<0||cell.x>=7||cell.y<0||cell.y>=2)return 0.;
 return depths[cell.x+7*cell.y]*.01;
}
uniform vec3 shadowOrigin;
uniform highp sampler2D lights;
vec2 lightUV(vec2 p){return (p+vec2(40.,78.))/vec2(80.,104.);}
vec3 light(vec3 p){
 vec3 r=normalize(cross(L,vec3(0,1,0)));
 return vec3(dot(p,r)-shadowOrigin.x,dot(p,cross(r,L))-shadowOrigin.y,-dot(p,L)-shadowOrigin.z)/vec3(32,32,80);
}
`;
const program = gl.createProgram();
function shader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, head + src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
}
shader(gl.VERTEX_SHADER, `
layout(location=0) in vec3 p;
layout(location=1) in vec3 n;
layout(location=2) in vec3 c;
layout(location=3) in vec4 root;
layout(location=4) in vec4 style;
layout(location=5) in float crownVisibility;
layout(location=6) in float material;
flat out float finishID;
out vec2 timber;
out vec3 P,N,C;
flat out float canopy;
uniform ivec2 sprigs;
out vec2 twigUV;
const vec2 corners[6]=vec2[6](vec2(0.,1.),vec2(1.,1.),vec2(1.,0.),vec2(0.,1.),vec2(1.,0.),vec2(0.,0.));
${gust}
void main(){
 ${flakes}
 ${drops}
 mat2 rot=mat2(placement.z,placement.w,-placement.w,placement.z);
 mat2 swing=mat2(joint.x,joint.y,-joint.y,joint.x);
 finishID=material;
 // Local coordinates keep the grain attached to the folding doors.
 timber=vec2(p.x+.83*p.z,p.y);
 if(material==${finish.lintel}.)timber=vec2(p.y+.86*p.z,p.x);
 if(material==${finish.rail}.)timber=vec2(p.y+.86*p.x,p.z);
 if(material==${finish.brace}.)timber=mat2(.926,.378,-.378,.926)*p.xy;
 P=p;N=n;canopy=1.-dissolve;
 twigUV=vec2(-1.);
 if(floraKind==2 && sprigs.y>0 && gl_VertexID>=sprigs.x){
    vec2 uv=corners[(gl_VertexID-sprigs.x)%6];
    twigUV=vec2(.5*(float(sprigs.y-1)+uv.x),uv.y);
 }
 // Negative hinge identifies a coat. Flare the panels over the moving knees.
 if(hinge.z<0. && p.y<.645){
   float leg=mix(hinge.x,hinge.y,smoothstep(-.09,.09,p.x));
   float hem=max(0.,.643-p.y);
   P.z+=leg*hem*.72;
   P.y+=abs(leg)*hem*.26;
 }
 // The head and hair follow the neck as a single rigid part. The body
 // mesh contains clothing followed by all vertices of this villager's head.
 if(hinge.z < -1.){
   if(gl_VertexID>=int(-hinge.z)){
     vec2 a=vec2(cos(expression.x),sin(expression.x));
     vec2 b=vec2(cos(expression.y),sin(expression.y));
     mat2 look=mat2(a.x,a.y,-a.y,a.x);
     mat2 nod=mat2(b.x,b.y,-b.y,b.x);
     P.y-=1.16;
     P.yz=nod*P.yz;N.yz=nod*N.yz;
     P.xz=look*P.xz;N.xz=look*N.xz;
     P.y+=1.16;
   }
   vec2 tilt=vec2(cos(expression.z),sin(expression.z));
   mat2 side=mat2(tilt.x,tilt.y,-tilt.y,tilt.x);
   P.xy=side*(P.xy-vec2(0.,joint.z))+vec2(0.,joint.z);
   N.xy=side*N.xy;
 }
 // Blend the elbow or knee across a narrow band of fabric.
 if(hinge.z>0. && p.y<hinge.z+.051){
   float k=1.-smoothstep(hinge.z-.051,hinge.z+.051,p.y);
   mat2 bend=mat2(hinge.x,hinge.y,-hinge.y,hinge.x);
   // Undo both rotations below the ankle, keeping the sole level.
   if(hinge.z<.5&&p.y<.16){
     mat2 soleRotation=transpose(swing*bend);
     vec2 ankle=vec2(.1,0.);
     float plant=1.-smoothstep(.095,.16,p.y);
     P.yz=mix(P.yz,soleRotation*(P.yz-ankle)+ankle,plant);
     N.yz=mix(N.yz,soleRotation*N.yz,plant);
   }
   vec2 center=vec2(hinge.z,0.);
   P.yz=mix(P.yz,bend*(P.yz-center)+center,k);
   N.yz=mix(N.yz,bend*N.yz,k);
   N=normalize(N);
 }
 P.yz=swing*vec2(P.y-joint.z,P.z)+vec2(joint.z+joint.w,0.);
 P.xz=rot*P.xz+placement.xy;N.yz=swing*N.yz;N.xz=rot*N.xz;C=c;
 if(floraKind!=0){
   mat2 spin=mat2(style.x,style.y,-style.y,style.x);
   P=root.xyz+p*root.w;
   P.xz=spin*(p.xz*root.w)+root.xz;
   N=n;N.xz=spin*n.xz;
   C=min(vec3(.998),c*style.z*vec3(1.+style.w,1.,1.-style.w*.76));
   // Wind propagates across the valley in overlapping bands. Roots stay fixed.
   float wave=sin(dot(root.xz,vec2(.79,.43))-t*2.1)+.58*sin(P.z*1.33-P.x*.73-t*3.38);
   wave=stormWind(root.xz,wave);
   if(floraKind==1){
     float h=max(0.,p.y)*root.w;
     P.xz+=vec2(.93,.32)*wave*h*h*.53;
     if(abs(root.x)<29.5 && abs(root.z+24.)<47.5) {
       vec3 soil=surface(root.xz).rgb;
       float cleared=smoothstep(.105,.43,max(soil.r,soil.b));
       vec4 lane=road(root.xz);
       float wheel=1.-smoothstep(.075,.26,abs(lane.r-.681));
       float strip=smoothstep(.36,.55,lane.r);
       cleared=max(cleared,smoothstep(.04,.43,wheelWear(root.xz)));
       cleared=max(cleared,max(smoothstep(.50,.72,lane.a),max(wheel,strip*.4)));
       P.y-=cleared*(.19+h);
     }
     C*=mix(.69,1.09,smoothstep(.01,.214,h));
   }else{
     if(mode==0){
       // Thin only crowns between the lens and the subject. Keep their
       // shadows and reflections stable while the camera passes through.
       vec3 center=root.xyz+vec3(0.,.64*root.w,0.)-eye;
       float reach=dot(center,F);
       float clearance=length(center-F*max(0.,reach))-.42*root.w;
       float stop=max(nearPlane*3.46,3.);
       canopy=crownVisibility*max(smoothstep(.06,.74,clearance),smoothstep(stop,stop+1.8,reach));
     }
     float sway=max(0.,p.y)*max(0.,p.y)*root.w*.013;
     P.xz+=vec2(.85,.33)*sway*wave;
   }
 }
 if(growth.y>=0.){
   // Four independent beds. Reaping travels out from the footpath and leaves
   // short ochre stubble. Shadow and colour passes share the same wind.
   bool frozen=growth.x<0.;
   float age=frozen?.19:growth.x;
   float cut=smoothstep(0.,.62,growth.y*1.62-clamp((length(p.xz)-.44)*.52,0.,1.));
   float size=mix(.081+.919*age,.081,cut);
   float h=max(0.,p.y-.105)*size;
   P.y=.105+h;
   float wave=sin(dot(P.xz,vec2(.79,.43))-t*2.1)+.58*sin(P.z*1.33-P.x*.73-t*3.38);
   P.xz+=vec2(.101,.048)*stormWind(P.xz,wave)*h*h;
   vec3 leaves=vec3(.36,.57,.14)*(.58+.59*C.g);
   float ripe=smoothstep(.54,.994,age+.042*sin(P.z*3.+P.x*2.));
   C=mix(leaves,C,ripe);
   C=mix(C,vec3(.73,.48,.19),max(cut,1.-smoothstep(.015,.17,age)));
   C*=mix(.62,1.11,smoothstep(.03,.64,h));
   if(frozen) C=mix(vec3(.24,.39,.55),vec3(.865,.942,.984),smoothstep(.02,.14,h));
 }else if(growth.x<1.1){
  float age=growth.x;
  float h=(p.y-.372)*age;
  P.y=.372+h;
  P.xz=placement.xy+(P.xz-placement.xy)*sqrt(age);
  float breeze=sin(dot(P.xz,vec2(.79,.43))-t*2.1)+.58*sin(P.z*1.33-P.x*.73-t*3.38);
  P.xz+=vec2(.87,.36)*stormWind(placement.xy,breeze)*h*h*.006;
  if(c.g>c.r*.96){
    C=mix(vec3(.64,.721,.155),C,smoothstep(.03,.84,age));
    C*=.93+.07*sin(t*3.4+5.*p.x+3.*p.z);
  }
 }
 if(mode==10){
   // One camera-facing quad per wick. Keep the depth test against
   // roofs and walls, advancing just enough to clear the glass.
   vec2 local=2.*corners[gl_VertexID]-1.;
   float size=root.w;
   float phase=dot(root.xz,vec2(2.13,4.73));
   float flutter=.955+.036*sin(6.6*t+phase)+.028*sin(9.3*t+phase*2.);
   P=root.xyz-.165*F+size*(R*local.x+U*local.y);
   N=vec3(local,flutter);
   C=vec3(1.);
 }else if(mode==9){
   // The CPU places dust along a footstep or impact trajectory. Expand
   // its corners in camera space without lighting or shadow geometry.
   P=p+n.z*(R*n.x+U*n.y);
   N=n;
   C=c;
 }else if(mode==6){
   // The lower column rises in a narrow thread before the valley breeze
   // catches it. Sample gusts at emission time so eddies travel upwards.
   float age=fract(t*.213+c.y+n.z);
   float born=t-age*4.695;
   float gust=born*1.3-dot(p.xz,vec2(.27,.153));
   float h=age*(2.74+age*1.31);
   float spread=age*age;
   float drift=spread*(2.27+.55*sin(gust)+storm.x*2.43);
   P=p+vec3(drift+.33*age*sin(gust*2.7+h),h,drift*.43+.4*age*cos(gust*2.1));
   float size=.155+age*(.61+age*.76);
   P+=size*(R*n.x+U*n.y);
   N=vec3(n.xy,age);
   C=c;
 }
 vec3 d=P-eye;
 float z=dot(d,F);
 gl_Position=mode==1?vec4(light(P),1.):vec4(dot(d,R)*2.1/aspect,dot(d,U)*2.1,(z*(360.+nearPlane)-720.*nearPlane)/(360.-nearPlane),z);
 if(mode==7)gl_Position=vec4((P.xz-vec2(0.,6.))/vec2(24.,18.),P.y*.87-.04,1.);
 if(mode==2){gl_Position=vec4(p.xy,1,1);P=F+(R*p.x*aspect+U*p.y)/2.1;}
}`);
shader(gl.FRAGMENT_SHADER, `
flat in float finishID;
in vec2 timber;
in vec3 P,N,C;
flat in float canopy;
in vec2 twigUV;
uniform highp sampler2D foliage,forestFloor;
uniform highp sampler2DShadow tex;
uniform highp sampler2D reflection;
uniform highp sampler2D contacts;
uniform vec2 frameSize;
out vec4 frag;
float hash(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
 v+=dot(v,v.yzx+19.19);
 return fract((v.x+v.y)*v.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
${cloudBank}
void main(){
 if(mode==10){
   float r2=dot(N.xy,N.xy);
   float lit=max(clamp(1.-weather.x+weather.y*.44,0.,1.),.87*smoothstep(.30,.96,storm.x));
   float distanceFade=1.-smoothstep(36.,76.,length(P-eye));
   // Bright wick inside a wider, amber haze. A wet evening scatters
   // more light around the crossing. Both lobes taper inside the quad.
   lit=max(lit,winter.x*(.46+.38*winter.y));
   vec3 aureole=vec3(1.,.38,.074)*exp(-5.6*r2)*(.23+.14*shower.x);
   vec3 wick=vec3(1.,.73,.30)*exp(-54.*r2)*.72;
   frag=vec4((aureole+wick)*lit*N.z*distanceFade,0.);
   return;
 }
 if(mode==8){
   if(winter.y>0.){
     vec2 shift=N.xy*2.-1.;
     frag=vec4(C,N.z*(1.-smoothstep(.03,.96,dot(shift,shift)))*(.5+.46*winter.y));
     return;
   }
   float taper=(1.-abs(2.*N.x-1.))*(1.-N.y*.87);
   frag=vec4(C,N.z*taper*shower.x);
   return;
 }
 if(mode==7){
   if(P.y>cutoff) discard;
   frag=vec4(1.-smoothstep(.032,1.17,max(P.y,0.)),0.,0.,1.);
   return;
 }
 vec3 d=normalize(mode==2?P:P-eye);
 float day=mode==4?1.:weather.x,dusk=mode==4?0.:weather.y,night=mode==4?0.:weather.z;
 float starDot=max(dot(d,L),0.);
 float glow=pow(starDot,12.);
 vec3 mist=mix(vec3(.17,.245,.405),vec3(.81,.85,.84),day);
 mist=mix(mist,vec3(1.,.54,.29),dusk*(.52+.48*glow));
 mist=mix(mist,vec3(1.,.86,.64),glow*day);
 vec3 zenith=mix(vec3(.025,.049,.137),vec3(.22,.55,.72),day);
 zenith=mix(zenith,vec3(.21,.235,.43),dusk*.7);
 if(mode==2){
  vec3 sky=mix(mist,zenith,smoothstep(-.05,.72,d.y));
  vec2 uv=d.xz/max(.055,d.y+.08);
  vec2 drift=uv*vec2(.53,1.)+vec2(t*.006,0.);
  float cloud=noise(drift)*.56+noise(drift*2.24)*.27+noise(drift*5.6)*.17;
  sky=mix(sky,mix(vec3(.24,.26,.38),vec3(1.,.89,.76),day+dusk*.44),smoothstep(.49,.78,cloud)*.64*smoothstep(.015,.2,d.y));
  vec2 stars=uv*56.;
  float speck=hash(floor(stars));
  sky+=night*step(.977,speck)*(1.-smoothstep(.04,.19,length(fract(stars)-.5)))*smoothstep(.16,.48,d.y)*.75;
  sky+=mix(vec3(1.,.7,.43),vec3(.63,.81,1.),night)*(.13*pow(starDot,100.)+smoothstep(.99958,.99975,starDot));
  vec3 overcast=mix(vec3(.124,.174,.292),vec3(.473,.574,.69),day)*(.68+.51*cloud);
  sky=mix(sky,overcast,max(winter.y,shower.x*.89*(1.-storm.x)));
  if(storm.x>0.)sky=stormSky(sky,d,day,glow,starDot);
  frag=vec4(sky,1);return;
 }
 if(mode==9){
   float age=C.x;
   vec2 q=N.xy*1.73+vec2(C.z,age*1.67);
   float edge=noise(q)+.41*noise(q*2.73);
   float mask=1.-smoothstep(.04,.97,length(N.xy)+.46*(.67-edge));
   float alpha=abs(C.y)*mask*(1.-age)*(1.-age)*smoothstep(.0,.045,age);
   vec3 grain=C.y<0.?mix(vec3(.63,.78,.96),vec3(.97,.99,1.),day):mix(vec3(.47,.36,.33),vec3(1.,.83,.59),day);
   frag=vec4(grain*(.82+.24*edge),alpha);
   return;
 }
 if(mode==6){
   float age=N.z;
   vec2 uv=N.xy;
   vec2 q=uv*1.81+vec2(C.y*14.+C.z*3.,age*2.23);
   float billow=noise(q)+.48*noise(q*2.8+age*2.)+.19*noise(q*6.);
   float feather=1.-smoothstep(.03,.95,length(uv)+.47*(.79-billow));
   float alpha=.35*C.x*feather*smoothstep(0.,.029,age)*(1.-smoothstep(.04,.95,age));
   alpha*=smoothstep(nearPlane,nearPlane+2.,length(P-eye));
   vec3 plume=mix(vec3(.46,.5,.63),vec3(.96,.936,.87),day);
   plume+=dusk*vec3(.23,.095,.014);
   // Denser pitch smoke above the mill darkens as it cools.
   if(C.x>1.)plume=mix(vec3(.64,.32,.14),vec3(.18,.16,.2),smoothstep(0.,.26,age));
   frag=vec4(plume*(.86+.14*billow),alpha);
   return;
 }
 if(mode==3){frag=vec4(C,1);return;}
 // Derivatives must be evaluated before divergent material and cutout tests.
 vec2 settFootprint=fwidth(P.xz)*vec2(2.6,4.2);
 if(P.y>cutoff)discard;
 float sprigLight=1.;
 if(twigUV.x>=0.){
   vec4 leaf=texture(foliage,twigUV);
   if(leaf.a<.365)discard;
   sprigLight=.24+leaf.r/max(.46,leaf.a)*1.16;
 }
 if(canopy<1.&&hash(floor(gl_FragCoord.xy))>=canopy)discard;
 if(mode==5&&(P.y<-.549||C.r<0.))discard;
 if(preview&&mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y)*3.,5.)<1.)discard;
 if(mode==1){frag=vec4(1);return;}
 // The hillside is a single surface. Cutting through its near face
 // exposes sky at the feet of workers walking the raised north road.
 bool isGround=distance(C,vec3(143.,165.,68.)/255.)<.001;
 // Give the entire tracked figure a clear window, from boots to headwear.
 // Only the rim is stippled. Elongate it along the projected vertical axis.
 if(mode==0&&watching.w>.5&&subject==0&&!isGround&&C.r>=0.&&P.y>watching.y-.40){
   // The chevron is the one unlit object that should stay in the window.
   bool chevron=C.r>1. && P.y>watching.y+1. && distance(P.xz,watching.xz)<(watching.w>1.5?1.46:.21);
   vec3 aim=watching.xyz-eye;
   float dist=dot(d,aim);
   if(!chevron && dist+1.02>length(P-eye)){
     vec3 offset=aim-dist*d;
     vec3 up=vec3(0.,1.,0.)-d*d.y;
     float shift=clamp(dot(up,offset)/max(.001,dot(up,up)),-.99,.79);
     float gap=length(offset-up*shift);
     // Nearby eaves can occupy most of the frame on a narrow street.
     // Taper the cut towards the subject to keep the doorway and its posts.
     float proximity=smoothstep(.15,4.,dot(P-watching.xyz,-F));
     float clear=(watching.w>1.5?1.8:.86)+1.04*proximity*(1.-smoothstep(9.,16.,dist));
     // A boot is farther from a high eye than the crown. Test depth
     // against the matching part of the body.
     if(dist-shift*d.y+.035>length(P-eye) && (gap<clear ||
       (gap<clear+.28 && hash(floor(gl_FragCoord.xy))>smoothstep(clear,clear+.28,gap))))discard;
   }
 }
 vec3 q=light(P)*.5+.5;
 float sh=1.;
 float extent=max(abs(q.x-.5),abs(q.y-.5));
 if(mode!=4&&extent<.498){
 q.z-=.00065;
 sh=mix(texture(tex,q),1.,smoothstep(.412,.498,extent));
 }
 vec3 albedo=C;
 vec3 normalLit=normalize(N);
 float cleared=0.;
 float sheen=0.,occlusion=0.;
 // Terrain is a height field. Adding height to both noise axes pinches
 // the pattern into long lines where the bank slopes toward the river.
 float grain=noise(P.xz*14.+(isGround?vec2(0.):P.yy*18.));
 if(isGround){
  // Cool shaded turf, with larger patches of straw in the open meadow.
  vec2 meadow=P.xz;
  float pasture=noise(meadow*.21)*.54+noise(meadow*.83)*.26+noise(meadow*3.7)*.14+grain*.06;
  albedo=mix(vec3(.20,.34,.169),vec3(.674,.69,.313),smoothstep(.07,.91,pasture));
  albedo+=vec3(.054,.026,-.018)*smoothstep(.41,.74,pasture)*sh;
  vec4 traffic=surface(P.xz);
  float rough=noise(P.xz*4.)*.19+grain*.08;
  float wear=smoothstep(.08,.60,traffic.r*1.23-rough);
  vec3 dust=mix(vec3(.56,.38,.21),vec3(.85,.68,.44),grain*.43+noise(P.xz*2.)*.57);
  // Paired wheel beds follow the curved road. The raised middle remains
  // grassy until villagers wear it down, cobbles and footprints take precedence.
  vec4 lane=road(P.xz);
  cleared=max(max(traffic.g,wear*.68),smoothstep(.22,.76,max(lane.r,lane.a))*.76);

  if(max(lane.r,lane.a)>.15){
    float bank=noise(P.xz*1.54);
    float flank=noise(P.xz*7.1);
    float edge=(bank-.5)*.17+(flank-.5)*.145+(grain-.5)*.12;
    float roadbed=smoothstep(.243,.514,lane.r+edge);
    float spur=smoothstep(.46,.74,lane.a+.76*edge);
    float r=1.6*(1.-lane.r)-.51+edge*.36;
    float wheel=1.-smoothstep(.065,.257,abs(r));
    float shoulder=1.-smoothstep(.108,.27,abs(abs(r)-.23));
    float centre=smoothstep(.73,.956,lane.r+.66*edge);
    float dirt=roadbed*(.72+.16*bank-.53*centre);
    float old=max(spur*.94,max(dirt,wheel));
    float clear=(1.-smoothstep(.23,.89,traffic.g))*(1.-.82*smoothstep(.23,.95,traffic.b));
    wear=max(wear,old*clear);
    float rutLight=clear*(1.-.52*traffic.r)*(1.-.43*spur);
    float rut=wheel*(1.-smoothstep(.49,.94,bank*.62+.38*grain));
    vec2 across=lane.gb*2.-1.;
    float slope=clamp(r*6.,-1.,1.)*wheel;
    normalLit=normalize(normalLit-vec3(across.x,0.,across.y)*slope*rutLight*.43);
    dust*=1.+rutLight*(.085*shoulder-.39*rut-.055*roadbed+.25*(flank-.5));
    sheen+=.11*rut*rutLight;
  }
  vec2 wander=vec2(noise(P.xz*.87),noise(P.zx*1.16+43.))-.5;
  vec2 grooveAt=P.xz+wander*.24+vec2(grain-.5,rough-.135)*vec2(.046,.21);
  float groove=wheelWear(grooveAt);
  if(groove>.02){
    float rut=smoothstep(.04,.81,groove)*(1.-smoothstep(.18,.72,traffic.g))*(1.-.84*smoothstep(.3,1.,traffic.b));
    wear=max(wear,rut);
    float bank=noise(P.xz*3.24);
    float depth=rut*(1.-smoothstep(.46,.84,.49*grain+.51*bank));
    dust*=1.+.12*(rut-depth)-.46*depth;
    vec2 grade=vec2(wheelWear(grooveAt+vec2(.04,0.))-wheelWear(grooveAt-vec2(.04,0.)),
                    wheelWear(grooveAt+vec2(0.,.04))-wheelWear(grooveAt-vec2(0.,.04)));
    normalLit=normalize(normalLit+vec3(grade.x,0.,grade.y)*depth*.82);
    sheen+=.1*rut;
  }
  albedo=mix(albedo,dust,max(wear,smoothstep(.25,.76,traffic.b-rough)*.63));
  if(wear>.01&&traffic.g<.92&&length(P-eye)<24.){
    // Embedded flints and sandy grit at the edges of a trodden path.
    float closeDirt=1.-smoothstep(8.,24.,length(P-eye));
    float grit=noise(P.xz*79.);
    float bank=noise(P.xz*6.8);
    vec2 gritCell=P.xz*vec2(7.,8.)+vec2(.035,-.059)*bank;
    vec2 cell=floor(gritCell);
    vec2 pebble=fract(gritCell)-.5-.47*(vec2(hash(cell+6.),hash(cell+18.))-.5);
    float angle=hash(cell+35.)*6.283;
    vec2 axis=vec2(cos(angle),sin(angle));
    vec2 local=vec2(dot(pebble,axis),dot(pebble,vec2(-axis.y,axis.x)))*vec2(.79,1.27);
    float salt=hash(cell);
    float size=.031+.146*salt*salt;
    float lip=length(local)+.058*(grit-.5)-size;
    float aa=clamp(length(P-eye)*.004,.011,.08);
    float gravel=1.-smoothstep(-aa,aa,lip);
    float stoneShade=1.-smoothstep(-.02,.12,lip);
    vec3 flint=mix(vec3(.25,.19,.14),vec3(.83,.738,.57),hash(cell-18.));
    vec3 soil=albedo*(.89+.28*(grit-.5)+.16*bank);
    soil=mix(soil,vec3(.239,.162,.108),.17*smoothstep(.63,.8,grit));
    soil*=1.-.34*stoneShade;
    float nearGravel=wear*closeDirt*(1.-smoothstep(.2,.75,traffic.g));
    albedo=mix(albedo,mix(soil,flint*(.86+.31*grit),gravel),nearGravel);
    normalLit=normalize(normalLit+vec3(pebble.x,0.,pebble.y)*gravel*nearGravel*4.);
  }
  albedo*=1.-.15*smoothstep(.25,.91,traffic.b);
  if(traffic.g>.19){
    // Uneven sandstone setts. Round the bevels in local tile space,
    // then fade the relief as individual joints become smaller than a pixel.
    float nearSetts=1.-smoothstep(.16,.72,max(settFootprint.x,settFootprint.y));
    vec2 tiles=P.xz*vec2(2.6,4.2)+.064*(vec2(grain,noise(P.xz*9.))-.5);
    float row=floor(tiles.y);
    tiles.x+=mod(row,2.)*.5+.31*hash(vec2(row,.64));
    vec2 id=floor(tiles);
    float pick=hash(id);
    vec2 uv=fract(tiles)-.5;
    vec2 bevel=max(abs(uv)-vec2(.348,.303),0.);
    float lip=length(bevel)+.024*(grain-.5)+.022*(pick-.5);
    float joint=smoothstep(.106,.176,lip);
    float cover=smoothstep(.20,.46,traffic.g-rough*.36);
    float moss=smoothstep(.42,.84,pasture*.68+grain*.32+.21*(1.-traffic.g));
    vec3 grout=mix(vec3(.211,.172,.14),vec3(.29,.373,.102),moss);
    vec3 stone=mix(vec3(.34,.31,.30),vec3(.77,.696,.545),pick*.73+.27*grain);
    stone+=vec3(-.043,.003,.069)*step(.77,hash(id+20.));
    stone*=.876+.226*noise(P.xz*26.);
    stone=mix(stone,grout,joint);
    vec3 distant=vec3(.503,.446,.367)*(.86+pasture*.27);
    stone=mix(distant,stone,nearSetts);
    // A pale dressed kerb and inset slate gutter follow exposed edges
    // of a broad street. A cross street interrupts the trim automatically.
    ivec2 curbPos=clamp(ivec2(floor(P.xz+.5))+ivec2(23,71),ivec2(0),ivec2(55,95));
    vec2 code=texelFetch(paths,curbPos,0).rg;
    int edges=255-int(code.r*255.+.5);
    if(code.g>.99&&edges>0){
      vec2 local=fract(P.xz+.5)-.5;
      float ex=min((edges&1)!=0?.5-local.x:1.,(edges&2)!=0?.5+local.x:1.);
      float ez=min((edges&4)!=0?.5-local.y:1.,(edges&8)!=0?.5+local.y:1.);
      float edge=min(ex,ez)+.024*(grain-.5);
      float along=ex<ez?P.z:P.x;
      float aa=clamp(length(P-eye)*.001,.005,.05);
      float seam=abs(fract(along*2.+.019*grain)-.5)*.5;
      vec3 limestone=mix(vec3(.75,.61,.41),vec3(.95,.83,.61),hash(vec2(floor(along*2.+.5),.7)));
      vec3 trim=mix(limestone,vec3(.185,.236,.232),smoothstep(.18-aa,.18+aa,edge));
      trim=mix(trim,vec3(.89,.555,.193),1.-smoothstep(.013-aa,.013+aa,abs(edge-.232)));
      trim=mix(grout,trim,smoothstep(.01-aa,.01+aa,min(seam,edge)));
      stone=mix(stone,trim*(.83+.24*grain),1.-smoothstep(.29-aa,.29+aa,edge));
    }
    // Insets in the courtyard paving. A folded octant gives the eight
    // points of each compass rose; the two bands meet at mitred corners.
    vec2 origin=floor((P.xz+3.)/6.)*6.;
    float mark=texelFetch(paths,clamp(ivec2(origin)+ivec2(23,71),ivec2(0),ivec2(55,95)),0).a;
    if(mark>.30 && mark<.50){
      vec2 v=P.xz-origin;
      float r=length(v), theta=atan(v.y,v.x+.000001);
      float aa=clamp(length(P-eye)*.00081,.004,.066);
      // Eight lobed leaves and a braided border in concentric courses.
      float radius=r+.014*(grain-.5);
      float course=floor(radius*9.);
      float count=max(8.,floor(course*1.48)*4.);
      float block=(theta/6.2831853+.5)*count+mod(course,2.)*.5;
      vec2 cell=vec2(course,floor(block));
      float cut=min(abs(fract(radius*9.)-.5),abs(fract(block)-.5));
      vec3 teal=vec3(.102,.247,.249), amber=vec3(.848,.481,.144);
      vec3 cream=vec3(.984,.887,.668), slate=vec3(.159,.146,.175);
      float angle=mod(theta+.392699,.785398)-.392699;
      vec2 leaf=r*vec2(cos(angle),abs(sin(angle)));
      float t=clamp((leaf.x-.36)/1.27,0.,1.);
      float width=pow(max(.0,sin(t*3.141593)),.65)*(.283+.057*cos(37.*t));
      float line=leaf.y-width;
      float vein=min(leaf.y,abs(fract(leaf.x*3.85-leaf.y*2.8)-.5)*.21);
      vec3 oak=mix(amber,cream,smoothstep(.018-aa,.018+aa,vein));
      vec3 tile=mix(oak,slate,smoothstep(-.035-aa,-.035+aa,line));
      tile=mix(tile,teal,smoothstep(-aa,aa,line));
      float ribbon=abs(abs(r-1.938)-.105*abs(sin(12.*theta)));
      vec3 braid=mix(amber,cream,smoothstep(-aa,aa,cos(12.*theta)*(r-1.938)*3.));
      tile=mix(tile,braid,1.-smoothstep(.042-aa,.042+aa,ribbon));
      float rings=min(abs(r-.417),min(abs(r-1.69),abs(r-2.19)));
      tile=mix(tile,amber,1.-smoothstep(.046-aa,.046+aa,rings));
      tile=mix(tile,cream,1.-smoothstep(.021-aa,.021+aa,abs(rings-.083)));
      tile=mix(tile,amber,1.-smoothstep(.228-aa,.228+aa,r-.056*cos(theta*8.)));
      tile*=.76+.24*hash(cell)+.17*grain;
      tile=mix(tile,grout,smoothstep(.372,.49,.5-cut)*nearSetts*.59);
      float inset=1.-smoothstep(2.31-aa,2.31+aa,r);
      stone=mix(stone,tile,inset);
      cover=max(cover,inset);
    } else if(traffic.a>.25){
      vec2 lot=abs(mod(P.xz+3.,6.)-3.);
      float r=max(lot.x,lot.y),along=min(lot.x,lot.y);
      float aa=clamp(length(P-eye)*.00074,.003,.049);
      vec2 delta=abs(lot-2.);
      float major=max(delta.x,delta.y),minor=min(delta.x,delta.y);
      vec2 oct=vec2(major,minor);
      if(minor>major*.41421)oct=vec2(major+minor,major-minor)*.707107;
      float star=oct.x+oct.y*2.12;
      float radius=length(delta);
      float rail=abs(abs(r-2.)-.383);
      float edgeTrim=1.-smoothstep(.061-aa,.061+aa,rail);
      float rim=1.-smoothstep(.058-aa,.058+aa,abs(radius-.458));
      float panel=1.-smoothstep(.409-aa,.409+aa,radius);
      float diamond=abs(fract((along+.19)/.38)-.5)*.38+abs(r-2.);
      float lace=1.-smoothstep(.124-aa,.124+aa,diamond);
      vec3 amber=vec3(.94,.559,.14);
      vec3 deep=vec3(.046,.211,.245);
      vec3 ivory=vec3(.98,.853,.615);
      vec3 border=mix(deep,amber,1.-smoothstep(.016-aa,.016+aa,rail));
      vec3 inlay=mix(border,mix(deep,ivory,step(.073,diamond)),lace);
      inlay=mix(inlay,mix(amber,deep,smoothstep(.026-aa,.026+aa,abs(radius-.458))),rim);
      vec3 rose=mix(deep,mix(amber,ivory,step(.0,minor-major*.41421)),1.-smoothstep(.396-aa,.396+aa,star));
      rose=mix(rose,deep,1.-smoothstep(.11-aa,.11+aa,radius));
      rose=mix(rose,amber,1.-smoothstep(.071-aa,.071+aa,radius));
      inlay=mix(inlay,rose,panel);
      float pattern=max(max(edgeTrim,lace),max(rim,panel));
      float tesserae=hash(floor(P.xz*16.));
      stone=mix(stone,inlay*(.79+.18*grain+.18*tesserae),pattern*traffic.a*(.39+.61*nearSetts));
    }
    vec2 slope=sign(uv)*bevel*4.37+uv*.19;
    vec3 relief=normalize(vec3(slope.x,1.,slope.y));
    normalLit=mix(normalLit,relief,nearSetts*cover*(1.-joint));
    sheen=.174*day*sh*cover*(1.-joint)*nearSetts*pow(max(0.,dot(reflect(d,relief),L)),24.);
    albedo=mix(albedo,stone,cover);
  }
  // The nearest geometry above the soil supplies a tight contact and
  // progressively softer ambient shade. Both survive changes of sun angle.
  vec2 uvFloor=(P.xz-vec2(0.,6.))/vec2(48.,36.)+.5;
  if(all(lessThan(abs(uvFloor-.5),vec2(.5)))){
    float touch=textureLod(contacts,uvFloor,.85).r;
    float shade=textureLod(contacts,uvFloor,2.54).r;
    float shelter=textureLod(contacts,uvFloor,3.86).r;
    occlusion=.52*touch+.41*shade+.46*shelter;
    occlusion=min(.82,occlusion);
  }
  // Pink heather and ferns grow around the trunks. A dark mossy bed
  // grades into the meadow, with fallen leaves under deciduous crowns.
  vec2 grove=texture(forestFloor,P.xz*4./vec2(textureSize(forestFloor,0))+.5).rg;
  float wild=smoothstep(.05,1.28,min(max(abs(P.x)-22.,abs(P.z-6.)-16.),max(abs(P.x-9.)-19.,abs(P.z+57.)-13.)));
  if(wild>0. && grove.r>.001){
    float carpet=smoothstep(.0,.69,grove.r+.34*(noise(P.xz*3.2)-.5));
    float scatter=grove.g*(.37+.78*noise(P.xz*2.7));
    vec3 moss=mix(vec3(.14,.205,.066),vec3(.49,.475,.131),pasture);
    moss*=.69+.61*grain;
    vec2 tiles=P.xz*5.67+vec2(.61,.76)*noise(P.xz*1.37);
    vec2 id=floor(tiles);
    float seed=hash(id);
    vec2 jitter=vec2(hash(id+15.2),hash(id-38.61));
    float a=40.*seed;
    vec2 p=mat2(cos(a),sin(a),-sin(a),cos(a))*(fract(tiles)-.5+.34*(jitter-.5));
    p*=1.28+.71*hash(id+6.4);
    float leaf=abs(p.x)+.41*abs(p.y)+.058*sin(p.y*30.)+.047*smoothstep(.21,.39,abs(p.y));
    float detail=1.-smoothstep(9.,28.,length(P-eye));
    float fallen=(1.-smoothstep(.214,.282,leaf))*step(abs(p.y),.41)*step(seed,scatter);
    vec3 litter=mix(vec3(.53,.19,.054),vec3(.92,.58,.09),hash(id+7.8));
    moss=mix(moss,litter,mix(scatter*.15,fallen,detail));
    albedo=mix(albedo,moss,wild*carpet*(1.-wear));
    occlusion=max(occlusion,wild*grove.r*grove.r*.68);
  }
  // Sand and gravel in the tidal strip. Grass retreats from steep faces.
  float bankNoise=noise(P.xz*1.31)*.19+(grain-.5)*.135;
  vec3 gravel=mix(vec3(.41,.37,.32),vec3(.79,.66,.46),grain*.47+.53*pasture);
  float dampBank=1.-smoothstep(-.52,-.15,P.y-bankNoise);
  gravel*=mix(vec3(1.),vec3(.62,.696,.719),dampBank);
  albedo=mix(gravel,albedo,smoothstep(-.47,-.015,P.y-bankNoise));
  // Fresh limestone fines trail down from the exposed quarry face.
  if(P.z < -8. && P.z > -18. && P.x>7. && P.x<19.){
    vec2 bench = (P.xz-vec2(12.3,-13.1))/vec2(3.68,3.5);
    float chips = 1.-smoothstep(.56,1.18,length(bench)+.18*(grain-.5)+.14*(pasture-.5));
    albedo=mix(albedo,vec3(.65,.592,.48)*(.73+.47*grain),chips*(1.-wear));
  }
  if(P.x>84. && P.x<99.){
    vec2 entrance=P.xz-vec2(93.,-32.46);
    float worn=1.-smoothstep(.62,1.,length(entrance/vec2(5.7,3.5))+.21*(grain-.5));
    albedo=mix(albedo,dust*(.77+.25*grain),worn*(1.-wear));
    occlusion=max(occlusion,.43*worn*smoothstep(88.,93.,P.x));
  }
  if(P.y>.24){
    vec3 facet=normalize(N);
    float slope=1.-clamp(facet.y,0.,1.);
    float outcrop=noise(P.xz*.24+P.y*.29);
    float treeline=smoothstep(8.,18.,P.y+outcrop*4.);
    float bare=smoothstep(.131,.56,slope+outcrop*.24+treeline*.37-.106)*smoothstep(.24,1.19,P.y);
    float erosion=noise(P.xz*1.22+P.y*.83)*.33+outcrop*.67;
    float seam=noise(P.xz*.082+vec2(17.,.03*P.y));
    float bed=P.y+.39*P.x-.18*P.z+seam*6.9+erosion*1.41;
    float cleft=noise(vec2(P.x*.58+P.z*.34+P.y*.15,bed*.092));
    float cracks=1.-smoothstep(.025,.134,abs(fract(bed*.36)-.5));
    float shelf=noise(vec2(P.x*.58+P.z*.31,bed*1.55));
    vec3 rock=mix(vec3(.151,.168,.215),vec3(.705,.605,.474),erosion*.36+shelf*.23+cleft*.41);
    rock*=1.05-.094*cracks+.095*(grain-.5)-.157*(1.-smoothstep(.08,.41,cleft));
    rock=mix(rock,rock*vec3(.68,.86,1.13),treeline*.96);
    albedo=mix(albedo,albedo*vec3(.51,.8,.83),smoothstep(1.,9.,P.y));
    float debris=noise(vec2(P.x*2.31+P.z*2.73,P.y*4.6)+vec2(.73,.19)*grain);
    rock*=.89+.24*debris;
    bare*=.54+.46*smoothstep(.13,.55,debris+.41*treeline);
    albedo=mix(albedo,rock,bare*(1.-wear));
    float snow=smoothstep(23.,28.6,P.y-slope*21.+(erosion-.5)*14.+(seam-.5)*9.+(cleft-.5)*5.);
    snow*=1.-smoothstep(.49,.87,slope);
    albedo=mix(albedo,vec3(.87,.93,1.)*(.83+.22*pasture),snow);
  }
 }else if(distance(C,vec3(120.,129.,135.)/255.)<.001){
   float bed=P.y-.21*P.x+.12*P.z;
   vec2 face=vec2(P.z*1.32+P.x,bed);
   float grit=noise(P.xz*6.+P.y*3.7);
   float stain=noise(P.xz*.53+P.y*.38);
   float vein=noise(vec2(face.x*1.8,bed*6.+grit*.51+stain*4.8));
   float cleft=noise(vec2(P.z*3.-P.x+bed*.65+vein*.3,bed*.69));
   float chip=noise(face*13.+grit*.87);
   albedo=mix(vec3(.18,.21,.27),vec3(.68,.6,.49),stain*.58+vein*.27+grit*.15);
   albedo*=.67+.24*grit+.21*cleft+.11*chip+.12*smoothstep(.24,.48,vein)-.27*(1.-smoothstep(.09,.21,cleft));
   albedo=mix(albedo,vec3(.32,.374,.14)*(.84+.37*grain),smoothstep(.27,.97,N.y)*smoothstep(.26,.71,stain+.21*grit+.18*chip));
   normalLit=normalize(normalLit+vec3(grit-.5,chip-.5,grain-.5)*.25);
 }else if(limestone||finishID==${finish.stone}.){
   // World-space deposits continue across joints, even between sections.
   vec2 face=vec2(dot(P.xz,vec2(.91,1.12)),P.y+.046*P.z);
   float strata=noise(face*vec2(2.9,12.)+grain*.16);
   float droplets=noise(face*vec2(8.5,1.7));
   float blotch=noise(face*1.73)*.61+noise(face*5.9)*.39;
   float pore=noise(mat2(.8,.6,-.6,.8)*face*58.)*.57+noise(face*116.)*.43;
   float closeStone=1.-smoothstep(9.,28.,length(P-eye));
   float moisture=1.-smoothstep(.08,.86,P.y-.78*(blotch-.5)-.33*(droplets-.5));
   float stain=smoothstep(.48,.72,blotch+.14*(strata-.5)+.24*(droplets-.5));
   float lichen=smoothstep(.698,.818,.48*blotch+.135*grain+.145*pore+.24*strata+.19*moisture);
   albedo*=.899+.156*strata+.042*grain+closeStone*(pore-.5)*.224;
   albedo*=1.-.14*stain-.18*moisture;
   albedo=mix(albedo,vec3(.264,.309,.128)*(.7+.42*grain),lichen*.89);
   albedo=mix(albedo,vec3(.715,.674,.491),smoothstep(.752,.81,.37*strata+.36*blotch+.27*grain)*.48);
   vec3 pit=vec3(pore-.5,grain-.5,strata-.5)*.176;
   normalLit=normalize(normalLit+pit*closeStone);
 }else if(finishID==${finish.runoff}.){
   // Wind streaks down the fall, then curls back in the eddy at its toe.
   float drop=sqrt(max(.0,4.76-P.y));
   float flow=noise(vec2(P.x*9.,drop*4.8-13.*t));
   float pool=noise(P.xz*5.6+vec2(.8*sin(3.*t+P.z),-1.24*t));
   float jet=smoothstep(.12,.4,1.-abs(normalLit.y));
   float eddy=length((P.xz-vec2(-6.69,-71.61))*vec2(.66,1.));
   float crest=smoothstep(.48,.88,cos(eddy*21.-8.9*t+pool*1.6));
   float foam=mix((1.-smoothstep(.14,1.46,eddy))*(.47+.61*crest),smoothstep(.34,.88,flow),jet);
   albedo=mix(C*(.66+.46*mix(pool,flow,jet)),vec3(.89,.98,.92),min(.94,foam));
   sheen=.066+.11*jet+.24*foam*(.36+.64*day);
 }else if(finishID>=${finish.post}.){
   vec2 uv=timber;
   float range=length(P-eye);
   float near=1.-smoothstep(5.,21.,range);
   float curl=noise(uv*vec2(7.5,3.62));
   float warp=noise(uv*vec2(19.,5.74));
   float cut=uv.x+.028*curl+.008*warp;
   float bands=noise(vec2(cut*44.,uv.y*1.7));
   float fibre=noise(vec2(cut*117.,uv.y*7.1));
   float split=smoothstep(.63,.85,.27*warp+.73*fibre);
   float polish=1.-smoothstep(.06,.35,P.y);
   albedo*=.81+bands*.32+.10*curl+near*((fibre-.5)*.27-.25*split);
   albedo=mix(albedo,albedo.bgr*vec3(1.16,.89,.71),.27*polish);
   albedo+=near*vec3(.041,.029,.017)*smoothstep(.73,.86,fibre);
 }else if(finishID==${finish.plaster}.){
   float lime=noise(timber*3.1);
   float pores=noise(timber*108.);
   float flecks=smoothstep(.75,.9,pores)*.18;
   float near=1.-smoothstep(6.,19.,length(P-eye));
   albedo*=.901+.148*lime+.058*grain+near*(.146*(pores-.5)-flecks);
   normalLit=normalize(normalLit+.09*near*vec3(grain-.5,pores-.5,lime-.5));
 }else if(finishID==${finish.brass}.||finishID==${finish.iron}.){
   bool warm=finishID==${finish.brass}.;
   vec3 skyward=reflect(d,normalLit);
   float rim=pow(1.-clamp(abs(dot(normalLit,d)),0.,1.),4.);
   float bounce=.21+.79*smoothstep(-.21,.37,skyward.y);
   float glint=pow(max(0.,dot(skyward,L)),42.)*sh;
   albedo*=.72+.27*grain+.61*bounce;
   sheen=(.36+.64*day)*((warm?.15:.083)*bounce+.22*rim+.78*glint);
 }else if(floraKind!=0){
   albedo*=(.88+grain*.22)*sprigLight;
   if(floraKind==1 && C.g>C.r && C.g>C.b)
     albedo=mix(albedo,vec3(.39,.49,.19),.18);
   if(floraKind==2 && twigUV.x<0.){
     vec2 line=vec2(P.x*1.52+P.z,P.z*1.67-P.x);
     float grainBark=noise(line*7.4+vec2(.39,.17)*P.y);
     float split=noise(line*17.3+vec2(.63,-.54)*P.y);
     albedo*=.74+grainBark*.41+split*.27-.26*(1.-smoothstep(.146,.27,split));
     albedo=mix(albedo,vec3(.32,.41,.107),smoothstep(.69,.94,grainBark)*.63);
   }
 }else{
  float wood=noise(vec2(P.x*6.+P.z*7.,P.y*29.+noise(P.xz*4.)*2.));
  albedo*=.84+grain*.17+wood*.16;
 }
 if(finishID!=${finish.runoff}.){
 ${snowfields}
 }
 vec3 ambient=mix(vec3(.215,.29,.505),vec3(.55,.63,.77),day);
 ambient=mix(ambient,vec3(.41,.36,.52),.67*dusk);
 vec3 direct=mix(vec3(.22,.33,.59),vec3(.78,.59,.31),day);
 direct=mix(direct,vec3(1.21,.535,.199),dusk);
 if(mode!=4 && C.r>=0. && floraKind==0 && !isGround)
   occlusion=.36*(1.-smoothstep(-.03,.47,P.y));
 // Warm reflected light catches faces and coats under broad hats.
 if(mode==0&&subject!=0)
   ambient+=vec3(.135,.108,.067)*day*(1.-.78*max(0.,dot(normalLit,L))*sh);
 // Soft bounce in the shade keeps the tracked villager's dyes readable.
 if(mode==0&&subject==1)ambient+=mix(vec3(.07,.065,.05),vec3(.23,.185,.124),day)*(1.-.73*sh);
 if(mode!=4){
   float showerShade=shower.x*(1.-storm.x);
   ambient=mix(ambient,mix(vec3(.22,.292,.44),vec3(.568,.662,.768),day),showerShade*.74);
   direct*=1.-.82*showerShade;
 }
 ${cloudLight}
 if(winter.x>0. && mode!=4){
   lampsOn=max(lampsOn,winter.x*(.46+.38*winter.y));
   ambient*=mix(vec3(1.),vec3(.818,.922,1.019),winter.x);
   direct*=1.-winter.x*(.15+.58*winter.y);
 }
 ambient*=1.-occlusion;
 direct*=1.-.31*occlusion;
 vec3 col=albedo*(ambient+direct*max(dot(normalLit,L),0.)*sh)+vec3(1.,.92,.78)*sheen;
 ${damp}
 // The same fourteen pond depths that stop growth drive this broken
 // waterline. Break up the margins and let lamp pools shine through.
 if(overflowBank && mode==0 && !preview && C.r>=0. && P.y<.185
    && abs(P.x)<24. && P.z>=-12. && P.z<6.) {
   // Reconstruct the surface between plot centres. Drift the banks,
   // leaving each plot's core faithful to the simulation depth.
   vec2 drift=vec2(noise(P.xz*.62+4.),noise(P.zx*.81+8.))-.5;
   vec2 grid=(P.xz+vec2(18.,6.)+drift*2.18)/6.;
   ivec2 cell=ivec2(floor(grid));
   vec2 weight=smoothstep(vec2(.18),vec2(.82),fract(grid));
   float north=mix(floodAt(cell),floodAt(cell+ivec2(1,0)),weight.x);
   float south=mix(floodAt(cell+ivec2(0,1)),floodAt(cell+ivec2(1,1)),weight.x);
   float level=mix(north,south,weight.y);
   vec2 current=vec2(P.x*1.71,P.z*2.14-storm.y*1.24);
   float crest=noise(current+vec2(0.,noise(P.xz*.92)*1.3));
   float island=noise(P.xz*.58)*.33+noise(P.xz*1.56)*.22+.055*grain+.056*crest;
   float fill=level*.665-island-2.65*max(0.,P.y);
   if(level>.01 && fill>-.05){
     float glint=noise(vec2(P.x*4.7,P.z*11.-storm.y*4.1)+crest*3.);
     float froth=1.-smoothstep(.0,.04,abs(fill-.014));
     vec3 flooded=mix(vec3(.075,.25,.28),vec3(.48,.69,.75),.12+.41*crest+.2*glint);
     flooded*=.62+.38*sh;
     flooded+=vec3(.56,.85,.9)*(.27*froth+.42*smoothstep(.71,.98,glint)*crest);
     col=mix(col,flooded,smoothstep(-.045,.27,fill)*.79);
   }
 }
 if(floraKind!=0||growth.y>=0.){
    float through=pow(max(0.,dot(d,L)),3.);
    col+=albedo*day*sh*(.065+.25*through)*(1.-.65*shade);
 }
 if(C.r<0.){
 // The current bends with the same river bed as terrain.ts.
 float bend=P.z+24.+5.*sin(P.x*.12);
 float flow=P.x-t*.64;
 float bank=8.-13.*smoothstep(88.,114.,abs(P.x))-abs(bend)-.846/max(.22,min(1.,max(abs(P.x)-22.,abs(P.z-6.)-16.)*.3));
 float eddy=noise(vec2(flow*.46,bend*1.8));
 float ripples=noise(vec2(flow*1.84,bend*8.+eddy*2.4+t*.44));
 float crossWave=noise(vec2(P.x*4.5-t*.58,P.z*3.+t*.34));
 float farWave=smoothstep(31.,106.,length(P-eye));
 ripples=mix(ripples,.5,farWave*.73);
 crossWave=mix(crossWave,.5,farWave*.68);
 float depth=smoothstep(-.32,4.7,bank+eddy-.5);
 // Pebbled shallows follow the terrain, stationary beneath the ripples.
 float gravel=noise(P.xz*6.3+grain*.5);
 vec3 silt=mix(vec3(.155,.25,.202),vec3(.381,.439,.331),gravel);
 float shoal=1.-smoothstep(.03,1.24,bank+gravel*.41);
 silt+=vec3(.22,.216,.163)*smoothstep(.42,.83,gravel*.53+.47*noise(P.xz*.97));
 vec3 pool=mix(vec3(.074,.396,.421),silt,shoal);
 pool=mix(pool,vec3(.043,.31,.35),depth);
 float fresnel=pow(1.-abs(d.y),2.);
 vec2 wave=vec2(crossWave+.37*eddy-.685,ripples+.46*eddy-.73);
 vec2 uv=gl_FragCoord.xy/frameSize+wave*vec2(.012,.032)*mix(.52,1.,depth);
 vec3 reflected=texture(reflection,uv).rgb;
 pool*=mix(vec3(.23,.31,.54),vec3(1.),day);
 pool+=dusk*vec3(.14,.062,.023);
 pool*=mix(vec3(.46,.62,.64),vec3(1.),sh);
 float mirror=(.23+.54*fresnel+.11*depth)*(1.-.46*shoal);
 col=mix(pool,reflected*vec3(.92,.995,1.03),mirror);
 float lace=abs(bank-.14+.45*(eddy-.5)+.16*sin(t*1.9+P.x));
 float foam=(1.-smoothstep(.015,.184,lace))*smoothstep(.45,.84,eddy*.52+ripples*.48)*(.22+.46*sh);
 // The wake lives in the reflected water. Travel along the keel and
 // widen the two broken crests as they shear away from the stern.
 vec2 offset=P.xz-ferry.xy;
 if(ferry.w>0. && dot(offset,offset)<144.){
   vec2 keel=vec2(cos(ferry.z),sin(ferry.z));
   float u=dot(offset,keel)+3.18;
   float beam=dot(offset,vec2(-keel.y,keel.x));
   // Keep the trailing wash on the bend the ferry just travelled.
   float across=abs(mix(beam,bend*keel.x,smoothstep(5.,11.,u)));
   float reach=u<3.7?.19+1.1*sin(u*.42455):1.29+.185*(u-3.7);
   float fade=smoothstep(-.04,.68,u)*(1.-smoothstep(3.,13.,u))*ferry.w;
   float roll=noise(vec2(u*3.86-t*5.8,across*8.2));
   float line=across-reach+.19*(roll-.5)+.12*(eddy-.5);
   float froth=(1.-smoothstep(.012,.125+.01*max(0.,u),abs(line)))*smoothstep(.24,.71,roll);
   float swell=(1.-smoothstep(.02,.24,abs(line-.31)))*smoothstep(.43,.74,ripples);
   foam+=fade*(froth*1.17+swell*.47);
   col=mix(col,vec3(.11,.35,.39),fade*.32*(1.-smoothstep(.04,.62,abs(line))));
 }
 // Short wakes behind the two rows of stone piers.
 vec2 pier=vec2(abs(P.x+16.)-1.41,mod(P.z+12.,4.)-2.);
 float trail=abs(abs(pier.y)-(.34+.19*pier.x+.09*sin(14.*flow)));
 float wake=(1.-smoothstep(.01,.135,trail))*(1.-smoothstep(.26,2.3,pier.x))*smoothstep(-.28,.25,pier.x);
 foam+=wake*max(.0,ripples-.25)*smoothstep(-31.,-29.,P.z)*smoothstep(11.,13.,-P.z);
 col+=(foam*vec3(.52,.57,.53)+.062*(ripples-.5)+.057*(eddy-.5))*(.23+.77*day);
 vec3 normal=normalize(vec3(wave.x*.46,1.,wave.y*.53));
 float spec=max(0.,dot(reflect(d,normal),L));
 col+=sh*(.38+.62*day)*mix(vec3(1.,.97,.78),vec3(1.,.57,.25),dusk)*(.31*pow(spec,45.)+mix(1.1,.17,farWave)*pow(spec,280.));
 ${squallRiver}
 ${iceEdge}
 }
 if(lampsOn>0.){
   vec2 lamp=texture(lights,lightUV(P.xz)).rg;
   if(P.x>78.){
     // Coach lights above the receiving dock, beyond the village light map.
     vec2 dock=vec2(P.x-90.936,abs(P.z+32.46)-3.08);
     vec2 throat=P.xz-vec2(93.1,-32.46);
     lamp=vec2(max(.78*exp(-.26*dot(dock,dock)),.67*exp(-.33*dot(throat,throat))),.93);
   }
   float h=P.y-lamp.g*5.1;
   // Give light cast down on the paving a longer reach than the
   // spill above a bracket. Preserve mortar lines beneath twin lamps.
   float falloff=1.+h*h*mix(.126,.51,smoothstep(-.6,.63,h));
   float intensity=lamp.r*lampsOn*(1.-.236*shower.x)/falloff;
   intensity*=.985+.029*sin(t*7.+P.x*2.)+.018*sin(t*17.+P.z*3.);
   vec3 bounce=(max(albedo,vec3(0.))*.94+.17)*vec3(1.23,.63,.185);
   col+=bounce*intensity*(1.-.53*min(1.,col.r));
   col+=vec3(1.,.51,.13)*pow(lamp.r,5.)*lampsOn*.23*exp(-abs(h)*3.);
   if(galleryY>0.){
     // The lamp map describes street level. Light the gallery's eaves and
     // carved capitals locally, without bleeding down onto the path.
     float dy=P.y-galleryY;
     float spill=1./(1.+dy*dy*7.);
     float flicker=.96+.04*sin(6.1*t+placement.x+placement.y);
     col+=vec3(.88,.37,.11)*(albedo+.22)*lampsOn*spill*flicker*.51;
   }
   if((C.r>.994&&C.r<1.01&&C.g>.68&&C.g<.77&&C.b>.267&&C.b<.38)||(P.x>86.&&distance(C,vec3(255.,212.,125.)/255.)<.001)){
    // Leaded glass catches the hearth at different levels. Anchor
    // the rippled panes to the building, including when it turns.
    float room=noise(placement.xy*.88+floor(P.y*.4));
    float pane=noise(timber*vec2(6.2,2.1));
    float flame=.034*sin(4.3*t+room*31.)+.014*sin(7.1*t+room*6.);
    float heat=smoothstep(.1,.89,room*.33+pane*.28+.39*noise(timber*1.08)+flame);
    vec3 glass=mix(vec3(.86,.326,.079),vec3(1.39,.91,.458),heat);
    col=mix(col,cold?vec3(.121,.19,.26)+.07*sh:glass,lampsOn);
   }
 }
 if(C.r>1.)col=C;
 if(mode==4)col=pow(col,vec3(.83))*1.2;
 if(preview)col=gatePreview?mix(col,vec3(1.,.76,.18),.52):mix(col,vec3(.26,.96,.78),.35);
 // Reduce aerial haze only for distant planning views.
 float overhead=smoothstep(.23,.66,-F.y)*max(eye.y-26.,0.)/max(.56,-F.y);
 float fog=1.-exp(-pow(max(length(P-eye)-23.-overhead,0.)*.0091,1.45));
 vec3 haze=mix(mist,vec3(.52,.686,.81),day*(1.-dusk)*.43*smoothstep(27.,82.,length(P-eye))*(1.-smoothstep(.4,.8,d.y)));
 if(mode!=4){
   haze=mix(haze,mix(vec3(.163,.212,.334),vec3(.549,.664,.748),day),shower.x);
   fog=mix(fog,1.,shower.x*(1.-storm.x)*.47*smoothstep(7.,71.,length(P-eye)-overhead));
 }
 // A blue-grey veil sits beyond the village, most visible at eye level.
 float distanceFog=smoothstep(22.,64.,length(P-eye)-max(0.,eye.y-7.)*.96-overhead);
 if(mode!=4) {
   float veil=.27*distanceFog*day*(1.-storm.x*.68);
   col=mix(col,vec3(.496,.644,.705),veil);
 }
 if(winter.y>0. && mode!=4){
   haze=mix(haze,mix(vec3(.171,.258,.41),vec3(.739,.833,.903),day),winter.y);
   fog=mix(fog,1.,winter.y*.71*smoothstep(13.,73.,length(P-eye)-overhead));
 }
 ${rainMist}
 frag=vec4(mix(col,haze,fog),1);
}`);
gl.linkProgram(program);
if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program));
gl.useProgram(program);
gl.enable(gl.DEPTH_TEST);
gl.depthFunc(gl.LEQUAL);
// One linked WebGL program owns these locations for its entire life.
// Resolve each name once, including optional uniforms optimized away by GLSL.
const locations = new Map();
function loc(name) {
    let slot = locations.get(name);
    if (slot === undefined) {
        slot = gl.getUniformLocation(program, name);
        locations.set(name, slot);
    }
    return slot;
}
const foliage = gl.createTexture();
gl.activeTexture(gl.TEXTURE7);
gl.bindTexture(gl.TEXTURE_2D, foliage);
gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, foliageAtlas());
gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
gl.generateMipmap(gl.TEXTURE_2D);
gl.uniform1i(loc("foliage"), 7);
gl.activeTexture(gl.TEXTURE0);
const forestFloor = gl.createTexture();
export function setWoodland(stands) {
    gl.activeTexture(gl.TEXTURE8);
    gl.bindTexture(gl.TEXTURE_2D, forestFloor);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, floorSize, floorSize, 0, gl.RG, gl.UNSIGNED_BYTE, woodland(stands));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(loc("forestFloor"), 8);
    gl.activeTexture(gl.TEXTURE0);
}
const tex = gl.createTexture(), fb = gl.createFramebuffer();
gl.bindTexture(gl.TEXTURE_2D, tex);
gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 2048, 2048);
for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
gl.drawBuffers([gl.NONE]);
gl.readBuffer(gl.NONE);
// A mirrored camera samples the same projection as the main view. Its
// smaller color buffer is filtered and warped by the river's wave field.
const riverFB = gl.createFramebuffer(), riverDepth = gl.createRenderbuffer(), riverColor = gl.createTexture();
const rw = 768, rh = 480;
gl.bindFramebuffer(gl.FRAMEBUFFER, riverFB);
gl.bindTexture(gl.TEXTURE_2D, riverColor);
gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, rw, rh);
for (const param of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, param, gl.LINEAR);
for (const param of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, param, gl.CLAMP_TO_EDGE);
gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, riverColor, 0);
gl.bindRenderbuffer(gl.RENDERBUFFER, riverDepth);
gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, rw, rh);
gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, riverDepth);
if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
    throw Error("River reflection buffer unavailable");
gl.uniform1i(loc("reflection"), 3);
// One channel at 16 samples per meter. MAX retains the lowest solid surface
// even under a roof. Mipmap levels provide soft, world-stable filter widths.
const contactFB = gl.createFramebuffer(), contactMap = gl.createTexture();
gl.activeTexture(gl.TEXTURE4);
gl.bindTexture(gl.TEXTURE_2D, contactMap);
gl.texStorage2D(gl.TEXTURE_2D, 10, gl.R8, 768, 576);
for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
gl.bindFramebuffer(gl.FRAMEBUFFER, contactFB);
gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, contactMap, 0);
if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
    throw Error("Ground contact buffer unavailable");
gl.uniform1i(loc("contacts"), 4);
gl.activeTexture(gl.TEXTURE0);
function drawContacts() {
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, contactFB);
    gl.viewport(0, 0, 768, 576);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.MAX);
    gl.uniform1i(loc("mode"), 7);
    drawAll([], floorView);
    gl.blendEquation(gl.FUNC_ADD);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, contactMap);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE0);
}
gl.bindFramebuffer(gl.FRAMEBUFFER, null);
export class Mesh {
    limestone = false;
    buffer = gl.createBuffer();
    count = 0;
    // Measure immutable assets once. Procedural streams which replace their
    // geometry can always draw, without a per-frame walk over the new vertices.
    radius = Infinity;
    bottom = -Infinity;
    measured = false;
    measure(data) {
        if (this.measured) {
            this.radius = Infinity;
            this.bottom = -Infinity;
            return;
        }
        this.measured = true;
        let squared = 0, low = Infinity;
        for (let i = 0; i < data.length; i += 9) {
            const x = data[i], y = data[i + 1], z = data[i + 2];
            squared = Math.max(squared, x * x + y * y + z * z);
            low = Math.min(low, y);
        }
        this.radius = Math.sqrt(squared) + 0.04;
        this.bottom = low;
    }
    elements;
    base;
    indexType = gl.UNSIGNED_SHORT;
    indexed(vertices, indices, tags) {
        this.measure(vertices);
        this.indexType =
            indices instanceof Uint16Array ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT;
        if (tags) {
            if (tags.length !== vertices.length / 9)
                throw Error("Mismatched surface tags");
            const bottom = foundations(vertices, indices);
            const buffer = gl.createBuffer();
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, bottom, gl.STATIC_DRAW);
            this.base = { buffer, count: bottom.length };
            this.finishBuffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, this.finishBuffer);
            gl.bufferData(gl.ARRAY_BUFFER, tags, gl.STATIC_DRAW);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
        gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
        this.elements = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.elements);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
        this.count = indices.length;
    }
    finishBuffer;
    upload(data) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
        const vertices = new Float32Array(data);
        this.measure(vertices);
        gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW);
        this.count = data.length / 9;
    }
    bind() {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
        for (let i = 0; i < 3; i++) {
            gl.enableVertexAttribArray(i);
            gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12);
        }
    }
    draw(contact = false) {
        const base = contact ? this.base : undefined;
        if (base?.count === 0)
            return;
        this.bind();
        if (this.finishBuffer && !base) {
            gl.bindBuffer(gl.ARRAY_BUFFER, this.finishBuffer);
            gl.enableVertexAttribArray(6);
            gl.vertexAttribPointer(6, 1, gl.UNSIGNED_BYTE, false, 1, 0);
        }
        if (this.elements) {
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, base?.buffer ?? this.elements);
            gl.drawElements(gl.TRIANGLES, base?.count ?? this.count, this.indexType, 0);
        }
        else
            gl.drawArrays(gl.TRIANGLES, 0, this.count);
        if (this.finishBuffer && !base)
            gl.disableVertexAttribArray(6);
    }
}
const mainView = new Volume(), riverView = new Volume(), floorView = "contacts", lightView = new Volume();
export class PlantMesh extends Mesh {
    ground;
    spray;
    roots;
    bounds;
    packed;
    batches = new Map();
    trees;
    last = -1;
    reveal(frame, time) {
        const elapsed = time - this.last;
        this.last = time;
        const trees = this.trees;
        if (trees && revealPlots(this.roots, trees.visibility, frame, elapsed))
            trees.dirty = true;
    }
    constructor(vertices, roots, ground, spray) {
        super();
        this.ground = ground;
        this.spray = spray;
        this.upload(vertices);
        this.roots = new Float32Array(roots);
        this.bounds = plantBounds(vertices, this.roots, ground);
        this.packed = new Float32Array(roots.length);
        if (!ground) {
            this.trees = {
                visibility: new Uint8Array(roots.length / 8).fill(255),
                packed: new Uint8Array(roots.length / 8),
                buffer: gl.createBuffer(),
                dirty: true,
            };
        }
    }
    drawIn(view) {
        let batch = this.batches.get(view);
        if (!batch) {
            batch = {
                selection: new PlantSelection(this.roots.length / 8),
                buffer: gl.createBuffer(),
            };
            this.batches.set(view, batch);
        }
        const { selection, buffer } = batch;
        const moved = selection.update(view, this.bounds);
        const { ids, count } = selection;
        if (!count)
            return;
        this.bind();
        gl.uniform1i(loc("floraKind"), this.ground ? 1 : 2);
        gl.uniform2i(loc("sprigs"), this.spray?.start ?? 0, this.spray?.kind ?? 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        if (moved) {
            for (let i = 0; i < count; i++) {
                const from = ids[i] * 8;
                for (let j = 0; j < 8; j++)
                    this.packed[i * 8 + j] = this.roots[from + j];
            }
            gl.bufferData(gl.ARRAY_BUFFER, this.packed, gl.DYNAMIC_DRAW, 0, count * 8);
        }
        for (let i = 3; i <= 4; i++) {
            gl.enableVertexAttribArray(i);
            gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 3) * 16);
            gl.vertexAttribDivisor(i, 1);
        }
        // Only the main camera fades obstructing leaves. Shadow casters and
        // reflection silhouettes stay solid regardless of inspection distance.
        const trees = view === mainView ? this.trees : undefined;
        if (trees) {
            gl.bindBuffer(gl.ARRAY_BUFFER, trees.buffer);
            if (moved || trees.dirty) {
                for (let i = 0; i < count; i++)
                    trees.packed[i] = trees.visibility[ids[i]];
                gl.bufferData(gl.ARRAY_BUFFER, trees.packed, gl.DYNAMIC_DRAW, 0, count);
                trees.dirty = false;
            }
            gl.enableVertexAttribArray(5);
            gl.vertexAttribPointer(5, 1, gl.UNSIGNED_BYTE, true, 1, 0);
            gl.vertexAttribDivisor(5, 1);
        }
        gl.drawArraysInstanced(gl.TRIANGLES, 0, this.count, count);
        if (trees) {
            gl.vertexAttribDivisor(5, 0);
            gl.disableVertexAttribArray(5);
        }
        for (let i = 3; i <= 4; i++) {
            gl.vertexAttribDivisor(i, 0);
            gl.disableVertexAttribArray(i);
        }
        gl.uniform1i(loc("floraKind"), 0);
    }
}
const smoke = new Mesh(), dust = new Mesh();
const grains = [];
const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, -1],
    [1, 1],
    [-1, 1],
];
// At most 96 billboards share a single additional draw, and only during
// a march, impact or winter breath. No particle state in the save file.
export function dustPuff(x, y, z, radius, age, density, seed, vapor = false) {
    if (still.matches || age <= 0 || age >= 1 || grains.length >= 96 * 54)
        return;
    for (const [u, v] of corners)
        grains.push(x, y, z, u, v, radius, age, vapor ? -density : density, seed);
}
let lastHearths, lastRevisionFire = -1, lastMillHP = 4, lastPopulation = -1;
let chimneyKey = "", lastEmbers = -1;
export function millEmber(site, i) {
    const a = 0.61 + (i * Math.PI) / 2;
    return { x: site.x + 1.76 * Math.sin(a), z: site.z + 1.76 * Math.cos(a) };
}
function drawSmoke(s, hidden) {
    const hp = s.siege?.millHP ?? 4;
    const key = hidden?.size ? [...hidden].join(",") : "";
    const embers = emberKey(s);
    if (lastEmbers !== embers ||
        chimneyKey !== key ||
        lastHearths !== s ||
        lastRevisionFire !== s.revision ||
        lastMillHP !== hp ||
        lastPopulation !== s.workers.length) {
        lastHearths = s;
        lastRevisionFire = s.revision;
        lastPopulation = s.workers.length;
        chimneyKey = key;
        lastEmbers = embers;
        lastMillHP = hp;
        const sources = hearths(s, hidden);
        if (!hidden?.has(s.sites[0].id))
            for (let i = 0; i < 4 - hp; i++)
                sources.push({
                    ...millEmber(s.sites[0], i),
                    y: 4.13,
                    density: 1.42,
                    phase: 0.22 * i,
                });
        smoke.upload(smokeVertices(sources));
    }
    if (!smoke.count && !grains.length)
        return;
    gl.uniform1i(loc("mode"), 6);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    if (smoke.count)
        smoke.draw();
    if (grains.length) {
        gl.uniform1i(loc("mode"), 9);
        dust.upload(grains);
        dust.draw();
        grains.length = 0;
    }
    gl.disable(gl.BLEND);
    gl.depthMask(true);
}
// Depth-tested light scattering shares the game's real light positions.
const wickArray = gl.createVertexArray();
const wickBuffer = gl.createBuffer();
gl.bindVertexArray(wickArray);
gl.bindBuffer(gl.ARRAY_BUFFER, wickBuffer);
gl.enableVertexAttribArray(3);
gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 16, 0);
gl.vertexAttribDivisor(3, 1);
gl.bindVertexArray(null);
let wicks = new Float32Array(0);
let wickCount = 0;
function placeWicks(state, hidden) {
    const lights = lamps(state);
    if (wicks.length < lights.length * 4)
        wicks = new Float32Array(lights.length * 4);
    const pitch = cameraPitch();
    let n = 0;
    for (const light of lights) {
        if (light.site && hidden?.has(light.site))
            continue;
        const fade = light.post
            ? lanternFade(light, cam, pitch, innerWidth / innerHeight)
            : 0;
        if (fade >= 1)
            continue;
        wicks[n++] = light.x;
        wicks[n++] = light.y;
        wicks[n++] = light.z;
        wicks[n++] = Math.min(1.45, light.radius * 0.48) * (1 - fade);
    }
    wickCount = n / 4;
    if (!n)
        return;
    gl.bindBuffer(gl.ARRAY_BUFFER, wickBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, wicks, gl.STREAM_DRAW, 0, n);
}
function drawWicks() {
    if (!wickCount)
        return;
    gl.uniform1i(loc("mode"), 10);
    gl.bindVertexArray(wickArray);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
    gl.depthMask(false);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, wickCount);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
}
const sky = new Mesh();
sky.upload([
    -1, -1, 0, 0, 0, 0, 0, 0, 0, 3, -1, 0, 0, 0, 0, 0, 0, 0, -1, 3, 0, 0, 0, 0, 0,
    0, 0,
]);
// Keep the approach to the bridge in view beside the mill sails.
export const cam = { x: 0, z: 0, yaw: 0.084, pitch: 0.29, dist: 23.5 };
function focusLevel() {
    return orbitLevel(cam.x, cam.z, cam.dist);
}
export function cameraPitch(focus = focusLevel()) {
    return orbitPitch(cam.x, cam.z, cam.yaw, cam.pitch, cam.dist, focus);
}
// Pitch the lens independently of its orbit during inspection. Projection,
// picking and the river reflection all share this basis.
let tilt = 0;
export function frameSection(y) {
    tilt = Math.atan((innerHeight * 0.5 - y) / (1.05 * innerHeight));
}
// A boat sits below the terrain focus used by the free camera. Aim the
// lens at its deck without moving the orbit, picking or reflection origin.
export function frameLevel(y, level) {
    frameSection(y);
    const height = focusLevel();
    const pitch = cameraPitch(height);
    const drop = height - level;
    tilt += Math.atan2(drop * Math.cos(pitch), cam.dist + drop * Math.sin(pitch));
}
function basis(focus = focusLevel(), pitch = cameraPitch(focus)) {
    const { x, z, yaw, dist } = cam, c = Math.cos(yaw), s = Math.sin(yaw), h = Math.cos(pitch);
    const F = [-s * h, -Math.sin(pitch), -c * h], R = [c, 0, -s], U = cross(R, F), eye = sub([x, focus, z], F.map((v) => v * dist));
    if (tilt) {
        const f = F.map((n, i) => n * Math.cos(tilt) - U[i] * Math.sin(tilt));
        return { R, U: cross(R, f), F: f, eye };
    }
    return { R, U, F, eye };
}
// Project plot centers with the same ground plane and field of view as pick().
export function groundProjector() {
    const { R, U, F, eye } = basis();
    return (x, z, y = 0) => {
        const dot = (v) => (x - eye[0]) * v[0] + (y - eye[1]) * v[1] + (z - eye[2]) * v[2];
        const scale = (1.05 * innerHeight) / dot(F);
        return {
            x: innerWidth / 2 + scale * dot(R),
            y: innerHeight / 2 - scale * dot(U),
            scale,
        };
    };
}
const nearDistance = () => Math.min(6, cam.dist * 0.22);
// Sweep across the lower part of the near plane. The extra handspan
// lets a wall fade before the cut face reaches the side of the frame.
export function followLens() {
    const { eye, F, R, U } = basis();
    const distance = nearDistance() + 0.26;
    const half = (distance * innerWidth) / (2.1 * innerHeight);
    const left = eye.map((v, i) => v + distance * (F[i] - 0.18 * U[i]) - half * R[i]);
    return { eye, section: { eye: left, d: R.map((v) => 2 * v * half) } };
}
export function pointerRay(x, y) {
    const { R, U, F, eye } = basis();
    const d = F.map((v, i) => v +
        (R[i] * (2 * x - innerWidth) + U[i] * (innerHeight - 2 * y)) /
            innerHeight /
            2.1);
    return { eye, d };
}
export function pick(x, y, level = 0) {
    const { eye, d } = pointerRay(x, y);
    // Elevated roof details may sit above the horizon during a close orbit.
    const distance = (level - eye[1]) / d[1];
    const at = (i) => distance >= 0 && Number.isFinite(distance) ? eye[i] + distance * d[i] : 999;
    return { x: at(0), z: at(2) };
}
export const instances = [];
// Only pose() writes these uniforms. Consecutive pieces of a building
// often differ just in placement. Keep the actual scalar values, not
// references to the reusable instance records.
const lastPose = {
    subject: -1,
    preview: undefined,
    growth: NaN,
    reaped: NaN,
    hinge: NaN,
    bend: NaN,
    swing: NaN,
    pivot: NaN,
    lift: NaN,
    x: NaN,
    z: NaN,
    angle: NaN,
    limit: NaN,
};
function pose(x = 0, z = 0, angle = 0, limit = 500, swing = 0, pivot = 0, lift = 0, growth = 2, reaped = -1, preview = false, hinge = 0, bend = 0, focus = false, actor = false, coat) {
    const old = lastPose, subject = focus ? 1 : actor ? 2 : 0;
    if (subject !== old.subject) {
        gl.uniform1i(loc("subject"), subject);
        old.subject = subject;
    }
    if (preview !== old.preview) {
        gl.uniform1i(loc("preview"), Number(!!preview));
        gl.uniform1i(loc("gatePreview"), Number(preview === "gate"));
        old.preview = preview;
    }
    if (growth !== old.growth || reaped !== old.reaped) {
        gl.uniform2f(loc("growth"), growth, reaped);
        old.growth = growth;
        old.reaped = reaped;
    }
    if (coat) {
        gl.uniform3f(loc("hinge"), coat[0], coat[1], -coat[2]);
        gl.uniform3f(loc("expression"), coat[3], coat[4], coat[5]);
        old.hinge = NaN;
    }
    else if (hinge !== old.hinge || bend !== old.bend) {
        gl.uniform3f(loc("hinge"), Math.cos(bend), Math.sin(bend), hinge);
        old.hinge = hinge;
        old.bend = bend;
    }
    if (swing !== old.swing || pivot !== old.pivot || lift !== old.lift) {
        gl.uniform4f(loc("joint"), Math.cos(swing), Math.sin(swing), pivot, lift);
        old.swing = swing;
        old.pivot = pivot;
        old.lift = lift;
    }
    if (x !== old.x || z !== old.z || angle !== old.angle) {
        gl.uniform4f(loc("placement"), x, z, Math.cos(angle), Math.sin(angle));
        old.x = x;
        old.z = z;
        old.angle = angle;
    }
    if (limit !== old.limit) {
        gl.uniform1f(loc("cutoff"), limit);
        old.limit = limit;
    }
}
// Rotation around a displaced pivot can move the centre by at most
// twice the pivot distance. Include both joints and the head/coat in that
// envelope. Crops and growing trees deform separately in the vertex shader.
function visible(m, view) {
    if (m.growth !== undefined || m.mesh.radius === Infinity)
        return true;
    const lift = m.lift ?? 0;
    let radius = m.mesh.radius;
    if (m.swing || m.coat)
        radius += 2 * Math.abs(m.pivot ?? 0);
    if (m.hinge)
        radius += 2 * Math.abs(m.hinge) + 0.2;
    if (m.coat)
        radius += 2.32;
    if (view === floorView)
        return (m.swing || m.coat || m.hinge || m.mesh.bottom + lift <= 1.2) &&
            Math.abs(m.x) <= 24 + radius && Math.abs(m.z - 6) <= 18 + radius;
    return view.intersects(m.x, lift, m.z, radius);
}
function drawAll(meshes, view) {
    const contact = view === floorView;
    pose();
    for (const m of meshes) {
        if (view && view !== floorView && m instanceof PlantMesh)
            m.drawIn(view);
        else
            m.draw();
    }
    for (const m of instances) {
        if (view && ((view !== mainView && m.preview) || !visible(m, view)))
            continue;
        pose(m.x, m.z, m.angle, m.limit, m.swing, m.pivot, m.lift, m.growth, m.reaped, m.preview, m.hinge, m.bend, m.focus, m.actor, m.coat);
        if (m.dissolve)
            gl.uniform1f(loc("dissolve"), m.dissolve);
        if (m.cold)
            gl.uniform1i(loc("cold"), 1);
        if (m.galleryY)
            gl.uniform1f(loc("galleryY"), m.galleryY);
        if (m.mesh.limestone)
            gl.uniform1i(loc("limestone"), 1);
        m.mesh.draw(contact &&
            !m.swing &&
            !m.lift &&
            !m.hinge &&
            !m.coat &&
            m.growth === undefined);
        if (m.mesh.limestone)
            gl.uniform1i(loc("limestone"), 0);
        if (m.galleryY)
            gl.uniform1f(loc("galleryY"), 0);
        if (m.dissolve)
            gl.uniform1f(loc("dissolve"), 0);
        if (m.cold)
            gl.uniform1i(loc("cold"), 0);
    }
    pose();
}
const roadMap = gl.createTexture();
gl.activeTexture(gl.TEXTURE5);
gl.bindTexture(gl.TEXTURE_2D, roadMap);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, roadWidth, roadHeight * 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, roadAtlas());
for (const param of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, param, gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
gl.uniform1i(loc("oldRoad"), 5);
gl.activeTexture(gl.TEXTURE0);
const grooves = gl.createTexture(), ruts = new RutMap();
gl.activeTexture(gl.TEXTURE6);
gl.bindTexture(gl.TEXTURE_2D, grooves);
gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, ruts.width, ruts.height);
for (const param of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, param, gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
gl.uniform1i(loc("grooves"), 6);
function uploadRuts(state) {
    const dirty = ruts.sync(state.ruts);
    if (!dirty)
        return;
    const { x, y, width, height } = dirty;
    gl.activeTexture(gl.TEXTURE6);
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, ruts.width);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, width, height, gl.RED, gl.UNSIGNED_BYTE, ruts.pixels, y * ruts.width + x);
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
}
// One border texel on each side keeps the paths from bleeding onto the hills.
const pathMap = gl.createTexture(), pixels = new Uint8Array(56 * 96 * 4);
gl.activeTexture(gl.TEXTURE1);
gl.bindTexture(gl.TEXTURE_2D, pathMap);
gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 56, 96);
for (const param of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, param, gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
gl.uniform1i(loc("paths"), 1);
gl.activeTexture(gl.TEXTURE0);
let lastState, lastVersion = -1, lastRevision = -1, lastSites = -1, lastStaked = -1;
let lastPreview, lanes = [];
function uploadPaths(state, preview) {
    const staked = state.sites.reduce((n, h) => n + Number(!h.work), 0);
    if (state === lastState &&
        preview === lastPreview &&
        staked === lastStaked &&
        state.trackVersion === lastVersion &&
        lastRevision === state.revision &&
        state.sites.length === lastSites)
        return;
    if (state !== lastState ||
        lastRevision !== state.revision ||
        state.sites.length !== lastSites ||
        preview !== lastPreview)
        lanes = preview ?? survey(state);
    lastPreview = preview;
    lastStaked = staked;
    uploadRuts(state);
    pixels.fill(0);
    for (let z = state.clearings ? -70 : state.crossings ? -58 : -10; z <= 22; z++)
        for (let x = -22; x <= 28; x++) {
            const i = ((z + 71) * 56 + x + 23) * 4;
            const n = state.tracks[x + 64 * z] ?? 0;
            // A paved metre has saturated wear. Its low four bits describe
            // the four exposed edges, sampled without interpolation below.
            pixels[i] =
                n === paved
                    ? 255 - kerbs(state, x + 64 * z)
                    : n
                        ? Math.min(255, 62 + Math.sqrt(n) * 56)
                        : 0;
            pixels[i + 1] = n === paved ? 255 : 0;
        }
    // Join adjacent farms and doorsteps without giving decorative dirt
    // tracks any routing cost or overwriting purchased street edges.
    function stamp(x, z, wear) {
        const idx = ((z + 71) * 56 + x + 23) * 4;
        pixels[idx] = Math.max(pixels[idx], wear);
    }
    for (const { x, z, uses } of lanes)
        stamp(x, z, (preview ? 168 : 132) + Math.min(66, (uses - 1) * 22));
    // Stamp foundations and fence lines, including a half-strength verge.
    for (const h of state.sites) {
        fieldPaths(state, h, stamp);
        const court = square(state, h)?.cost === 0;
        for (let j = -3; j <= 3; j++)
            for (let i = -3; i <= 3; i++) {
                const x = h.x + i, z = h.z + j;
                if (x < -22 || x > 28 || z < -70 || z > 22)
                    continue;
                const radius = edge(h)
                    ? Math.abs(h.vertical ? i : j)
                    : Math.max(Math.abs(i), Math.abs(j));
                const border = edge(h) ? 1 : 2;
                const idx = ((z + 71) * 56 + x + 23) * 4 + 2;
                if (court && radius <= 2)
                    pixels[idx + 1] = 255;
                if (radius <= border)
                    pixels[idx] = Math.max(pixels[idx], clearance(h, radius));
            }
    }
    // Encode the medallion at the plot centre. The remaining texels
    // retain their ordinary road weights, including paths through the plaza.
    for (const p of activePlazas(state))
        pixels[((p.z + 71) * 56 + p.x + 23) * 4 + 3] = 96;
    lastSites = state.sites.length;
    lastRevision = state.revision;
    gl.activeTexture(gl.TEXTURE1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 56, 96, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.activeTexture(gl.TEXTURE0);
    lastState = state;
    lastVersion = state.trackVersion;
}
// Rasterize small pools only after a topology change. RG stores light energy
// and the height of the dominant lamp. One lookup covers the whole valley.
const size = 320, height = 416, lightMap = gl.createTexture(), radiance = new Uint8Array(size * height * 2);
gl.activeTexture(gl.TEXTURE2);
gl.bindTexture(gl.TEXTURE_2D, lightMap);
gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG8, size, height);
for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
gl.uniform1i(loc("lights"), 2);
gl.activeTexture(gl.TEXTURE0);
let sources;
const mobile = new Uint8Array(radiance.length);
let lastLightTick = -1, lastLightMask = "";
function updateLights(state, moving, people, hidden) {
    const mask = hidden?.size ? [...hidden].join(",") : "";
    const list = lamps(state);
    const tick = moving ? state.tick : -1;
    if (list === sources && lastLightTick === tick && lastLightMask === mask)
        return;
    lastLightTick = tick;
    if (list !== sources || lastLightMask !== mask) {
        lastLightMask = mask;
        sources = list;
        radiance.fill(0);
        for (const { x, y, z, radius, site } of list) {
            if (site && hidden?.has(site))
                continue;
            const u = (x + 40) * 4 - 0.5, v = (z + 78) * 4 - 0.5, r = radius * 4;
            for (let a = Math.floor(u - r); a <= u + r; a++)
                for (let b = Math.floor(v - r); b <= v + r; b++) {
                    if (a < 0 || a >= size || b < 0 || b >= height)
                        continue;
                    const i = (b * size + a) * 2;
                    const f = Math.max(0, 1 - ((a - u) ** 2 + (b - v) ** 2) / (r * r));
                    const strength = Math.round(f * f * 209);
                    if (strength > radiance[i])
                        radiance[i + 1] = Math.round(y * 50);
                    radiance[i] = Math.min(255, radiance[i] + strength);
                }
        }
    }
    // Merge by maximum, so several carriers sharing a path cannot overexpose it.
    if (moving) {
        mobile.set(radiance);
        for (const [index, w] of people.entries()) {
            if (state.workers[index]?.phase === "At home")
                continue;
            const u = (w.x + 40) * 4 - 0.5, v = (w.z + 78) * 4 - 0.5;
            for (let a = Math.floor(u - 6); a <= u + 6; a++)
                for (let b = Math.floor(v - 6); b <= v + 6; b++) {
                    if (a < 0 || a >= size || b < 0 || b >= height)
                        continue;
                    const i = (b * size + a) * 2;
                    const falloff = Math.max(0, 1 - ((a - u) ** 2 + (b - v) ** 2) / 36);
                    const strength = 105 * falloff * falloff;
                    if (mobile[i] >= strength)
                        continue;
                    mobile[i] = strength;
                    mobile[i + 1] = Math.round((footHeight(w.x, w.z) + 0.72) * 50);
                }
        }
    }
    gl.activeTexture(gl.TEXTURE2);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, size, height, gl.RG, gl.UNSIGNED_BYTE, moving ? mobile : radiance);
    gl.activeTexture(gl.TEXTURE0);
}
// Render the build palette once with the same meshes used in the valley.
// The transparent canvas is copied before the first world frame.
export function portrait(dist, level, yaw = -0.48, pitch = 0.47) {
    const previous = { ...cam };
    gl.uniform3f(loc("L"), -0.68, 0.64, 0.36);
    Object.assign(cam, { x: 0, z: 0, yaw, pitch, dist });
    canvas.width = 176;
    canvas.height = 136;
    const view = basis(1.85, pitch);
    view.eye[1] += level - 1.85;
    for (const [k, v] of Object.entries(view))
        gl.uniform3fv(loc(k), v);
    gl.uniform1f(loc("aspect"), canvas.width / canvas.height);
    gl.uniform1f(loc("nearPlane"), 0.2);
    gl.uniform1f(loc("t"), 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1i(loc("mode"), 4);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    drawAll([]);
    Object.assign(cam, previous);
    instances.length = 0;
    return canvas.toDataURL();
}
const rainArray = gl.createVertexArray();
const still = matchMedia("(prefers-reduced-motion: reduce)");
let front = 0;
// Time comes from the scene's fixed clock so cloud shadows resume at the
// same place on load, including while planning. The trailing edge alone
// gets the warm late-afternoon backlight.
export function setStorm(intensity, timeSeconds) {
    front = Math.max(0, Math.min(1, intensity));
    const clearing = Math.max(0, Math.min(1, (timeSeconds - 176) / 14));
    gl.uniform3f(loc("storm"), front, still.matches ? 140 : timeSeconds, clearing * 4 * front * (1 - front));
}
export function render(time, meshes, state, guide, look = 0, people = [], watch, draft = [], hidden, freeOrbit = false, preview, shower) {
    const boat = state.siege?.tide?.launched || state.frost
        ? instances.find((m) => m.wakeSpeed !== undefined)
        : undefined;
    gl.uniform4f(loc("ferry"), boat?.x ?? 0, boat?.z ?? 0, boat?.angle ?? 0, boat?.wakeSpeed ?? 0);
    const pond = state.siege?.tide?.depth;
    const flooded = pond && pond.some((n) => n > 0);
    gl.uniform1i(loc("overflowBank"), flooded ? 1 : 0);
    if (flooded)
        gl.uniform1fv(loc("depths[0]"), pond);
    const [cover, flakesOn] = snowfall(state);
    gl.uniform2f(loc("winter"), cover, flakesOn);
    const rain = flakesOn ? 0 : shower?.rain ?? 0;
    gl.uniform2f(loc("shower"), rain, shower?.wet ?? 0);
    if (watch)
        gl.uniform4f(loc("watching"), watch.x, (watch.y ?? footHeight(watch.x, watch.z)) + 0.92, watch.z, watch.pair ? 2 : 1);
    else
        gl.uniform4f(loc("watching"), 0, 0, 0, 0);
    const { day, dusk, night, dir } = daylight(state.tick, look);
    gl.uniform3fv(loc("L"), dir);
    // Move the shadow map to the crossing for close views. Snap its origin
    // in light space to keep individual roof tiles stable during a pan.
    const sun = dir;
    const side = unit(cross(sun, [0, 1, 0]));
    const toward = Math.max(0, Math.min(1, (-cam.z - 10) / 17));
    const east = Math.max(0, Math.min(1, (cam.x - 1) / 16), Math.min(1, (-cam.z - 30) / 12));
    const offset = [
        -14 * toward * (1 - east) + cam.x * east,
        0,
        -23 * toward * (1 - east) + cam.z * east,
    ];
    const snapLight = (axis) => Math.round((axis[0] * offset[0] + axis[2] * offset[2]) * 32) / 32;
    const up = cross(side, sun);
    const centre = [snapLight(side), snapLight(up), -snapLight(sun)];
    gl.uniform3fv(loc("shadowOrigin"), centre);
    lightView.light(side, up, sun, centre);
    gl.uniform3f(loc("weather"), day, dusk, night);
    const lit = cover > 0 || day < 1 || dusk > 0 || front > 0.30;
    updateLights(state, lit, people, hidden);
    if (lit)
        placeWicks(state, hidden);
    else
        wickCount = 0;
    uploadPaths(state, preview);
    const scale = Math.min(devicePixelRatio, 1.5, Math.sqrt(2500000 / (innerWidth * innerHeight)));
    const w = Math.round(innerWidth * scale), h = Math.round(innerHeight * scale);
    if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
    }
    const view = basis();
    gl.uniform2f(loc("frameSize"), w, h);
    gl.uniform1f(loc("aspect"), w / h);
    const near = nearDistance();
    mainView.perspective(view, w / h, near);
    const rays = plotRays(view, w / h, near, state.sites, draft);
    for (const mesh of meshes)
        if (mesh instanceof PlantMesh)
            mesh.reveal(rays, time);
    gl.uniform1f(loc("nearPlane"), near);
    gl.uniform1f(loc("t"), time);
    drawContacts();
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.viewport(0, 0, 2048, 2048);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.uniform1i(loc("mode"), 1);
    drawAll(meshes, lightView);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    const bounds = riverWindow(view, w / h, near);
    if (bounds) {
        const [left, bottom, right, top] = bounds;
        gl.bindFramebuffer(gl.FRAMEBUFFER, riverFB);
        const x = Math.floor(rw * left), y = Math.floor(rh * bottom);
        gl.enable(gl.SCISSOR_TEST);
        const xEnd = Math.ceil(rw * right), yEnd = Math.ceil(rh * top);
        gl.scissor(x, y, xEnd - x, yEnd - y);
        gl.viewport(0, 0, rw, rh);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        const mirror = (v, height = 0) => [v[0], height - v[1], v[2]];
        const reflected = {
            eye: mirror(view.eye, 2 * waterLevel),
            R: mirror(view.R),
            U: mirror(view.U),
            F: mirror(view.F),
        };
        riverView.perspective(reflected, w / h, near, x / rw, y / rh, xEnd / rw, yEnd / rh);
        for (const [k, v] of Object.entries(reflected))
            gl.uniform3fv(loc(k), v);
        gl.uniform1i(loc("mode"), 2);
        sky.draw();
        gl.uniform1i(loc("mode"), 5);
        drawAll(meshes, riverView);
        drawWicks();
        gl.disable(gl.SCISSOR_TEST);
    }
    for (const [k, v] of Object.entries(view))
        gl.uniform3fv(loc(k), v);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, riverColor);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.uniform1i(loc("mode"), 2);
    sky.draw();
    gl.uniform1i(loc("mode"), 0);
    drawAll(meshes, mainView);
    drawWicks();
    drawSmoke(state, hidden);
    if ((rain > 0 || flakesOn > 0) && !still.matches) {
        gl.uniform1i(loc("mode"), 8);
        gl.bindVertexArray(rainArray);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
        gl.depthMask(false);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, flakesOn ? Math.floor(2600 + 10400 * flakesOn) : 19440);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        gl.bindVertexArray(null);
    }
    // A selected wall's crossing plan stays legible beneath roofs and arches.
    if (guide.count && (!hidden || freeOrbit)) {
        gl.disable(gl.DEPTH_TEST);
        gl.uniform1i(loc("mode"), 3);
        guide.draw();
        gl.enable(gl.DEPTH_TEST);
    }
}

// A single low bank casts moving light over the village. Project both the
// sun's ray from a surface and the view ray from the eye onto the same
// layer so the cloud breaks stay put when the player circles the mill.
// storm = front strength, wind clock, clearing sunlight.
export const cloudBank = `
vec2 cloudUV(vec3 p,vec3 ray){
  vec2 plane=p.xz+ray.xz*max(0.,58.-p.y)/max(.12,ray.y);
  vec2 drift=plane-vec2(1.34,.49)*storm.y;
  return mat2(.939,-.343,.343,.939)*drift*vec2(.046,.024);
}
float bankDepth(vec2 p){
  return noise(p)*.71+noise(mat2(1.91,1.34,-1.34,1.91)*p+storm.y*.009)*.29;
}
vec3 stormSky(vec3 sky,vec3 ray,float day,float glow,float solar){
  vec2 uv=cloudUV(eye,ray);
  float cover=bankDepth(uv);
  // Fine curls on the lower surface, softened into mist at the horizon.
  float detail=noise(uv*5.28)+.48*noise(uv*12.56);
  float edge=cover+.135*(detail-.74);
  float density=smoothstep(.16,.85,edge);
  float base=smoothstep(-.016,.21,ray.y);
  vec3 lid=mix(vec3(.64,.76,.81),vec3(.115,.153,.261),density);
  lid+=.069*(detail-.73);
  vec3 rim=mix(vec3(.66,.785,.81),vec3(1.,.692,.41),storm.z);
  vec3 cloud=mix(rim,lid,base)*(.37+.63*day);
  float fringe=1.-smoothstep(.015,.19,abs(edge-.44));
  cloud+=vec3(1.,.62,.29)*storm.z*(.14+glow)*(.36+.74*fringe);
  float clear=1.-smoothstep(.17,.50,edge);
  cloud+=vec3(1.,.91,.74)*day*clear*(glow*.28+pow(solar,420.));
  return mix(sky,cloud,storm.x);
}
`;

// A rolling gust pushes every layer of a tree together. The existing height
// term keeps the roots fixed and makes only the upper branches bow deeply.
export const gust = `
float stormWind(vec2 p,float breeze){
  if(storm.x==0.)return breeze;
  float face=sin(dot(p,vec2(.21,.078))-storm.y*1.24);
  return breeze+storm.x*(.86+1.77*smoothstep(-.25,.99,face)+.32*breeze);
}
`;

// Preserve the lamp and shirt colours against a blue-green landscape.
// Gaps in the clouds light the moving figures and roofs before the field.
export const cloudLight = `
 float shade=0.,sunbreak=0.;
 if(storm.x>0. && mode!=4){
   float cover=bankDepth(cloudUV(P,L));
   float thick=smoothstep(.27,.71,cover+.12*storm.x);
   shade=storm.x*(.51+.49*thick);
   sunbreak=storm.z*day*(1.-smoothstep(.30,.61,cover));
   vec3 fill=mix(vec3(.213,.289,.444),vec3(.354,.457,.647),day);
   ambient=mix(ambient,fill,shade);
   if(subject!=0)ambient+=storm.x*vec3(.155,.135,.107);
   direct*=1.-.8*shade;
   direct+=vec3(.98,.46,.117)*sunbreak;
   sheen*=1.-.51*shade;
 }
 float lampsOn=max(clamp(1.-day+dusk*.44,0.,1.),.87*smoothstep(.30,.96,storm.x));
`;

export const squallRiver = `
 if(storm.x>0.){
   // Ruffled patches catch a sliver of the brighter sky between gusts.
   float chop=smoothstep(.58,.96,.48*ripples+.52*crossWave);
   col=mix(col,col*vec3(.53,.70,.84)+vec3(.014,.026,.056),shade);
   col+=chop*storm.x*vec3(.14,.176,.22);
   col+=sunbreak*sh*vec3(1.,.684,.322)*(.1+chop*.74);
 }
`;

export const rainMist = `
 if(storm.x>0.&&mode!=4){
   // Reduce visual range on the hills behind the village, with only a
   // thin veil in the playable meadow and in top-down tactical views.
   float reach=length(P-eye)-overhead;
   float slope=smoothstep(11.,78.,reach);
   fog=mix(fog,1.,.57*storm.x*slope);
   haze=mix(haze,vec3(.49,.623,.73)*(.38+.62*day),storm.x);
   haze+=sunbreak*vec3(.55,.236,.075)*(.33+.67*glow);
 }
`;

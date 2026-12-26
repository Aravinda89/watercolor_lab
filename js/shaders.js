// All GPU programs. One texel is one cell of the paper; row 0 is the TOP of the sheet, so y points down everywhere.
//
// Textures
//   W   x water film on the paper, y damp inside the paper (0..1), z how far inside a wet area (blurred), w share of settled paint that has not dried yet
//   F0 F1  paint floating in the film, eight paints in two textures
//   D0 D1  paint settled on the paper
//   P   x height of the paper surface (0 hollow, 1 peak), y slow variation in how easily water runs
//   Q   water leaving each cell this step: left, right, up, down
// uIn is the part of the sheet that is not under masking tape (x0, y0, x1, y1): nothing gets out of it, and the brush does not mark outside it.

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;

export const VERT = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;

const NOISE = `
uint hash(uvec2 v){ v=v*1664525u+1013904223u; v.x+=v.y*1664525u; v.y+=v.x*1664525u; v^=v>>16u; v.x+=v.y*1664525u; v.y+=v.x*1664525u; v^=v>>16u; return v.x; }
float rnd(ivec2 c){ return float(hash(uvec2(c+20000)))/4294967295.; }
float vnoise(vec2 x){ ivec2 i=ivec2(floor(x)); vec2 f=fract(x); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(rnd(i),rnd(i+ivec2(1,0)),f.x),mix(rnd(i+ivec2(0,1)),rnd(i+ivec2(1,1)),f.x),f.y); }
float fbm(vec2 x,int n){ float a=.5,s=0.,t=0.; for(int i=0;i<n;i++){ s+=a*vnoise(x); t+=a; a*=.5; x=mat2(1.6,1.2,-1.2,1.6)*x+17.3; } return s/t; }
`;

export const PAPER_FS = `${HEAD}${NOISE}
uniform float uSize,uSeed; out vec4 o;
void main(){
  vec2 x=gl_FragCoord.xy+uSeed*311.7;
  vec2 warp=vec2(vnoise(x/9.),vnoise(x/9.+40.))*4.;
  float bumps=fbm((x+warp)/uSize,3);
  float felt=fbm((x+warp*.5)/(uSize*2.3)+90.,2);
  float p=smoothstep(.22,.78,bumps*.75+felt*.25);
  float fine=rnd(ivec2(x));
  float run=fbm(x/14.+200.,4);
  o=vec4(clamp(p*.94+fine*.06,0.,1.),smoothstep(.25,.75,run),0.,1.);
}`;

export const FLUX_FS = `${HEAD}
uniform sampler2D W,P; uniform float uRough,uFlow; uniform vec2 uTilt; uniform ivec4 uIn; out vec4 o;
float h,H,run;
float go(ivec2 c,vec2 dir){
  ivec2 n=c+ivec2(dir); if(n.x<uIn.x||n.y<uIn.y||n.x>=uIn.z||n.y>=uIn.w) return 0.;
  vec4 w=texelFetch(W,n,0); vec2 p=texelFetch(P,n,0).xy;
  float down=dot(uTilt,dir);
  float wet=smoothstep(0.,.03,w.x), damp=smoothstep(.3,.8,w.y);
  float drive=H-(w.x+uRough*p.x)+down-(1.-wet)*mix(.35,.10,damp);
  if(drive<=0.) return 0.;
  // Dry paper holds the film back until it stands high enough to break over.
  float need=1.0+.75*p.y, over=smoothstep(need,need+.7,h+max(down,0.)*5.)*.16;
  float gate=max(max(wet,damp*.30),over);
  float mob=uFlow*h/(h+.30)*mix(.45,1.35,.5*(run+p.y));
  return min(drive*mob*gate,h*.15);
}
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy); h=texelFetch(W,c,0).x;
  if(h<=1e-5){ o=vec4(0.); return; }
  vec2 p=texelFetch(P,c,0).xy; H=h+uRough*p.x; run=p.y;
  o=vec4(go(c,vec2(-1,0)),go(c,vec2(1,0)),go(c,vec2(0,-1)),go(c,vec2(0,1)));
}`;

const OUT5 = `
layout(location=0) out vec4 oW; layout(location=1) out vec4 oF0; layout(location=2) out vec4 oF1; layout(location=3) out vec4 oD0; layout(location=4) out vec4 oD1;
`;

export const STEP_FS = `${HEAD}
uniform sampler2D W,F0,F1,D0,D1,P,Q; uniform ivec4 uIn;
uniform float uDiff,uGrain,uEvap,uEdge,uDampDry;
uniform vec4 uSpread0,uSpread1,uGran0,uGran1,uStain0,uStain1;
${OUT5}
// Share of cell i's floating paint that moves to cell j: carried by water, mixed by diffusion, and heavy grains rolling into hollows.
void share(float hi,float hj,float q,float pi_,float pj,float run,out vec4 a,out vec4 b){
  float carried=q/max(hi,1e-4);
  float mixing=uDiff*run*smoothstep(.02,.32,min(hi,hj))*min(1.,hj/max(hi,1e-4));
  float roll=uGrain*max(0.,pi_-pj)*smoothstep(0.,.06,hj)*smoothstep(0.,.06,hi);
  a=carried+mixing*uSpread0+roll*uGran0; b=carried+mixing*uSpread1+roll*uGran1;
}
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy);
  vec4 w=texelFetch(W,c,0),q=texelFetch(Q,c,0); vec2 p=texelFetch(P,c,0).xy;
  vec4 f0=texelFetch(F0,c,0),f1=texelFetch(F1,c,0),d0=texelFetch(D0,c,0),d1=texelFetch(D1,c,0);
  float h=w.x,gain=0.,blur=0.; vec4 out0=vec4(0.),out1=vec4(0.),in0=vec4(0.),in1=vec4(0.),a,b;
  ivec2 dir[4]=ivec2[4](ivec2(-1,0),ivec2(1,0),ivec2(0,-1),ivec2(0,1));
  int back[4]=int[4](1,0,3,2);
  for(int i=0;i<4;i++){
    ivec2 n=c+dir[i];
    if(n.x<uIn.x||n.y<uIn.y||n.x>=uIn.z||n.y>=uIn.w){ blur+=w.z; continue; }
    vec4 wn=texelFetch(W,n,0); blur+=wn.z;
    if(h<=0.&&wn.x<=0.) continue;
    vec2 pn=texelFetch(P,n,0).xy; float run=mix(.5,1.4,.5*(p.y+pn.y)), qi=texelFetch(Q,n,0)[back[i]];
    share(h,wn.x,q[i],p.x,pn.x,run,a,b); out0+=a; out1+=b;
    share(wn.x,h,qi,pn.x,p.x,run,a,b); in0+=a*texelFetch(F0,n,0); in1+=b*texelFetch(F1,n,0);
    gain+=qi;
  }
  f0=max(f0*(1.-min(out0,.95))+in0,0.); f1=max(f1*(1.-min(out1,.95))+in1,0.);
  h=max(h-dot(q,vec4(1.))+gain,0.);

  // How deep inside a wet area this cell is. Drying is fastest at the rim, which pulls water, and paint, outwards.
  float here=max(smoothstep(0.,.02,h),.75*smoothstep(.3,.8,w.y));
  float inside=mix(blur*.25,here,.05), rim=h>0.?clamp((1.-inside)*2.,0.,1.):0.;
  float damp=w.y;
  if(h>0.){ float soak=min(.012*(1.-damp),h*4.); damp+=soak; h-=soak*.10; h-=uEvap*(1.+uEdge*rim*rim); }
  else damp=max(damp-uDampDry*mix(.75,1.25,p.y),0.);
  h=h<.004?0.:h;

  // Settling and lifting.
  float thin=1.-smoothstep(0.,.10,h), fresh=w.w;
  vec4 low0=1.+uGran0*(.5-p.x), low1=1.+uGran1*(.5-p.x);
  vec4 s0=f0*(h<=0.?vec4(1.):clamp((.00012+.02*thin)*low0,0.,1.)), s1=f1*(h<=0.?vec4(1.):clamp((.00012+.02*thin)*low1,0.,1.));
  float wetEnough=smoothstep(.08,.45,h);
  vec4 l0=d0*wetEnough*(.004*fresh+.000035*(1.-uStain0)), l1=d1*wetEnough*(.004*fresh+.000035*(1.-uStain1));
  float had=dot(d0+d1,vec4(1.)),dep=dot(s0+s1,vec4(1.)),up=dot(l0+l1,vec4(1.));
  fresh=(had+dep)>1e-6?clamp((fresh*had+dep-up)/(had+dep),0.,1.):0.;
  if(h<=0.) fresh*=damp<.25?0.:.9995;
  f0+=l0-s0; f1+=l1-s1; d0+=s0-l0; d1+=s1-l1;
  oW=vec4(h,damp,inside,fresh); oF0=f0; oF1=f1; oD0=d0; oD1=d1;
}`;

// The brush. It levels the film under it towards its own wetness: a wet brush gives water, a thirsty one takes it.
export const BRUSH_FS = `${HEAD}
uniform sampler2D W,F0,F1,D0,D1,P; uniform vec4 uSeg[24]; uniform vec4 uTip[24]; uniform int uCount,uTool; uniform bool uFlat;
uniform vec4 uCol0,uCol1,uStain0,uStain1; uniform float uFilm; uniform ivec4 uIn;
${OUT5}
float hash1(float n){ return fract(sin(n)*43758.5453); }
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy); vec2 x=gl_FragCoord.xy;
  vec4 w=texelFetch(W,c,0); vec2 p=texelFetch(P,c,0).xy;
  vec4 f0=texelFetch(F0,c,0),f1=texelFetch(F1,c,0),d0=texelFetch(D0,c,0),d1=texelFetch(D1,c,0);
  float m=0.,film=uFilm;
  for(int i=0;i<uCount;i++){
    vec2 a=uSeg[i].xy,b=uSeg[i].zw,ab=b-a; float len=length(ab),r0=uTip[i].x,r1=uTip[i].y,fi=uTip[i].z; vec2 n=uTip[i].w>-9.?vec2(cos(uTip[i].w),sin(uTip[i].w)):vec2(1.,0.);
    float cover,across;
    if(uFlat){ vec2 d=x-a; float along=dot(d,n); across=dot(d,vec2(-n.y,n.x)); float r=r0,t=r*.12+1.;
      cover=smoothstep(r+.8,r-.8,abs(across)+(p.x-.5)*1.6)*smoothstep(t+.8,t-.8,max(-along,along-len)); }
    else { float t=len>0.?clamp(dot(x-a,ab)/(len*len),0.,1.):0.; float r=mix(r0,r1,t); vec2 d=x-(a+ab*t); across=len>0.?dot(x-a,vec2(-ab.y,ab.x)/len):d.y;
      cover=smoothstep(r+.8,r-.8,length(d)+(p.x-.5)*1.6); }
    if(cover<=0.) continue;
    // A brush short of water only touches the peaks of the paper, and its hairs split into streaks.
    float dry=1.-smoothstep(.14,.42,fi);
    float hair=mix(hash1(floor(across*.6)),hash1(floor(across*.6)+1.),fract(across*.6));
    float touch=smoothstep(-.10,.10,p.x+(hair-.5)*.35-mix(-.4,.60,dry));
    touch=max(touch,smoothstep(.02,.12,w.x));
    float k=cover*mix(1.,touch,dry); if(k>m){ m=k; film=fi; }
  }
  if(c.x<uIn.x||c.y<uIn.y||c.x>=uIn.z||c.y>=uIn.w) m=0.;
  if(m>0.){
    float h=w.x,fresh=w.w;
    if(uTool==2){                                             // lift: a clean, damp, thirsty brush that rubs and soaks up
      vec4 u0=d0*m*(.20*(1.-.92*uStain0)+.15*fresh),u1=d1*m*(.20*(1.-.92*uStain1)+.15*fresh); d0-=u0; d1-=u1; f0+=u0; f1+=u1;
      f0*=1.-.38*m; f1*=1.-.38*m; h=mix(h,.10,.5*m);
    } else {
      float dh=(film-h)*.9*m;                                  // one pass gives nearly all, so a quick stroke is as strong as a slow one
      if(dh<0.){ float take=dh*(film<.45?.8:.12); f0*=1.+take/max(h,1e-4); f1*=1.+take/max(h,1e-4); h+=take; }
      else { f0+=dh*uCol0; f1+=dh*uCol1; h+=dh; }
      float stir=(uTool==1?.10:.24)*m; f0=mix(f0,h*uCol0,stir); f1=mix(f1,h*uCol1,stir);
      vec4 u0=d0*m*(.006*(1.-uStain0)+.12*fresh),u1=d1*m*(.006*(1.-uStain1)+.12*fresh); d0-=u0; d1-=u1; f0+=u0; f1+=u1;
    }
    w.x=h;
  }
  oW=w; oF0=max(f0,0.); oF1=max(f1,0.); oD0=max(d0,0.); oD1=max(d1,0.);
}`;

export const COPY_FS = `${HEAD}
uniform sampler2D W,F0,F1,D0,D1; ${OUT5}
void main(){ ivec2 c=ivec2(gl_FragCoord.xy); oW=texelFetch(W,c,0); oF0=texelFetch(F0,c,0); oF1=texelFetch(F1,c,0); oD0=texelFetch(D0,c,0); oD1=texelFetch(D1,c,0); }`;

// Paint amounts to colour, with the Kubelka-Munk formulas for a layer on paper. Alpha carries the wetness: 0..1 damp, 1.. film.
export const COLOUR_FS = `${HEAD}
uniform sampler2D W,F0,F1,D0,D1; uniform vec3 uK[8],uS[8],uPaper; uniform bool uDry; out vec4 o;
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy); vec4 w=texelFetch(W,c,0),a=texelFetch(F0,c,0)+texelFetch(D0,c,0),b=texelFetch(F1,c,0)+texelFetch(D1,c,0);
  vec3 K=vec3(0.),S=vec3(1e-5);
  for(int i=0;i<4;i++){ K+=a[i]*uK[i]+b[i]*uK[i+4]; S+=a[i]*uS[i]+b[i]*uS[i+4]; }
  if(!uDry) K*=1.+.24*max(smoothstep(0.,.3,w.x),.5*w.y);      // wet paint looks darker than it dries
  vec3 A=1.+K/S,B=sqrt(max(A*A-1.,1e-9)),e=exp(2.*min(B*S,20.)),ct=(e+1.)/max(e-1.,1e-6);
  vec3 R=(1.-uPaper*(A-B*ct))/(A-uPaper+B*ct);
  o=vec4(clamp(R,0.,1.),w.x>0.?1.+w.x:w.y);
}`;

export const PROBE_FS = `${HEAD}
uniform sampler2D W; out vec4 o;
void main(){ ivec2 c=ivec2(gl_FragCoord.xy)*16; vec4 r=vec4(0.);
  for(int y=0;y<16;y++) for(int x=0;x<16;x++){ vec4 w=texelFetch(W,c+ivec2(x,y),0); r.xy=max(r.xy,w.xy); r.zw+=w.xy/256.; } o=r; }`;

// What you see: the coloured sheet, lit from the top left, with a window reflected in the wet parts.
export const VIEW_FS = `${HEAD}
uniform sampler2D C,P; uniform vec2 uRes,uDimf; uniform float uRelief; uniform bool uWetness; out vec4 o;
vec3 enc(vec3 v){ return mix(v*12.92,1.055*pow(max(v,0.),vec3(1./2.4))-.055,step(.0031308,v)); }
float bump(vec2 u){ return texture(P,u).x; }
void main(){
  vec2 u=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes, e=1./uDimf;
  vec4 c=texture(C,u); float film=max(c.a-1.,0.),damp=min(c.a,1.);
  vec2 g=vec2(bump(u+vec2(e.x,0.))-bump(u-vec2(e.x,0.)),bump(u+vec2(0.,e.y))-bump(u-vec2(0.,e.y)));
  float gloss=smoothstep(.10,.55,film);
  vec3 col=c.rgb*(1.-uRelief*dot(g,vec2(-.7,-.7))*(1.-.75*gloss));
  if(uWetness){
    float grey=dot(col,vec3(.25,.6,.15)); vec3 ink=mix(vec3(grey),vec3(.86),.35);
    vec3 dampCol=vec3(.93,.52,.12),wetCol=vec3(.16,.55,.83),poolCol=vec3(.03,.16,.52);
    float edge=smoothstep(.95,1.12,c.a); vec3 tint=mix(dampCol,wetCol,edge); tint=mix(tint,poolCol,smoothstep(.85,1.5,film));
    float amount=film>0.?.78:.72*smoothstep(.04,.75,damp);
    o=vec4(enc(mix(ink,tint*(.45+.75*grey),amount)),1.); return;
  }
  // Shine: film surface follows the paper only where it is thin.
  float hx=texture(C,u+vec2(e.x*2.,0.)).a-texture(C,u-vec2(e.x*2.,0.)).a, hy=texture(C,u+vec2(0.,e.y*2.)).a-texture(C,u-vec2(0.,e.y*2.)).a;
  vec2 n=vec2(hx,hy)*.22+g*.55*(1.-.8*gloss);
  vec2 r=(u-vec2(.36,.30))*vec2(1.25,1.)+n*1.1;
  float pane=smoothstep(.30,.17,abs(r.x+r.y*.35))*smoothstep(.36,.20,abs(r.y));
  float glint=smoothstep(.10,.42,dot(n,vec2(-.7,-.7)));
  col+=gloss*(vec3(.95,.98,1.)*(.030+.115*pane+.20*glint));
  o=vec4(enc(col),1.);
}`;

// The 3D sample pictures and clips: small ray-marched scenes in GLSL, written for this repo.
// Each entry defines `vec3 render(vec2 p, vec2 uv)`; p is centred with the short side from -1 to 1.

const COMMON = `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*noise(p); p=rot(.6)*p*2.02+7.1; a*=.5; } return s; }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float box(vec3 p,vec3 b){ vec3 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }
mat3 look(vec3 ro,vec3 ta){ vec3 f=normalize(ta-ro),r=normalize(cross(f,vec3(0,1,0))); return mat3(r,cross(r,f),f); }
`

export const SHADERS = {
  sea: `
  vec3 sky(vec3 d){
    float h=max(d.y,0.);
    vec3 c=mix(vec3(1.,.47,.24),vec3(.93,.2,.42),smoothstep(0.,.16,h));
    c=mix(c,vec3(.36,.13,.5),smoothstep(.1,.36,h)); c=mix(c,vec3(.07,.06,.24),smoothstep(.3,.75,h));
    vec3 s=normalize(vec3(.05,.115,-1.)); float a=dot(d,s);
    float cl=fbm(vec2(d.x*2.2+T*.006,d.y*17.)+3.); cl=smoothstep(.5,.8,cl)*smoothstep(.02,.1,h)*smoothstep(.5,.18,h);
    c=mix(c,mix(vec3(1.,.62,.42),vec3(.5,.16,.5),smoothstep(.1,.35,h)),cl*.75);
    c+=vec3(1.,.55,.25)*pow(max(a,0.),60.)*.45; 
    c=mix(c,vec3(1.,.93,.74),smoothstep(.99785,.99805,a)*(1.-cl*.5));
    float m=.035+.05*fbm(vec2(d.x*3.+9.,1.))+.012*noise(vec2(d.x*30.,2.)); m*=smoothstep(.05,.7,abs(d.x-.05));
    c=mix(c,vec3(.34,.12,.34),smoothstep(.0015,-.0015,d.y-m));
    return c; }
  float wave(vec2 p){ float s=0.,a=1.,f=.55; for(int i=0;i<7;i++){ float t=T*TAU_LOOP*float(1+i/2);
      vec2 dr=vec2(cos(float(i)*2.4+1.2),sin(float(i)*2.4+1.2)); float x=dot(p,dr)*f+t+noise(p*f*.35+float(i))*4.; s+=a*(1.-abs(sin(x))); a*=.56; f*=1.75; } return s*.11; }
  vec3 render(vec2 p,vec2 uv){
    vec3 ro=vec3(0.,1.5,0.),d=normalize(vec3(p.x,p.y+.02,-1.75)); d.yz=rot(.045)*d.yz;
    if(d.y>-.002) return sky(vec3(d.x,max(d.y,.0),d.z));
    float t=ro.y/-d.y; vec2 q=ro.xz+d.xz*t; float e=.012+t*.0016;
    float amp=1./(1.+t*.022); float h=wave(q);
    vec3 n=normalize(vec3((h-wave(q+vec2(e,0)))*amp,e,(h-wave(q+vec2(0,e)))*amp));
    vec3 r=reflect(d,n); r.y=abs(r.y); float fr=.03+.97*pow(1.-max(dot(-d,n),0.),4.);
    vec3 c=mix(vec3(.05,.035,.16)+vec3(.2,.05,.2)*h*.5,sky(r),clamp(fr*1.15,0.,1.));
    vec3 s=normalize(vec3(.05,.115,-1.)); c+=vec3(1.,.62,.32)*pow(max(dot(r,s),0.),240.)*2.2;
    return mix(c,vec3(.98,.42,.34),smoothstep(60.,700.,t)*.55); }`,

  silk: `
  float N2(vec2 p){ return noise(p)*.7+noise(rot(.8)*p*1.9+3.)*.3; }
  float H(vec2 p){ p=rot(-.62)*p; float t=T*6.28318; vec2 o=vec2(cos(t),sin(t));
    float w=N2(p*vec2(.75,.42)+o*.1), v=N2(p*vec2(.6,.35)+8.3-o.yx*.1);
    float x=p.x*1.25+w*3.4; float f=sin(x*2.3+v*2.6+sin(t)*.3)+.42*sin(x*4.7+p.y*.5+v*4.+cos(t)*.35)+.13*sin(x*10.+v*7.+p.y);
    return f*.2; }
  vec3 render(vec2 p,vec2 uv){
    float e=.003,h=H(p); vec3 n=normalize(vec3(h-H(p+vec2(e,0)),h-H(p+vec2(0,e)),e*1.15));
    vec3 l=normalize(vec3(-.55,.65,.6)),v=vec3(0,0,1); float df=max(dot(n,l),0.);
    float k=.5+.5*sin(p.x*.8-p.y*1.1+h*3.2);
    vec3 b=mix(vec3(.33,.1,.86),vec3(1.,.2,.42),smoothstep(.1,.6,k)); b=mix(b,vec3(1.,.62,.3),smoothstep(.6,1.,k));
    float sp=pow(max(dot(reflect(-l,n),v),0.),22.); float rim=pow(1.-n.z,2.2);
    vec3 c=b*(.26+df*1.15)+vec3(1.,.86,.82)*sp*.5+vec3(.45,.35,1.)*rim*.28;
    c*=.55+.45*smoothstep(-.32,.2,h); 
    float weave=sin((p.x+p.y)*620.)*sin((p.x-p.y)*620.); return c*(1.+weave*.018); }`,

  glass: `
  vec3 floorc(vec2 q){ float s=smoothstep(-.012,.012,sin(q.x*7.5)*.13); return mix(vec3(.98,.33,.2),vec3(.99,.93,.84),s); }
  const int N=4; vec4 S(int i){ if(i==0) return vec4(-.62,.62,.1,.62); if(i==1) return vec4(.72,.42,.35,.42); if(i==2) return vec4(.25,.24,1.12,.24); return vec4(1.02,.17,1.2,.17); }
  float hit(vec3 o,vec3 d,out int id){ float b=1e5; id=-1; for(int i=0;i<N;i++){ vec4 s=S(i); vec3 c=o-s.xyz; float k=dot(c,d),q=k*k-dot(c,c)+s.w*s.w; if(q>0.){ float t=-k-sqrt(q); if(t>.001&&t<b){ b=t; id=i; } } } return b; }
  vec3 env(vec3 d){ vec3 c=mix(vec3(1.,.72,.55),vec3(.25,.2,.55),smoothstep(-.1,.9,d.y)); vec3 w=normalize(vec3(-.6,.7,.45)); vec2 q=vec2(dot(d,normalize(cross(w,vec3(0,1,0)))),d.y-w.y);
    float win=step(0.,dot(d,w))*smoothstep(.26,.24,abs(q.x))*smoothstep(.2,.18,abs(q.y))*(1.-smoothstep(.02,.012,abs(q.x))); return c+vec3(3.2,2.9,2.6)*win; }
  vec3 ground(vec3 o,vec3 d){ if(d.y>-.003) return env(d); float t=-o.y/d.y; vec2 q=(o+d*t).xz; vec3 c=floorc(q);
    vec3 L=normalize(vec3(-.6,.75,.42)); float sh=1.,ca=0.; for(int i=0;i<N;i++){ vec4 s=S(i); vec3 p=vec3(q.x,0.,q.y)-s.xyz; float b=dot(p,L); vec3 r=p-L*b; float dd=length(r)/s.w; if(b<0.){ sh*=mix(.34,1.,smoothstep(.72,1.08,dd)); ca+=exp(-dd*dd*16.)*1.1+smoothstep(.12,.0,abs(dd-.62))*.10; } sh*=1.-.5*exp(-length(q-s.xz)/s.w*2.4); }
    c=c*sh+vec3(1.,.78,.5)*ca*.75; return mix(c,vec3(1.,.72,.55),smoothstep(4.,14.,length(q))); }
  vec3 scene(vec3 o,vec3 d,float ior){ vec3 th=vec3(1.),acc=vec3(0.); 
    for(int b=0;b<5;b++){ int id; float t=hit(o,d,id); if(id<0){ acc+=th*ground(o,d); break; }
      vec4 s=S(id); vec3 p=o+d*t,n=(p-s.xyz)/s.w; float f=.035+.965*pow(1.-max(dot(-d,n),0.),5.); vec3 r=reflect(d,n);
      acc+=th*f*(r.y>0.?env(r):ground(p,r)); th*=1.-f; vec3 tint=id==1?vec3(1.,.55,.72):id==2?vec3(.62,.72,1.):id==3?vec3(1.,.8,.4):vec3(.98); th*=tint;
      vec3 i=refract(d,n,1./ior); float k=-2.*dot(p-s.xyz,i); vec3 q=p+i*k,m=-(q-s.xyz)/s.w; vec3 x=refract(i,m,ior); if(dot(x,x)<.1) x=reflect(i,m); o=q+x*.002; d=x; }
    return acc; }
  vec3 render(vec2 p,vec2 uv){ float a=.18+sin(T*6.28318)*.22; vec3 ro=vec3(sin(a)*4.3,1.75,cos(a)*4.3+.3),ta=vec3(.12,.42,.35); vec3 d=look(ro,ta)*normalize(vec3(p,2.55));
    return vec3(scene(ro,d,1.44).r,scene(ro,d,1.475).g,scene(ro,d,1.51).b); }`,

  vases: `
  float prof(vec3 p,int k){ float r=length(p.xz),y=p.y; float R;
    if(k==0){ float u=clamp(y/1.5,0.,1.); R=.2+.26*sin(u*2.6+.25)-.3*smoothstep(.72,1.,u)*.62; if(y>1.5) return length(vec2(r-R,y-1.5))-.02; return max(abs(r-R)-.022,-y)*.7; }
    if(k==1){ float u=clamp(y/.75,0.,1.); R=.24+.22*sin(u*3.0)+.0; R+=.012*sin(atan(p.z,p.x)*26.); if(y>.75) return length(vec2(r-R,y-.75))-.018; return max(abs(r-R)-.024,-y)*.6; }
    float u=clamp(y/1.02,0.,1.); R=mix(.3,.1,smoothstep(.25,.62,u))+.035*smoothstep(.8,1.,u); R*=smoothstep(-.12,.12,u)*.35+.65; if(y>1.02) return length(vec2(r-R,y-1.02))-.018; return max(abs(r-R)-.02,-y)*.6; }
  float M; 
  float map(vec3 p){ float d=min(p.y,p.z+1.5); d=smin(p.y,p.z+1.5,.9); M=0.;
    float a=box(p-vec3(-.42,.14,.0),vec3(.52,.14,.42))-.01; if(a<d){d=a;M=1.;}
    a=box(p-vec3(.72,.05,.25),vec3(.5,.05,.4))-.01; if(a<d){d=a;M=1.;}
    a=prof(p-vec3(-.45,.29,0.),0); if(a<d){d=a;M=2.;} a=prof(p-vec3(.5,.11,.28),1); if(a<d){d=a;M=3.;} a=prof(p-vec3(1.02,.11,-.02),2); if(a<d){d=a;M=4.;}
    vec3 q=p-vec3(-.45,1.75,0.); float st=1e3; for(int i=0;i<5;i++){ float f=float(i); vec3 e=q; e.xz=rot(f*1.35+.4)*e.xz; e.x-=e.y*e.y*(.16+.05*f)+e.y*.05; float L=.62+.13*sin(f*2.3); float s=max(length(e.xz)-.0065,abs(e.y-L*.5+.2)-L*.5-.2); vec3 b=e-vec3(0.,L,0.); b.y*=.62; float bl=length(b)-.052+.008*sin(e.y*60.); st=min(st,s); if(bl*.45<d){d=bl*.45;M=5.;} } if(st*.35<d){d=st*.35;M=6.;}
    return d; }
  vec3 nor(vec3 p){ vec2 e=vec2(.0008,0); return normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx))); }
  float shad(vec3 o,vec3 l){ float r=1.,t=.02; for(int i=0;i<420;i++){ float h=map(o+l*t); r=min(r,(M>=5.?20.:9.)*h/t); t+=clamp(h*.6,.003,.05); if(r<.005||t>5.) break; } return clamp(r,0.,1.); }
  float ao(vec3 p,vec3 n){ float s=0.,w=1.; for(int i=1;i<6;i++){ float h=.06*float(i); s+=(h-map(p+n*h))*w; w*=.7; } return clamp(1.-1.6*s,0.,1.); }
  vec3 render(vec2 p,vec2 uv){ vec3 ro=vec3(.55,1.55,6.4),ta=vec3(.2,.92,0.); vec3 d=look(ro,ta)*normalize(vec3(p,3.7)); float t=2.; for(int i=0;i<420;i++){ float h=map(ro+d*t); if(h<.0004) break; t+=h*.8; if(t>12.) break; }
    vec3 q=ro+d*t,n=nor(q); map(q); float m=M; vec3 L=normalize(vec3(-.62,.78,.62));
    vec3 A=VAR<.5?vec3(.96,.34,.24):vec3(.96,.72,.3); vec3 c=A;
    if(m==1.) c=A*1.02; if(m==2.) c=VAR<.5?vec3(.97,.9,.8):vec3(.06,.16,.72); if(m==3.) c=VAR<.5?vec3(.2,.13,.42):vec3(.97,.93,.86); if(m==4.) c=VAR<.5?vec3(1.,.67,.2):vec3(.86,.2,.28); if(m==5.) c=VAR<.5?vec3(.99,.78,.5):vec3(.99,.96,.88); if(m==6.) c=vec3(.42,.2,.16);
    if(m>=2.&&m<5.) c*=.93+.12*noise(q.xy*vec2(5.,60.));
    float s=shad(q+n*.004,L),o=ao(q,n),df=max(dot(n,L),0.); vec3 h=normalize(L-d); float gl=(m>=2.&&m<5.)?1.:0.;
    vec3 k=c*(df*s*vec3(1.35,1.2,1.05)+o*vec3(.34,.3,.42)+.12*o*max(dot(n,vec3(0,-1,0)),0.)); k+=gl*s*pow(max(dot(n,h),0.),70.)*.5+gl*o*.1*pow(1.-max(dot(n,-d),0.),3.); return k; }`,

  dunes: `
  float D(vec2 p){ p=rot(.35)*p; float a=noise(p*.11+2.)*.75+noise(p*.23+9.)*.25; float x=p.x*.2+a*2.6+sin(p.y*.23)*.18; float f=fract(x); float r=f<.74?f/.74:1.-(f-.74)/.26; r=smoothstep(0.,1.,r)*.6+r*.4; return r*2.1*(.45+.8*noise(p*.09+4.))+a*1.1; }
  float R(vec2 p){ p=rot(.35)*p; return sin((p.x*.9+p.y*.25+noise(p*1.3)*.7)*30.)*.0055; }
  vec3 render(vec2 p,vec2 uv){ vec3 ro=vec3(0.,4.6,11.),d=look(ro,vec3(.4,3.1,0.))*normalize(vec3(p,2.1));
    vec3 L=normalize(vec3(-.8,.5,.12)); float h=max(d.y,0.); vec3 sk=mix(vec3(1.,.74,.52),vec3(.96,.45,.5),smoothstep(0.,.18,h)); sk=mix(sk,vec3(.3,.25,.62),smoothstep(.12,.55,h));
    vec3 md=normalize(vec3(.16,.27,-1.)); sk=mix(sk,vec3(1.,.95,.86),smoothstep(.99785,.99797,dot(d,md)));
    float t=.5,x=0.; bool ok=false; for(int i=0;i<420;i++){ vec3 q=ro+d*t; float g=q.y-D(q.xz); if(g<.001*t){ ok=true; break; } t+=max(g*.33,.002*t); if(t>70.) break; }
    if(!ok) return sk; vec3 q=ro+d*t; float e=.004+t*.0009; float w=smoothstep(26.,5.,t);
    #define HH(o) (D(q.xz+o)+R(q.xz+o)*w)
    float a=HH(vec2(0.)); vec3 n=normalize(vec3(a-HH(vec2(e,0)),e,a-HH(vec2(0,e))));
    float s=1.; float k=.06; for(int i=0;i<90;i++){ vec3 r=q+vec3(0,.02,0)+L*k; float g=r.y-D(r.xz); s=min(s,10.*g/k); k+=clamp(g*.5,.03,.5); if(s<.01||k>16.) break; } s=clamp(s,0.,1.);
    float df=max(dot(n,L),0.); vec3 c=vec3(.99,.52,.27)*(.9+.2*noise(q.xz*3.)); c=c*(df*s*vec3(2.1,1.55,1.05)+vec3(.42,.24,.5)*(.55+.45*n.y)); 
    return mix(c,vec3(1.,.66,.5),1.-exp(-t*t*.0009)); }`,

  arches: `
  float M; float arch(vec3 p,vec2 s,float z){ vec2 q=vec2(p.x,p.y); float d=q.y>s.y?length(vec2(q.x,q.y-s.y))-s.x:max(abs(q.x)-s.x,-q.y-9.); return max(d,abs(p.z)-z); }
  float map(vec3 p){ M=0.; float d=p.y; 
    float w=box(p-vec3(-1.35,1.9,-1.),vec3(1.15,1.9,.8)); w=max(w,-arch(p-vec3(-1.35,0.,-.4),vec2(.62,1.55),1.05)); w=max(w,-box(p-vec3(-1.35,3.2,-.2),vec3(.16,.26,.7)));
    float b=box(p-vec3(1.25,2.7,-1.7),vec3(1.05,2.7,.8)); for(int i=0;i<3;i++) b=max(b,-arch(p-vec3(1.25,.55+float(i)*1.62,-1.),vec2(.42,.62),.75)); 
    if(w<d){d=w;M=1.;} if(b<d){d=b;M=2.;}
    float st=1e3; for(int i=0;i<9;i++){ float f=float(i); st=min(st,box(p-vec3(.28+f*.0,.1+f*.1,1.15-f*.2),vec3(.5,.1+f*.1,.1))); } if(st<d){d=st;M=3.;}
    float s=length(p-vec3(-.72,.34,1.25))-.34; if(s<d){d=s;M=4.;} 
    float cy=max(length(p.xz-vec2(2.15,.55))-.3,abs(p.y-.9)-.9); if(cy<d){d=cy;M=5.;} return d*.9; }
  vec3 nor(vec3 p){ vec2 e=vec2(.0008,0); return normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx))); }
  vec3 render(vec2 p,vec2 uv){ vec3 ro=vec3(1.1,2.15,10.5),d=look(ro,vec3(.05,2.05,0.))*normalize(vec3(p,3.35)); vec3 L=normalize(vec3(.62,.72,.5));
    vec3 sk=mix(vec3(.55,.72,1.),vec3(.1,.27,.86),smoothstep(0.,1.,uv.y)); float t=6.; for(int i=0;i<260;i++){ float h=map(ro+d*t); if(h<.0006) break; t+=h; if(t>40.) break; }
    if(t>30.) return sk; vec3 q=ro+d*t,n=nor(q); map(q); float m=M; vec3 c=vec3(.97,.62,.55); if(m==1.) c=vec3(.98,.5,.42); if(m==2.) c=vec3(.93,.33,.42); if(m==3.) c=vec3(1.,.8,.66); if(m==4.) c=vec3(1.,.78,.18); if(m==5.) c=vec3(.38,.2,.62);
    c*=.95+.1*fbm(q.xy*9.+q.z*5.); float s=1.,k=.02; for(int i=0;i<120;i++){ float h=map(q+n*.003+L*k); s=min(s,40.*h/k); k+=clamp(h,.008,.25); if(s<.01||k>9.) break; } s=clamp(s,0.,1.);
    float o=0.,w=1.; for(int i=1;i<6;i++){ float h=.11*float(i); o+=(h-map(q+n*h))*w; w*=.65; } o=clamp(1.-1.0*o,0.,1.);
    vec3 r=c*(max(dot(n,L),0.)*s*vec3(1.35,1.24,1.06)+o*vec3(.28,.28,.46)+o*.1*vec3(1.,.5,.4)*max(-n.y+.3,0.)); return mix(r,sk,smoothstep(16.,40.,t)); }`,
}

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false })
  const cache = {}
  const compile = (type, src) => {
    const s = gl.createShader(type)
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
    return s
  }
  /** time runs from 0 to 1 and loops; aa is the number of samples per side of a pixel. */
  return function draw(name, w, h, { time = 0, variant = 0, aa = 2, zoom = 1 } = {}) {
    canvas.width = w
    canvas.height = h
    let prog = cache[name]
    if (!prog) {
      prog = gl.createProgram()
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, '#version 300 es\nin vec2 a; void main(){ gl_Position=vec4(a,0,1); }'))
      gl.attachShader(
        prog,
        compile(
          gl.FRAGMENT_SHADER,
          `#version 300 es\nprecision highp float; uniform vec2 RES; uniform float T,VAR,ZOOM; uniform int AA; out vec4 O;\n#define TAU_LOOP 6.28318\n${COMMON}${SHADERS[name]}
          void main(){ vec3 s=vec3(0.); for(int y=0;y<AA;y++) for(int x=0;x<AA;x++){ vec2 f=gl_FragCoord.xy-.5+(vec2(x,y)+.5)/float(AA); vec2 p=(f*2.-RES)/min(RES.x,RES.y)*ZOOM; s+=min(max(render(p,f/RES),0.),1.6); }
            s/=float(AA*AA); s=min(s,1.); s=mix(s,s*s*(3.-2.*s),.18); s+=(hash(gl_FragCoord.xy+fract(T)*91.)-.5)*.014; vec2 v=gl_FragCoord.xy/RES-.5; s*=1.-dot(v,v)*.22; O=vec4(clamp(s,0.,1.),1.); }`,
        ),
      )
      gl.linkProgram(prog)
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog))
      cache[name] = prog
    }
    gl.useProgram(prog)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const a = gl.getAttribLocation(prog, 'a')
    gl.enableVertexAttribArray(a)
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0)
    gl.viewport(0, 0, w, h)
    const u = (n) => gl.getUniformLocation(prog, n)
    gl.uniform2f(u('RES'), w, h)
    gl.uniform1f(u('T'), time)
    gl.uniform1f(u('VAR'), variant)
    gl.uniform1f(u('ZOOM'), zoom)
    gl.uniform1i(u('AA'), aa)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.finish()
  }
}

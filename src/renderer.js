const VS=`attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
const FS=`precision highp float;
varying vec2 uv;
uniform sampler2D tex;
uniform float eyeIndex,mode,layoutMode,yaw,pitch,zoom,fov,k1,k2,vignette,eyeSwap,stereoOffset,lensMask;
uniform vec2 viewport,offset;
uniform vec2 sourceSize;
const float PI=3.141592653589793;
vec2 sourceUV(vec2 q){
  if(layoutMode<.5)return q;
  float e=eyeIndex;
  if(eyeSwap>.5)e=1.-e;
  if(layoutMode<1.5)return vec2(q.x*.5+e*.5,q.y);
  return vec2(q.x,q.y*.5+(1.-e)*.5);
}
vec2 fitAspect(vec2 q,float frameAspect,float viewAspect,out float inside){
  // Contain: preserve the complete source frame and letterbox/pillarbox
  // instead of stretching or cropping it to the viewport.
  inside=1.;
  if(frameAspect>viewAspect){
    float visibleY=viewAspect/frameAspect;
    if(abs(q.y)>visibleY) inside=0.;
    q.y*=frameAspect/viewAspect;
  }else{
    float visibleX=frameAspect/viewAspect;
    if(abs(q.x)>visibleX) inside=0.;
    q.x*=viewAspect/frameAspect;
  }
  return q;
}
void main(){
  float aspect=viewport.x/viewport.y;
  vec2 p=(uv-.5)*2.;
  vec2 lensP=vec2(p.x*aspect,p.y);
  float lensR=dot(lensP,lensP);
  float isVr=(mode>.5||layoutMode>.5)?1.:0.;
  float radial=1.+isVr*(k1*lensR+k2*lensR*lensR);
  lensP*=radial;
  vec2 warped=vec2(lensP.x/aspect,lensP.y);
  float alpha=1.;
  if(lensMask>.5 && isVr>.5){
    vec2 maskP=vec2(p.x*aspect,p.y);
    float edge=1.0-smoothstep(.94,1.0,dot(maskP,maskP));
    alpha*=edge;
  }
  vec3 col=vec3(0.);
  if(mode<.5){
    float frameAspect=sourceSize.x/sourceSize.y;
    // Each eye receives one half of SBS or top/bottom source.
    if(layoutMode>.5)frameAspect=layoutMode<1.5?frameAspect*.5:frameAspect*2.;
    float inside=1.;
    vec2 q=fitAspect(warped,frameAspect,aspect,inside);
    q*=zoom;
    q.x+=(eyeIndex<.5?-stereoOffset:stereoOffset)*2.;
    q+=offset*2.;
    vec2 t=q*.5+.5;
    if(inside<.5||t.x<0.||t.x>1.||t.y<0.||t.y>1.)col=vec3(0.);
    else col=texture2D(tex,sourceUV(t)).rgb;
  }else{
    float fx=tan(radians(fov)*.5);
    vec3 d=normalize(vec3(warped.x*fx,warped.y*fx,-1.));
    float cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch);
    d=vec3(cy*d.x+sy*d.z,cp*d.y-sp*(-sy*d.x+cy*d.z),sp*d.y+cp*(-sy*d.x+cy*d.z));
    float lon=atan(d.x,-d.z),lat=asin(clamp(d.y,-1.,1.));
    vec2 t;
    if(mode<1.5)t=vec2(lon/(2.*PI)+.5,.5-lat/PI);
    else t=vec2(lon/PI+.5,.5-lat/PI);
    if(mode>1.5 && (t.x<0.||t.x>1.))col=vec3(0.);
    else col=texture2D(tex,sourceUV(t)).rgb;
  }
  float vign=smoothstep(1.45,.35,lensR);
  col*=1.-isVr*vignette*(1.-vign);
  col*=alpha;
  gl_FragColor=vec4(col,1.);
}`;

export class VRRenderer{
  constructor(canvas){
    this.canvas=canvas;
    this.gl=canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'high-performance'});
    if(!this.gl)throw Error('WebGL không khả dụng');
    const g=this.gl;this.program=this.programCreate(VS,FS);g.useProgram(this.program);
    const b=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),g.STATIC_DRAW);
    const p=g.getAttribLocation(this.program,'p');g.enableVertexAttribArray(p);g.vertexAttribPointer(p,2,g.FLOAT,false,0,0);
    this.tex=g.createTexture();g.bindTexture(g.TEXTURE_2D,this.tex);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
    this.u={};['tex','eyeIndex','viewport','mode','layoutMode','yaw','pitch','zoom','offset','fov','k1','k2','vignette','eyeSwap','sourceSize','stereoOffset','lensMask'].forEach(k=>this.u[k]=g.getUniformLocation(this.program,k));
    this.settings={mode:0,layoutMode:0,yaw:0,pitch:0,zoom:1,offset:[0,0],fov:90,k1:0,k2:0,vignette:0,eyeSwap:0,stereoOffset:0,lensMask:1};
    this.source=null;this.ready=false;this.sourceWidth=1;this.sourceHeight=1;
  }
  programCreate(vs,fs){const g=this.gl,compile=(type,src)=>{const s=g.createShader(type);g.shaderSource(s,src);g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));return s;};const p=g.createProgram();g.attachShader(p,compile(g.VERTEX_SHADER,vs));g.attachShader(p,compile(g.FRAGMENT_SHADER,fs));g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));return p;}
  setSource(source){this.source=source;this.sourceWidth=source.videoWidth||source.naturalWidth||source.width||1;this.sourceHeight=source.videoHeight||source.naturalHeight||source.height||1;this.ready=true;}
  resize(){const d=Math.min(devicePixelRatio||1,1.7),w=Math.max(1,Math.floor(this.canvas.clientWidth*d)),h=Math.max(1,Math.floor(this.canvas.clientHeight*d));if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}}
  render(orientation={yaw:0,pitch:0}){
    this.resize();const g=this.gl,s=this.settings,w=this.canvas.width,h=this.canvas.height;if(!this.ready)return;
    try{g.bindTexture(g.TEXTURE_2D,this.tex);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,true);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,this.source);}catch(e){return;}
    g.useProgram(this.program);g.uniform1i(this.u.tex,0);
    const stereo=s.mode!==0||s.layoutMode!==0,half=Math.floor(w/2);g.enable(g.SCISSOR_TEST);g.clearColor(0,0,0,1);g.clear(g.COLOR_BUFFER_BIT);
    for(let i=0;i<(stereo?2:1);i++){
      const x=stereo?i*half:0,vw=stereo?(i===1?w-half:half):w;
      g.viewport(x,0,vw,h);g.scissor(x,0,vw,h);
      g.uniform1f(this.u.eyeIndex,i);g.uniform2f(this.u.viewport,vw,h);
      g.uniform1f(this.u.mode,s.mode);g.uniform1f(this.u.layoutMode,s.layoutMode);
      g.uniform1f(this.u.yaw,orientation.yaw||0);g.uniform1f(this.u.pitch,orientation.pitch||0);
      g.uniform1f(this.u.zoom,s.zoom);g.uniform2fv(this.u.offset,s.offset);g.uniform1f(this.u.fov,s.fov);
      g.uniform1f(this.u.k1,s.k1);g.uniform1f(this.u.k2,s.k2);g.uniform1f(this.u.vignette,s.vignette);
      g.uniform1f(this.u.eyeSwap,s.eyeSwap);g.uniform2f(this.u.sourceSize,this.sourceWidth,this.sourceHeight);
      g.uniform1f(this.u.stereoOffset,s.stereoOffset);g.uniform1f(this.u.lensMask,s.lensMask);
      g.drawArrays(g.TRIANGLE_STRIP,0,4);
    }
    g.disable(g.SCISSOR_TEST);
  }
  dispose(){const g=this.gl;g.deleteTexture(this.tex);g.deleteProgram(this.program);}
}

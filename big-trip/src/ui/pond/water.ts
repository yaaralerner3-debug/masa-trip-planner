const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
// Ported from design/opening-reference.dc.html. u: pond units (same scale on every screen), v: 0..1 across the screen.
const FRAGMENT = `precision highp float;uniform float t;uniform vec2 r;uniform float u1;
vec2 h(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i).x,h(i+vec2(1,0)).x,f.x),mix(h(i+vec2(0,1)).x,h(i+vec2(1,1)).x,f.x),f.y);}
vec4 vor(vec2 p,float a){vec2 i=floor(p),f=fract(p);float d1=9.,d2=9.;vec2 o=vec2(0),id=vec2(0);
for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 q=h(i+g);vec2 c=g+.5+.42*sin(a+6.283*q)*step(.001,a)+(q-.5)*(1.-step(.001,a))*.8-f;float d=length(c);if(d<d1){d2=d1;d1=d;o=c;id=i+g;}else if(d<d2)d2=d;}
return vec4(d2-d1,h(id).x,o);}
void main(){vec2 u=vec2(gl_FragCoord.x,r.y-gl_FragCoord.y)/u1;
vec2 v=vec2(gl_FragCoord.x/r.x,u.y);
vec2 w=vec2(n(u*5.+t*.25),n(u*5.+7.-t*.21))-.5;
vec2 p=u+w*.028;
vec2 q=p*11.+vec2(n(p*9.),n(p*9.+3.))*.8;
vec4 s=vor(q,0.);
vec3 c=mix(vec3(.30,.36,.27),vec3(.52,.49,.37),s.y);c=mix(c,vec3(.22,.33,.31),step(.72,s.y));
float lit=clamp(1.+dot(s.zw,vec2(.55,.7)),.6,1.35);
c*=lit*mix(.5,1.,smoothstep(0.,.16,s.x))*(.82+.36*n(q*7.));
float dp=clamp(length((v-vec2(.55,1.15))*vec2(1.25,.72)),0.,1.);
c=mix(vec3(.07,.27,.29),mix(c,vec3(.27,.52,.47),.55),.28+.72*dp);
float a=vor(p*4.6+w*.9,t*.55+1.).x;float b=vor(p*7.3-w*.7+4.,t*.42+2.).x;
float k=pow(1.-smoothstep(0.,.22,a),3.)*.75+pow(1.-smoothstep(0.,.2,b),3.)*.35;
c+=k*vec3(.25,.34,.28)*(.35+.9*n(u*2.3+t*.08));
c*=1.-.34*smoothstep(.45,1.25,length((v-vec2(.5,1.08))*vec2(1.3,.75)));
gl_FragColor=vec4(c,1.);}`;

export interface Water { draw(t: number, unit: number): void; dispose(): void }

/** Moving water. Returns null when WebGL is unavailable: the CSS background shows instead. */
export function createWater(cv: HTMLCanvasElement): Water | null {
  const gl = cv.getContext('webgl', { antialias: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(program, n);
  const ut = u('t'), ur = u('r'), u1 = u('u1');
  return {
    draw(t, unit) {
      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform1f(ut, t); gl.uniform2f(ur, cv.width, cv.height); gl.uniform1f(u1, unit);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() { gl.deleteBuffer(buffer); gl.deleteProgram(program); },
  };
}

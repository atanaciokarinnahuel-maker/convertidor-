// El cielo: una aurora dibujada en la placa de video. Mientras convierte, crece con el avance.
const PALETAS = {
  boreal:  { n: 'Boreal',  colores: [[.16,.97,.62],[.10,.72,1],[.95,.28,.72]], ondas: ['5CF2B8','36C5FF'], fondo: [.016,.045,.095] },
  oceano:  { n: 'Océano',  colores: [[.10,.85,.95],[.16,.45,1],[.30,1,.78]], ondas: ['7FE3FF','4F9BFF'], fondo: [.010,.040,.110] },
  fuego:   { n: 'Fuego',   colores: [[1,.62,.22],[1,.30,.38],[.96,.30,.80]], ondas: ['FFC978','FF6B7D'], fondo: [.070,.022,.060] },
  selva:   { n: 'Selva',   colores: [[.62,1,.32],[.10,.90,.55],[.12,.70,.80]], ondas: ['C6FF7A','2EE59D'], fondo: [.010,.055,.050] },
  violeta: { n: 'Violeta', colores: [[.62,.42,1],[.95,.35,.85],[.30,.62,1]], ondas: ['C9A6FF','FF8FD0'], fondo: [.045,.025,.115] },
  dorado:  { n: 'Dorado',  colores: [[1,.80,.38],[.86,.56,.24],[.98,.93,.78]], ondas: ['F5D58A','D9A85C'], fondo: [.050,.040,.045] },
  anio:    { n: 'Noche dorada', colores: [[.96,.68,.24],[.14,.30,.90],[.18,.20,.66]], ondas: ['F6CB6C','7FA8FF'], fondo: [.016,.034,.130], luz: .74 }
};
// Colores de los botones y paneles para cada tema de la app
const TEMAS = {
  boreal:  { a1: '#5cf2b8', a2: '#ff7cc4', noche: '#060d1c', hoja: '#0b1a2f', vidrio: 'rgba(7,17,33,.64)', tinta: '#04160f' },
  oceano:  { a1: '#7fe3ff', a2: '#a9b4ff', noche: '#040d20', hoja: '#0a1b38', vidrio: 'rgba(5,16,38,.62)', tinta: '#031420' },
  fuego:   { a1: '#ffc978', a2: '#ff8598', noche: '#17060f', hoja: '#2a0f1d', vidrio: 'rgba(30,9,20,.62)', tinta: '#231003' },
  selva:   { a1: '#c6ff7a', a2: '#5fe9c4', noche: '#04130f', hoja: '#0a231c', vidrio: 'rgba(5,24,19,.64)', tinta: '#0c1a02' },
  violeta: { a1: '#c9a6ff', a2: '#ff8fd0', noche: '#0d0722', hoja: '#190f38', vidrio: 'rgba(18,10,42,.62)', tinta: '#150628' },
  dorado:  { a1: '#f5d58a', a2: '#e9c3a0', noche: '#0d0b0d', hoja: '#1d191a', vidrio: 'rgba(22,18,18,.66)', tinta: '#1d1402' },
  anio:    { a1: '#f6cb6c', a2: '#9db8ff', noche: '#060b24', hoja: '#0f1738', vidrio: 'rgba(10,17,48,.66)', tinta: '#1d1402' }
};
function crearAurora(lienzo) {
  const gl = lienzo.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const fs = `precision highp float;
uniform vec2 r;uniform float t,f,alto,suelo;uniform vec3 a,b,c,n;
float h(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float ru(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);
 return mix(mix(h(i),h(i+vec2(1.,0.)),q.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),q.x),q.y);}
float cortina(vec2 u,float k,float y,float an,out float d){
 float o=ru(vec2(u.x*1.25+k*7.+t*.035,t*.05+k))*.34+ru(vec2(u.x*3.1-t*.05+k*3.,k*2.))*.10;
 d=u.y-(y+o-.2);
 float x=u.x+ru(vec2(u.x*2.+k,t*.08))*.35;
 float ray=.42+.58*ru(vec2(x*15.+k*11.,t*.16+u.y*.5));
 ray*=.62+.38*ru(vec2(x*41.+k*5.,t*.22));
 return smoothstep(-.035,.05,d)*exp(-max(d,0.)*an)*ray;}
void main(){
 vec2 u=gl_FragCoord.xy/r; float asp=r.x/r.y; vec2 w=vec2(u.x*max(asp,.62)*1.3,u.y);
 vec3 col=n*(.55+.75*u.y);
 float d; float k=f;
 float q=cortina(w,1.,alto+.14,2.3,d); col+=mix(c,b,clamp(1.-d*3.6,0.,1.))*q*1.05*k;
 q=cortina(w,2.3,alto+.02,3.1,d); col+=mix(mix(a,b,clamp(d*3.6,0.,1.)),c,clamp(d*3.2-.75,0.,1.))*q*1.15*k;
 q=cortina(w,3.7,alto-.10,4.2,d); col+=mix(a,c,clamp(d*3.6-.18,0.,1.))*q*1.10*k;
 col+=a*exp(-abs(u.y-alto+.06)*7.)*.10*k;
 if(suelo>0.){
  float m1=suelo+ru(vec2(w.x*2.3+4.,1.))*.10+ru(vec2(w.x*7.,3.))*.022;
  float m2=suelo-.055+ru(vec2(w.x*3.1+9.,5.))*.085+ru(vec2(w.x*11.,7.))*.014;
  float e=2.2/r.y;
  col=mix(col,n*.62+a*.030*k,smoothstep(m1+e,m1-e,u.y));
  col=mix(col,n*.34,smoothstep(m2+e,m2-e,u.y));}
 float lu=dot(col,vec3(.3,.55,.15)); col=max(mix(vec3(lu),col,1.22),0.); col=col/(1.+col*.42)*1.12; col+=(h(gl_FragCoord.xy+fract(t))-.5)/200.;
 gl_FragColor=vec4(col,1.);}`;
  const pr = gl.createProgram();
  for (const [k, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(o)); return null; }
    gl.attachShader(pr, o);
  }
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (const k of ['r','t','f','alto','suelo','a','b','c','n']) U[k] = gl.getUniformLocation(pr, k);
  return function pintar(o) {
    const p = PALETAS[o.paleta || 'boreal'];
    gl.viewport(0, 0, lienzo.width, lienzo.height);
    gl.uniform2f(U.r, lienzo.width, lienzo.height);
    gl.uniform1f(U.t, o.t); gl.uniform1f(U.f, o.fuerza * (p.luz || 1)); gl.uniform1f(U.alto, o.alto); gl.uniform1f(U.suelo, o.suelo || 0);
    gl.uniform3fv(U.a, p.colores[0]); gl.uniform3fv(U.b, p.colores[1]); gl.uniform3fv(U.c, p.colores[2]); gl.uniform3fv(U.n, p.fondo);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

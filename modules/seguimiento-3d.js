// Escenas 3D de Seguimiento en vivo (23-12-2026). Usa el motor común de modules/centro-3d-motor.js.
//  - Todos: un bloque por envío, agrupados por mensajero, cada uno con el color de su estado.
//  - Flota: una columna por mensajero, apilada con el color de cada estado; el aro dorado es donde debería ir a esta hora.
//  - Ruta: un bloque por paquete, en el orden en que el mensajero los fue cerrando, y su furgón en la posición actual.
// El color siempre es el del estado. Lo que hay que mirar lleva un rombo claro encima.
// Solo dibuja: no lee ni escribe nada en la base.
(function(){
if(window.__seg3d)return;
var COL={ok:'#4fc98a',mal:'#ff6f62',med:'#f2a65a',fin:'#8fb8a2',oro:'#e8c766'};
var EST={en_ruta:'#e8b84a',entregado:'#36c47f',reprogramado:'#b06ad6',cancelado:'#e0473f',en_bodega:'#4aa3c8',en_bodega_fecha:'#5b8def',retorno:'#a07a4a',en_bodega_cancelado:'#d8782a',siniestro:'#ff5a1f'};
function colE(e){return EST[e]||'#8a8f7a';}
// Con lente larga las columnas de los costados no se ven inclinadas.
var FOV=10,KF=2*Math.tan(FOV*Math.PI/360);
function aspecto(c){return Math.max(.9,Math.min(4.2,(c.clientWidth||900)/(c.clientHeight||318)));}
function esMovil(c){return (c.clientWidth||900)<600;}
function base(T,cont,o){
  var K=window.__cc3dMotor,ray=new T.Raycaster(),ptr=new T.Vector2(),ult=0,hov=-1,api={sel:null};
  function cual(e){var b=E.ren.domElement.getBoundingClientRect();ptr.x=(e.clientX-b.left)/b.width*2-1;ptr.y=-(e.clientY-b.top)/b.height*2+1;ray.setFromCamera(ptr,E.cam);var h=api.toque?ray.intersectObject(api.toque,false)[0]:null;return h?h.instanceId:-1;}
  var E=K.crearEscena(T,cont,Object.assign({bloom:.5,bloomTh:1.0,exp:1.18,fogNear:90,fogFar:230,vaiven:.05,azMax:.7,rMin:16,rMax:320},o.cam,{
    onMove:function(e){var a=performance.now();if(a-ult<45)return;ult=a;var k=e.pointerType==='touch'?-1:cual(e);if(k!==hov){hov=k;api.hov=k;E.ren.domElement.style.cursor=k>=0?'pointer':'grab';}},
    onLeave:function(){hov=-1;api.hov=-1;},onClick:function(e){var k=cual(e);if(k>=0&&o.onClick)o.onClick(k);},onLost:o.onLost}));
  E.ren.domElement.style.touchAction='pan-y';
  K.fondo(T,E,{chico:esMovil(cont)});
  api.E=E;api.hov=-1;return api;
}
function mat(T,c,o){return new T.MeshStandardMaterial(Object.assign({color:c,roughness:.45,metalness:.15,envMapIntensity:.7},o||{}));}
// Etiquetas flotantes: se separan solas para no taparse.
function rotulos(E,cont,capa,n){
  var L=[];capa.innerHTML='';for(var i=0;i<n;i++){var d=document.createElement('div');d.className='sv3-r';d.style.display='none';capa.appendChild(d);L.push({el:d,w:0,h:0,t:''});}
  var v=new E.T.Vector3();
  return function(items){var S=E.tam(),pu=[];
    L.forEach(function(l,i){var it=items[i];if(!it){if(l.t){l.t='';l.el.style.display='none';}return;}
      var k=it.a+'|'+(it.m||'')+'|'+(it.b||'')+'|'+it.c;if(k!==l.t){l.t=k;l.el.innerHTML='';var b=document.createElement('b');b.textContent=it.a;l.el.appendChild(b);if(it.m){var mm=document.createElement('em');mm.textContent=it.m;l.el.appendChild(mm);}if(it.b){var s=document.createElement('span');s.textContent=it.b;l.el.appendChild(s);}l.el.style.setProperty('--c',it.c);l.el.style.display='';l.w=l.el.offsetWidth;l.h=l.el.offsetHeight;}
      var p=window.__cc3dMotor.proyectar(E,v.set(it.x,it.y,it.z),cont),x=Math.max(l.w/2+4,Math.min(S.w-l.w/2-4,p.x)),y=Math.max(l.h+4,p.y-8);
      for(var g=0;g<8;g++){var ch=null;for(var j=0;j<pu.length;j++){var o=pu[j];if(Math.abs(o.x-x)<(o.w+l.w)/2+5&&y>o.y-o.h-4&&y-l.h<o.y+4){ch=o;break;}}if(!ch)break;y=ch.y-ch.h-5;}
      var fuera=y<l.h+2;pu.push({x:x,y:y,w:l.w,h:l.h});l.el.style.visibility=p.vis&&!fuera?'visible':'hidden';l.el.style.transform='translate3d('+(x-l.w/2).toFixed(1)+'px,'+(y-l.h).toFixed(1)+'px,0)';});};
}

// Rombo claro que flota sobre lo que hay que mirar.
function rombos(T,E,par,n){var g=new T.OctahedronGeometry(.2,0);g.scale(1,1.45,1);var o=new T.InstancedMesh(g,new T.MeshBasicMaterial({color:new T.Color('#fff4c4').multiplyScalar(1.35),fog:false}),Math.max(1,n)),M=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),p=new T.Vector3(),s=new T.Vector3();o.frustumCulled=false;par.add(o);
  return function(lista,t,esc){var k=Math.min(n,lista.length);for(var i=0;i<k;i++){var a=lista[i];q.setFromEuler(e.set(0,t*1.3+i*.4,0));M.compose(p.set(a.x,a.y+.42*esc+Math.sin(t*2.2+i)*.06*esc,a.z),q,s.set(esc,esc,esc));o.setMatrixAt(i,M);}o.count=k;o.instanceMatrix.needsUpdate=true;};}

// ── Flota ── datos: [{k,nombre,p,esp,color:'mal'|'med'|'ok'|'fin',motivo,seg:[[estado,%]]}]
function flota(T,cont,capa,D,ui){
  var chico=esMovil(cont),n=D.length,dx=chico?2.3:2.5,dz=3.2,A=6,ref=aspecto(cont),filas=1,r=1e9;
  // cantidad de filas que deja las columnas más grandes en este espacio
  for(var fi=1;fi<=6;fi++){var rr=Math.max((Math.ceil(n/fi)*dx+(chico?1.6:4.5))/(KF*ref),(A*.86+2.6+(fi-1)*dz*.56)/KF);if(rr<r*.97){r=rr;filas=fi;}}
  var cols=Math.ceil(n/filas);
  var B=base(T,cont,{cam:{r:r,pol:.98,az:-.1,ty:A*.46,tz:0,fov:FOV,ref:ref,fogNear:r+50,fogFar:r+190},onClick:function(i){ui.onSel(D[i].k);},onLost:ui.onLost}),E=B.E,sc=E.sc,K=window.__cc3dMotor;
  var P=D.map(function(d,i){var f=Math.floor(i/cols),c=i%cols,en=f===filas-1?n-f*cols:cols;return {x:(c-(en-1)/2)*dx+(f%2?dx*.25:0),z:-f*dz+(filas-1)*dz/2};});
  var M=new T.Matrix4(),q=new T.Quaternion(),p=new T.Vector3(),s=new T.Vector3(),c1=new T.Color();
  function inst(g,m,som){var o=new T.InstancedMesh(g,m,n);o.castShadow=!!som;o.receiveShadow=!!som;o.frustumCulled=false;sc.add(o);return o;}
  var gb=K.rbox(T,1.72,.34,1.72,.12);gb.translate(0,.17,0);var bas=inst(gb,mat(T,0x2a2e20,{metalness:.6,roughness:.35}),true);
  var NS=5,gc=new T.CylinderGeometry(.56,.56,1,36,1,false);gc.translate(0,.5,0);
  var lle=new T.InstancedMesh(gc,mat(T,0xffffff,{roughness:.34,metalness:.2,envMapIntensity:.85}),n*NS);lle.castShadow=lle.receiveShadow=true;lle.frustumCulled=false;sc.add(lle);
  var gv=new T.CylinderGeometry(.68,.68,A,36,1,true);gv.translate(0,A/2,0);
  var vid=inst(gv,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,fog:false,vertexShader:'varying vec3 vN,vV;varying float vY;void main(){vec4 w=modelViewMatrix*instanceMatrix*vec4(position,1.);vN=normalize(normalMatrix*mat3(instanceMatrix)*normal);vV=normalize(-w.xyz);vY=position.y;gl_Position=projectionMatrix*w;}',
    fragmentShader:'varying vec3 vN,vV;varying float vY;void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.4);float b=smoothstep(.1,.0,'+A.toFixed(1)+'-vY);gl_FragColor=vec4(vec3(.86,.80,.62),f*.34+b*.35+.025);}'}));vid.renderOrder=3;
  var ga=new T.TorusGeometry(.74,.055,10,48);ga.rotateX(Math.PI/2);var aro=inst(ga,new T.MeshBasicMaterial({color:new T.Color('#ffd978').multiplyScalar(1.5),fog:false}));
  var gh=new T.PlaneGeometry(5,5);gh.rotateX(-Math.PI/2);var halo=inst(gh,new T.ShaderMaterial({transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending,uniforms:{t:E.uni.t},vertexShader:'varying vec2 vUv;varying vec3 vC;void main(){vUv=uv;vC=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',fragmentShader:'uniform float t;varying vec2 vUv;varying vec3 vC;void main(){float d=length(vUv-.5)*5.;float a=exp(-d*1.25)*(.55+.18*sin(t*2.4));gl_FragColor=vec4(vC*a,1.);}'}));halo.layers.set(2);
  var gk=new T.BoxGeometry(1.9,A+.6,1.9);gk.translate(0,A/2,0);var toq=inst(gk,new T.MeshBasicMaterial());toq.visible=false;B.toque=toq;
  var h=[],ho=D.map(function(){return 0;});for(var z0=0;z0<n*NS;z0++)h.push(0);
  function pintar(){D.forEach(function(d,i){for(var k=0;k<NS;k++){var sg=d.seg[k];c1.set(sg?colE(sg[0]):'#000');c1.multiplyScalar(sg&&sg[0]==='en_ruta'?.42:.78);lle.setColorAt(i*NS+k,c1);}c1.set(COL.mal);halo.setColorAt(i,d.color==='mal'?c1.clone().multiplyScalar(.95):new T.Color(0));});[lle,halo].forEach(function(o){o.instanceColor.needsUpdate=true;});}
  function poner(o,i,y,sx,sy){M.compose(p.set(P[i].x,y,P[i].z),q,s.set(sx,sy,sx));o.setMatrixAt(i,M);}
  D.forEach(function(d,i){poner(bas,i,0,1,1);poner(vid,i,.34,1,1);poner(toq,i,0,1,1);poner(halo,i,.05,1,1);});
  pintar();var rot=rotulos(E,cont,capa,(chico?3:7)+1);
  E.actualizar=function(nd){D=nd;pintar();};
  E.setTick(function(t,dt){E.uni.t.value=t;var k=Math.min(1,dt*3);
    for(var i=0;i<n;i++){var d=D[i],a=t>.15+i*.02?1:0,y=.34;ho[i]+=((B.hov===i||ui.sel()===d.k?1:0)-ho[i])*Math.min(1,dt*9);var g=1+ho[i]*.16;
      for(var kk=0;kk<NS;kk++){var q1=i*NS+kk,me=d.seg[kk]?d.seg[kk][1]/100*A*a:0;h[q1]+=(me-h[q1])*k;var al=Math.max(.0001,h[q1]);M.compose(p.set(P[i].x,y,P[i].z),q,s.set(al<.004?.0001:g,al,al<.004?.0001:g));lle.setMatrixAt(q1,M);y+=h[q1];}
      if(d.esp==null||d.color==='fin')poner(aro,i,-20,1,1);else poner(aro,i,.34+d.esp/100*A*Math.min(1,t/1.2),1+ho[i]*.12,1);}
    [lle,aro].forEach(function(o){o.instanceMatrix.needsUpdate=true;});
    var it=[],pone=function(i){it.push({a:D[i].nombre,b:D[i].motivo,c:COL[D[i].color],x:P[i].x,y:A+.5,z:P[i].z});};
    if(B.hov>=0&&D[B.hov])pone(B.hov);var mx=chico?3:7;
    for(i=0;i<n&&mx>0;i++)if(i!==B.hov&&(D[i].color==='mal'||D[i].color==='med')){pone(i);mx--;}
    rot(it);});
  E.start();return E;
}

// ── Ruta ── datos: {paq:[{k,e:estado,f:hay que mirarlo,t:nombre,s:estado y hora}], hechos}
function ruta(T,cont,capa,D,ui){
  var chico=esMovil(cont),n=Math.max(1,D.paq.length),dx=1.42,dz=4,ref=aspecto(cont),filas=1,r=1e9;
  for(var fi=1;fi<=9;fi++){var rr=Math.max((Math.max(9,(Math.ceil(n/fi)-1)*dx)+(fi>1?6.4:4.4))/(KF*ref),((fi-1)*dz*.76+4.8)/KF);if(rr<r*.97){r=rr;filas=fi;}}
  if(filas>1)dz=Math.max(3.6,Math.min(6.4,(KF*r-4.6)/((filas-1)*.74)));
  var pf=Math.ceil(n/filas),W=Math.max(9,(pf-1)*dx);
  var B=base(T,cont,{cam:{r:r,pol:.86,az:0,ty:.4,tz:-.3,fov:FOV,ref:ref,fogNear:r+50,fogFar:r+190},onClick:function(i){ui.onSel(D.paq[i].k);},onLost:ui.onLost}),E=B.E,sc=E.sc,K=window.__cc3dMotor;
  var C=[],i,f;
  for(i=0;i<n;i++){f=Math.floor(i/pf);var c=i-f*pf,x=(pf>1?c/(pf-1)-.5:0)*W;if(f%2)x=-x;C.push(new T.Vector3(x,0,-(f-(filas-1)/2)*dz*-1+Math.sin(x*.42+f)*.34));}
  // tramos de entrada, curvas entre filas y salida
  var G=[];C.forEach(function(v,j){if(j===0)G.push(new T.Vector3(v.x-1.9,0,v.z));G.push(v.clone());var nx=C[j+1];if(nx&&Math.abs(nx.z-v.z)>dz*.5){var sg=Math.sign(v.x)||1;G.push(new T.Vector3(v.x+sg*1.9,0,v.z+(nx.z-v.z)*.24));G.push(new T.Vector3(v.x+sg*1.9,0,v.z+(nx.z-v.z)*.76));}});
  var ul=C[n-1],an=C[n-2]||new T.Vector3(ul.x-1,0,ul.z);G.push(new T.Vector3(ul.x+Math.sign(ul.x-an.x||1)*1.9,0,ul.z));
  var cur=new T.CatmullRomCurve3(G,false,'centripetal'),N=Math.min(900,G.length*9),Q=cur.getSpacedPoints(N),L=cur.getLength();
  // posición de cada paquete sobre la calle
  var U=C.map(function(){return 0;}),ini=0;C.forEach(function(v,j){var mj=1e9,mk=ini;for(var k=ini;k<=N;k++){var d2=Q[k].distanceToSquared(v);if(d2<mj){mj=d2;mk=k;}else if(d2>mj+16)break;}U[j]=mk/N;ini=mk;});
  function cinta(half,y,m){var vs=[],us=[],ix=[];for(var j=0;j<=N;j++){var a=Q[Math.max(0,j-1)],b=Q[Math.min(N,j+1)],vx=b.x-a.x,vz=b.z-a.z,Dd=Math.hypot(vx,vz)||1,nx=-vz/Dd*half,nz=vx/Dd*half;vs.push(Q[j].x+nx,y,Q[j].z+nz,Q[j].x-nx,y,Q[j].z-nz);us.push(j/N,-1,j/N,1);if(j){var o=(j-1)*2;ix.push(o,o+2,o+1,o+1,o+2,o+3);}}
    var g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.setAttribute('uv',new T.Float32BufferAttribute(us,2));g.setIndex(ix);var me=new T.Mesh(g,m);me.layers.set(2);sc.add(me);return me;}
  var mV=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,fog:false,uniforms:{t:E.uni.t,l:{value:L},p:{value:0}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform float t,l,p;varying vec2 vUv;void main(){float v=abs(vUv.y),d=vUv.x*l,h=step(vUv.x,p);vec3 c=vec3(.040,.044,.030);float bo=smoothstep(.9,.94,v)*smoothstep(1.,.98,v);c+=mix(vec3(.10,.105,.075),vec3(.95,.70,.22),h)*bo*1.05;float ce=smoothstep(.1,.05,v)*step(.45,fract(d/1.1));c+=mix(vec3(.16,.16,.12),vec3(.5,.38,.13),h)*ce;float pu=exp(-fract((vUv.x/max(p,.001))-t*.12)*12.)*h*smoothstep(.55,0.,v);c+=vec3(.9,.66,.2)*pu*.22;gl_FragColor=vec4(c,smoothstep(0.,1.,d)*smoothstep(l,l-1.,d));}'});
  cinta(.72,.045,mV);
  var M=new T.Matrix4(),q=new T.Quaternion(),eY=new T.Vector3(0,1,0),p=new T.Vector3(),s=new T.Vector3(),c1=new T.Color();
  function inst(g,m,k,som){var o=new T.InstancedMesh(g,m,k||n);o.castShadow=!!som;o.receiveShadow=!!som;o.frustumCulled=false;sc.add(o);return o;}
  var gB=K.rbox(T,.94,1,.94,.1);gB.translate(0,.5,0);var blo=inst(gB,mat(T,0xffffff,{roughness:.42,metalness:.12}),n,true);
  var gT=K.rbox(T,.62,.03,.62,.01);var tap=inst(gT,new T.MeshBasicMaterial({color:0xffffff,fog:false}));
  var gK=new T.BoxGeometry(1.35,2.4,2.4);gK.translate(0,1.1,.5);var toq=inst(gK,new T.MeshBasicMaterial());toq.visible=false;B.toque=toq;
  var PB=C.map(function(v){return {x:v.x,z:v.z-1.36};});C.forEach(function(v,j){M.compose(p.set(PB[j].x,0,PB[j].z),q,s.set(1,1,1));toq.setMatrixAt(j,M);});
  var ALT=function(d){return d.e==='en_ruta'?.5:1.15;},rom=rombos(T,E,sc,n),h=C.map(function(){return .02;}),ho=C.map(function(){return 0;});
  function pintar(){D.paq.forEach(function(d,j){c1.set(colE(d.e)).multiplyScalar(d.e==='en_ruta'?.6:.75);blo.setColorAt(j,c1);tap.setColorAt(j,c1.clone().multiplyScalar(1.25));});if(blo.instanceColor){blo.instanceColor.needsUpdate=true;tap.instanceColor.needsUpdate=true;}}
  pintar();
  // furgón
  var pi=K.pintada,rb=K.rbox,gv=K.unir(T,[pi(T,rb(T,1.75,1.05,1,.1,1),'#a89f86',-.3,.86,0),pi(T,rb(T,.95,.8,.98,.18,1),'#c8a84b',.92,.72,0),pi(T,rb(T,.3,.34,.86,.08,1),'#0d1210',1.2,.95,0),pi(T,rb(T,2.5,.16,.86,.05,1),'#1b1e14',.1,.32,0)]
    .concat([[-.75,.44],[-.75,-.44],[.85,.44],[.85,-.44]].map(function(w){var cy=new T.CylinderGeometry(.24,.24,.18,16);cy.rotateX(Math.PI/2);return pi(T,cy,'#14160f',w[0],.24,w[1]);})));
  var fur=new T.Mesh(gv,new T.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.1,envMapIntensity:.45}));fur.castShadow=true;var car=new T.Group();car.add(fur);car.scale.setScalar(.94);sc.add(car);
  var gl=new T.PlaneGeometry(4.6,2.6);gl.rotateX(-Math.PI/2);gl.translate(3.5,.09,0);var luz=new T.Mesh(gl,new T.ShaderMaterial({transparent:true,fog:false,depthWrite:false,blending:T.AdditiveBlending,vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vUv;void main(){float y=abs(vUv.y-.5)*2.;float a=smoothstep(.15+vUv.x*.85,0.,y)*pow(max(1.-vUv.x,0.),1.6)*smoothstep(0.,.05,vUv.x);gl_FragColor=vec4(vec3(1.,.82,.45)*a*.32,1.);}'}));car.add(luz);
  // haz sobre el paquete elegido
  var gz=new T.CylinderGeometry(.6,.6,3.4,32,1,true);gz.translate(0,1.7,0);var haz=new T.Mesh(gz,new T.ShaderMaterial({transparent:true,fog:false,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vUv;void main(){gl_FragColor=vec4(vec3(1.,.8,.36)*pow(1.-vUv.y,1.7)*.34,1.);}'}));haz.visible=false;sc.add(haz);
  var rot=rotulos(E,cont,capa,2),u=0,tg=new T.Vector3(),v=new T.Vector3();
  function metaU(){var k=D.hechos;if(k<=0)return Math.max(0,U[0]-.02);if(k>=n)return Math.min(1,U[n-1]+1.1/L);return (U[k-1]+U[k])/2;}
  E.actualizar=function(nd){D=nd;pintar();};
  E.setTick(function(t,dt){E.uni.t.value=t;var k=Math.min(1,dt*2.2),se=ui.sel(),js=-1;u+=(metaU()-u)*Math.min(1,dt*1.6);mV.uniforms.p.value=u;
    for(var j=0;j<n;j++){var d=D.paq[j],es=se&&d.k===se;if(es)js=j;var on=d.e==='en_ruta'||u>=U[j]-.01||t>5;h[j]+=((on?ALT(d):.2)-h[j])*Math.min(1,k*2);ho[j]+=((B.hov===j||es?1:0)-ho[j])*Math.min(1,dt*9);var g=1+ho[j]*.2,y=.02+ho[j]*.16;
      M.compose(p.set(PB[j].x,y,PB[j].z),q,s.set(g,Math.max(.03,h[j]),g));blo.setMatrixAt(j,M);M.compose(p.set(PB[j].x,y+h[j]+.008,PB[j].z),q,s.set(g,1,g));tap.setMatrixAt(j,M);}
    blo.instanceMatrix.needsUpdate=true;tap.instanceMatrix.needsUpdate=true;
    var Lr=[];D.paq.forEach(function(d,j){if(d.f&&PB[j])Lr.push({x:PB[j].x,y:h[j],z:PB[j].z});});rom(Lr,t,1);
    var uu=Math.max(0,Math.min(1,u));cur.getPointAt(uu,v);cur.getTangentAt(uu,tg);car.position.set(v.x,.06+Math.sin(t*9)*.012,v.z);car.rotation.y=Math.atan2(-tg.z,tg.x);
    haz.visible=js>=0;if(js>=0)haz.position.set(PB[js].x,h[js],PB[js].z);
    var it=[],w=B.hov>=0&&D.paq[B.hov]?B.hov:js;if(w>=0){var dd=D.paq[w];it.push({a:dd.t,m:dd.k,b:dd.s,c:colE(dd.e),x:PB[w].x,y:h[w]+(dd.f?1.1:.6),z:PB[w].z});}
    rot(it);});
  E.start();return E;
}

// ── Todos ── datos: {paq:[{k,men,e,f,t,s}] ordenados por mensajero, est:estado elegido o null}
function todos(T,cont,capa,D,ui){
  var K=window.__cc3dMotor,chico=esMovil(cont),ref,n=D.paq.length,dx=1.26,R=chico?5:6,sep=chico?3:4.6,front=chico?10:8.2,G=[],porM={};
  D.paq.forEach(function(d,i){var g=porM[d.men];if(!g){g=porM[d.men]={men:d.men,ids:[]};G.push(g);}g.ids.push(i);});
  G.sort(function(a,b){return b.ids.length-a.ids.length;});G.forEach(function(g){g.w=Math.ceil(g.ids.length/R)*dx+.5;});
  var dep=R*dx+.5,mej=null,tw=G.reduce(function(a,g){return a+Math.max(g.w,chico?5:6)+sep;},0),mw=G.reduce(function(a,g){return Math.max(a,g.w);},0);
  // Un marco por mensajero, repartidos en calles. El alto del cuadro crece con la cantidad para que los bloques no se achiquen.
  function repartir(W){var fs=[];G.forEach(function(g){var a=Math.max(g.w,chico?5:6);for(var i=0;i<fs.length;i++)if(fs[i].w+a+sep<=W+.01){fs[i].w+=a+sep;fs[i].g.push(g);return;}fs.push({w:a,g:[g]});});return fs;}
  var px=chico?6.4:10.4,an0=cont.clientWidth||900,W=Math.max(mw,Math.min(tw,an0/px-6)),fs=repartir(W);
  W=fs.reduce(function(a,f){return Math.max(a,f.w);},0);var ppu=Math.min(px*1.5,an0/(W+6));
  cont.parentNode.style.height=Math.round(Math.max(chico?300:400,Math.min(1700,(fs.length*(dep+front)*(chico?.76:.72)+3)*ppu)))+'px';ref=Math.max(.2,Math.min(4.2,an0/(cont.clientHeight||600)));
  mej={r:Math.max((W+(chico?5:9.5))/(KF*ref),(fs.length*(dep+front)*(chico?.76:.7)+2.6)/KF),W:W,fs:fs};
  var E0=Math.min(1,62/mej.W,225/mej.r),B=base(T,cont,{cam:{bloom:.16,bloomTh:1.5,exp:1.0,r:mej.r*E0,pol:.84,az:0,ty:0,tz:.4,fov:FOV,ref:ref,quieto:true,fogNear:mej.r*E0+60,fogFar:mej.r*E0+220},onClick:function(i){ui.onSel(D.paq[i].k,D.paq[i].men);},onLost:ui.onLost}),E=B.E;
  var gr=new T.Group();gr.scale.setScalar(E0);E.sc.add(gr);
  var M=new T.Matrix4(),q=new T.Quaternion(),p=new T.Vector3(),s=new T.Vector3(),c1=new T.Color(),osc=new T.Color('#23271b'),P=[];
  function inst(g,m,k){var o=new T.InstancedMesh(g,m,k);o.frustumCulled=false;o.receiveShadow=false;gr.add(o);return o;}
  var gp=K.rbox(T,1,1,1,.04);gp.translate(0,.5,0);var pla=inst(gp,mat(T,0x343928,{metalness:.45,roughness:.5}),G.length),nF=mej.fs.length,mar=inst(gp.clone(),mat(T,0x6b5c2c,{metalness:.3,roughness:.6}),G.length),pat=inst(gp.clone(),mat(T,0x1b1f14,{metalness:.2,roughness:.9}),G.length);
  mej.fs.forEach(function(f,fi){var ex=f.g.length>1?Math.min(sep*1.6,(mej.W-f.w)/(f.g.length-1)):0,x=-(f.w+ex*(f.g.length-1))/2,z=(fi-(nF-1)/2)*(dep+front)-front*.35;f.g.forEach(function(g){var an=Math.max(g.w,chico?5:6);g.x=x+an/2;g.z=z;g.an=an;x+=an+sep+ex;var i=G.indexOf(g),mz=z+front*.31,mw2=an+sep*.62,md=dep+front*.8;M.compose(p.set(g.x,-.42,mz),q,s.set(mw2+.5,.2,md+.6));mar.setMatrixAt(i,M);M.compose(p.set(g.x,-.1,mz),q,s.set(mw2,.12,md));pat.setMatrixAt(i,M);M.compose(p.set(g.x,0,g.z),q,s.set(g.w,.16,dep));pla.setMatrixAt(i,M);
      g.ids.forEach(function(id,j){P[id]={x:g.x-g.w/2+.25+dx*.5+Math.floor(j/R)*dx,z:g.z-dep/2+.25+dx*.5+(j%R)*dx};});});});
  var gB=chico||n>3200?new T.BoxGeometry(.92,1,.92):K.rbox(T,.96,1,.96,.09,1);gB.translate(0,.5,0);var blo=inst(gB,mat(T,0xffffff,{roughness:.6,metalness:0,envMapIntensity:.45}),n);
  var gK=new T.BoxGeometry(dx,1.2,dx);gK.translate(0,.6,0);var toq=inst(gK,new T.MeshBasicMaterial(),n);toq.visible=false;B.toque=toq;P.forEach(function(v,i){M.compose(p.set(v.x,.1,v.z),q,s.set(1,1,1));toq.setMatrixAt(i,M);});
  var gz=new T.CylinderGeometry(.75,.75,7,28,1,true);gz.translate(0,3.5,0);var haz=new T.Mesh(gz,new T.ShaderMaterial({transparent:true,fog:false,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vUv;void main(){gl_FragColor=vec4(vec3(1.,.85,.45)*pow(1.-vUv.y,1.7)*.6,1.);}'}));haz.visible=false;gr.add(haz);
  var h=P.map(function(){return 0;}),ver=[],marc=[],rom=rombos(T,E,gr,Math.min(n,900)),vivo=true;
  function pintar(){marc=[];D.paq.forEach(function(d,i){var on=!D.est||(D.est==='mirar'?d.f:d.e===D.est);ver[i]=on;c1.set(colE(d.e)).multiplyScalar(d.e==='en_ruta'?.5:.62);if(!on)c1.multiplyScalar(.3).lerp(osc,.8);blo.setColorAt(i,c1);if(d.f&&on&&D.est==='mirar')marc.push(i);});blo.instanceColor.needsUpdate=true;vivo=true;}
  pintar();
  // nombres delante de cada grupo
  capa.innerHTML='';var cr=document.createElement('div'),cn=document.createElement('div');capa.appendChild(cn);capa.appendChild(cr);
  var nom=G.map(function(g){var d=document.createElement('div');d.className='sv3-n';var b=document.createElement('b');b.textContent=ui.nombre?ui.nombre(g.men):g.men;d.appendChild(b);g.sub=document.createElement('span');d.appendChild(g.sub);d.style.cursor='pointer';d.style.pointerEvents='auto';d.onclick=function(){ui.onGrupo&&ui.onGrupo(g.men);};cn.appendChild(d);return d;}),rot=rotulos(E,cont,cr,1),v=new T.Vector3(),v2=new T.Vector3(),cam='';
  function nombres(){var kk=E.cam.position.x.toFixed(2)+E.cam.position.y.toFixed(2)+E.cam.position.z.toFixed(2)+E.tam().w+'x'+E.tam().h;if(kk===cam)return;cam=kk;G.forEach(function(g,i){var a=window.__cc3dMotor.proyectar(E,v.set((g.x-g.an/2-sep*.26)*E0,0,(g.z+dep/2+.6)*E0),cont),b=window.__cc3dMotor.proyectar(E,v2.set((g.x+g.an/2+sep*.26)*E0,0,(g.z+dep/2+.6)*E0),cont);
      nom[i].style.width=Math.max(20,b.x-a.x+6).toFixed(0)+'px';nom[i].style.transform='translate3d('+(a.x-3).toFixed(1)+'px,'+a.y.toFixed(1)+'px,0)';});}
  function cuentas(){var c={};D.paq.forEach(function(d){var x=c[d.men]=c[d.men]||{n:0,e:0,f:0};x.n++;if(d.e==='entregado')x.e++;if(D.est&&(D.est==='mirar'?d.f:d.e===D.est))x.f++;});G.forEach(function(g){var x=c[g.men]||{n:0,e:0,f:0};g.sub.textContent=D.est?(x.f||'0')+' de '+x.n:x.e+' de '+x.n;g.sub.style.opacity=D.est&&!x.f?.45:1;});}
  cuentas();
  var hAnt=-1;
  E.actualizar=function(nd){D=nd;pintar();cuentas();};
  E.setTick(function(t,dt){E.uni.t.value=t;var se=ui.sel(),js=-1,k=Math.min(1,dt*4.5);
    if(B.hov!==hAnt){hAnt=B.hov;vivo=true;}if(t<3)vivo=true;
    if(vivo){var mv=false;for(var i=0;i<n;i++){var d=D.paq[i],hv=B.hov===i,on=ui.rapido||t>.1+(P[i].x+mej.W/2)/mej.W*.9,me=!on?.02:(ver[i]?(d.e==='en_ruta'?.7:1.45):.12)*(hv?1.4:1);if(Math.abs(me-h[i])>.003){h[i]+=(me-h[i])*(ui.rapido&&t<.2?1:k);mv=true;}M.compose(p.set(P[i].x,.16,P[i].z),q,s.set(1,Math.max(.02,h[i]),1));blo.setMatrixAt(i,M);}blo.instanceMatrix.needsUpdate=true;vivo=mv;}
    if(se)for(i=0;i<n;i++)if(D.paq[i].k===se){js=i;break;}haz.visible=js>=0;if(js>=0)haz.position.set(P[js].x,.16+h[js],P[js].z);
    rom(marc.map(function(i){return {x:P[i].x,y:.16+h[i],z:P[i].z};}),t,chico?1.5:1.25);nombres();
    var w=B.hov>=0&&D.paq[B.hov]?B.hov:js,it=[];if(w>=0){var dd=D.paq[w];it.push({a:dd.t,m:dd.k,b:dd.s,c:colE(dd.e),x:P[w].x*E0,y:(h[w]+1.2)*E0,z:P[w].z*E0});}rot(it);});
  E.start();return E;
}
window.__seg3d={flota:flota,ruta:ruta,todos:todos,EST:EST};
})();

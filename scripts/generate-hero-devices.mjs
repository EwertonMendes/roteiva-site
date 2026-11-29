import {writeFileSync,mkdirSync} from 'node:fs';
function generate(kind){
 const doc={asset:{version:"2.0",generator:"Roteiva Studio / original device assets v2"},scene:0,scenes:[{nodes:[0]}],nodes:[],meshes:[],materials:[],accessors:[],bufferViews:[],buffers:[],animations:[]};
 const chunks=[];let offset=0;
 function addArray(arr,type,componentType,target,bounds=false){let raw=new Uint8Array(arr.buffer,arr.byteOffset,arr.byteLength), pad=(4-raw.length%4)%4;let view={buffer:0,byteOffset:offset,byteLength:raw.length};if(target)view.target=target;doc.bufferViews.push(view);chunks.push(raw);if(pad)chunks.push(new Uint8Array(pad));offset+=raw.length+pad;const n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[type];let a={bufferView:doc.bufferViews.length-1,componentType,count:arr.length/n,type};if(bounds){a.min=Array(n).fill(Infinity);a.max=Array(n).fill(-Infinity);for(let i=0;i<arr.length;i++){a.min[i%n]=Math.min(a.min[i%n],arr[i]);a.max[i%n]=Math.max(a.max[i%n],arr[i]);}}doc.accessors.push(a);return doc.accessors.length-1;}
 function mat(name,color,metal,rough){doc.materials.push({name,pbrMetallicRoughness:{baseColorFactor:[...color,1],metallicFactor:metal,roughnessFactor:rough}});return doc.materials.length-1}
 const aluminum=mat("Graphite satin anodized aluminium",[.23,.24,.255],.91,.29), polished=mat("Diamond cut edge",[.35,.365,.39],.95,.20), deck=mat("Graphite keyboard deck",[.13,.14,.15],.78,.42), glass=mat("Obsidian display glass",[.008,.009,.011],.12,.17), key=mat("Matte charcoal keycaps",[.025,.026,.029],.05,.50), ink=mat("Key legends",[.65,.66,.67],0,.78), seam=mat("Recessed ports and seams",[.009,.010,.012],.13,.61), lens=mat("Camera optical glass",[.018,.032,.047],.55,.12), screen=mat("Replaceable display",[.06,.06,.06],0,.85), rubber=mat("Rubber feet",[.026,.026,.026],0,.82);
 function node(name,parent,translation){let n={name};if(translation)n.translation=translation;let i=doc.nodes.push(n)-1;if(parent!==null)(doc.nodes[parent].children??=[]).push(i);return i;}
 const root=node(kind==="notebook"?"Notebook":"Tablet",null), batches=new Map();
 function batch(parent,material,name){let id=parent+"|"+material+"|"+name;if(!batches.has(id))batches.set(id,{parent,material,name,p:[],n:[],uv:[],idx:[]});return batches.get(id);}
 function meshVertex(b,p,n,uv=[0,0]){const i=b.p.length/3;b.p.push(...p);b.n.push(...n);b.uv.push(...uv);return i;}
 const ident=(x,y,z)=>[x,y,z], horizontal=(x,y,z)=>[x,z,-y], side=(x,y,z)=>[z,y,-x];
 function slab(parent,material,name,w,h,d,r,bevel,pos=[0,0,0],transform=ident,steps=7){
   const b=batch(parent,material,name);const n=4*(steps+1), start=b.p.length/3;
   const radius=Math.min(r,w/2-.00001,h/2-.00001), bev=Math.min(bevel,d/2*.95,radius*.8);
   const rings=[[-d/2,bev,-Math.PI/2],[-d/2+bev*(1-Math.SQRT1_2),bev*(1-Math.SQRT1_2),-Math.PI/4],[-d/2+bev,0,0],[d/2-bev,0,0],[d/2-bev*(1-Math.SQRT1_2),bev*(1-Math.SQRT1_2),Math.PI/4],[d/2,bev,Math.PI/2]];
   const add=(x,y,z,nx,ny,nz)=>{const p=transform(x,y,z), nn=transform(nx,ny,nz);return meshVertex(b,p.map((v,i)=>v+pos[i]),nn);};
   for(const [z,inset,angle] of rings){for(let c=0;c<4;c++){const cx=(c===0||c===3?1:-1)*(w/2-radius),cy=(c<2?1:-1)*(h/2-radius);for(let j=0;j<=steps;j++){let a=(c+j/steps)*Math.PI/2,dx=Math.cos(a),dy=Math.sin(a),rr=radius-inset;add(cx+rr*dx,cy+rr*dy,z,dx*Math.cos(angle),dy*Math.cos(angle),Math.sin(angle));}}}
   for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){let a=start+k*n+j,bb=start+k*n+(j+1)%n,c=a+n,e=bb+n;b.idx.push(a,bb,e,a,e,c);}
   const back=add(0,0,-d/2,0,0,-1),front=add(0,0,d/2,0,0,1);for(let j=0;j<n;j++){let k=(j+1)%n;b.idx.push(back,start+k,start+j);let end=start+(rings.length-1)*n;b.idx.push(front,end+j,end+k);}
 }
 function quad(parent,material,name,w,h,z,y=0,x=0){const b=batch(parent,material,name),i=b.p.length/3;[[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]].forEach((p,j)=>meshVertex(b,p,[0,0,1],[[0,1],[1,1],[1,0],[0,0]][j]));b.idx.push(i,i+1,i+2,i,i+2,i+3);}
 function topRect(parent,material,name,x,z,w,d,y){const b=batch(parent,material,name),i=b.p.length/3;[[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]].forEach(p=>meshVertex(b,p,[0,1,0]));b.idx.push(i,i+1,i+2,i,i+2,i+3);}
 const font={A:["01110","10001","11111","10001","10001"],B:["11110","10001","11110","10001","11110"],C:["01111","10000","10000","10000","01111"],D:["11110","10001","10001","10001","11110"],E:["11111","10000","11110","10000","11111"],F:["11111","10000","11110","10000","10000"],G:["01111","10000","10111","10001","01111"],H:["10001","10001","11111","10001","10001"],I:["111","010","010","010","111"],J:["00111","00010","00010","10010","01100"],K:["10001","10010","11100","10010","10001"],L:["10000","10000","10000","10000","11111"],M:["10001","11011","10101","10001","10001"],N:["10001","11001","10101","10011","10001"],O:["01110","10001","10001","10001","01110"],P:["11110","10001","11110","10000","10000"],Q:["01110","10001","10101","10010","01101"],R:["11110","10001","11110","10010","10001"],S:["01111","10000","01110","00001","11110"],T:["11111","00100","00100","00100","00100"],U:["10001","10001","10001","10001","01110"],V:["10001","10001","10001","01010","00100"],W:["10001","10001","10101","11011","10001"],X:["10001","01010","00100","01010","10001"],Y:["10001","01010","00100","00100","00100"],Z:["11111","00010","00100","01000","11111"],"0":["01110","10011","10101","11001","01110"],"1":["010","110","010","010","111"],"2":["11110","00001","01110","10000","11111"],"3":["11110","00001","01110","00001","11110"],"4":["10010","10010","11111","00010","00010"],"5":["11111","10000","11110","00001","11110"],"6":["01110","10000","11110","10001","01110"],"7":["11111","00010","00100","01000","01000"],"8":["01110","10001","01110","10001","01110"],"9":["01110","10001","01111","00001","01110"],"-":["000","000","111","000","000"]};
 function label(parent,letter,x,z,y){const f=font[letter];if(!f)return;let s=.012;f.forEach((row,j)=>[...row].forEach((v,k)=>{if(v==="1")topRect(parent,ink,"Keyboard_Legends",x+(k-(row.length-1)/2)*s,z+(j-2)*s,s*.82,s*.82,y);}));}
 function animation(name,target,path,times,values){const inp=addArray(new Float32Array(times),"SCALAR",5126,undefined,true),out=addArray(new Float32Array(values),path==="rotation"?"VEC4":"VEC3",5126);doc.animations.push({name,samplers:[{input:inp,output:out,interpolation:"LINEAR"}],channels:[{sampler:0,target:{node:target,path}}]});}
 const qx=a=>[Math.sin(a/2),0,0,Math.cos(a/2)],qy=a=>[0,Math.sin(a/2),0,Math.cos(a/2)];
 if(kind==="notebook"){
   const body=node("Notebook_Body",root), lid=node("Notebook_Lid",root,[0,.064,-1.40]);
   slab(body,aluminum,"Unibody_Chassis",4.60,3.02,.126,.14,.033,[0,-.04,.06],horizontal);
   slab(body,polished,"Machined_Perimeter",4.585,3.005,.019,.132,.007,[0,.029,.06],horizontal);
   slab(body,aluminum,"Palm_Rest",4.55,2.97,.025,.128,.009,[0,.046,.06],horizontal);
   slab(body,seam,"Keyboard_Recess",3.57,1.37,.009,.061,.003,[0,.061,-.48],horizontal);
   slab(body,deck,"Keyboard_Well",3.52,1.32,.008,.048,.003,[0,.066,-.48],horizontal);
   const rows=[["1","2","3","4","5","6","7","8","9","0","-"],["Q","W","E","R","T","Y","U","I","O","P"],["A","S","D","F","G","H","J","K","L"],["Z","X","C","V","B","N","M"]];
   for(let i=0;i<13;i++)slab(body,key,"Keyboard_Keycaps",.237,.119,.026,.022,.007,[(i-6)*.258,.084,-1.075],horizontal,3);
   for(let row=0;row<4;row++){let z=-.855+row*.238;let chars=rows[row],start=-1.38+row*.09;chars.forEach((char,i)=>{let x=start+i*.247;slab(body,key,"Keyboard_Keycaps",.222,.212,.032,.025,.009,[x,.085,z],horizontal,3);label(body,char,x,z,.102);});const right=start+(chars.length-1)*.247+.16, remaining=1.70-right;if(remaining>.13)slab(body,key,"Keyboard_Keycaps",remaining-.035,.212,.032,.024,.008,[right+(remaining-.035)/2,.085,z],horizontal,3);let left=start-.16+1.70;if(left>.15)slab(body,key,"Keyboard_Keycaps",left-.035,.212,.032,.023,.008,[-1.70+(left-.035)/2,.085,z],horizontal,3);}
   const bottomKeys=[[-1.54,.29],[-1.19,.30],[-.83,.31],[-.02,1.19],[.82,.28],[1.15,.25],[1.48,.31]];
   for(const [x,w] of bottomKeys)slab(body,key,"Keyboard_Keycaps",w,.185,.031,.024,.008,[x,.085,.10],horizontal,3);
   slab(body,seam,"Trackpad_Outline",1.99,1.015,.009,.065,.003,[0,.062,.875],horizontal);
   slab(body,aluminum,"Trackpad_Surface",1.955,.980,.009,.055,.003,[0,.066,.875],horizontal);
   for(let sideSign of [-1,1]){for(let i=0;i<6;i++)for(let j=0;j<27;j++)topRect(body,seam,"Speaker_Perforations",sideSign*(1.88+i*.050),-.99+j*.043,.012,.015,.060);
   for(const z of [-.79,-.38])slab(body,seam,"USB_C_Ports",.265,.055,.006,.026,.002,[sideSign*2.296,-.035,z],side,5);}
   for(const x of [-1.88,1.88])for(const z of [-1.10,1.23])slab(body,rubber,"Feet",.34,.34,.026,.165,.007,[x,-.113,z],horizontal,8);
   slab(body,seam,"Hinge",3.78,.15,.10,.047,.026,[0,.016,-1.399],horizontal);
   slab(lid,aluminum,"Display_Enclosure",4.59,2.91,.084,.145,.027,[0,1.455,0]);
   slab(lid,polished,"Display_Machined_Edge",4.572,2.893,.014,.137,.005,[0,1.455,.045]);
   slab(lid,glass,"Display_Bezel",4.536,2.86,.019,.127,.007,[0,1.455,.055]);
   quad(lid,screen,"Notebook_Screen",4.28,2.675,.066,1.445);
   slab(lid,seam,"Webcam_Recess",.066,.066,.006,.032,.002,[0,2.844,.067],ident,8);
   slab(lid,lens,"Webcam_Lens",.034,.034,.006,.016,.002,[0,2.844,.071],ident,8);
   animation("open_lid",lid,"rotation",[0,.5,1], [ ...qx(1.35),...qx(.55),...qx(-.12)]);
   animation("turn_three_quarter",root,"rotation",[0,1],[...qy(0),...qy(-.62)]);
   animation("idle_float",root,"translation",[0,1,2],[0,0,0,0,.045,0,0,0,0]);
 }else{
   const body=node("Tablet_Body",root);
   slab(body,aluminum,"Tablet_Unibody",1.94,2.48,.075,.128,.024);
   slab(body,polished,"Tablet_Diamond_Edge",1.93,2.47,.012,.123,.004,[0,0,.038]);
   slab(body,glass,"Tablet_Display_Glass",1.902,2.44,.016,.115,.006,[0,0,.047]);
   quad(body,screen,"Tablet_Screen",1.73,2.21,.057);
   slab(body,lens,"Front_Camera",.032,.032,.006,.015,.002,[0,1.17,.058],ident,8);
   slab(body,deck,"Rear_Camera_Plate",.30,.30,.047,.075,.012,[-.70,.94,-.045]);
   for(const [x,y] of [[-.755,.99],[-.645,.89]]){slab(body,polished,"Rear_Lens_Ring",.104,.104,.034,.051,.008,[x,y,-.084],ident,8);slab(body,lens,"Rear_Lens",.079,.079,.025,.039,.006,[x,y,-.102],ident,8);}
   slab(body,aluminum,"Power_Button",.105,.018,.026,.008,.004,[.58,1.24,0],horizontal,4);
   for(let y of [.8,.58])slab(body,polished,"Volume_Buttons",.18,.021,.023,.010,.004,[.97,y,0],side,4);
   animation("tilt_reveal",root,"rotation",[0,.5,1],[...qy(-.75),...qy(-.3),...qy(0)]);
   animation("idle_float",root,"translation",[0,1,2],[0,0,0,0,.04,0,0,0,0]);
 }
 let tris=0;
 for(const b of batches.values()){
   if(!b.idx.length)continue;
   const count=b.p.length/3,idx=count<65536?new Uint16Array(b.idx):new Uint32Array(b.idx);
   const pos=addArray(new Float32Array(b.p),"VEC3",5126,34962,true),normal=addArray(new Float32Array(b.n),"VEC3",5126,34962),uv=addArray(new Float32Array(b.uv),"VEC2",5126,34962),indices=addArray(idx,"SCALAR",count<65536?5123:5125,34963);
   const m=doc.meshes.push({name:b.name,primitives:[{attributes:{POSITION:pos,NORMAL:normal,TEXCOORD_0:uv},indices,material:b.material}]})-1;const n=node(b.name,b.parent);doc.nodes[n].mesh=m;tris+=b.idx.length/3;
 }
 doc.buffers.push({byteLength:offset});
 const jsonStr=JSON.stringify(doc), jsonRaw=new Uint8Array([...jsonStr].map(c=>c.charCodeAt(0))),jl=(jsonRaw.length+3)&~3,total=12+8+jl+8+offset,out=new Uint8Array(total),dv=new DataView(out.buffer);
 dv.setUint32(0,0x46546c67,true);dv.setUint32(4,2,true);dv.setUint32(8,total,true);dv.setUint32(12,jl,true);dv.setUint32(16,0x4e4f534a,true);out.fill(32,20,20+jl);out.set(jsonRaw,20);dv.setUint32(20+jl,offset,true);dv.setUint32(24+jl,0x004e4942,true);let at=28+jl;for(const c of chunks){out.set(c,at);at+=c.length;}
 return {out,stats:{bytes:out.length,triangles:tris,meshes:doc.meshes.length,nodes:doc.nodes.length,animations:doc.animations.map(a=>a.name)}};
}
mkdirSync('public/cinematic/models',{recursive:true});
for(const kind of ['notebook','tablet']){const {out,stats}=generate(kind);writeFileSync('public/cinematic/models/'+kind+'-hero-v2.glb',out);console.log(kind,stats);}

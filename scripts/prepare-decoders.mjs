import {mkdir,copyFile} from 'node:fs/promises';
const dir='public/cinematic/decoders';
await mkdir(dir,{recursive:true});
for(const name of ['basis_transcoder.js','basis_transcoder.wasm'])await copyFile('node_modules/three/examples/jsm/libs/basis/'+name,dir+'/'+name);

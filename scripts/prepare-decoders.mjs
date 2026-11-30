import {mkdir,copyFile,readFile} from 'node:fs/promises';
const version=JSON.parse(await readFile('node_modules/three/package.json','utf8')).version;
if(version!=='0.182.0')throw Error('Update the versioned decoder path and manifest when upgrading Three.js');
for(const dir of ['public/cinematic/decoders','public/cinematic/versioned/three-'+version]){
 await mkdir(dir,{recursive:true});
 for(const name of ['basis_transcoder.js','basis_transcoder.wasm'])await copyFile('node_modules/three/examples/jsm/libs/basis/'+name,dir+'/'+name);
}

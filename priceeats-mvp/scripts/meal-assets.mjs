// Serve all inference resources locally. A model outage must not disable menu search.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, mkdirSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve,basename,dirname } from 'node:path';
import { tmpdir } from 'node:os';
const root=resolve('out/vision');
mkdirSync(root,{recursive:true});
const tmp=mkdtempSync(resolve(tmpdir(),'pe-runtime-'));
const mirror='https://raw.githubusercontent.com/second-state/tencent-tensorflow-scf/49428f1ab91a0ea7716921e4b61e7b4e514ca34f/src/';
async function asset(name,sha,size,out) {
  const response=await fetch(mirror+name,{signal:AbortSignal.timeout(45000)});
  if(!response.ok) throw Error('model '+response.status);
  const b=Buffer.from(await response.arrayBuffer());
  if(b.length!==size||createHash('sha1').update('blob '+size+'\0').update(b).digest('hex')!==sha)throw Error('asset verification');
  writeFileSync(resolve(root,out),b);
}
function runtime(pkg,version,pick){
  const dir=mkdtempSync(resolve(tmp,'tf-'));
  const opts={cwd:dir,timeout:70000,encoding:'utf8'};
  const file=execFileSync('npm',['pack',pkg+'@'+version,'--silent','--ignore-scripts','--fetch-retries=1'],opts).trim();
  execFileSync('tar',['-xzf',file],opts);
  const dist=resolve(dir,'package/dist');
  if(pkg.endsWith('-tflite')) {
    for(const f of readdirSync(resolve(dir,'package'),{recursive:true}).filter(n=>/wasm$|wasm.*js$|_cc.*js$/.test(n))){
      copyFileSync(resolve(dir,'package',f),resolve(root,basename(f)));
    }
  }
  for(const f of readdirSync(dist,{recursive:true}).filter(pick)){
    mkdirSync(dirname(resolve(root,f)),{recursive:true});
    copyFileSync(resolve(dist,f),resolve(root,f));
    if(f.includes('/'))copyFileSync(resolve(dist,f),resolve(root,basename(f)));
  }
}
let stage='model';
try {
  await Promise.all([asset('lite-model_aiy_vision_classifier_food_V1_1.tflite','4566976bc5a919e1936aa8717823a116f199f84f',21151551,'food-v1.tflite'),asset('aiy_food_V1_labelmap.txt','1c8df311c0bb5b02a34a6b70bcf053a2cf24fe09',25189,'labels.txt')]);
  stage='tfjs';
  runtime('@tensorflow/tfjs','4.9.0',f=>f==='tf.min.js');
  stage='tflite';
  runtime('@tensorflow/tfjs-tflite','0.0.1-alpha.9',f=>f==='tf-tflite.min.js'||/tflite_web_api_cc.*\.(wasm|js)$/.test(f));
  const files=readdirSync(root);
  if(!['tf.min.js','tf-tflite.min.js'].every(f=>files.includes(f))||!files.some(f=>f.endsWith('.wasm')))throw Error('runtime files');
  writeFileSync(resolve(root,'NOTICE.txt'),'Google AIY Vision Classifier Food V1, TensorFlow.js 4.9.0 and TFJS TFLite 0.0.1-alpha.9. Copyright Google LLC and TensorFlow Authors. Apache License 2.0. See LICENSE.txt. https://www.kaggle.com/models/google/aiy/tfLite/vision-classifier-food-v1/1\nDish names only. Never infer nutrients or allergens from image predictions.');
  stage='ready';
} catch(err){console.warn('Local photo support unavailable:',stage,err.message)}
finally{rmSync(tmp,{recursive:true,force:true})}
writeFileSync(resolve(root,'availability.json'),JSON.stringify({available:stage==='ready'}));
if(process.env.CF_PAGES_BRANCH==='feature/meal-mark-estimate-1219'){
  // Non-production smoke test using the TensorFlow examples food fixture.
  const sample='https://raw.githubusercontent.com/tensorflow/examples/2cd83cb865498a4d5edda2d2bdbd827d21c272fd/tensorflow_examples/lite/model_maker/core/data_util/testdata/searcher_images/food/burger.jpg';
  let fixture='';
  try{
    const buf=Buffer.from(await (await fetch(sample,{signal:AbortSignal.timeout(12000)})).arrayBuffer());
    if(buf.length===30300)fixture='data:image/jpeg;base64,'+buf.toString('base64');
  }catch{}
  writeFileSync(resolve(root,'check.html'),'<meta charset="utf-8"><pre>'+stage+'</pre><img width="224" src="'+fixture+'"><output>loading</output><script src="local.js"></script><script>const o=document.querySelector("output");(async()=>{try{const img=document.querySelector("img");await img.decode();const a=await window.recognizeMeal(img);o.textContent=JSON.stringify(a)}catch(e){o.textContent=e.message}})()</script>');
}
// Generate both install sizes from the same scalable lens used by the header.
const {default:sharp}=await import('sharp');
for(const size of [192,512]){
 const inset=Math.round(size*.14);
 const icon=await sharp('public/icon.svg',{density:800}).resize(size-2*inset).png().toBuffer();
 await sharp({create:{width:size,height:size,channels:3,background:'#fffcf4'}}).composite([{input:icon}]).png().toFile(resolve('out/icon-'+size+'.png'));
}

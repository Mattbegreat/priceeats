// Local image classification only. No bytes, labels or descriptions are sent out.
(() => {
  const root='/vision/';
  const script=src=>new Promise((ok,fail)=>{
    const node=document.createElement('script');
    node.src=root+src;
    node.onload=ok;
    node.onerror=()=>fail(Error('runtime'));
    document.head.appendChild(node);
  });
  let loading;
  async function open(){
    await script('tf.min.js');
    await script('tf-tflite.min.js');
    const {tf,tflite}=window;
    await tf.setBackend('cpu');await tf.ready();
    tflite.setWasmPath(location.origin+root);
    const [model,labels]=await Promise.all([
      tflite.loadTFLiteModel(root+'food-v1.tflite',{numThreads:1}),
      fetch(root+'labels.txt').then(r=>r.text()).then(s=>s.trim().split(/\r?\n/))
    ]);
    return {tf,model,labels};
  }
  window.recognizeMeal=async image=>{
    const {tf,model,labels}=await (loading??=open().catch(e=>{loading=null;throw e}));
    const {shape,dtype}=model.inputs[0];
    const canvas=document.createElement('canvas');
    canvas.height=shape[1];canvas.width=shape[2];
    const w=image.naturalWidth||image.width,h=image.naturalHeight||image.height,side=Math.min(w,h);
    canvas.getContext('2d').drawImage(image,(w-side)/2,(h-side)/2,side,side,0,0,canvas.width,canvas.height);
    return tf.tidy(()=>{
      const raw=tf.browser.fromPixels(canvas).expandDims(0);
      const output=model.predict(dtype==='float32'?raw.toFloat().div(255):raw);
      const t=output.dataSync?output:Object.values(output)[0];
      const scores=Array.from(t.dataSync());
      if(scores.length!==labels.length||!scores.every(Number.isFinite))throw Error('label mismatch');
      return scores.map((score,i)=>({name:labels[i],score:t.dtype==='int32'?score/255:score}))
        .sort((a,b)=>b.score-a.score).slice(0,3);
    });
  };
})();

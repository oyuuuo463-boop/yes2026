let asr = null;
self.onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.type === 'load') {
      const T = await import(m.url);
      T.env.allowLocalModels = false;
      let device = 'wasm';
      if (m.webgpu && self.navigator && navigator.gpu) { try { const a = await navigator.gpu.requestAdapter(); if (a) device = 'webgpu'; } catch (_) {} }
      const dtype = device === 'webgpu' ? { encoder_model: 'fp32', decoder_model_merged: 'q4' } : { encoder_model: 'q8', decoder_model_merged: 'q8' };
      try {
        asr = await T.pipeline('automatic-speech-recognition', m.model, { device, dtype, progress_callback: (p) => self.postMessage({ type: 'progress', p }) });
      } catch (err) {
        if (device !== 'wasm') { device = 'wasm'; asr = await T.pipeline('automatic-speech-recognition', m.model, { device, dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' }, progress_callback: (p) => self.postMessage({ type: 'progress', p }) }); }
        else throw err;
      }
      self.postMessage({ type: 'ready', device });
    } else if (m.type === 'run') {
      const out = await asr(m.audio, { language: 'arabic', task: 'transcribe', chunk_length_s: 30, stride_length_s: 5 });
      self.postMessage({ type: 'result', id: m.id, text: (out && out.text) || '' });
    }
  } catch (err) {
    self.postMessage({ type: 'error', id: m.id, msg: String((err && err.message) || err) });
  }
};

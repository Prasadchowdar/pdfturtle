export default {
  server: { proxy: { '/api': 'http://localhost:5179' } },
  // gs-worker.js is an ES module (the Ghostscript loader uses import.meta.url).
  worker: { format: 'es' },
};

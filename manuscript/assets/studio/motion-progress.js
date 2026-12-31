// One origin-local record for the standalone lab and the Studio iframe.
const PlcMotionProgress = (() => {
  const key = 'plc-motion-assessment-v1';
  function read() {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      if (data && typeof data.source==='string' && Number.isInteger(data.best) &&
          data.best>=0 && data.best<=100 && Array.isArray(data.last?.checks) &&
          data.last.checks.length===10 && data.last.checks.every(c=>typeof c?.name==='string' && typeof c.pass==='boolean')) return data;
    } catch {}
    return null;
  }
  function record(previous,report) {
    if (report.draft!=='练习稿' || report.mode!=='full' || report.checks.length!==10) return previous;
    const score = report.checks.filter(c=>c.pass).length*10;
    return {source:report.source,last:report,best:Math.max(previous?.best||0,score),score,
      attempts:(previous?.attempts||0)+1};
  }
  function save(data) {
    try {
      if (data) localStorage.setItem(key,JSON.stringify(data));
      else localStorage.removeItem(key);
      return true;
    } catch { return false; }
  }
  return {key,read,record,save};
})();
if (typeof module!=='undefined') module.exports = PlcMotionProgress;

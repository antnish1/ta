/* Legacy-compatible Apps Script transport, isolated for safe future migration.
   Mutations are never automatically retried. */
(function (global) {
  'use strict';
  let serial = 0;
  function getUrl(defaultUrl) {
    let override = '';
    try { override = localStorage.getItem('selectedRowsScriptUrl') || ''; } catch (_) {}
    if (/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(override)) return override;
    return defaultUrl;
  }
  function call(params, defaultUrl, timeoutMs = 15000) {
    const endpoint = getUrl(defaultUrl);
    return new Promise((resolve, reject) => {
      const callback = 'tadaApiCallback_' + Date.now() + '_' + (++serial);
      const script = document.createElement('script');
      let complete = false;
      const finish = (error, data) => {
        if (complete) return;
        complete = true;
        clearTimeout(timer);
        try { delete global[callback]; } catch (_) { global[callback] = undefined; }
        script.remove();
        if (error) reject(error); else resolve(data);
      };
      const timer = setTimeout(() => finish(new Error('Apps Script response timed out. The request may still have succeeded.')), timeoutMs);
      global[callback] = data => {
        if (!data || data.ok !== true) finish(Object.assign(new Error(data?.error || 'Apps Script rejected the request.'), data || {}));
        else finish(null, data);
      };
      script.onerror = () => finish(new Error('Could not contact the Apps Script service.'));
      script.src = endpoint + '?' + new URLSearchParams({ ...params, callback }).toString();
      document.body.appendChild(script);
    });
  }
  global.TadaApi = Object.freeze({ call });
})(window);

/* Демо-стенд: ответы сервера берутся из обезличенных снимков (папка demo/). Изменения не сохраняются. */
(function(){
  var me = document.currentScript, ROOT = me.src.replace(/demo-fetch\.js.*$/, '');
  var SECS = ['backups','net','access','phone','reestr','contacts','files','problems','keyward','video'];
  var orig = window.fetch.bind(window), idx = null;
  function index(){ if (!idx) idx = orig(ROOT + 'demo/index.json?v=8', {cache:'no-cache'}).then(function(r){ return r.json(); }).catch(function(){ return {}; }); return idx; }
  function key(u){
    var U = new URL(u, location.href), parts = U.pathname.split('/').filter(Boolean), sec = 'root', file;
    for (var i = 0; i < parts.length; i++) if (SECS.indexOf(parts[i]) >= 0) { sec = parts[i]; file = parts.slice(i + 1).join('/'); break; }
    if (sec === 'root') file = parts.slice(-1)[0] === 'api.php' && parts[parts.length-2] === 'app' ? 'app/api.php' : parts.slice(-1)[0];
    var qs = decodeURIComponent(U.search.slice(1).replace(/\+/g, ' '));
    return { sec: sec, file: file, k: (file + '?' + qs).replace(/[^A-Za-z0-9._=-]/g, '_'), first: (file + '?' + qs.split('&')[0]).replace(/[^A-Za-z0-9._=-]/g, '_') };
  }
  function J(o){ return new Response(JSON.stringify(o), { status: 200, headers: { 'Content-Type': 'application/json' } }); }
  window.fetch = function(input, init){
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    var m = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    var U; try { U = new URL(url, location.href); } catch (e) { return orig(input, init); }
    if (U.origin !== location.origin) return orig(input, init);
    if (!/\.php$/.test(U.pathname) && !/\/api\//.test(U.pathname)) return orig(input, init);
    if (m !== 'GET') return Promise.resolve(J({ success: true, ok: true, demo: true, message: 'Демо-стенд: изменения не сохраняются' }));
    var k = key(url);
    return index().then(function(I){
      var list = I[k.sec] || [], hit = null;
      if (list.indexOf(k.k) >= 0) hit = k.k;
      else for (var i = 0; i < list.length; i++) if (list[i].indexOf(k.first) === 0) { hit = list[i]; break; }
      if (!hit) return J({ success: true, ok: true, items: [], rows: [], events: [], demo: true });
      return orig(ROOT + 'demo/' + k.sec + '/' + hit + '.json?v=8', {cache:'no-cache'});
    });
  };
})();

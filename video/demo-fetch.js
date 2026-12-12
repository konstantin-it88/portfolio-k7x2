/* Демо-стенд: вместо сервера мониторинга ответы берутся из обезличенных снимков в папке demo/. */
(function(){
  var orig = window.fetch.bind(window);
  var J = function(o){ return Promise.resolve(new Response(JSON.stringify(o), {status:200, headers:{'Content-Type':'application/json'}})); };
  var F = function(p){ return orig('demo/' + p + '?v=8', {cache:'no-cache'}); };
  var cache = {};
  var get = function(p){ if(!cache[p]) cache[p] = F(p).then(function(r){ return r.ok ? r.json() : null; }); return cache[p]; };
  var slice = function(o, n){ if(!o || !n) return o; var c = JSON.parse(JSON.stringify(o)); Object.keys(c).forEach(function(k){ if(Array.isArray(c[k]) && c[k].length > n) c[k] = c[k].slice(0, n); }); return c; };
  var PER = ['stats','trend','reliability','heatmap','flapping','zones'];
  window.fetch = function(input, init){
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    var method = ((init && init.method) || 'GET').toUpperCase();
    var u; try { u = new URL(url, location.href); } catch(e) { return orig(input, init); }
    var file = u.pathname.split('/').pop(), q = u.searchParams;
    if (method !== 'GET' && /\.php$/.test(file)) return J({success:true, ok:true, demo:true, message:'Демо-стенд: изменения не сохраняются'});
    if (file === 'api.php') {
      var ep = q.get('endpoint') || 'status', per = q.get('period'), lim = +q.get('limit') || 0;
      if (PER.indexOf(ep) >= 0) return get('api/' + ep + '.' + (per || 'month') + '.json').then(J);
      if (ep === 'events') {
        var p = per ? 'api/events.300.' + (per === 'today' ? 'day' : per) + '.json' : 'api/events.500.json';
        return get(p).then(function(o){ return J(slice(o, lim)); });
      }
      if (ep === 'flapping-detail') return get('api/flapping-detail_' + q.get('ip') + '.json').then(function(o){ return o ? J(o) : get('api/flapping-detail_10.40.20.45.json').then(J); });
      return get('api/' + ep + '.json').then(function(o){ return J(o || {success:false}); });
    }
    if (file === 'camera.php') {
      var path = q.get('path') || '';
      if (/^photo\//.test(path)) return orig('demo/photo.svg');
      var m = path.match(/^camera\/([\d.]+)(\/history)?$/);
      if (m) {
        var ip = m[1];
        return get('cam/camera_' + ip + (m[2] ? '_history' : '') + '.json').then(function(o){
          if (o) return J(o);
          if (m[2]) return J({ip:ip, history:[]});
          return Promise.all([get('api/status.json'), get('cam/shops-map.json')]).then(function(a){
            var c = ((a[0] && a[0].cameras) || []).filter(function(x){ return x.ip === ip; })[0] || {};
            return J({ip:ip, name:c.name || ip, description:'', web_url:'', shop:(a[1] && a[1].map && a[1].map[ip]) || 'Периметр', photos:[{id:1, filename:'demo.jpg'}], comment:null});
          });
        });
      }
      if (/^ping\//.test(path)) return J({alive:true, sent:4, received:4, avg_ms:(1 + Math.random()*3).toFixed(1), loss:0});
      return get('cam/' + path + '.json').then(function(o){ return J(o || {success:true}); });
    }
    if (file === 'videoip_api.php') {
      var a = q.get('action');
      if (a === 'list') return get('data/videoip.list.json').then(J);
      if (a === 'free') return get('data/videoip.free.' + (q.get('net') || '10.40.20.0/23').replace('/', '_') + '.json').then(J);
    }
    if (file === 'users_api.php') return get('data/users.list.json').then(J);
    if (/\.php$/.test(file)) return J({success:true});
    return orig(input, init);
  };
})();

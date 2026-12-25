self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch{}
  e.waitUntil(self.registration.showNotification(d.titre||'Glyco',{body:d.corps||'',tag:d.tag,renotify:!!d.tag,icon:'icone-192.png',data:{tag:d.tag}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const t=e.notification.data?.tag,u=['repas','injection','lente','bas','coach'].includes(t)?'./#'+t:'./';
  e.waitUntil((async()=>{for(const c of await clients.matchAll({type:'window',includeUncontrolled:true})){await c.focus();c.postMessage(e.notification.data);return}await clients.openWindow(u)})())});

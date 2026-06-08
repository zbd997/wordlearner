const CACHE_NAME = 'wordlearner-v1.00';
const urlsToCache = [
  '/',
  '/index.html',
  '/css/01-base.css',
  '/css/02-layout.css',
  '/css/03-components.css',
  '/css/04-word-list.css',
  '/css/05-practice.css',
  '/css/06-modal.css',
  '/css/07-groups.css',
  '/css/08-wrongbook.css',
  '/css/09-voice.css',
  '/css/10-responsive.css',
  '/js/00-app-state.js',
  '/js/01-utils.js',
  '/js/02-word-manager.js',
  '/js/03-group-manager.js',
  '/js/04-practice-manager.js',
  '/js/05-voice-manager.js',
  '/js/06-wrongbook-manager.js',
  '/js/07-history-manager.js',
  '/js/08-file-manager.js',
  '/js/09-export-manager.js',
  '/js/10-word-editor.js',
  '/js/choice-practice.js',
  '/js/enhanced-features.js',
  '/js/main.js',
  '/manifest.json'
];

// 安装 Service Worker
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('Opened cache');
        return cache.addAll(urlsToCache);
      })
      .catch(error => {
        console.log('Cache failed:', error);
      })
  );
});

// 拦截请求并从缓存中获取
self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request)
      .then(response => {
        // 如果找到缓存，直接返回
        if (response) {
          return response;
        }
        
        // 否则从网络获取
        return fetch(event.request)
          .then(response => {
            // 检查是否是有效的响应
            if (!response || response.status !== 200 || response.type !== 'basic') {
              return response;
            }
            
            // 克隆响应
            const responseToCache = response.clone();
            
            caches.open(CACHE_NAME)
              .then(cache => {
                cache.put(event.request, responseToCache);
              });
              
            return response;
          })
          .catch(error => {
            console.log('Fetch failed:', error);
          });
      })
  );
});

// 更新缓存
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) {
            console.log('Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
});

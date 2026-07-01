// ==================== 单词学习 PWA - Service Worker ====================
const CACHE_NAME = 'wordlearner-v1.20';
const STATIC_ASSETS = [
  '/index.html',
  '/manifest.json',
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
  '/js/types.d.js',
  '/js/module-registry.js',
  '/js/00-app-state.js',
  '/js/01-utils.js',
  '/js/virtual-list.js',
  '/js/02-word-manager.js',
  '/js/03-group-manager.js',
  '/js/preset-manager-full.js',
  '/js/04-practice-manager.js',
  '/js/small-group-manager.js',
  '/js/choice-practice.js',
  '/js/05-voice-manager.js',
  '/js/06-wrongbook-manager.js',
  '/js/07-history-manager.js',
  '/js/08-file-manager.js',
  '/js/09-export-manager.js',
  '/js/10-word-editor.js',
  '/js/enhanced-features.js',
  '/js/error-handler.js',
  '/js/keyboard-shortcuts.js',
  '/js/11-spaced-repetition.js',
  '/js/12-smart-importer.js',
  '/js/main.js',
  '/icons/icon.svg',
  '/data/gaokao-words.json',
  '/data/cet4-words.json',
  '/data/cet6-words.json',
  '/data/kaoyan-words.json',
  '/data/toefl-words.json',
  '/data/sat-words.json',
  '/js/13-notification-manager.js'
];

// 安装：缓存所有静态资�?
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting()) // 立即激活新版本
  );
});

// 激活：清理旧缓�?
self.addEventListener('activate', event => {
  event.waitUntil(
    Promise.all([
      caches.keys().then(names =>
        Promise.all(names
          .filter(name => name !== CACHE_NAME)
          .map(name => caches.delete(name))
        )
      ),
      self.clients.claim() // 接管所有客户端
    ])
  );
});

// 请求策略
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  
  // API 和外部请�?- 直接放行
  if (url.origin !== self.location.origin) {
    return;
  }
  
  // API 端点 - 网络优先（如词典查询�?
  if (url.pathname.includes('/api/')) {
    event.respondWith(networkFirst(event.request));
    return;
  }
  
  // SVG 图标 - 缓存优先
  if (url.pathname.endsWith('.svg') || 
      url.pathname.endsWith('.jpg') || 
      url.pathname.endsWith('.png') ||
      url.pathname.endsWith('.ico')) {
    event.respondWith(cacheFirst(event.request));
    return;
  }
  
  // JSON 数据文件 - 缓存优先（高考词等）
  if (url.pathname.endsWith('.json')) {
    event.respondWith(cacheFirst(event.request));
    return;
  }
  
  // HTML 主页�?- 网络优先（确保最新内容）
  if (url.pathname === '/' || url.pathname === '/index.html') {
    event.respondWith(networkFirst(event.request));
    return;
  }
  
  // JS/CSS 静态资�?- 缓存优先
  if (url.pathname.endsWith('.js') || url.pathname.endsWith('.css')) {
    event.respondWith(cacheFirst(event.request));
    return;
  }
  
  // Manifest - 网络优先
  if (url.pathname.endsWith('manifest.json')) {
    event.respondWith(networkFirst(event.request));
    return;
  }
});

// 缓存优先策略
async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  
  try {
    const response = await fetch(request);
    if (response && response.status === 200) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch (e) {
    return new Response('Offline', { status: 503 });
  }
}

// 网络优先策略（离线时降级缓存�?
async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response && response.status === 200) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch (e) {
    const cached = await caches.match(request);
    if (cached) return cached;
    return new Response('Offline', { status: 503 });
  }
}

// 监听消息：主动更�?+ 显示通知
self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  
  // 通过 SW 显示通知
  if (event.data && event.data.type === 'SHOW_NOTIFICATION') {
    const { title, body, icon, badge, tag, requireInteraction } = event.data;
    self.registration.showNotification(title, {
      body: body,
      icon: icon || '/icons/icon.svg',
      badge: badge || '/icons/icon.svg',
      tag: tag || 'word-learning',
      requireInteraction: requireInteraction !== false,
      vibrate: [200, 100, 200],
      data: {
        url: '/index.html'
      }
    });
  }
});

// 通知点击事件
self.addEventListener('notificationclick', event => {
  event.notification.close();
  
  // 打开或聚焦到应用
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clientList => {
      for (const client of clientList) {
        if (client.url.includes('/index.html') && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow('/index.html');
      }
    })
  );
});

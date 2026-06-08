// ==================== 虚拟列表管理器 ====================
// 用于高效渲染大量数据的虚拟滚动列表

const VirtualList = {
    config: {
        itemHeight: 60,
        visibleItems: 10,
        bufferItems: 5,
        useVirtualList: true
    },

    virtualLists: {},

    init() {
        this.detectPerformance();
    },

    detectPerformance() {
        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
        const memory = navigator.deviceMemory || 4;
        
        if (isMobile || memory <= 4) {
            this.config.useVirtualList = true;
            this.config.itemHeight = 55;
            this.config.bufferItems = 3;
        }
    },

    create(containerId, options = {}) {
        const container = document.getElementById(containerId);
        if (!container) {
            console.warn(`VirtualList: 容器未找到 - ${containerId}`);
            return null;
        }

        const listId = containerId;
        this.virtualLists[listId] = {
            container,
            items: [],
            filteredItems: [],
            itemHeight: options.itemHeight || this.config.itemHeight,
            visibleItems: options.visibleItems || this.config.visibleItems,
            bufferItems: options.bufferItems || this.config.bufferItems,
            scrollTop: 0,
            startIndex: 0,
            endIndex: 0,
            renderItem: options.renderItem || null,
            onItemClick: options.onItemClick || null,
            scrollListener: null,
            itemCache: new Map()
        };

        this.setupVirtualContainer(listId);
        return listId;
    },

    setupVirtualContainer(listId) {
        const list = this.virtualLists[listId];
        if (!list) return;

        list.container.style.position = 'relative';
        list.container.style.overflowY = 'auto';
        list.container.style.overflowX = 'hidden';

        const phantom = document.createElement('div');
        phantom.className = 'virtual-list-phantom';
        phantom.style.height = '0px';
        phantom.style.width = '100%';
        phantom.style.position = 'absolute';
        phantom.style.top = '0';
        phantom.style.left = '0';
        phantom.style.pointerEvents = 'none';

        const content = document.createElement('div');
        content.className = 'virtual-list-content';
        content.style.position = 'absolute';
        content.style.top = '0';
        content.style.left = '0';
        content.style.width = '100%';

        list.container.innerHTML = '';
        list.container.appendChild(phantom);
        list.container.appendChild(content);

        list.phantom = phantom;
        list.content = content;

        if (list.onItemClick) {
            list.content.addEventListener('click', (e) => {
                const itemEl = e.target.closest('.virtual-list-item');
                if (itemEl) {
                    const index = parseInt(itemEl.dataset.index, 10);
                    if (!isNaN(index) && list.filteredItems[index]) {
                        list.onItemClick(list.filteredItems[index], index, e, list.items);
                    }
                }
            });
        }

        let scrollTimeout = null;
        list.scrollListener = (e) => {
            if (scrollTimeout) {
                cancelAnimationFrame(scrollTimeout);
            }
            scrollTimeout = requestAnimationFrame(() => {
                this.onScroll(listId, e);
            });
        };
        list.container.addEventListener('scroll', list.scrollListener, { passive: true });
    },

    setItems(listId, items, filteredItems = null) {
        const list = this.virtualLists[listId];
        if (!list) return;

        list.items = items;
        list.filteredItems = filteredItems || items;
        list.itemCache.clear();

        this.updatePhantomHeight(listId);
        this.render(listId);
    },

    updatePhantomHeight(listId) {
        const list = this.virtualLists[listId];
        if (!list || !list.phantom) return;

        const totalHeight = list.filteredItems.length * list.itemHeight;
        list.phantom.style.height = `${totalHeight}px`;
    },

    onScroll(listId, e) {
        const list = this.virtualLists[listId];
        if (!list) return;

        const scrollTop = list.container.scrollTop;
        const containerHeight = list.container.clientHeight;

        const newStartIndex = Math.max(0, Math.floor(scrollTop / list.itemHeight) - list.bufferItems);
        const visibleCount = Math.ceil(containerHeight / list.itemHeight) + 2 * list.bufferItems;
        const newEndIndex = Math.min(list.filteredItems.length, newStartIndex + visibleCount);

        if (newStartIndex !== list.startIndex || newEndIndex !== list.endIndex) {
            list.startIndex = newStartIndex;
            list.endIndex = newEndIndex;
            list.scrollTop = scrollTop;
            this.render(listId);
        }
    },

    render(listId) {
        const list = this.virtualLists[listId];
        if (!list || !list.content) return;

        const startIndex = list.startIndex;
        const endIndex = list.endIndex;

        const offsetY = startIndex * list.itemHeight;
        list.content.style.transform = `translateY(${offsetY}px)`;

        const fragment = document.createDocumentFragment();
        const cacheKey = `${startIndex}-${endIndex}`;

        if (list.itemCache.has(cacheKey)) {
            const cachedFragment = list.itemCache.get(cacheKey);
            list.content.innerHTML = '';
            list.content.appendChild(cachedFragment.cloneNode(true));
            return;
        }

        for (let i = startIndex; i < endIndex && i < list.filteredItems.length; i++) {
            const item = list.filteredItems[i];
            const itemIndex = i;

            const itemEl = document.createElement('div');
            itemEl.className = 'virtual-list-item';
            itemEl.style.height = `${list.itemHeight}px`;
            itemEl.style.boxSizing = 'border-box';
            itemEl.dataset.index = itemIndex;

            if (list.renderItem) {
                const rendered = list.renderItem(item, itemIndex, list.items);
                if (typeof rendered === 'string') {
                    itemEl.innerHTML = rendered;
                } else if (rendered instanceof HTMLElement) {
                    itemEl.appendChild(rendered);
                }
            }

            fragment.appendChild(itemEl);
        }

        list.itemCache.set(cacheKey, fragment.cloneNode(true));

        if (list.itemCache.size > 10) {
            const keys = list.itemCache.keys();
            for (let i = 0; i < 3; i++) {
                const key = keys.next().value;
                if (key) list.itemCache.delete(key);
            }
        }

        list.content.innerHTML = '';
        list.content.appendChild(fragment);
    },

    refresh(listId) {
        const list = this.virtualLists[listId];
        if (!list) return;

        list.itemCache.clear();
        this.updatePhantomHeight(listId);
        this.render(listId);
    },

    scrollToIndex(listId, index) {
        const list = this.virtualLists[listId];
        if (!list) return;

        const scrollTop = index * list.itemHeight;
        list.container.scrollTop = scrollTop;
    },

    getVisibleRange(listId) {
        const list = this.virtualLists[listId];
        if (!list) return null;

        return {
            start: list.startIndex,
            end: list.endIndex
        };
    },

    destroy(listId) {
        const list = this.virtualLists[listId];
        if (!list) return;

        if (list.scrollListener && list.container) {
            list.container.removeEventListener('scroll', list.scrollListener);
        }

        if (list.itemCache) {
            list.itemCache.clear();
        }

        delete this.virtualLists[listId];
    },

    shouldUseVirtualList(itemCount) {
        if (!this.config.useVirtualList) return false;
        return itemCount > 50;
    }
};

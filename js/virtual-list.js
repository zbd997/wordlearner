// ==================== 虚拟列表管理器 ====================
// 用于高效渲染大量数据的虚拟滚动列表

const VirtualList = {
    // 配置
    config: {
        itemHeight: 60,
        visibleItems: 10,
        bufferItems: 5,
        useVirtualList: true
    },

    // 虚拟列表状态
    virtualLists: {},

    // 初始化虚拟列表配置
    init() {
        this.detectPerformance();
    },

    // 检测设备性能，决定是否启用虚拟列表
    detectPerformance() {
        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
        const memory = navigator.deviceMemory || 4;
        
        if (isMobile || memory <= 4) {
            this.config.useVirtualList = true;
            this.config.itemHeight = 55;
            this.config.bufferItems = 3;
        }
    },

    // 创建虚拟列表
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
            onAfterItemRender: options.onAfterItemRender || null,
            scrollListener: null
        };

        this.setupVirtualContainer(listId);
        return listId;
    },

    // 设置虚拟滚动容器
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
        // 占位层参与普通布局，撑起只有 max-height 的滚动容器。
        phantom.style.position = 'relative';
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

        list.scrollListener = (e) => {
            this.onScroll(listId, e);
        };
        list.container.addEventListener('scroll', list.scrollListener, { passive: true });
    },

    // 设置列表数据
    setItems(listId, items, filteredItems = null) {
        const list = this.virtualLists[listId];
        if (!list) return;

        list.items = items;
        list.filteredItems = filteredItems || items;

        // 首次设置数据时计算可视区范围，否则 start/end 都是 0，会出现空列表。
        list.startIndex = 0;
        list.endIndex = Math.min(list.filteredItems.length,
            Math.ceil((list.container.clientHeight || 400) / list.itemHeight) + 2 * list.bufferItems);
        list.container.scrollTop = 0;

        this.updatePhantomHeight(listId);
        this.render(listId);
    },

    // 更新占位高度
    updatePhantomHeight(listId) {
        const list = this.virtualLists[listId];
        if (!list || !list.phantom) return;

        const totalHeight = list.filteredItems.length * list.itemHeight;
        list.phantom.style.height = `${totalHeight}px`;
    },

    // 滚动事件处理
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

    // 渲染可见项
    render(listId) {
        const list = this.virtualLists[listId];
        if (!list || !list.content) return;

        const startIndex = list.startIndex;
        const endIndex = list.endIndex;

        const offsetY = startIndex * list.itemHeight;
        list.content.style.transform = `translateY(${offsetY}px)`;

        const fragment = document.createDocumentFragment();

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

            if (list.onItemClick) {
                let _touchstartHandled = false;
                itemEl.addEventListener('touchstart', (e) => {
                    _touchstartHandled = true;
                    list.onItemClick(item, itemIndex, e, list.items);
                }, { passive: true });
                itemEl.addEventListener('click', (e) => {
                    if (_touchstartHandled) { _touchstartHandled = false; return; }
                    list.onItemClick(item, itemIndex, e, list.items);
                });
            }

            fragment.appendChild(itemEl);
        }

        list.content.innerHTML = '';
        list.content.appendChild(fragment);
    },

    // 刷新列表
    refresh(listId) {
        const list = this.virtualLists[listId];
        if (!list) return;

        this.updatePhantomHeight(listId);
        this.render(listId);
    },

    // 滚动到指定索引
    scrollToIndex(listId, index) {
        const list = this.virtualLists[listId];
        if (!list) return;

        const scrollTop = index * list.itemHeight;
        list.container.scrollTop = scrollTop;
    },

    // 获取当前可见项的索引范围
    getVisibleRange(listId) {
        const list = this.virtualLists[listId];
        if (!list) return null;

        return {
            start: list.startIndex,
            end: list.endIndex
        };
    },

    // 销毁虚拟列表
    destroy(listId) {
        const list = this.virtualLists[listId];
        if (!list) return;

        if (list.scrollListener && list.container) {
            list.container.removeEventListener('scroll', list.scrollListener);
        }

        delete this.virtualLists[listId];
    },

    // 判断是否应该使用虚拟列表
    shouldUseVirtualList(itemCount) {
        if (!this.config.useVirtualList) return false;
        return itemCount > 100;
    }
};

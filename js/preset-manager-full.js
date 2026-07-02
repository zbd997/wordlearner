// ==================== 预设词表加载管理器 ====================
// 管理内置预设词表（高考/CET4/CET6/考研/托福/SAT）的懒加载和导入
// 格式：[{word, translation}, ...]

const PresetManager = {
    // 缓存已加载的词表数据
    gaokaoData: null,
    cet4Data: null,
    cet6Data: null,
    kaoyanData: null,
    toeflData: null,
    satData: null,

    // 通用数据加载函数
    async _loadData(url, cacheKey) {
        if (this[cacheKey]) return this[cacheKey];

        let data;

        // 尝试 fetch（http/https 协议），失败则回退 XMLHttpRequest（file:// 协议兼容）
        try {
            const response = await fetch(url);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            data = await response.json();
        } catch (fetchErr) {
            // file:// 协议下 fetch 不可用，改用 XMLHttpRequest
            data = await new Promise((resolve, reject) => {
                const xhr = new XMLHttpRequest();
                xhr.open('GET', url, true);
                xhr.timeout = 8000; // 8秒超时，避免 file:// 下挂死
                xhr.ontimeout = () => reject(new Error('加载超时，请检查文件是否存在'));
                xhr.onload = () => {
                    if (xhr.status === 0 || xhr.status === 200) {
                        try { resolve(JSON.parse(xhr.responseText)); }
                        catch (e) { reject(new Error('JSON 解析失败')); }
                    } else {
                        reject(new Error(`HTTP ${xhr.status}`));
                    }
                };
                xhr.onerror = () => reject(new Error('网络请求失败（file:// 可能被浏览器阻止）'));
                xhr.send();
            });
        }

        if (!Array.isArray(data) || data.length === 0) {
            throw new Error('词表数据为空或格式错误');
        }

        // 校验数据格式
        data.forEach((item, i) => {
            if (!item.word || typeof item.word !== 'string') {
                throw new Error(`第 ${i + 1} 条数据缺少 word 字段`);
            }
        });

        this[cacheKey] = data;
        return data;
    },

    // 通用创建分组函数
    _createGroup(name, words, deDupeAgainst) {
        // 检查是否已存在同名分组
        if (AppState.groups.some(g => g.name === name)) {
            Utils.showNotification(`${name} 已加载，请勿重复添加`, 'warning');
            return null;
        }

        const startIndex = AppState.wordList.length;

        // 去重：排除已在 AppState.wordList 中存在的单词
        const existingWordsSet = new Set();
        (deDupeAgainst || AppState.wordList).forEach(w => existingWordsSet.add(w.word.toLowerCase()));

        const mapped = [];
        words.forEach((item, index) => {
            const lower = item.word.toLowerCase();
            if (!existingWordsSet.has(lower)) {
                existingWordsSet.add(lower);
                mapped.push({
                    id: AppState.currentWordId++,
                    word: item.word,
                    translation: item.translation || '',
                    selected: true,
                    learned: false,
                    reviewCount: 0,
                    addedAt: new Date().toISOString()
                });
            }
        });

        if (mapped.length === 0) {
            Utils.showNotification(`${name}: 所有单词都已存在，无需添加`, 'info');
            return null;
        }

        // 添加到全局词库
        AppState.wordList.push(...mapped);

        // 创建分组
        const groupIndexes = mapped.map((_, i) => startIndex + i);
        const group = {
            id: AppState.currentGroupId++,
            name: name,
            wordIndexes: groupIndexes,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            isPreset: true
        };
        AppState.groups.push(group);

        if (typeof WordManager !== 'undefined' && WordManager._markIndexMapDirty) {
            WordManager._markIndexMapDirty();
            if (typeof WordManager.renderWordList === 'function') {
                WordManager.renderWordList();
            }
        }
        if (typeof GroupManager !== 'undefined' && typeof GroupManager.renderGroupsList === 'function') {
            GroupManager.renderGroupsList();
        }

        Utils.saveToLocalStorage();
        return mapped.length;
    },

    // ============ 通用预置词表加载器 ============
    async loadPreset(groupName, dataFile, cacheKey, displayName, extraOptions) {
        try {
            if (AppState.groups.some(g => g.name === groupName)) {
                Utils.showNotification(`${groupName}已加载，请勿重复添加`, 'warning');
                return;
            }

            Utils.showNotification(`正在加载${displayName}...`, 'info');

            const data = await this._loadData(dataFile, cacheKey);
            const count = this._createGroup(groupName, data, extraOptions?.deDupeAgainst || null);

            if (count > 0) {
                Utils.showNotification(`成功加载${displayName}·${count} 个新词${extraOptions?.successSuffix || ''}`, 'success');
            }
        } catch (e) {
            console.error(`加载${displayName}失败:`, e);
            Utils.showNotification(`加载${displayName}失败: ${e.message}`, 'error');
        }
    },

    // ============ 向后兼容的命名加载器 ============
    async loadGaokaoWords() {
        return this.loadPreset('高考3500词', 'data/gaokao-words.json', 'gaokaoData', '高考3500词');
    },
    async loadCET4Words() {
        return this.loadPreset('CET4四级词', 'data/cet4-words.json', 'cet4Data', 'CET4四级词');
    },
    async loadCET6Words() {
        return this.loadPreset('CET6六级词', 'data/cet6-words.json', 'cet6Data', 'CET6六级词');
    },
    async loadKaoyanWords() {
        return this.loadPreset('考研词', 'data/kaoyan-words.json', 'kaoyanData', '考研词');
    },
    async loadToeflWords() {
        return this.loadPreset('托福词', 'data/toefl-words.json', 'toeflData', '托福词');
    },
    async loadSatWords() {
        return this.loadPreset('SAT词', 'data/sat-words.json', 'satData', 'SAT词表', {
            successSuffix: '（已排除已有词）'
        });
    }
};
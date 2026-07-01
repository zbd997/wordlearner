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
                xhr.onload = () => {
                    if (xhr.status === 0 || xhr.status === 200) {
                        try { resolve(JSON.parse(xhr.responseText)); }
                        catch (e) { reject(new Error('JSON 解析失败')); }
                    } else {
                        reject(new Error(`HTTP ${xhr.status}`));
                    }
                };
                xhr.onerror = () => reject(new Error('网络请求失败'));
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

    // ============ 高考词 ============
    async loadGaokaoWords() {
        try {
            if (AppState.groups.some(g => g.name === '高考3500词')) {
                Utils.showNotification('高考3500词已加载，请勿重复添加', 'warning');
                return;
            }

            Utils.showNotification('正在加载高考3500词...', 'info');

            const data = await this._loadData('data/gaokao-words.json', 'gaokaoData');
            const count = this._createGroup('高考3500词', data);

            if (count > 0) {
                Utils.showNotification(`成功加载高考3500词·${count} 个新词`, 'success');
            }
        } catch (e) {
            console.error('加载高考词表失败:', e);
            Utils.showNotification('加载高考3500词失败: ' + e.message, 'error');
        }
    },

    // ============ CET4 ============
    async loadCET4Words() {
        try {
            if (AppState.groups.some(g => g.name === 'CET4四级词')) {
                Utils.showNotification('CET4四级词已加载，请勿重复添加', 'warning');
                return;
            }

            Utils.showNotification('正在加载CET4四级词...', 'info');

            const data = await this._loadData('data/cet4-words.json', 'cet4Data');
            const count = this._createGroup('CET4四级词', data);

            if (count > 0) {
                Utils.showNotification(`成功加载CET4四级词·${count} 个新词`, 'success');
            }
        } catch (e) {
            console.error('加载CET4词表失败:', e);
            Utils.showNotification('加载CET4四级词失败: ' + e.message, 'error');
        }
    },

    // ============ CET6 ============
    async loadCET6Words() {
        try {
            if (AppState.groups.some(g => g.name === 'CET6六级词')) {
                Utils.showNotification('CET6六级词已加载，请勿重复添加', 'warning');
                return;
            }

            Utils.showNotification('正在加载CET6六级词...', 'info');

            const data = await this._loadData('data/cet6-words.json', 'cet6Data');

            const count = this._createGroup('CET6六级词', data);
            if (count > 0) {
                Utils.showNotification(`成功加载CET6六级词·${count} 个新词`, 'success');
            }
        } catch (e) {
            console.error('加载CET6词表失败:', e);
            Utils.showNotification('加载CET6六级词失败: ' + e.message, 'error');
        }
    },

    // ============ 考研词 ============
    async loadKaoyanWords() {
        try {
            if (AppState.groups.some(g => g.name === '考研词')) {
                Utils.showNotification('考研词已加载，请勿重复添加', 'warning');
                return;
            }

            Utils.showNotification('正在加载考研词...', 'info');

            const data = await this._loadData('data/kaoyan-words.json', 'kaoyanData');
            const count = this._createGroup('考研词', data);

            if (count > 0) {
                Utils.showNotification(`成功加载考研词·${count} 个新词`, 'success');
            }
        } catch (e) {
            console.error('加载考研词表失败:', e);
            Utils.showNotification('加载考研词失败: ' + e.message, 'error');
        }
    },

    // ============ 托福词 ============
    async loadToeflWords() {
        try {
            if (AppState.groups.some(g => g.name === '托福词')) {
                Utils.showNotification('托福词已加载，请勿重复添加', 'warning');
                return;
            }

            Utils.showNotification('正在加载托福词...', 'info');

            const data = await this._loadData('data/toefl-words.json', 'toeflData');
            const count = this._createGroup('托福词', data);

            if (count > 0) {
                Utils.showNotification(`成功加载托福词·${count} 个新词`, 'success');
            }
        } catch (e) {
            console.error('加载托福词表失败:', e);
            Utils.showNotification('加载托福词失败: ' + e.message, 'error');
        }
    },

    // ============ SAT ============
    async loadSatWords() {
        try {
            if (AppState.groups.some(g => g.name === 'SAT词')) {
                Utils.showNotification('SAT词已加载，请勿重复添加', 'warning');
                return;
            }

            Utils.showNotification('正在加载SAT词表...', 'info');

            const data = await this._loadData('data/sat-words.json', 'satData');
            // SAT 默认排除高考词
            const count = this._createGroup('SAT词', data, null);

            if (count > 0) {
                Utils.showNotification(`成功加载SAT词·${count} 个新词（已排除已有词）`, 'success');
            }
        } catch (e) {
            console.error('加载SAT词表失败:', e);
            Utils.showNotification('加载SAT词失败: ' + e.message, 'error');
        }
    },

    // ============ 自定义文件导入已合并到 FileManager 文件导入 ============
};
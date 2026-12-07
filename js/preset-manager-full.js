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

    _updateCountLabel(cacheKey, count) {
        const el = document.getElementById(`presetCount-${cacheKey}`);
        if (!el) return;
        const prefix = el.dataset.prefix || '';
        const suffix = el.dataset.suffix || '';
        el.textContent = `${prefix}${count.toLocaleString('zh-CN')}${suffix}`;
    },

    // 通用数据加载函数
    async _loadData(url, cacheKey) {
        if (this[cacheKey]) return this[cacheKey];

        let data;

        // 直接双击 index.html 时浏览器通常禁止 fetch/XHR 读取旁边的 JSON 文件，
        // 使用随页面打包的内置词表作为 file:// 兜底。
        if (location.protocol === 'file:' && window.__EMBEDDED_PRESETS__?.[cacheKey]) {
            data = window.__EMBEDDED_PRESETS__[cacheKey];
        }

        // 尝试 fetch（http/https 协议），失败则回退 XMLHttpRequest（file:// 协议兼容）
        if (!data) {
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
        this._updateCountLabel(cacheKey, data.length);
        return data;
    },

    // 通用创建分组函数
    _createGroup(name, words, deDupeAgainst) {
        // 检查是否已存在同名分组。旧版本可能留下“空索引分组”，允许预设词表自动修复它。
        const existingGroup = AppState.groups.find(g => g.name === name);
        if (existingGroup) {
            const validIndexes = Array.isArray(existingGroup.wordIndexes)
                ? existingGroup.wordIndexes.filter(index => AppState.wordList[index])
                : [];
            if (existingGroup.isPreset && validIndexes.length === 0) {
                AppState.groups = AppState.groups.filter(g => g !== existingGroup);
                if (typeof SmallGroupManager !== 'undefined') SmallGroupManager.removeGroupSettings(existingGroup.id);
            } else {
                Utils.showNotification(`${name} 已加载，请勿重复添加`, 'warning');
                return null;
            }
        }

        if (!Array.isArray(words) || words.length === 0) {
            Utils.showNotification(`${name} 词表为空，无法加载`, 'warning');
            return null;
        }

        // 已存在的单词也要加入新预设分组。这样删除分组后可以重新导入，
        // 多个预设词表有重叠词时也不会得到“空分组”。
        const identity = item => `${String(item.word || '').trim().toLowerCase()}\u0000${String(item.translation || '').trim().toLowerCase()}`;
        const existingIndexByWord = new Map();
        AppState.wordList.forEach((word, index) => {
            const key = identity(word);
            if (key && !existingIndexByWord.has(key)) existingIndexByWord.set(key, index);
        });
        const duplicateAgainst = new Set((deDupeAgainst || AppState.wordList)
            .map(identity).filter(Boolean));
        const groupIndexes = [];
        const seenInput = new Set();
        const mapped = [];
        words.forEach(item => {
            const key = identity(item);
            if (!key || seenInput.has(key)) return;
            seenInput.add(key);

            const existingIndex = existingIndexByWord.get(key);
            if (existingIndex !== undefined) {
                groupIndexes.push(existingIndex);
                return;
            }
            if (duplicateAgainst.has(key)) return;
            mapped.push({
                id: AppState.currentWordId++,
                word: String(item.word).trim(),
                translation: item.translation || '',
                selected: true,
                learned: false,
                reviewCount: 0,
                addedAt: new Date().toISOString(),
                source: name
            });
        });

        const startIndex = AppState.wordList.length;
        AppState.wordList.push(...mapped);
        mapped.forEach((_, index) => groupIndexes.push(startIndex + index));
        if (groupIndexes.length === 0) {
            Utils.showNotification(`${name}: 没有可加入的单词`, 'info');
            return null;
        }

        // 创建分组
        const group = {
            id: AppState.currentGroupId++,
            name: name,
            wordIndexes: [...new Set(groupIndexes)],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            isPreset: true,
            presetSource: name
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
        return group.wordIndexes.length;
    },

    // ============ 通用预置词表加载器 ============
    async loadPreset(groupName, dataFile, cacheKey, displayName, extraOptions) {
        const button = document.getElementById({
            '高考3500词': 'loadGaokaoBtn', 'CET4四级词': 'loadCET4Btn',
            'CET6六级词': 'loadCET6Btn', '考研词': 'loadKaoyanBtn',
            '托福词': 'loadToeflBtn', 'SAT词': 'loadSatBtn'
        }[groupName]);
        try {
            if (button) { button.disabled = true; button.classList.add('loading'); button.setAttribute('aria-busy', 'true'); }
            Utils.showNotification(`正在加载${displayName}...`, 'info');

            const data = await this._loadData(dataFile, cacheKey);
            const existingGroup = AppState.groups.find(g => g.name === groupName);
            if (existingGroup) {
                const keyOf = item => `${String(item.word || '').trim().toLowerCase()}\u0000${String(item.translation || '').trim().toLowerCase()}`;
                const expected = new Set(data.map(keyOf).filter(Boolean));
                const actual = new Set((existingGroup.wordIndexes || [])
                    .map(index => AppState.wordList[index])
                    .filter(Boolean)
                    .map(keyOf));
                const complete = expected.size > 0 && [...expected].every(key => actual.has(key));
                if (existingGroup.isPreset && !complete) {
                    // 兼容旧版本只保存已练习词条造成的残缺分组，重新按预设完整修复。
                    AppState.groups = AppState.groups.filter(g => g !== existingGroup);
                    if (typeof SmallGroupManager !== 'undefined') SmallGroupManager.removeGroupSettings(existingGroup.id);
                } else {
                    if (typeof WordWorkbench !== 'undefined') WordWorkbench.installDays(existingGroup, data);
                    WordManager.renderWordList();
                    Utils.showNotification(`${groupName}已加载，请勿重复添加`, 'warning');
                    return;
                }
            }
            const count = this._createGroup(groupName, data, extraOptions?.deDupeAgainst || null);

            // 更新预设成员时保留原组身份、双向链接和用户后来写入的笔记。
            if (count > 0 && existingGroup) {
                const replacement = AppState.groups.find(g => g.name === groupName);
                if (replacement) {
                    replacement.id = existingGroup.id;
                    replacement.createdAt = existingGroup.createdAt || replacement.createdAt;
                    replacement.linkedGroupIds = existingGroup.linkedGroupIds || [];
                    const notes = (existingGroup.wordIndexes || []).filter(i => AppState.wordList[i]?.source === 'notebook');
                    replacement.wordIndexes = [...new Set([...replacement.wordIndexes, ...notes])];
                    Utils.saveToLocalStorage();
                    GroupManager.updateGroupSelections(); GroupManager.renderGroupsList();
                }
            }

            if (count > 0 && typeof WordWorkbench !== 'undefined') WordWorkbench.installDays(AppState.groups.find(g => g.name === groupName), data);
            if (count > 0) {
                updateStatistics(); updatePracticeCountMax();
                Utils.showNotification(`成功加载${displayName}·${count} 个词条${extraOptions?.successSuffix || ''}`, 'success');
            }
        } catch (e) {
            console.error(`加载${displayName}失败:`, e);
            Utils.showNotification(`加载${displayName}失败: ${e.message}`, 'error');
        } finally {
            if (button) { button.disabled = false; button.classList.remove('loading'); button.removeAttribute('aria-busy'); }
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

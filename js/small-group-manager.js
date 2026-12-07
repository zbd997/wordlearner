// ==================== 小分组管理器（从属于大分组） ====================
const SmallGroupManager = {
    STORAGE_KEY_PREFIX: 'smallGroups_',

    // 撤回栈：保存每次生成小分组前的状态
    _undoStack: [],
    searchQuery: '',

    updateUndoButton() {
        const btn = DOM.undoGenerateGroupsBtn;
        if (!btn) return;
        const hasUndo = this._undoStack.some(item => String(item.groupId) === String(AppState.managingGroupId));
        btn.disabled = !hasUndo;
        btn.title = hasUndo ? '撤回当前词表上一次分组' : '当前词表暂无可撤回的分组';
    },

    // 获取某个大分组的设置
    getGroupSettings(groupId) {
        const data = localStorage.getItem(this.STORAGE_KEY_PREFIX + groupId);
        if (!data) return null;
        try {
            const settings = JSON.parse(data);
            if (settings && settings.ownerGroupId != null && String(settings.ownerGroupId) !== String(groupId)) return null;
            const group = AppState.groups.find(g => String(g.id) === String(groupId));
            if (group && Array.isArray(settings?.groups)) {
                const members = group.wordIndexes.map(i => AppState.wordList[i]).filter(Boolean);
                const byId = new Map(members.filter(w => w.id != null).map(w => [String(w.id), w]));
                const byKey = new Map(members.map(w => [`${w.word}\u0000${w.translation || ''}`, w]));
                settings.groups = settings.groups.map(sg => {
                    const refs = Array.isArray(sg.wordRefs) ? sg.wordRefs : (sg.words || []).map(w => ({ id: w.id, key: `${w.word}\u0000${w.translation || ''}` }));
                    return { ...sg, words: refs.map(ref => byId.get(String(ref.id)) || byKey.get(ref.key)).filter(Boolean) };
                });
                // 旧版可能只保存了小分组索引，没有保存词条引用；这种数据回退到整组列表。
                settings.groups = settings.groups.filter(sg => Array.isArray(sg.words) &&
                    (sg.words.length > 0 || sg.keepEmpty || sg.type === 'manual' || sg.type === 'builtin-day'));
            }
            if (!settings || !Array.isArray(settings.groups) || settings.groups.length === 0) {
                // 清掉无法恢复的旧数据，避免每次打开分组都重复进入空小分组状态。
                localStorage.removeItem(this.STORAGE_KEY_PREFIX + groupId);
                return null;
            }
            return settings;
        }
        catch (e) { return null; }
    },

    // 保存某个大分组的设置
    saveGroupSettings(groupId, settings) {
        try {
            const persisted = {
                ...settings,
                ownerGroupId: groupId,
                groups: settings.groups.map(sg => ({ ...sg, words: undefined,
                    wordRefs: (sg.words || []).map(w => ({ id: w.id, key: `${w.word}\u0000${w.translation || ''}` })) }))
            };
            localStorage.setItem(this.STORAGE_KEY_PREFIX + groupId, JSON.stringify(persisted));
            return true;
        } catch (e) {
            console.warn('保存分组设置失败:', e);
            return false;
        }
    },

    // 删除某个大分组的设置
    removeGroupSettings(groupId) {
        localStorage.removeItem(this.STORAGE_KEY_PREFIX + groupId);
    },

    // 生成小分组
    generateGroups(groupId, method = 'random', groupSize = 50) {
        const group = AppState.groups.find(g => g.id === groupId);
        if (!group || group.wordIndexes.length === 0) {
            Utils.showNotification('该分组没有单词', 'warning');
            return [];
        }

        const words = group.wordIndexes.map(i => AppState.wordList[i]).filter(w => w);
        if (words.length === 0) {
            Utils.showNotification('该分组没有单词', 'warning');
            return [];
        }

        // 保存当前状态到撤回栈，为撤销做准备
        const oldSettings = this.getGroupSettings(groupId);
        this._undoStack.push({ groupId, oldSettings });
        this.updateUndoButton();
        // 保留最多10层撤回
        if (this._undoStack.length > 10) this._undoStack.shift();

        let groups = [];

        if (method === 'random') {
            groups = this.generateRandomGroups(words, groupSize);
        } else if (method === 'alphabet') {
            groups = this.generateAlphabetGroups(words);
        } else if (method === 'fixed') {
            groups = this.generateFixedGroups(words, groupSize);
        }

        // 保存设置和分组
        if (!this.saveGroupSettings(groupId, {
            method,
            groupSize,
            groups,
            updatedAt: new Date().toISOString()
        })) return [];

        return groups;
    },

    // 随机分组
    generateRandomGroups(words, groupSize) {
        const shuffled = [...words].sort(() => Math.random() - 0.5);
        const groups = [];

        for (let i = 0; i < shuffled.length; i += groupSize) {
            const groupWords = shuffled.slice(i, i + groupSize);
            const groupNum = Math.floor(i / groupSize) + 1;
            groups.push({
                id: `sg_${Date.now()}_${groupNum}`,
                name: `小分组 ${groupNum}`,
                words: groupWords,
                type: 'random'
            });
        }

        return groups;
    },

    // 按首字母分组
    generateAlphabetGroups(words) {
        const alphabetMap = {};

        words.forEach(word => {
            const firstChar = word.word.charAt(0).toUpperCase();
            if (!alphabetMap[firstChar]) {
                alphabetMap[firstChar] = [];
            }
            alphabetMap[firstChar].push(word);
        });

        const groups = [];
        const sortedKeys = Object.keys(alphabetMap).sort();

        sortedKeys.forEach((char, index) => {
            groups.push({
                id: `sg_${Date.now()}_${index}`,
                name: `字母 ${char} 开头`,
                words: alphabetMap[char],
                type: 'alphabet',
                letter: char
            });
        });

        return groups;
    },

    // 固定数量分组
    generateFixedGroups(words, groupSize) {
        const groups = [];

        for (let i = 0; i < words.length; i += groupSize) {
            const groupWords = words.slice(i, i + groupSize);
            const groupNum = Math.floor(i / groupSize) + 1;
            groups.push({
                id: `sg_${Date.now()}_${groupNum}`,
                name: `第 ${groupNum} 组`,
                words: groupWords,
                type: 'fixed'
            });
        }

        return groups;
    },

    // 计算分组进度
    calculateProgress(group) {
        if (!group.words || group.words.length === 0) {
            return { learned: 0, total: 0, percentage: 0 };
        }

        const learned = group.words.filter(w => w.learned).length;
        const total = group.words.length;
        const percentage = total > 0 ? Math.round((learned / total) * 100) : 0;

        return { learned, total, percentage };
    },

    // 渲染小分组卡片
    renderSmallGroupCards(groupId) {
        this.activeSmallGroupId = null;
        const settings = this.getGroupSettings(groupId);
        const grid = DOM.smallGroupsCardGrid;
        const wordsList = DOM.groupWordsList;
        const header = DOM.groupDetailHeader;
        const pagination = DOM.groupPagination;

        if (!grid || !wordsList) return;

        if (!settings || !settings.groups || settings.groups.length === 0) {
            // 没有小分组，显示单词列表
            grid.style.display = 'none';
            grid.innerHTML = '';
            wordsList.style.display = 'block';
            if (header) header.style.display = 'block';
            if (pagination) { pagination.style.display = 'flex'; pagination.innerHTML = ''; }
            const parentGroup = AppState.groups.find(g => String(g.id) === String(groupId));
            if (parentGroup && typeof GroupManager !== 'undefined') GroupManager.renderGroupWordsList(parentGroup);
            return;
        }

        // 显示小分组卡片，隐藏单词列表
        grid.style.display = 'grid';
        wordsList.style.display = 'none';
        if (pagination) { pagination.style.display = 'none'; pagination.innerHTML = ''; }
        if (header) header.style.display = 'block';
        // 即使当前停留在小分组卡片，也始终提供返回整组单词的入口。
        if (DOM.showAllGroupWordsBtn) DOM.showAllGroupWordsBtn.style.display = 'inline-block';

        const query = this.searchQuery.toLowerCase();
        const visibleGroups = settings.groups.filter(group => !query || group.name.toLowerCase().includes(query) ||
            group.words.some(word => `${word.word} ${word.translation}`.toLowerCase().includes(query)));
        if (DOM.groupViewSummary) DOM.groupViewSummary.textContent = `显示 ${visibleGroups.length} / ${settings.groups.length} 个小分组`;
        grid.innerHTML = visibleGroups.map(group => {
            const progress = this.calculateProgress(group);
            const learnedCount = progress.learned;
            const totalCount = progress.total;

            return `
                <div class="small-group-card" data-group-id="${groupId}" data-small-group-id="${group.id}">
                    <div class="small-group-card-header">
                        <span class="small-group-card-name">${Utils.escapeHtml(group.name)}</span>
                        <span class="small-group-card-badge">${totalCount}词</span>
                    </div>
                    <div class="small-group-card-progress">
                        <div class="small-group-card-progress-bar">
                            <div class="small-group-card-progress-fill" style="width: ${progress.percentage}%"></div>
                        </div>
                        <div class="small-group-card-progress-text">
                            <span>已掌握 ${learnedCount}</span>
                            <span>${progress.percentage}%</span>
                        </div>
                    </div>
                    <div class="small-group-card-footer">
                        <span class="small-group-card-words">${group.type === 'alphabet' ? '按字母' : '共 ' + totalCount + ' 词'}</span>
                        <div class="small-group-card-actions">
                            <button class="small-group-card-action" onclick="SmallGroupManager.showSmallGroupWords('${groupId}', '${group.id}')">查看</button>
                            <button class="small-group-card-action" onclick="SmallGroupManager.practiceSmallGroup('${groupId}', '${group.id}')">练习</button>
                        </div>
                    </div>
                </div>
            `;
        }).join('') || '<div class="empty-state">没有符合条件的小分组</div>';
    },

    // 显示小分组的单词列表
    showSmallGroupWords(groupId, smallGroupId) {
        const settings = this.getGroupSettings(groupId);
        if (!settings || !settings.groups) return;

        const smallGroup = settings.groups.find(g => g.id === smallGroupId);
        if (!smallGroup) return;
        this.activeSmallGroupId = smallGroupId;

        const grid = DOM.smallGroupsCardGrid;
        const wordsList = DOM.groupWordsList;
        const header = DOM.groupDetailHeader;
        const backBtn = DOM.backToSmallGroupsListBtn;
        const pagination = DOM.groupPagination;

        // 隐藏小分组卡片，显示单词列表
        grid.style.display = 'none';
        wordsList.style.display = 'block';
        if (pagination) { pagination.style.display = 'none'; pagination.innerHTML = ''; }
        if (header) header.style.display = 'block';
        if (backBtn) backBtn.style.display = 'inline-block';
        if (DOM.showAllGroupWordsBtn) DOM.showAllGroupWordsBtn.style.display = 'inline-block';
        if (DOM.smallGroupSettings) DOM.smallGroupSettings.style.display = 'none';

        // 渲染单词列表
        this.renderSmallGroupWordsList(groupId, smallGroup);
    },

    // 从卡片直接开始当前小分组练习
    practiceSmallGroup(groupId, smallGroupId) {
        const words = this.getSmallGroupWords(groupId, smallGroupId);
        if (!words || words.length === 0) {
            Utils.showNotification('该小分组没有可练习的单词', 'warning');
            return;
        }
        if (!DOM.practiceScope || !DOM.practiceGroupSelect || !DOM.practiceSmallGroupSelect) return;
        DOM.practiceScope.value = 'small-group';
        GroupManager.updateGroupSelections();
        DOM.practiceGroupSelect.value = String(groupId);
        DOM.practiceGroupSelect.dispatchEvent(new Event('change'));
        DOM.practiceSmallGroupSelect.value = String(smallGroupId);
        if (DOM.practiceCount) DOM.practiceCount.value = String(words.length);
        if (DOM.groupManageModal) DOM.groupManageModal.classList.remove('active');
        if (typeof switchTab === 'function') switchTab('practice');
        if (typeof PracticeManager !== 'undefined') PracticeManager.startPractice();
    },

    // 渲染小分组单词列表
    renderSmallGroupWordsList(groupId, smallGroup) {
        const wordsList = DOM.groupWordsList;
        const title = DOM.groupManageTitle;

        if (!wordsList) return;

        if (title) title.textContent = smallGroup.name;

        const stats = this.calculateProgress(smallGroup);
        const wordCount = DOM.groupWordCount;
        if (wordCount) {
            wordCount.innerHTML = `
                <span>${smallGroup.words.length}个单词</span>
                <span style="font-size: 12px; color: var(--secondary-color); margin-left: 10px;">
                    (已掌握: ${stats.learned} | 进度: ${stats.percentage}%)
                </span>
            `;
        }

        if (smallGroup.words.length === 0) {
            wordsList.innerHTML = `
                <div class="empty-state" style="padding: 30px 20px;">
                    <div class="empty-state-icon">📝</div>
                    <div class="empty-state-text">该小分组暂无单词</div>
                </div>
            `;
            return;
        }

        let wordsHTML = `
            <div class="group-filter-tabs" style="margin-bottom: 15px;">
                <div style="padding: 8px 15px; background: var(--bg-secondary); border-radius: 8px; font-size: 13px;">
                    小分组: <strong>${Utils.escapeHtml(smallGroup.name)}</strong>
                </div>
            </div>
        `;

        const query = this.searchQuery.toLowerCase();
        const visibleWords = smallGroup.words.filter(word => !query || `${word.word} ${word.translation}`.toLowerCase().includes(query));
        if (DOM.groupViewSummary) DOM.groupViewSummary.textContent = `本组 ${smallGroup.words.length} 词 · 匹配 ${visibleWords.length} 词`;
        visibleWords.forEach((word, index) => {
            let statusBadge = '';
            if (word.learned) {
                statusBadge = '<span class="word-status-badge learned">✓ 已掌握</span>';
            } else if (word.reviewCount && word.reviewCount > 0) {
                statusBadge = `<span class="word-status-badge reviewed">练习 ${word.reviewCount}次</span>`;
            }

            wordsHTML += `
                <div class="group-word-item" data-word="${Utils.escapeHtml(word.word)}">
                    <div class="group-word-content">
                        <button class="small-group-speak-btn" data-word="${Utils.escapeHtml(word.word)}" title="发音">🔊</button>
                        <div class="group-word-text">
                            ${Utils.escapeHtml(word.word)}
                            <span style="color: var(--secondary-color); font-size: 12px;">→</span>
                            ${Utils.escapeHtml(word.translation)}
                            ${statusBadge}
                        </div>
                        ${word.lastReviewed ? `
                            <div class="group-word-meta">
                                上次复习: ${new Date(word.lastReviewed).toLocaleString()}
                            </div>
                        ` : ''}
                    </div>
                </div>
            `;
        });

        wordsList.innerHTML = visibleWords.length ? wordsHTML : `${wordsHTML}<div class="empty-state">没有符合条件的单词</div>`;

        // 小分组单词发音按钮 + 点击单词发音
        wordsList.querySelectorAll('.small-group-speak-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (typeof VoiceManager !== 'undefined') {
                    VoiceManager.speak(btn.getAttribute('data-word'));
                }
            });
        });
        // 点击单词文字也发音
        wordsList.querySelectorAll('.group-word-text').forEach(el => {
            el.addEventListener('click', (e) => {
                const item = e.target.closest('.group-word-item');
                if (item && typeof VoiceManager !== 'undefined') {
                    VoiceManager.speak(item.getAttribute('data-word'));
                }
            });
        });
    },

    // 返回小分组列表
    backToSmallGroupList(groupId) {
        const grid = DOM.smallGroupsCardGrid;
        const wordsList = DOM.groupWordsList;
        const header = DOM.groupDetailHeader;
        const backBtn = DOM.backToSmallGroupsListBtn;
        const pagination = DOM.groupPagination;
        const group = AppState.groups.find(g => g.id === groupId);
        const title = DOM.groupManageTitle;

        if (title) title.textContent = group ? group.name : '分组管理';

        // 显示小分组卡片，隐藏单词列表
        grid.style.display = 'grid';
        wordsList.style.display = 'none';
        if (pagination) { pagination.style.display = 'none'; pagination.innerHTML = ''; }
        if (pagination) { pagination.style.display = 'none'; pagination.innerHTML = ''; }
        if (header) header.style.display = 'block';
        if (backBtn) backBtn.style.display = 'none';
        if (DOM.showAllGroupWordsBtn) DOM.showAllGroupWordsBtn.style.display = 'none';

        // 恢复单词计数
        if (group) {
            const stats = GroupManager.getGroupStudyStats(group);
            const wordCount = DOM.groupWordCount;
            if (wordCount) {
                wordCount.innerHTML = `
                    <span>${group.wordIndexes.length}个单词</span>
                    <span style="font-size: 12px; color: var(--secondary-color); margin-left: 10px;">
                        (已掌握: ${stats.learnedCount} | 已练习: ${stats.reviewedCount})
                    </span>
                `;
            }
        }
    },

    // 获取当前小分组练习的单词列表
    getSmallGroupWords(groupId, smallGroupId) {
        const settings = this.getGroupSettings(groupId);
        if (!settings || !settings.groups) return null;

        const smallGroup = settings.groups.find(g => g.id === smallGroupId);
        return smallGroup ? smallGroup.words : null;
    },

    // 是否有小分组
    hasSmallGroups(groupId) {
        const settings = this.getGroupSettings(groupId);
        return settings && settings.groups && settings.groups.length > 0;
    },

    // 初始化（绑定事件）
    init() {
        // 切换小分组设置显示
        const toggleBtn = DOM.toggleSmallGroupsBtn;
        const settingsPanel = DOM.smallGroupSettings;
        if (toggleBtn && settingsPanel) {
            toggleBtn.addEventListener('click', () => {
                const isVisible = settingsPanel.style.display !== 'none';
                settingsPanel.style.display = isVisible ? 'none' : 'block';
            });
        }

        // 分组方式切换，控制每组数量显示
        const methodSelect = DOM.smallGroupMethodSelect;
        if (methodSelect && DOM.smallGroupSizeWrapper) {
            methodSelect.addEventListener('change', () => {
                DOM.smallGroupSizeWrapper.style.display = methodSelect.value === 'alphabet' ? 'none' : 'flex';
            });
        }

        // 生成小分组按钮
        const generateBtn = DOM.generateSmallGroupsBtn;
        if (generateBtn) {
            generateBtn.addEventListener('click', () => {
                if (!AppState.managingGroupId) return;

                const method = DOM.smallGroupMethodSelect?.value || 'random';
                const groupSize = parseInt(DOM.smallGroupSizeInput?.value) || 50;

                const groups = SmallGroupManager.generateGroups(AppState.managingGroupId, method, groupSize);
                if (groups.length > 0) {
                    Utils.showNotification(`已生成 ${groups.length} 个小分组`, 'success');
                    if (DOM.smallGroupSettings) DOM.smallGroupSettings.style.display = 'none';
                    SmallGroupManager.renderSmallGroupCards(AppState.managingGroupId);
                }
            });
        }

        // 返回小分组列表按钮
        const backBtn = DOM.backToSmallGroupsListBtn;
        if (backBtn) {
            backBtn.addEventListener('click', () => {
                if (AppState.managingGroupId) {
                    SmallGroupManager.backToSmallGroupList(AppState.managingGroupId);
                }
            });
        }

        if (DOM.groupSearchInput) {
            DOM.groupSearchInput.addEventListener('input', Utils.debounce(() => {
                this.searchQuery = DOM.groupSearchInput.value.trim();
                if (AppState.managingGroupId) {
                    if (this.activeSmallGroupId) this.showSmallGroupWords(AppState.managingGroupId, this.activeSmallGroupId);
                    else this.renderSmallGroupCards(AppState.managingGroupId);
                }
            }, 180));
        }
        if (DOM.clearGroupSearchBtn) {
            DOM.clearGroupSearchBtn.addEventListener('click', () => {
                this.searchQuery = '';
                if (DOM.groupSearchInput) DOM.groupSearchInput.value = '';
                if (AppState.managingGroupId) this.renderSmallGroupCards(AppState.managingGroupId);
            });
        }
        if (DOM.showAllGroupWordsBtn) {
            DOM.showAllGroupWordsBtn.addEventListener('click', () => {
                this.activeSmallGroupId = null;
                this.searchQuery = '';
                if (DOM.groupSearchInput) DOM.groupSearchInput.value = '';
                const group = AppState.groups.find(g => g.id === AppState.managingGroupId);
                if (group) {
                    DOM.smallGroupsCardGrid.style.display = 'none';
                    DOM.groupWordsList.style.display = 'block';
                    if (DOM.groupDetailHeader) DOM.groupDetailHeader.style.display = 'block';
                    if (DOM.backToSmallGroupsListBtn) DOM.backToSmallGroupsListBtn.style.display = 'none';
                    GroupManager.renderGroupWordsList(group);
                }
            });
        }

        // 撤回小分组按钮
        const undoBtn = DOM.undoGenerateGroupsBtn;
        if (undoBtn) {
            const refreshUndoState = () => {
                const hasUndo = this._undoStack.some(item => String(item.groupId) === String(AppState.managingGroupId));
                undoBtn.disabled = !hasUndo;
                undoBtn.title = hasUndo ? '撤回当前词表上一次分组' : '当前词表暂无可撤回的分组';
            };
            refreshUndoState();
            undoBtn.addEventListener('click', () => {
                SmallGroupManager.undoLastGroup();
                refreshUndoState();
            });
        }
    },

    // 撤回最后一次生成小分组
    undoLastGroup() {
        const currentGroupId = AppState.managingGroupId;
        let stackIndex = this._undoStack.length - 1;
        while (stackIndex >= 0 && String(this._undoStack[stackIndex].groupId) !== String(currentGroupId)) stackIndex--;
        if (stackIndex < 0) {
            Utils.showNotification('当前词表没有可以撤回的操作', 'info');
            return;
        }

        const last = this._undoStack.splice(stackIndex, 1)[0];
        if (last.oldSettings) {
            this.saveGroupSettings(last.groupId, last.oldSettings);
        } else {
            this.removeGroupSettings(last.groupId);
        }

        this.renderSmallGroupCards(last.groupId);
        this.updateUndoButton();
        Utils.showNotification('已撤回上次生成小分组', 'success');
    }
};

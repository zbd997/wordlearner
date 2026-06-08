// ==================== 小分组管理器（从属于大分组） ====================
const SmallGroupManager = {
    STORAGE_KEY_PREFIX: 'smallGroups_',
    renamingGroupId: null,
    renamingSmallGroupId: null,

    // 获取某个大分组的设置
    getGroupSettings(groupId) {
        const data = localStorage.getItem(this.STORAGE_KEY_PREFIX + groupId);
        return data ? JSON.parse(data) : null;
    },

    // 保存某个大分组的设置
    saveGroupSettings(groupId, settings) {
        localStorage.setItem(this.STORAGE_KEY_PREFIX + groupId, JSON.stringify(settings));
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

        let groups = [];

        if (method === 'random') {
            groups = this.generateRandomGroups(words, groupSize);
        } else if (method === 'alphabet') {
            groups = this.generateAlphabetGroups(words);
        } else if (method === 'fixed') {
            groups = this.generateFixedGroups(words, groupSize);
        }

        // 保存设置和分组
        this.saveGroupSettings(groupId, {
            method,
            groupSize,
            groups,
            updatedAt: new Date().toISOString()
        });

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

    // 重命名小分组
    renameSmallGroup(groupId, smallGroupId, newName) {
        const settings = this.getGroupSettings(groupId);
        if (!settings || !settings.groups) {
            Utils.showNotification('小分组不存在', 'error');
            return false;
        }

        const smallGroup = settings.groups.find(g => g.id === smallGroupId);
        if (!smallGroup) {
            Utils.showNotification('小分组不存在', 'error');
            return false;
        }

        if (!newName || !newName.trim()) {
            Utils.showNotification('请输入有效的名称', 'warning');
            return false;
        }

        // 检查名称是否重复
        const exists = settings.groups.some(g => g.id !== smallGroupId && g.name === newName.trim());
        if (exists) {
            Utils.showNotification('该名称已被其他小分组使用', 'warning');
            return false;
        }

        smallGroup.name = newName.trim();
        this.saveGroupSettings(groupId, settings);
        Utils.showNotification('小分组重命名成功', 'success');
        return true;
    },

    // 打开重命名小分组模态框
    openRenameSmallGroupModal(groupId, smallGroupId) {
        const settings = this.getGroupSettings(groupId);
        if (!settings || !settings.groups) return;

        const smallGroup = settings.groups.find(g => g.id === smallGroupId);
        if (!smallGroup) return;

        this.renamingGroupId = groupId;
        this.renamingSmallGroupId = smallGroupId;

        const input = document.getElementById('renameSmallGroupInput');
        const modal = document.getElementById('renameSmallGroupModal');

        if (input) {
            input.value = smallGroup.name;
        }

        if (modal) {
            modal.style.display = 'block';
            setTimeout(() => input?.focus(), 100);
        }
    },

    // 关闭重命名小分组模态框
    closeRenameSmallGroupModal() {
        const modal = document.getElementById('renameSmallGroupModal');
        if (modal) {
            modal.style.display = 'none';
        }
        this.renamingGroupId = null;
        this.renamingSmallGroupId = null;
    },

    // 确认重命名小分组
    confirmRenameSmallGroup() {
        const input = document.getElementById('renameSmallGroupInput');
        const newName = input?.value?.trim();

        if (!this.renamingGroupId || !this.renamingSmallGroupId) {
            this.closeRenameSmallGroupModal();
            return;
        }

        const success = this.renameSmallGroup(
            this.renamingGroupId,
            this.renamingSmallGroupId,
            newName
        );

        if (success) {
            this.closeRenameSmallGroupModal();
            this.renderSmallGroupCards(this.renamingGroupId);
        }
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
        const settings = this.getGroupSettings(groupId);
        const grid = document.getElementById('smallGroupsCardGrid');
        const wordsList = document.getElementById('groupWordsList');
        const header = document.getElementById('groupDetailHeader');

        if (!grid || !wordsList) return;

        if (!settings || !settings.groups || settings.groups.length === 0) {
            // 没有小分组，显示单词列表
            grid.style.display = 'none';
            wordsList.style.display = 'block';
            if (header) header.style.display = 'block';
            return;
        }

        // 显示小分组卡片，隐藏单词列表
        grid.style.display = 'grid';
        wordsList.style.display = 'none';
        if (header) header.style.display = 'none';

        grid.innerHTML = settings.groups.map(group => {
            const progress = this.calculateProgress(group);
            const learnedCount = progress.learned;
            const totalCount = progress.total;

            return `
                <div class="small-group-card" data-group-id="${groupId}" data-small-group-id="${group.id}">
                    <div class="small-group-card-header">
                        <span class="small-group-card-name">${Utils.escapeHtml(group.name)}</span>
                        <button class="rename-small-group-btn" onclick="SmallGroupManager.openRenameSmallGroupModal('${groupId}', '${group.id}'); event.stopPropagation();" title="重命名">✏️</button>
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
                        <button class="small-group-card-action" onclick="SmallGroupManager.showSmallGroupWords('${groupId}', '${group.id}')">查看</button>
                    </div>
                </div>
            `;
        }).join('');
    },

    // 显示小分组的单词列表
    showSmallGroupWords(groupId, smallGroupId) {
        const settings = this.getGroupSettings(groupId);
        if (!settings || !settings.groups) return;

        const smallGroup = settings.groups.find(g => g.id === smallGroupId);
        if (!smallGroup) return;

        const grid = document.getElementById('smallGroupsCardGrid');
        const wordsList = document.getElementById('groupWordsList');
        const header = document.getElementById('groupDetailHeader');
        const backBtn = document.getElementById('backToSmallGroupsListBtn');

        // 隐藏小分组卡片，显示单词列表
        grid.style.display = 'none';
        wordsList.style.display = 'block';
        if (header) header.style.display = 'none';
        if (backBtn) backBtn.style.display = 'inline-block';

        // 渲染单词列表
        this.renderSmallGroupWordsList(groupId, smallGroup);
    },

    // 渲染小分组单词列表
    renderSmallGroupWordsList(groupId, smallGroup) {
        const wordsList = document.getElementById('groupWordsList');
        const title = document.getElementById('groupManageTitle');

        if (!wordsList) return;

        if (title) title.textContent = smallGroup.name;

        const stats = this.calculateProgress(smallGroup);
        const wordCount = document.getElementById('groupWordCount');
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

        smallGroup.words.forEach((word, index) => {
            let statusBadge = '';
            if (word.learned) {
                statusBadge = '<span class="word-status-badge learned">✓ 已掌握</span>';
            } else if (word.reviewCount && word.reviewCount > 0) {
                statusBadge = `<span class="word-status-badge reviewed">练习 ${word.reviewCount}次</span>`;
            }

            wordsHTML += `
                <div class="group-word-item">
                    <div class="group-word-content">
                        <div class="group-word-text">
                            ${Utils.escapeHtml(word.word)}
                            <button class="btn btn-secondary btn-small voice-play-btn" 
                                style="margin-left: 6px; padding: 2px 6px; min-width: auto;"
                                data-word="${Utils.escapeHtml(word.word)}"
                                title="朗读单词">
                                🔊
                            </button>
                            <span style="color: var(--secondary-color); font-size: 12px; margin: 0 4px;">→</span>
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

        wordsHTML += `<div style="margin-top: 20px;"></div>`;

        wordsList.innerHTML = wordsHTML;

        // 绑定语音播放按钮事件
        document.querySelectorAll('.voice-play-btn').forEach(btn => {
            btn.addEventListener('click', function(e) {
                e.stopPropagation();
                const word = this.dataset.word;
                if (word) {
                    if (typeof VoiceManager !== 'undefined') {
                        VoiceManager.speakWordSmart(word, true);
                    } else if ('speechSynthesis' in window) {
                        const utterance = new SpeechSynthesisUtterance(word);
                        utterance.lang = 'en-US';
                        speechSynthesis.speak(utterance);
                    }
                }
            });
        });
    },

    // 返回小分组列表
    backToSmallGroupList(groupId) {
        const grid = document.getElementById('smallGroupsCardGrid');
        const wordsList = document.getElementById('groupWordsList');
        const header = document.getElementById('groupDetailHeader');
        const backBtn = document.getElementById('backToSmallGroupsListBtn');
        const title = document.getElementById('groupManageTitle');
        const group = AppState.groups.find(g => g.id === groupId);

        if (title) title.textContent = group ? group.name : '分组管理';

        // 显示小分组卡片，隐藏单词列表
        grid.style.display = 'grid';
        wordsList.style.display = 'none';
        if (header) header.style.display = 'none';
        if (backBtn) backBtn.style.display = 'none';

        // 恢复单词计数
        if (group) {
            const stats = GroupManager.getGroupStudyStats(group);
            const wordCount = document.getElementById('groupWordCount');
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
        const toggleBtn = document.getElementById('toggleSmallGroupsBtn');
        const settingsPanel = document.getElementById('smallGroupSettings');
        const smallGroupSizeWrapper = document.getElementById('smallGroupSizeWrapper');

        if (toggleBtn && settingsPanel) {
            toggleBtn.addEventListener('click', () => {
                const isVisible = settingsPanel.style.display !== 'none';
                settingsPanel.style.display = isVisible ? 'none' : 'block';
            });
        }

        // 分组方式切换，控制每组数量显示
        const methodSelect = document.getElementById('smallGroupMethodSelect');
        if (methodSelect && smallGroupSizeWrapper) {
            methodSelect.addEventListener('change', () => {
                smallGroupSizeWrapper.style.display = methodSelect.value === 'alphabet' ? 'none' : 'flex';
            });
        }

        // 生成小分组按钮
        const generateBtn = document.getElementById('generateSmallGroupsBtn');
        if (generateBtn) {
            generateBtn.addEventListener('click', () => {
                if (!AppState.managingGroupId) return;

                const method = document.getElementById('smallGroupMethodSelect')?.value || 'random';
                const groupSize = parseInt(document.getElementById('smallGroupSizeInput')?.value) || 50;

                const groups = SmallGroupManager.generateGroups(AppState.managingGroupId, method, groupSize);
                if (groups.length > 0) {
                    Utils.showNotification(`已生成 ${groups.length} 个小分组`, 'success');
                    SmallGroupManager.renderSmallGroupCards(AppState.managingGroupId);
                }
            });
        }

        // 返回小分组列表按钮
        const backBtn = document.getElementById('backToSmallGroupsListBtn');
        if (backBtn) {
            backBtn.addEventListener('click', () => {
                if (AppState.managingGroupId) {
                    SmallGroupManager.backToSmallGroupList(AppState.managingGroupId);
                }
            });
        }

        // 重命名小分组模态框
        const renameCancelBtn = document.getElementById('renameSmallGroupCancelBtn');
        const renameConfirmBtn = document.getElementById('renameSmallGroupConfirmBtn');
        const renameInput = document.getElementById('renameSmallGroupInput');

        if (renameCancelBtn) {
            renameCancelBtn.addEventListener('click', () => this.closeRenameSmallGroupModal());
        }

        if (renameConfirmBtn) {
            renameConfirmBtn.addEventListener('click', () => this.confirmRenameSmallGroup());
        }

        if (renameInput) {
            renameInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.confirmRenameSmallGroup();
                }
            });
        }

        // 点击模态框外部关闭
        document.addEventListener('click', (e) => {
            const modal = document.getElementById('renameSmallGroupModal');
            if (modal && modal.style.display === 'block' && e.target === modal) {
                this.closeRenameSmallGroupModal();
            }
        });
    }
};

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
    SmallGroupManager.init();
});
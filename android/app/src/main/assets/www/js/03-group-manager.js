// ==================== 分组管理器 ====================
const GroupManager = {
    // 创建新分组
    createNewGroup() {
        const nameInput = document.getElementById('newGroupName');
        let groupName = nameInput ? nameInput.value.trim() : '';
        
        if (!groupName) {
            groupName = `单词组${AppState.currentGroupId}`;
        }
        
        // 检查重名
        if (AppState.groups.some(g => g.name === groupName)) {
            Utils.showNotification(`分组"${groupName}"已存在`, 'warning');
            return;
        }
        
        const newGroup = {
            id: AppState.currentGroupId++,
            name: groupName,
            wordIndexes: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        
        AppState.groups.push(newGroup);
        Utils.saveToLocalStorage();
        
        if (nameInput) {
            nameInput.value = '';
            nameInput.focus();
        }
        
        this.updateGroupSelections();
        this.renderGroupsList();
        
        Utils.showNotification(`分组"${groupName}"创建成功`, 'success');
    },
    
    // 重命名分组
    renameGroup(groupId) {
        const group = AppState.groups.find(g => g.id === groupId);
        if (!group) return;
        
        AppState.renamingGroupId = groupId;
        const modal = DOM.renameGroupModal;
        const renameInput = document.getElementById('renameGroupInput');
        
        if (renameInput) {
            renameInput.value = group.name;
            renameInput.focus();
        }
        if (modal) modal.classList.add('active');
    },
    
    // 确认重命名分组
    confirmRenameGroup() {
        const groupId = AppState.renamingGroupId;
        if (!groupId) return;
        
        const group = AppState.groups.find(g => g.id === groupId);
        if (!group) return;
        
        const renameInput = document.getElementById('renameGroupInput');
        if (!renameInput) return;
        
        const newName = renameInput.value.trim();
        
        if (!newName) {
            Utils.showNotification('分组名称不能为空', 'warning');
            return;
        }
        
        // 检查重名（除了当前分组）
        if (AppState.groups.some(g => g.id !== groupId && g.name === newName)) {
            Utils.showNotification(`分组"${newName}"已存在`, 'warning');
            return;
        }
        
        const oldName = group.name;
        group.name = newName;
        group.updatedAt = new Date().toISOString();
        
        Utils.saveToLocalStorage();
        
        this.updateGroupSelections();
        this.renderGroupsList();
        
        if (DOM.renameGroupModal) {
            DOM.renameGroupModal.classList.remove('active');
        }
        AppState.renamingGroupId = null;
        
        Utils.showNotification(`分组"${oldName}"已重命名为"${newName}"`, 'success');
    },
    
    // 更新分组选择下拉框
    updateGroupSelections() {
        const groupSelects = [
            document.getElementById('groupSelect'),
            document.getElementById('practiceGroupSelect')
        ];
        
        groupSelects.forEach(select => {
            if (!select) return;
            
            select.innerHTML = '<option value="">选择分组...</option>';
            
            AppState.groups.forEach(group => {
                const option = document.createElement('option');
                option.value = group.id;
                option.textContent = `${group.name} (${group.wordIndexes.length})`;
                select.appendChild(option);
            });
        });
        
        // 显示/隐藏分组选择容器
        const groupSelectionContainer = document.getElementById('groupSelectionContainer');
        if (groupSelectionContainer) {
            const practiceScope = document.getElementById('practiceScope');
            if (practiceScope) {
                groupSelectionContainer.style.display = practiceScope.value === 'group' ? 'block' : 'none';
            }
        }
    },
    
    // 获取分组学习统计
    getGroupStudyStats(group) {
        let learnedCount = 0;
        let reviewedCount = 0;
        
        group.wordIndexes.forEach(wordIndex => {
            const word = AppState.wordList[wordIndex];
            if (word) {
                if (word.learned) learnedCount++;
                if (word.reviewCount && word.reviewCount > 0) reviewedCount++;
            }
        });
        
        return { learnedCount, reviewedCount, totalCount: group.wordIndexes.length };
    },
    
    // 渲染分组列表
    renderGroupsList() {
        const groupsGrid = document.getElementById('groupsGrid');
        if (!groupsGrid) return;
        
        if (AppState.groups.length === 0) {
            groupsGrid.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">📚</div>
                    <div class="empty-state-text">暂无分组</div>
                    <div class="empty-state-subtext">创建分组来组织你的单词</div>
                </div>
            `;
            return;
        }
        
        const fragment = document.createDocumentFragment();
        
        AppState.groups.forEach(group => {
            const card = document.createElement('div');
            card.className = 'group-card';
            card.dataset.groupId = group.id;
            
            const stats = this.getGroupStudyStats(group);
            const progressPercent = stats.totalCount > 0 ? Math.round((stats.learnedCount / stats.totalCount) * 100) : 0;
            
            card.innerHTML = `
                <div class="group-actions">
                    <button class="group-action-btn view-group" title="查看分组">
                        👁️
                    </button>
                    <button class="group-action-btn rename-group" title="重命名分组">
                        ✏️
                    </button>
                    <button class="group-action-btn delete-group" title="删除分组">
                        🗑️
                    </button>
                </div>
                <div class="group-card-header">
                    <div class="group-name" title="${Utils.escapeHtml(group.name)}">${Utils.escapeHtml(group.name)}</div>
                    <div class="group-count">${group.wordIndexes.length}</div>
                </div>
                <div class="group-card-content">
                    ${group.wordIndexes.length === 0 ? '暂无单词，添加单词开始学习' : 
                      `包含 ${group.wordIndexes.length} 个单词`}
                </div>
                ${group.wordIndexes.length > 0 ? `
                    <div class="group-stats">
                        <div class="group-stats-bar">
                            <div class="group-stats-progress" style="width: ${progressPercent}%"></div>
                        </div>
                        <div class="group-stats-text">
                            <span class="stats-learned">✓ ${stats.learnedCount} 已掌握</span>
                            <span class="stats-total">${stats.reviewedCount} 已练习</span>
                        </div>
                    </div>
                ` : ''}
                <div style="font-size: 11px; color: var(--secondary-color); margin-top: 8px;">
                    创建于 ${new Date(group.createdAt).toLocaleDateString()}
                    ${group.updatedAt !== group.createdAt ? `，更新于 ${new Date(group.updatedAt).toLocaleDateString()}` : ''}
                </div>
            `;
            
            fragment.appendChild(card);
        });
        
        groupsGrid.innerHTML = '';
        groupsGrid.appendChild(fragment);
        
        this.bindGroupCardEvents();
    },
    
    // 绑定分组卡片事件
    bindGroupCardEvents() {
        document.querySelectorAll('.group-card').forEach(card => {
            const groupId = parseInt(card.dataset.groupId);
            
            // 查看分组
            const viewBtn = card.querySelector('.view-group');
            if (viewBtn) {
                viewBtn.addEventListener('click', function(e) {
                    e.stopPropagation();
                    GroupManager.viewGroupDetails(groupId);
                });
            }
            
            // 重命名分组
            const renameBtn = card.querySelector('.rename-group');
            if (renameBtn) {
                renameBtn.addEventListener('click', function(e) {
                    e.stopPropagation();
                    GroupManager.renameGroup(groupId);
                });
            }
            
            // 删除分组
            const deleteBtn = card.querySelector('.delete-group');
            if (deleteBtn) {
                deleteBtn.addEventListener('click', function(e) {
                    e.stopPropagation();
                    GroupManager.deleteGroup(groupId);
                });
            }
            
            // 点击卡片选择分组
            card.addEventListener('click', function(e) {
                if (!e.target.closest('.group-actions')) {
                    const groupSelect = document.getElementById('groupSelect');
                    if (groupSelect) {
                        groupSelect.value = groupId;
                    }
                }
            });
        });
    },
    
    // 当前分组视图筛选状态
    currentGroupFilter: 'all',
    
    // 查看分组详情
    viewGroupDetails(groupId) {
        const group = AppState.groups.find(g => g.id === groupId);
        if (!group) return;
        
        AppState.managingGroupId = groupId;
        this.currentGroupFilter = 'all';
        
        const modal = DOM.groupManageModal;
        const title = document.getElementById('groupManageTitle');
        const wordCount = document.getElementById('groupWordCount');
        const wordsList = document.getElementById('groupWordsList');
        
        if (title) title.textContent = group.name;
        
        // 渲染分组详情
        this.renderGroupWordsList(group);
        
        // 检查并渲染小分组
        if (SmallGroupManager.hasSmallGroups(groupId)) {
            SmallGroupManager.renderSmallGroupCards(groupId);
        }
        
        if (modal) modal.classList.add('active');
    },
    
    // 渲染分组单词列表（带筛选功能）
    renderGroupWordsList(group, filter = 'all') {
        const wordCount = document.getElementById('groupWordCount');
        const wordsList = document.getElementById('groupWordsList');
        
        if (!wordsList) return;
        
        const stats = this.getGroupStudyStats(group);
        
        if (wordCount) {
            wordCount.innerHTML = `
                <span>${group.wordIndexes.length}个单词</span>
                <span style="font-size: 12px; color: var(--secondary-color); margin-left: 10px;">
                    (已掌握: ${stats.learnedCount} | 已练习: ${stats.reviewedCount})
                </span>
            `;
        }
        
        if (group.wordIndexes.length === 0) {
            wordsList.innerHTML = `
                <div class="empty-state" style="padding: 30px 20px;">
                    <div class="empty-state-icon">📝</div>
                    <div class="empty-state-text">该分组暂无单词</div>
                    <div class="empty-state-subtext">请在单词列表中选择单词添加到本分组</div>
                </div>
            `;
            return;
        }
        
        // 添加筛选标签
        let filterHTML = `
            <div class="group-filter-tabs">
                <button class="group-filter-tab ${filter === 'all' ? 'active' : ''}" data-filter="all">
                    全部 (${group.wordIndexes.length})
                </button>
                <button class="group-filter-tab ${filter === 'reviewed' ? 'active' : ''}" data-filter="reviewed">
                    已练习 (${stats.reviewedCount})
                </button>
                <button class="group-filter-tab ${filter === 'learned' ? 'active' : ''}" data-filter="learned">
                    已掌握 (${stats.learnedCount})
                </button>
                <button class="group-filter-tab ${filter === 'unreviewed' ? 'active' : ''}" data-filter="unreviewed">
                    未练习 (${group.wordIndexes.length - stats.reviewedCount})
                </button>
            </div>
        `;
        
        // 根据筛选条件过滤单词
        const filteredWordIndexes = group.wordIndexes.filter((wordIndex, index) => {
            const word = AppState.wordList[wordIndex];
            if (!word) return false;
            
            if (filter === 'all') return true;
            if (filter === 'reviewed') return word.reviewCount && word.reviewCount > 0;
            if (filter === 'learned') return word.learned;
            if (filter === 'unreviewed') return !word.reviewCount || word.reviewCount === 0;
            return true;
        });
        
        // 获取原始索引用于映射
        const wordIndexMap = {};
        group.wordIndexes.forEach((wordIndex, originalIndex) => {
            wordIndexMap[wordIndex] = originalIndex;
        });
        
        if (filteredWordIndexes.length === 0) {
            wordsList.innerHTML = filterHTML + `
                <div class="empty-state" style="padding: 20px;">
                    <div style="font-size: 48px; margin-bottom: 10px;">🔍</div>
                    <div>没有符合条件的单词</div>
                </div>
            `;
        } else {
            const fragment = document.createDocumentFragment();
            
            // 创建临时容器
            const tempContainer = document.createElement('div');
            tempContainer.innerHTML = filterHTML;
            
            filteredWordIndexes.forEach((wordIndex) => {
                const word = AppState.wordList[wordIndex];
                const originalIndex = wordIndexMap[wordIndex];
                
                if (word) {
                    const item = document.createElement('div');
                    item.className = 'group-word-item';
                    
                    // 单词状态标识
                    let statusBadge = '';
                    if (word.learned) {
                        statusBadge = '<span class="word-status-badge learned">✓ 已掌握</span>';
                    } else if (word.reviewCount && word.reviewCount > 0) {
                        statusBadge = `<span class="word-status-badge reviewed">练习 ${word.reviewCount}次</span>`;
                    }
                    
                    item.innerHTML = `
                        <input type="checkbox" class="group-word-checkbox" data-index="${originalIndex}">
                        <div class="group-word-content">
                            <div class="group-word-text">
                                <span class="group-word-english">${Utils.escapeHtml(word.word)}</span>
                                <button class="btn btn-secondary btn-small voice-play-btn" 
                                    style="margin-left: 6px; padding: 2px 6px; min-width: auto;"
                                    data-word="${Utils.escapeHtml(word.word)}"
                                    title="朗读单词">
                                    🔊
                                </button>
                                <span style="color: var(--secondary-color); font-size: 12px; margin: 0 4px;">→</span>
                                <span class="group-word-translation">${Utils.escapeHtml(word.translation)}</span>
                                ${statusBadge}
                            </div>
                            ${word.lastReviewed ? `
                                <div class="group-word-meta">
                                    上次复习: ${new Date(word.lastReviewed).toLocaleString()}
                                </div>
                            ` : ''}
                        </div>
                        <div class="group-word-actions">
                            <button class="btn btn-success btn-small edit-word-btn" data-index="${originalIndex}">
                                ✏️ 编辑
                            </button>
                        </div>
                    `;
                    tempContainer.appendChild(item);
                }
            });
            
            wordsList.innerHTML = '';
            wordsList.appendChild(tempContainer);
            
            // 绑定筛选标签事件
            document.querySelectorAll('.group-filter-tab').forEach(tab => {
                tab.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const newFilter = e.target.dataset.filter;
                    this.currentGroupFilter = newFilter;
                    this.renderGroupWordsList(group, newFilter);
                });
            });
            
            // 绑定编辑按钮事件
            document.querySelectorAll('.edit-word-btn').forEach(btn => {
                btn.addEventListener('click', function(e) {
                    e.stopPropagation();
                    const index = parseInt(this.dataset.index);
                    const wordIndex = group.wordIndexes[index];
                    if (typeof WordEditor !== 'undefined') {
                        WordEditor.editWord(wordIndex, group.id);
                    }
                });
            });
            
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
            
            document.querySelectorAll('.group-word-checkbox').forEach(checkbox => {
                checkbox.addEventListener('change', () => this.updateGroupManageUI());
            });
        }
    },
    
    // 更新分组管理UI
    updateGroupManageUI() {
        const removeBtn = document.getElementById('removeSelectedWordsBtn');
        if (!removeBtn) return;
        
        const checkedCount = document.querySelectorAll('.group-word-checkbox:checked').length;
        
        if (checkedCount > 0) {
            removeBtn.innerHTML = `<span>🗑️</span>移除选中(${checkedCount})`;
            removeBtn.disabled = false;
        } else {
            removeBtn.innerHTML = `<span>🗑️</span>移除选中`;
            removeBtn.disabled = true;
        }
    },
    
    // 从分组中移除选中单词
    removeSelectedWordsFromGroup() {
        if (!AppState.managingGroupId) return;
        
        const group = AppState.groups.find(g => g.id === AppState.managingGroupId);
        if (!group) return;
        
        const checkedBoxes = document.querySelectorAll('.group-word-checkbox:checked');
        const indicesToRemove = Array.from(checkedBoxes).map(cb => 
            parseInt(cb.dataset.index)
        ).sort((a, b) => b - a);
        
        if (indicesToRemove.length === 0) {
            Utils.showNotification('请先选择要移除的单词', 'warning');
            return;
        }
        
        // 移除单词
        indicesToRemove.forEach(index => {
            if (index < group.wordIndexes.length) {
                group.wordIndexes.splice(index, 1);
            }
        });
        
        group.updatedAt = new Date().toISOString();
        Utils.saveToLocalStorage();
        this.updateGroupSelections();
        this.renderGroupsList();
        this.renderGroupWordsList(group, this.currentGroupFilter);
        
        Utils.showNotification(`已从分组移除 ${indicesToRemove.length} 个单词`, 'success');
    },
    
    // 删除分组
    deleteGroup(groupId) {
        if (!confirm('确定要删除这个分组吗？分组中的单词不会被删除，只是移除分组关系。')) {
            return;
        }
        
        AppState.groups = AppState.groups.filter(g => g.id !== groupId);
        Utils.saveToLocalStorage();
        
        this.updateGroupSelections();
        this.renderGroupsList();
        
        Utils.showNotification('分组已删除', 'success');
    },
    
    // 添加选中单词到分组
    addSelectedWordsToGroup() {
        const groupSelect = document.getElementById('groupSelect');
        const groupId = groupSelect ? parseInt(groupSelect.value) : 0;
        if (!groupId) {
            Utils.showNotification('请先选择一个分组', 'warning');
            return;
        }
        
        const group = AppState.groups.find(g => g.id === groupId);
        if (!group) return;
        
        const selectedWords = AppState.wordList.filter((w, index) => w.selected);
        if (selectedWords.length === 0) {
            Utils.showNotification('请先在单词列表中选择单词', 'warning');
            return;
        }
        
        let addedCount = 0;
        selectedWords.forEach(word => {
            const wordIndex = AppState.wordList.indexOf(word);
            if (!group.wordIndexes.includes(wordIndex)) {
                group.wordIndexes.push(wordIndex);
                addedCount++;
            }
        });
        
        if (addedCount > 0) {
            group.updatedAt = new Date().toISOString();
        }
        
        Utils.saveToLocalStorage();
        this.updateGroupSelections();
        this.renderGroupsList();
        
        Utils.showNotification(`已将 ${addedCount} 个单词添加到分组"${group.name}"`, 'success');
    }
};
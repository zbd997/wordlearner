// ==================== 分组管理器 ====================
const GroupManager = {
    // 修复旧版本已保存的重复编号；保留各组原来的词条成员。
    repairGroupIds() {
        let next = Math.max(1, ...AppState.groups.map(g => (Number(g.id) || 0) + 1));
        const seen = new Set();
        AppState.groups.forEach(group => {
            let id = Number(group.id);
            if (!Number.isSafeInteger(id) || id < 1 || seen.has(id)) {
                id = next++;
                if (typeof SmallGroupManager !== 'undefined') SmallGroupManager.removeGroupSettings(id);
            }
            group.id = id; seen.add(id);
        });
        AppState.currentGroupId = Math.max(next, Number(AppState.currentGroupId) || 1);
    },
    // 创建新分组
    createNewGroup() {
        AppState.currentGroupId = Math.max(Number(AppState.currentGroupId) || 1, ...AppState.groups.map(g => (Number(g.id) || 0) + 1));
        const nameInput = DOM.newGroupName;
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
        if (typeof SmallGroupManager !== "undefined") SmallGroupManager.removeGroupSettings(newGroup.id);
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
        const renameInput = DOM.renameGroupInput;
        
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
        
        const renameInput = DOM.renameGroupInput;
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
            DOM.groupSelect,
            DOM.practiceGroupSelect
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
                if (DOM.groupSelectionContainer) {
                        if (DOM.practiceScope) {
                DOM.groupSelectionContainer.style.display = ['group', 'small-group'].includes(DOM.practiceScope.value) ? 'block' : 'none';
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
                if (!DOM.groupsGrid) return;
        
        if (AppState.groups.length === 0) {
            DOM.groupsGrid.innerHTML = `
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
                <button type="button" class="btn btn-primary btn-small open-notebook">打开笔记 / 添加单词</button>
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
                ${(() => {
                    const createdValid = group.createdAt && !Number.isNaN(Date.parse(group.createdAt));
                    const updatedValid = group.updatedAt && !Number.isNaN(Date.parse(group.updatedAt));
                    const createdText = createdValid ? `创建于 ${new Date(group.createdAt).toLocaleDateString()}` : '';
                    const updatedText = (updatedValid && group.updatedAt !== group.createdAt) ? `${createdText ? '，' : ''}更新于 ${new Date(group.updatedAt).toLocaleDateString()}` : '';
                    const metaText = createdText + updatedText;
                    return metaText ? `<div class="group-card-meta">${metaText}</div>` : '';
                })()}
            `;
            
            fragment.appendChild(card);
        });
        
        DOM.groupsGrid.innerHTML = '';
        DOM.groupsGrid.appendChild(fragment);
        
        this.bindGroupCardEvents();
    },
    
    // 绑定分组卡片事件
    bindGroupCardEvents() {
        DOM.groupsGrid.querySelectorAll('.group-card').forEach(card => {
            const groupId = parseInt(card.dataset.groupId);
            
            const openNote = card.querySelector('.open-notebook');
            if (openNote) openNote.onclick = e => { e.stopPropagation(); GroupManager.viewGroupDetails(groupId); };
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
                                        if (DOM.groupSelect) {
                        DOM.groupSelect.value = groupId;
                    }
                }
            });
        });
    },
    
    // 当前分组视图筛选状态
    currentGroupFilter: 'all',
    // 分组单词列表分页状态，避免一次性创建数千个 DOM 节点
    currentGroupPage: 1,
    groupPageSize: 100,
    
    // 查看分组详情
    viewGroupDetails(groupId) {
        const group = AppState.groups.find(g => g.id === groupId);
        if (!group) return;
        
        AppState.managingGroupId = groupId;
        if (typeof SmallGroupManager !== 'undefined' && SmallGroupManager.updateUndoButton) SmallGroupManager.updateUndoButton();
        this.currentGroupFilter = 'all';
        this.currentGroupPage = 1;
        
        const modal = DOM.groupManageModal;
        const title = DOM.groupManageTitle;
        const wordCount = DOM.groupWordCount;
        const wordsList = DOM.groupWordsList;

        // 每次打开分组都先重置小分组视图，避免沿用上一个分组的卡片。
        const smallGroupsGrid = DOM.smallGroupsCardGrid;
        const backToListBtn = DOM.backToSmallGroupsListBtn;
        const detailHeader = DOM.groupDetailHeader;
        if (smallGroupsGrid) smallGroupsGrid.style.display = 'none';
        if (smallGroupsGrid) smallGroupsGrid.innerHTML = '';
        // 上一次查看小分组时会隐藏整组列表，重新打开任意大分组必须恢复列表显示状态。
        if (wordsList) wordsList.style.display = 'block';
        if (DOM.groupPagination) DOM.groupPagination.style.display = 'flex';
        if (backToListBtn) backToListBtn.style.display = 'none';
        if (DOM.showAllGroupWordsBtn) DOM.showAllGroupWordsBtn.style.display = 'none';
        if (detailHeader) detailHeader.style.display = 'block';
        if (DOM.smallGroupSettings) DOM.smallGroupSettings.style.display = 'none';
        if (DOM.removeSelectedWordsBtn) {
            DOM.removeSelectedWordsBtn.disabled = true;
            DOM.removeSelectedWordsBtn.innerHTML = '<span>🗑️</span>移除选中';
        }
        if (typeof SmallGroupManager !== 'undefined') {
            SmallGroupManager.activeSmallGroupId = null;
            SmallGroupManager.searchQuery = '';
            if (DOM.groupSearchInput) DOM.groupSearchInput.value = '';
        }
        
        if (title) title.textContent = group.name;
        if (DOM.groupContextLabel) DOM.groupContextLabel.textContent = `${group.wordIndexes.length} 个单词 · 可生成独立小分组`;
        if (DOM.groupViewSummary) DOM.groupViewSummary.textContent = '';
        
        // 有小分组时先显示轻量卡片视图，整组列表按需打开，减少打开几千词分组时的首屏工作量。
        const hasSmallGroups = SmallGroupManager.hasSmallGroups(groupId);
        if (hasSmallGroups) {
            SmallGroupManager.renderSmallGroupCards(groupId);
        } else {
            this.renderGroupWordsList(group);
        }
        this.updateGroupManageUI();
        
        if (modal) modal.classList.add('active');
    },
    
    // 渲染分组单词列表（带筛选功能）
    renderGroupWordsList(group, filter = 'all') {
        const wordCount = DOM.groupWordCount;
        const wordsList = DOM.groupWordsList;
        const pagination = DOM.groupPagination;
        
        if (!wordsList) return;
        // 每次重绘前清理旧的委托处理器，避免空状态沿用上一页的闭包。
        wordsList.onclick = null;
        wordsList.onchange = null;
        if (pagination) pagination.onclick = null;
        if (pagination) pagination.style.display = 'flex';
        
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
            if (pagination) pagination.innerHTML = '';
            return;
        }
        
        const subgroupWords = new Set((SmallGroupManager.getGroupSettings(group.id)?.groups || []).flatMap(g => g.words));
        const groupedCount = group.wordIndexes.filter(i => subgroupWords.has(AppState.wordList[i])).length;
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
                <button class="group-filter-tab ${filter === 'unlearned' ? 'active' : ''}" data-filter="unlearned">未掌握 (${group.wordIndexes.length - stats.learnedCount})</button>
                <button class="group-filter-tab ${filter === 'grouped' ? 'active' : ''}" data-filter="grouped">已分小组 (${groupedCount})</button>
                <button class="group-filter-tab ${filter === 'ungrouped' ? 'active' : ''}" data-filter="ungrouped">未分小组 (${group.wordIndexes.length - groupedCount})</button>
            </div>
        `;

        // 根据筛选条件过滤单词
        const filteredWordIndexes = group.wordIndexes.filter((wordIndex, index) => {
            const word = AppState.wordList[wordIndex];
            if (!word) return false;
            
            if (filter === 'all') return true;
            if (filter === 'reviewed') return word.reviewCount && word.reviewCount > 0;
            if (filter === 'learned') return word.learned;
            if (filter === 'unlearned') return !word.learned;
            if (filter === 'grouped') return subgroupWords.has(word);
            if (filter === 'ungrouped') return !subgroupWords.has(word);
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
            // 空筛选结果也必须保留标签事件，否则切换到“已掌握/已练习”后无法返回。
            wordsList.onclick = (e) => {
                const tab = e.target.closest('.group-filter-tab');
                if (!tab) return;
                e.stopPropagation();
                this.currentGroupPage = 1;
                this.currentGroupFilter = tab.dataset.filter;
                this.renderGroupWordsList(group, tab.dataset.filter);
            };
            if (pagination) pagination.innerHTML = '';
        } else {
            const fragment = document.createDocumentFragment();
            
            // 创建临时容器
            const tempContainer = document.createElement('div');
            tempContainer.innerHTML = filterHTML;
            
            const pageCount = Math.max(1, Math.ceil(filteredWordIndexes.length / this.groupPageSize));
            this.currentGroupPage = Math.min(Math.max(1, this.currentGroupPage || 1), pageCount);
            const start = (this.currentGroupPage - 1) * this.groupPageSize;
            const pageWordIndexes = filteredWordIndexes.slice(start, start + this.groupPageSize);

            pageWordIndexes.forEach((wordIndex) => {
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
                                ${word.phonetic ? `<span class="word-phonetic">${Utils.escapeHtml(word.phonetic)}</span>` : ""}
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
            
            // 使用容器级事件委托，避免每次渲染为数百个按钮重复绑定监听器。
            wordsList.onclick = (e) => {
                const tab = e.target.closest('.group-filter-tab');
                if (tab) {
                    e.stopPropagation();
                    this.currentGroupPage = 1;
                    const newFilter = tab.dataset.filter;
                    this.currentGroupFilter = newFilter;
                    this.renderGroupWordsList(group, newFilter);
                    return;
                }
                const btn = e.target.closest('.edit-word-btn');
                if (btn) {
                    e.stopPropagation();
                    const index = parseInt(btn.dataset.index);
                    const wordIndex = group.wordIndexes[index];
                    if (typeof WordEditor !== 'undefined') {
                        WordEditor.editWord(wordIndex, group.id);
                    }
                    return;
                }
                const voiceBtn = e.target.closest('.voice-play-btn');
                if (voiceBtn) {
                    e.stopPropagation();
                    const word = voiceBtn.dataset.word;
                    if (word) {
                        if (typeof VoiceManager !== 'undefined') {
                            VoiceManager.speakWordSmart(word, true);
                        } else if ('speechSynthesis' in window) {
                            const utterance = new SpeechSynthesisUtterance(word);
                            utterance.lang = 'en-US';
                            speechSynthesis.speak(utterance);
                        }
                    }
                }
            };
            wordsList.onchange = (e) => {
                if (e.target.matches('.group-word-checkbox')) this.updateGroupManageUI();
            };

            if (pagination) {
                pagination.innerHTML = pageCount > 1 ? `
                    <button type="button" class="btn btn-secondary btn-small group-page-prev" ${this.currentGroupPage === 1 ? 'disabled' : ''}>上一页</button>
                    <span class="group-page-info">第 ${this.currentGroupPage} / ${pageCount} 页 · 共 ${filteredWordIndexes.length} 词</span>
                    <button type="button" class="btn btn-secondary btn-small group-page-next" ${this.currentGroupPage === pageCount ? 'disabled' : ''}>下一页</button>
                ` : '';
                pagination.onclick = (e) => {
                    if (e.target.closest('.group-page-prev') && this.currentGroupPage > 1) {
                        this.currentGroupPage--; this.renderGroupWordsList(group, filter);
                    } else if (e.target.closest('.group-page-next') && this.currentGroupPage < pageCount) {
                        this.currentGroupPage++; this.renderGroupWordsList(group, filter);
                    }
                };
            }
        }
    },
    
    // 更新分组管理UI
    updateGroupManageUI() {
        const removeBtn = DOM.removeSelectedWordsBtn;
        if (!removeBtn) return;
        
        const checkedCount = DOM.groupWordsList
            ? DOM.groupWordsList.querySelectorAll('.group-word-checkbox:checked').length
            : 0;
        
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
        
        const checkedBoxes = DOM.groupWordsList
            ? DOM.groupWordsList.querySelectorAll('.group-word-checkbox:checked')
            : [];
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
        if (typeof SmallGroupManager !== 'undefined') {
            SmallGroupManager.removeGroupSettings(groupId);
        }
        Utils.saveToLocalStorage();
        
        this.updateGroupSelections();
        this.renderGroupsList();
        
        Utils.showNotification('分组已删除', 'success');
    },
    
    // 添加选中单词到分组
    addSelectedWordsToGroup() {
                const groupId = DOM.groupSelect ? parseInt(DOM.groupSelect.value) : 0;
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

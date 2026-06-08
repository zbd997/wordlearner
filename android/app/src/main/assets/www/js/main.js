// ==================== 辅助函数 ====================
// 更新统计
function updateStatistics() {
    const totalWords = AppState.wordList.length;
    const selectedWords = AppState.wordList.filter(w => w.selected).length;
    
    if (document.getElementById('totalWords')) document.getElementById('totalWords').textContent = totalWords;
    if (document.getElementById('selectedWords')) document.getElementById('selectedWords').textContent = selectedWords;
    if (document.getElementById('practiceWords')) document.getElementById('practiceWords').textContent = selectedWords;
    
    const selectionProgress = totalWords > 0 ? (selectedWords / totalWords) * 100 : 0;
    const selectionProgressBar = document.getElementById('selectionProgress');
    if (selectionProgressBar) selectionProgressBar.style.width = `${selectionProgress}%`;
}

// 更新练习数量最大值
function updatePracticeCountMax() {
    const selectedCount = AppState.wordList.filter(w => w.selected).length;
    const practiceCountInput = document.getElementById('practiceCount');
    
    if (practiceCountInput) {
        if (selectedCount > 0) {
            practiceCountInput.max = selectedCount;
        } else {
            practiceCountInput.max = AppState.wordList.length;
        }
    }
}

// 更新快捷选择统计
function updateQuickSelectionStats() {
    const selectedCount = AppState.wordList.filter(w => w.selected).length;
    const totalCount = AppState.wordList.length;
    
    const quickSelectedCount = document.getElementById('quickSelectedCount');
    const quickTotalCount = document.getElementById('quickTotalCount');
    
    if (quickSelectedCount) quickSelectedCount.textContent = selectedCount;
    if (quickTotalCount) quickTotalCount.textContent = totalCount;
}

// 设置练习所有选中单词
function setPracticeAll() {
    const selectedCount = AppState.wordList.filter(w => w.selected).length;
    const practiceCountInput = document.getElementById('practiceCount');
    if (practiceCountInput) {
        if (selectedCount > 0) {
            practiceCountInput.value = selectedCount;
            Utils.showNotification(`已设置为练习全部 ${selectedCount} 个选中单词`, 'success');
        } else {
            Utils.showNotification('请先选择要练习的单词', 'warning');
        }
    }
}

// 标签页切换
function switchTab(tabId) {
    // 切换所有标签页按钮状态
    document.querySelectorAll('.tab-link').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-tab') === tabId);
    });
    
    // 切换左侧标签页内容 (格式: ${tabId}-tab)
    document.querySelectorAll('.left-column .tab-content').forEach(content => {
        if (content.id === `${tabId}-tab`) {
            content.classList.add('active');
            content.style.display = '';
        } else {
            content.classList.remove('active');
            content.style.display = 'none';
        }
    });
    
    // 切换右侧标签页内容 (格式: tab-${tabId})
    document.querySelectorAll('.right-column .tab-content').forEach(content => {
        if (content.id === `tab-${tabId}`) {
            content.classList.add('active');
            content.style.display = '';
        } else {
            content.classList.remove('active');
            content.style.display = 'none';
        }
    });
}

// ==================== 初始化应用 ====================
function initializeApp() {
    // 先初始化 DOM 引用
    if (typeof initDOM === 'function') {
        initDOM();
    }
    
    // 初始化单词管理器（虚拟列表）
    if (typeof WordManager !== 'undefined' && typeof WordManager.init === 'function') {
        WordManager.init();
    }
    
    // 初始化错题本管理器（虚拟列表）
    if (typeof WrongBookManager !== 'undefined' && typeof WrongBookManager.init === 'function') {
        WrongBookManager.init();
    }
    
    // 加载数据
    Utils.loadFromLocalStorage();
    
    // 初始化语音系统
    if (typeof VoiceManager !== 'undefined') {
        VoiceManager.init();
    }
    
    // 初始化增强功能
    if (typeof initEnhancedFeatures === 'function') {
        initEnhancedFeatures();
    }
    
    // 绑定标签页点击事件
    document.querySelectorAll('.tab-link').forEach(btn => {
        btn.addEventListener('click', () => {
            const tabId = btn.getAttribute('data-tab');
            if (tabId) {
                switchTab(tabId);
            }
        });
    });
    
    // 绑定主题切换事件
    const themeToggle = document.getElementById('themeToggle');
    if (themeToggle) {
        themeToggle.addEventListener('click', () => Utils.toggleTheme());
    }
    
    // 绑定按钮事件
    const parseBtn = document.getElementById('parseBtn');
    if (parseBtn) parseBtn.addEventListener('click', () => WordManager.parseWords());
    
    const clearBtn = document.getElementById('clearBtn');
    if (clearBtn) clearBtn.addEventListener('click', () => WordManager.clearInput());
    
    const loadGaokaoBtn = document.getElementById('loadGaokaoBtn');
    if (loadGaokaoBtn) loadGaokaoBtn.addEventListener('click', () => PresetManager.loadGaokaoWords());
    
    const loadCET4Btn = document.getElementById('loadCET4Btn');
    if (loadCET4Btn) loadCET4Btn.addEventListener('click', () => PresetManager.loadCET4Words());
    
    const loadCET6Btn = document.getElementById('loadCET6Btn');
    if (loadCET6Btn) loadCET6Btn.addEventListener('click', () => PresetManager.loadCET6Words());
    
    const loadCET4SupplementBtn = document.getElementById('loadCET4SupplementBtn');
    if (loadCET4SupplementBtn) loadCET4SupplementBtn.addEventListener('click', () => PresetManager.loadCET4SupplementWords());
    
    const loadCustomFileBtn = document.getElementById('loadCustomFileBtn');
    if (loadCustomFileBtn) loadCustomFileBtn.addEventListener('click', () => PresetManager.loadCustomFile());

    const fileInput = document.getElementById('fileInput');
    if (fileInput) fileInput.addEventListener('change', (e) => {
        if (typeof FileManager !== 'undefined') {
            FileManager.handleFileImport(e);
        }
    });

    const startPracticeBtn = document.getElementById('startPracticeBtn');
    if (startPracticeBtn) startPracticeBtn.addEventListener('click', () => PracticeManager.startPractice());
    
    const practiceAllBtn = document.getElementById('practiceAllBtn');
    if (practiceAllBtn) practiceAllBtn.addEventListener('click', setPracticeAll);
    
    const checkAnswerBtn = document.getElementById('checkAnswerBtn');
    if (checkAnswerBtn) checkAnswerBtn.addEventListener('click', () => PracticeManager.checkAnswer());
    
    const showAnswerBtn = document.getElementById('showAnswerBtn');
    if (showAnswerBtn) showAnswerBtn.addEventListener('click', () => PracticeManager.showAnswer());
    
    const nextWordBtn = document.getElementById('nextWordBtn');
    if (nextWordBtn) nextWordBtn.addEventListener('click', () => PracticeManager.nextWord());
    
    const endPracticeBtn = document.getElementById('endPracticeBtn');
    if (endPracticeBtn) endPracticeBtn.addEventListener('click', () => PracticeManager.endPractice());
    
    const markCorrectBtn = document.getElementById('markCorrectBtn');
    if (markCorrectBtn) markCorrectBtn.addEventListener('click', () => PracticeManager.markAnswerAs(true));
    
    const markIncorrectBtn = document.getElementById('markIncorrectBtn');
    if (markIncorrectBtn) markIncorrectBtn.addEventListener('click', () => PracticeManager.markAnswerAs(false));
    
    // 标记为未掌握按钮
    const markAsNotMasteredBtn = document.getElementById('markAsNotMasteredBtn');
    if (markAsNotMasteredBtn) markAsNotMasteredBtn.addEventListener('click', () => PracticeManager.markAsNotMastered());
    
    // 选择题模式按钮
    const choiceVoiceBtn = document.getElementById('choiceVoiceBtn');
    if (choiceVoiceBtn) choiceVoiceBtn.addEventListener('click', () => {
        if (typeof VoiceManager !== 'undefined') {
            VoiceManager.speakCurrentWord();
        }
    });
    
    const choiceSkipBtn = document.getElementById('choiceSkipBtn');
    if (choiceSkipBtn) choiceSkipBtn.addEventListener('click', () => PracticeManager.skipWord());

    const skipBtn = document.getElementById('skipBtn');
    if (skipBtn) skipBtn.addEventListener('click', () => PracticeManager.skipWord());

    const voiceBtn = document.getElementById('voiceBtn');
    if (voiceBtn) voiceBtn.addEventListener('click', () => {
        if (typeof VoiceManager !== 'undefined') {
            VoiceManager.speakCurrentWord();
        }
    });

    // 词典查询
    const dictSearchBtn = document.getElementById('dictSearchBtn');
    if (dictSearchBtn) dictSearchBtn.addEventListener('click', () => {
        const dictInput = document.getElementById('dictInput');
        if (dictInput && typeof DictionaryManager !== 'undefined') {
            DictionaryManager.searchWord(dictInput.value);
        }
    });
    
    const dictInput = document.getElementById('dictInput');
    if (dictInput) {
        dictInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && typeof DictionaryManager !== 'undefined') {
                DictionaryManager.searchWord(dictInput.value);
            }
        });
    }
    
    // 搜索功能
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('input', Utils.debounce(() => {
            WordManager.renderWordList(searchInput.value);
        }, 300));
    }
    
    // 结果弹窗按钮
    const reviewWrongBtn = document.getElementById('reviewWrongBtn');
    if (reviewWrongBtn) reviewWrongBtn.addEventListener('click', () => PracticeManager.reviewWrongWords());
    
    const newPracticeBtn = document.getElementById('newPracticeBtn');
    if (newPracticeBtn) newPracticeBtn.addEventListener('click', () => PracticeManager.startNewPractice());
    
    const closeModalBtn = document.getElementById('closeModalBtn');
    if (closeModalBtn) closeModalBtn.addEventListener('click', () => {
        const resultModal = document.getElementById('resultModal');
        if (resultModal) resultModal.classList.remove('active');
    });
    
    // 编辑单词按钮
    const editCancelBtn = document.getElementById('editCancelBtn');
    if (editCancelBtn) editCancelBtn.addEventListener('click', () => {
        const editWordModal = document.getElementById('editWordModal');
        if (editWordModal) editWordModal.classList.remove('active');
    });
    
    const editCancelBtn2 = document.getElementById('editCancelBtn2');
    if (editCancelBtn2) editCancelBtn2.addEventListener('click', () => {
        const editWordModal = document.getElementById('editWordModal');
        if (editWordModal) editWordModal.classList.remove('active');
    });
    
    const editWordForm = document.getElementById('editWordForm');
    if (editWordForm) {
        editWordForm.addEventListener('submit', function(e) {
            e.preventDefault();
            if (typeof WordEditor !== 'undefined') {
                WordEditor.saveEdit();
            }
        });
    }
    
    // ==================== 批量操作按钮 ====================
    const selectAllBtn = document.getElementById('selectAllBtn');
    if (selectAllBtn) selectAllBtn.addEventListener('click', () => {
        AppState.wordList.forEach(w => w.selected = true);
        WordManager.renderWordList();
        Utils.saveToLocalStorage();
        updateStatistics();
        updatePracticeCountMax();
    });
    
    const deselectAllBtn = document.getElementById('deselectAllBtn');
    if (deselectAllBtn) deselectAllBtn.addEventListener('click', () => {
        AppState.wordList.forEach(w => w.selected = false);
        WordManager.renderWordList();
        Utils.saveToLocalStorage();
        updateStatistics();
        updatePracticeCountMax();
    });
    
    // ==================== 导出按钮 ====================
    const exportSelectedBtn = document.getElementById('exportSelectedBtn');
    if (exportSelectedBtn) exportSelectedBtn.addEventListener('click', () => {
        if (typeof ExportManager !== 'undefined') {
            ExportManager.exportSelectedWords();
        }
    });
    
    const exportAllBtn = document.getElementById('exportAllBtn');
    if (exportAllBtn) exportAllBtn.addEventListener('click', () => {
        if (typeof ExportManager !== 'undefined') {
            ExportManager.exportAllWords();
        }
    });
    
    const exportWrongBtn = document.getElementById('exportWrongBtn');
    if (exportWrongBtn) exportWrongBtn.addEventListener('click', () => {
        if (typeof ExportManager !== 'undefined') {
            ExportManager.exportWrongWords();
        }
    });
    
    // ==================== 错题本按钮 ====================
    const viewWrongListBtn = document.getElementById('viewWrongListBtn');
    if (viewWrongListBtn) viewWrongListBtn.addEventListener('click', () => {
        if (typeof WrongBookManager !== 'undefined') {
            WrongBookManager.openWrongBookModal();
        }
    });

    const practiceWrongBtn = document.getElementById('practiceWrongBtn');
    if (practiceWrongBtn) practiceWrongBtn.addEventListener('click', () => {
        if (typeof PracticeManager !== 'undefined') {
            PracticeManager.practiceWrongWords();
        }
    });

    const clearMasteredBtn = document.getElementById('clearMasteredBtn');
    if (clearMasteredBtn) clearMasteredBtn.addEventListener('click', () => {
        if (typeof WrongBookManager !== 'undefined') {
            WrongBookManager.clearMasteredWrongWords();
        }
    });

    // 错题本弹窗关闭按钮
    const closeWrongBookModalBtn = document.getElementById('closeWrongBookModalBtn');
    const wrongBookCloseXBtn = document.getElementById('wrongBookCloseXBtn');
    
    function closeWrongBookModal() {
        if (typeof WrongBookManager !== 'undefined') {
            WrongBookManager.closeWrongBookModal();
        }
    }

    if (closeWrongBookModalBtn) closeWrongBookModalBtn.addEventListener('click', closeWrongBookModal);
    if (wrongBookCloseXBtn) wrongBookCloseXBtn.addEventListener('click', closeWrongBookModal);

    const wrongBookModal = document.getElementById('wrongBookModal');
    if (wrongBookModal) {
        wrongBookModal.addEventListener('click', (e) => {
            if (e.target === wrongBookModal) {
                closeWrongBookModal();
            }
        });
    }
    
    // ==================== 分组管理按钮 ====================
    const createGroupBtn = document.getElementById('createGroupBtn');
    if (createGroupBtn) createGroupBtn.addEventListener('click', () => {
        if (typeof GroupManager !== 'undefined') {
            GroupManager.createNewGroup();
        }
    });
    
    const addSelectedToGroupBtn = document.getElementById('addSelectedToGroupBtn');
    if (addSelectedToGroupBtn) addSelectedToGroupBtn.addEventListener('click', () => {
        if (typeof GroupManager !== 'undefined') {
            GroupManager.addSelectedWordsToGroup();
        }
    });
    
    const closeGroupManageBtn = document.getElementById('closeGroupManageBtn');
    const closeGroupManageXBtn = document.getElementById('groupManageCloseXBtn');
    
    function closeGroupManageModal() {
        const groupManageModal = document.getElementById('groupManageModal');
        if (groupManageModal) groupManageModal.classList.remove('active');
    }
    
    if (closeGroupManageBtn) closeGroupManageBtn.addEventListener('click', closeGroupManageModal);
    if (closeGroupManageXBtn) closeGroupManageXBtn.addEventListener('click', closeGroupManageModal);
    
    const groupManageModal = document.getElementById('groupManageModal');
    if (groupManageModal) {
        groupManageModal.addEventListener('click', (e) => {
            if (e.target === groupManageModal) {
                closeGroupManageModal();
            }
        });
    }
    
    const removeSelectedWordsBtn = document.getElementById('removeSelectedWordsBtn');
    if (removeSelectedWordsBtn) removeSelectedWordsBtn.addEventListener('click', () => {
        if (typeof GroupManager !== 'undefined') {
            GroupManager.removeSelectedWordsFromGroup();
        }
    });
    
    // ==================== 练习设置按钮 ====================
    const randomPracticeBtn = document.getElementById('randomPracticeBtn');
    if (randomPracticeBtn) randomPracticeBtn.addEventListener('click', () => {
        if (typeof PracticeManager !== 'undefined') {
            PracticeManager.randomPractice();
        }
    });
    
    const practiceWrongOnlyBtn = document.getElementById('practiceWrongOnlyBtn');
    if (practiceWrongOnlyBtn) practiceWrongOnlyBtn.addEventListener('click', () => {
        if (typeof PracticeManager !== 'undefined') {
            PracticeManager.practiceWrongOnly();
        }
    });

    const practiceScope = document.getElementById('practiceScope');
    if (practiceScope) {
        practiceScope.addEventListener('change', () => {
            const groupSelectionContainer = document.getElementById('groupSelectionContainer');
            const smallGroupSelectionContainer = document.getElementById('smallGroupSelectionContainer');

            if (groupSelectionContainer) {
                groupSelectionContainer.style.display = (practiceScope.value === 'group' || practiceScope.value === 'small-group') ? 'block' : 'none';
            }

            if (smallGroupSelectionContainer) {
                if (practiceScope.value === 'small-group') {
                    const practiceGroupSelect = document.getElementById('practiceGroupSelect');
                    const groupId = parseInt(practiceGroupSelect?.value);

                    if (groupId) {
                        const settings = SmallGroupManager.getGroupSettings(groupId);
                        if (settings && settings.groups && settings.groups.length > 0) {
                            smallGroupSelectionContainer.style.display = 'block';
                            const smallGroupSelect = document.getElementById('practiceSmallGroupSelect');
                            if (smallGroupSelect) {
                                smallGroupSelect.innerHTML = '<option value="">请选择小分组</option>';
                                settings.groups.forEach(sg => {
                                    const progress = SmallGroupManager.calculateProgress(sg);
                                    smallGroupSelect.innerHTML += `<option value="${sg.id}">${sg.name} (${sg.words.length}词, ${progress.percentage}%掌握)</option>`;
                                });
                            }
                        } else {
                            smallGroupSelectionContainer.style.display = 'none';
                            Utils.showNotification('该分组还没有小分组，请先在分组管理中生成小分组', 'warning');
                        }
                    } else {
                        smallGroupSelectionContainer.style.display = 'none';
                    }
                } else if (practiceScope.value === 'group') {
                    const practiceGroupSelect = document.getElementById('practiceGroupSelect');
                    const groupId = parseInt(practiceGroupSelect?.value);

                    if (groupId) {
                        const settings = SmallGroupManager.getGroupSettings(groupId);
                        if (settings && settings.groups && settings.groups.length > 0) {
                            smallGroupSelectionContainer.style.display = 'block';
                        } else {
                            smallGroupSelectionContainer.style.display = 'none';
                        }
                    } else {
                        smallGroupSelectionContainer.style.display = 'none';
                    }
                } else {
                    smallGroupSelectionContainer.style.display = 'none';
                }
            }
        });
    }

    // 分组选择变化时检查小分组
    const practiceGroupSelect = document.getElementById('practiceGroupSelect');
    if (practiceGroupSelect) {
        practiceGroupSelect.addEventListener('change', () => {
            const groupId = parseInt(practiceGroupSelect.value);
            const smallGroupSelectionContainer = document.getElementById('smallGroupSelectionContainer');
            const smallGroupSelect = document.getElementById('practiceSmallGroupSelect');

            if (!groupId || !smallGroupSelectionContainer || !smallGroupSelect) return;

            // 检查该大分组是否有小分组
            const settings = SmallGroupManager.getGroupSettings(groupId);
            if (settings && settings.groups && settings.groups.length > 0) {
                // 显示小分组选择器
                smallGroupSelectionContainer.style.display = 'block';

                // 填充小分组选项
                smallGroupSelect.innerHTML = '<option value="">整个分组</option>';
                settings.groups.forEach(sg => {
                    const progress = SmallGroupManager.calculateProgress(sg);
                    smallGroupSelect.innerHTML += `<option value="${sg.id}">${sg.name} (${sg.words.length}词, ${progress.percentage}%掌握)</option>`;
                });
            } else {
                // 隐藏小分组选择器
                smallGroupSelectionContainer.style.display = 'none';
                smallGroupSelect.innerHTML = '<option value="">整个分组</option>';
            }
        });
    }
    
    // ==================== 快捷选择按钮 ====================
    const quickSelectAllBtn = document.getElementById('quickSelectAllBtn');
    if (quickSelectAllBtn) quickSelectAllBtn.addEventListener('click', () => {
        if (typeof WordManager !== 'undefined') {
            AppState.wordList.forEach((w, i) => w.selected = true);
            Utils.saveToLocalStorage();
            WordManager.renderWordList(WordManager.currentFilter || '');
            updateStatistics();
            updatePracticeCountMax();
            updateQuickSelectionStats();
            Utils.showNotification(`已选中全部 ${AppState.wordList.length} 个单词`, 'success');
        }
    });

    const quickSelectUnlearnedBtn = document.getElementById('quickSelectUnlearnedBtn');
    if (quickSelectUnlearnedBtn) quickSelectUnlearnedBtn.addEventListener('click', () => {
        if (typeof WordManager !== 'undefined') {
            AppState.wordList.forEach(w => w.selected = !w.learned);
            Utils.saveToLocalStorage();
            WordManager.renderWordList(WordManager.currentFilter || '');
            updateStatistics();
            updatePracticeCountMax();
            updateQuickSelectionStats();
            const count = AppState.wordList.filter(w => !w.learned).length;
            Utils.showNotification(`已选中 ${count} 个未掌握单词`, 'success');
        }
    });

    const quickSelectLearnedBtn = document.getElementById('quickSelectLearnedBtn');
    if (quickSelectLearnedBtn) quickSelectLearnedBtn.addEventListener('click', () => {
        if (typeof WordManager !== 'undefined') {
            AppState.wordList.forEach(w => w.selected = w.learned);
            Utils.saveToLocalStorage();
            WordManager.renderWordList(WordManager.currentFilter || '');
            updateStatistics();
            updatePracticeCountMax();
            updateQuickSelectionStats();
            const count = AppState.wordList.filter(w => w.learned).length;
            Utils.showNotification(`已选中 ${count} 个已掌握单词`, 'success');
        }
    });

    const quickSelectRandomBtn = document.getElementById('quickSelectRandomBtn');
    if (quickSelectRandomBtn) quickSelectRandomBtn.addEventListener('click', () => {
        if (typeof WordManager !== 'undefined') {
            const indices = Array.from({ length: AppState.wordList.length }, (_, i) => i);
            for (let i = indices.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [indices[i], indices[j]] = [indices[j], indices[i]];
            }
            const randomCount = Math.min(20, AppState.wordList.length);
            const selectedIndices = new Set(indices.slice(0, randomCount));
            AppState.wordList.forEach((w, i) => w.selected = selectedIndices.has(i));
            Utils.saveToLocalStorage();
            WordManager.renderWordList(WordManager.currentFilter || '');
            updateStatistics();
            updatePracticeCountMax();
            updateQuickSelectionStats();
            Utils.showNotification(`已随机选中 ${randomCount} 个单词`, 'success');
        }
    });

    const quickSelectReviewBtn = document.getElementById('quickSelectReviewBtn');
    if (quickSelectReviewBtn) quickSelectReviewBtn.addEventListener('click', () => {
        if (typeof WordManager !== 'undefined') {
            AppState.wordList.forEach(w => w.selected = w.reviewCount && w.reviewCount > 0);
            Utils.saveToLocalStorage();
            WordManager.renderWordList(WordManager.currentFilter || '');
            updateStatistics();
            updatePracticeCountMax();
            updateQuickSelectionStats();
            const count = AppState.wordList.filter(w => w.reviewCount && w.reviewCount > 0).length;
            Utils.showNotification(`已选中 ${count} 个复习过的单词`, 'success');
        }
    });

    const quickSelectNoneBtn = document.getElementById('quickSelectNoneBtn');
    if (quickSelectNoneBtn) quickSelectNoneBtn.addEventListener('click', () => {
        if (typeof WordManager !== 'undefined') {
            AppState.wordList.forEach(w => w.selected = false);
            Utils.saveToLocalStorage();
            WordManager.renderWordList(WordManager.currentFilter || '');
            updateStatistics();
            updatePracticeCountMax();
            updateQuickSelectionStats();
            Utils.showNotification('已取消所有选择', 'info');
        }
    });

    const quickSearchSelectBtn = document.getElementById('quickSearchSelectBtn');
    if (quickSearchSelectBtn) quickSearchSelectBtn.addEventListener('click', () => {
        if (typeof WordManager !== 'undefined') {
            const searchInput = document.getElementById('quickSearchInput');
            const keyword = searchInput?.value?.trim().toLowerCase();
            
            if (!keyword) {
                Utils.showNotification('请输入搜索关键词', 'warning');
                return;
            }

            const matchedIndices = new Set();
            AppState.wordList.forEach((w, i) => {
                if (w.word.toLowerCase().includes(keyword) || 
                    w.translation.toLowerCase().includes(keyword)) {
                    matchedIndices.add(i);
                }
            });

            AppState.wordList.forEach((w, i) => w.selected = matchedIndices.has(i));
            Utils.saveToLocalStorage();
            WordManager.renderWordList(WordManager.currentFilter || '');
            updateStatistics();
            updatePracticeCountMax();
            updateQuickSelectionStats();
            Utils.showNotification(`已选中 ${matchedIndices.size} 个匹配的单词`, 'success');
        }
    });
    
    // ==================== 导出模态框按钮 ====================
    const exportCancelBtn = document.getElementById('exportCancelBtn');
    if (exportCancelBtn) exportCancelBtn.addEventListener('click', () => {
        const exportModal = document.getElementById('exportModal');
        if (exportModal) exportModal.classList.remove('active');
    });
    
    const exportConfirmBtn = document.getElementById('exportConfirmBtn');
    if (exportConfirmBtn) exportConfirmBtn.addEventListener('click', () => {
        if (typeof ExportManager !== 'undefined') {
            ExportManager.confirmExport();
        }
    });
    
    // ==================== 重命名模态框按钮 ====================
    const renameCancelBtn = document.getElementById('renameCancelBtn');
    if (renameCancelBtn) renameCancelBtn.addEventListener('click', () => {
        const renameGroupModal = document.getElementById('renameGroupModal');
        if (renameGroupModal) renameGroupModal.classList.remove('active');
    });

    const renameConfirmBtn = document.getElementById('renameConfirmBtn');
    if (renameConfirmBtn) renameConfirmBtn.addEventListener('click', () => {
        if (typeof GroupManager !== 'undefined') {
            GroupManager.confirmRenameGroup();
        }
    });
    
    // ==================== 其他按钮 ====================
    const testVoiceBtn = document.getElementById('testVoiceBtn');
    if (testVoiceBtn) testVoiceBtn.addEventListener('click', () => {
        if (typeof VoiceManager !== 'undefined') {
            VoiceManager.testVoice();
        }
    });
    
    const clearSearchBtn = document.getElementById('clearSearchBtn');
    if (clearSearchBtn) clearSearchBtn.addEventListener('click', () => {
        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.value = '';
            WordManager.renderWordList();
        }
    });
    
    // 渲染初始单词列表
    WordManager.renderWordList();
    
    // 渲染历史记录
    if (typeof HistoryManager !== 'undefined') {
        HistoryManager.renderHistory();
    }
    
    // 更新初始统计
    updateStatistics();
    updatePracticeCountMax();
    updateQuickSelectionStats();
    
    // 显示欢迎信息
    if (window.GaokaoWordsData) {
        Utils.showNotification(`智能单词学习系统 v0.02 已加载完成 - 高考3500词数据就绪 (${window.GaokaoWordsData.length}个单词)`, 'success');
    } else {
        Utils.showNotification('智能单词学习系统 v0.02 已加载完成', 'success');
    }
}

// ==================== 启动应用 ====================
document.addEventListener('DOMContentLoaded', initializeApp);

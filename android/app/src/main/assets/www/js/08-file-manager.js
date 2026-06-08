// ==================== 文件处理管理器 ====================
const FileManager = {
    _isAndroid: null,

    isAndroid() {
        if (this._isAndroid === null) {
            this._isAndroid = /Android/i.test(navigator.userAgent);
        }
        return this._isAndroid;
    },

    showAndroidImportHelp() {
        Utils.showModal({
            title: '手机导入说明',
            content: `
                <div style="text-align: left; line-height: 1.8;">
                    <p style="margin-bottom: 12px;"><strong>📱 在手机上导入单词文件：</strong></p>
                    <ol style="margin-left: 20px; margin-bottom: 16px;">
                        <li style="margin-bottom: 8px;">点击"选择文件"按钮</li>
                        <li style="margin-bottom: 8px;">选择"文件"或"文档"应用</li>
                        <li style="margin-bottom: 8px;">找到并选择你的 .txt 或 .csv 文件</li>
                        <li>文件将自动解析并导入</li>
                    </ol>
                    <p style="margin-bottom: 8px;"><strong>📝 支持的格式：</strong></p>
                    <ul style="margin-left: 20px; color: #666; font-size: 13px;">
                        <li style="margin-bottom: 4px;">.txt - 每行一个单词，格式：单词 + Tab/空格 + 释义</li>
                        <li>.csv - 逗号分隔的表格格式</li>
                    </ul>
                </div>
            `,
            confirmText: '我知道了',
            showCancel: false
        });
    },

    triggerFileInput(inputId = 'fileInput') {
        const fileInput = document.getElementById(inputId);
        if (!fileInput) return;

        if (this.isAndroid()) {
            fileInput.value = '';
        }

        setTimeout(() => {
            try {
                fileInput.click();
            } catch (e) {
                console.error('Trigger file input failed:', e);
                Utils.showNotification('无法打开文件选择器，请手动点击文件输入框', 'error');
            }
        }, 10);
    },

    handleFileImport(event) {
        const files = event.target.files;
        if (!files || files.length === 0) return;

        const file = files[0];
        if (!file) return;

        const fileName = file.name.toLowerCase();
        if (!fileName.endsWith('.txt') && !fileName.endsWith('.csv')) {
            Utils.showNotification('只支持.txt和.csv格式的文件', 'error');
            return;
        }

        if (file.size === 0) {
            Utils.showNotification('文件为空，请检查文件内容', 'error');
            return;
        }

        const maxSize = 10 * 1024 * 1024;
        if (file.size > maxSize) {
            Utils.showNotification('文件过大，请选择小于10MB的文件', 'error');
            return;
        }

        const reader = new FileReader();

        reader.onload = function(e) {
            try {
                const content = e.target.result;

                if (!content || content.trim() === '') {
                    Utils.showNotification('文件内容为空，请检查文件', 'error');
                    return;
                }

                DOM.wordInput.value = content;

                if (fileName.endsWith('.csv')) {
                    const formatCSV = document.getElementById('format-csv');
                    if (formatCSV) formatCSV.checked = true;
                } else {
                    if (WordManager.hasMultipleColumns(content.split('\n')[0] || '')) {
                        const formatColumn = document.getElementById('format-column');
                        if (formatColumn) formatColumn.checked = true;
                    }
                }

                WordManager.parseWords();

                const resultDiv = document.getElementById('fileParseResult');
                const fileWordCount = document.getElementById('fileWordCount');
                if (resultDiv) {
                    if (fileWordCount) fileWordCount.textContent = AppState.wordList.length;
                    resultDiv.style.display = 'block';
                }

                switchTab('input');

                Utils.showNotification(`成功导入 ${file.name}`, 'success');
            } catch (err) {
                console.error('File import error:', err);
                Utils.showNotification('文件解析失败：' + (err.message || '未知错误'), 'error');
            }
        };

        reader.onerror = function() {
            console.error('FileReader error');
            if (FileManager.isAndroid()) {
                Utils.showNotification('手机文件读取失败，请尝试从其他应用选择文件', 'error');
            } else {
                Utils.showNotification('文件读取失败', 'error');
            }
        };

        reader.onprogress = function(e) {
            if (e.lengthComputable && e.total > 1024 * 1024) {
                const percent = Math.round((e.loaded / e.total) * 100);
                Utils.showNotification(`正在读取文件... ${percent}%`, 'info');
            }
        };

        try {
            reader.readAsText(file, 'UTF-8');
        } catch (err) {
            console.error('readAsText error:', err);
            Utils.showNotification('无法读取文件，请重试', 'error');
        }
    },
    
    // 显示导出对话框
    showExportDialog(type, source = 'words', groupId = null) {
        AppState.currentExportType = type;
        AppState.currentExportSource = source;
        AppState.currentExportGroupId = groupId;
        
        let defaultName = Utils.generateDefaultFilename(source, 
            groupId ? AppState.groups.find(g => g.id === groupId)?.name : '');
        
        const exportFilename = document.getElementById('exportFilename');
        if (exportFilename) {
            exportFilename.value = defaultName;
            exportFilename.focus();
        }
        if (DOM.exportModal) {
            DOM.exportModal.classList.add('active');
        }
    },
    
    // 导出单词
    exportWords() {
        const exportFilenameInput = document.getElementById('exportFilename');
        if (!exportFilenameInput) return;
        
        const filename = exportFilenameInput.value.trim();
        const validation = Utils.validateInput(filename, 'filename');
        
        if (!validation.valid) {
            Utils.showNotification(validation.message, 'warning');
            return;
        }
        
        let content = '';
        let count = 0;
        
        const type = AppState.currentExportType;
        const source = AppState.currentExportSource;
        
        if (source === 'words') {
            if (type === 'selected') {
                const selected = AppState.wordList.filter(w => w.selected);
                content = selected.map(w => `${w.word}\t${w.translation}`).join('\n');
                count = selected.length;
            } else {
                content = AppState.wordList.map(w => `${w.word}\t${w.translation}`).join('\n');
                count = AppState.wordList.length;
            }
        } else if (source === 'wrong') {
            const wrongWords = AppState.wrongWordsBook;
            if (wrongWords.length === 0) {
                Utils.showNotification('没有错题可以导出', 'warning');
                return;
            }
            
            content = '错题本导出\n';
            content += `导出时间: ${new Date().toLocaleString()}\n`;
            content += `错题总数: ${wrongWords.length}\n`;
            content += `未掌握: ${wrongWords.filter(w => !w.mastered).length}\n`;
            content += `已掌握: ${wrongWords.filter(w => w.mastered).length}\n\n`;
            content += '单词列表:\n';
            
            wrongWords.forEach((word, index) => {
                const mastered = word.mastered ? '[已掌握]' : '[待复习]';
                content += `${index+1}. ${word.word} -> ${word.translation} (错误${word.wrongCount}次) ${mastered}\n`;
                if (word.lastWrongAnswer) {
                    content += `   最近错误答案: ${word.lastWrongAnswer}\n`;
                }
            });
            
            count = wrongWords.length;
        } else if (source === 'group' && AppState.currentExportGroupId) {
            const group = AppState.groups.find(g => g.id === AppState.currentExportGroupId);
            if (group && group.wordIndexes.length > 0) {
                content = `分组: ${group.name}\n`;
                content += `导出时间: ${new Date().toLocaleString()}\n`;
                content += `单词数量: ${group.wordIndexes.length}\n\n`;
                content += '单词列表:\n';
                
                group.wordIndexes.forEach((wordIndex, index) => {
                    const word = AppState.wordList[wordIndex];
                    if (word) {
                        content += `${index+1}. ${word.word} -> ${word.translation}\n`;
                    }
                });
                
                count = group.wordIndexes.length;
            } else {
                Utils.showNotification('该分组没有单词可以导出', 'warning');
                return;
            }
        }
        
        if (count === 0) {
            Utils.showNotification('没有内容可以导出', 'warning');
            return;
        }
        
        const finalFilename = filename.endsWith('.txt') ? filename : `${filename}.txt`;
        
        if (Utils.downloadFile(finalFilename, content)) {
            Utils.showNotification(`已导出 ${count} 个项目`, 'success');
            if (DOM.exportModal) {
                DOM.exportModal.classList.remove('active');
            }
        }
    },
    
    // 导出分组单词
    exportGroupWords(groupId) {
        const group = AppState.groups.find(g => g.id === groupId);
        if (!group) return;
        
        this.showExportDialog('group', 'group', groupId);
    }
};

// ==================== 选择题练习管理器 ====================
const ChoicePracticeManager = {
    // 生成选择题选项
    generateChoiceOptions(word, direction, allWords) {
        const options = [];
        const correctAnswer = direction === 'en2zh' ? word.translation : word.word;
        
        // 添加正确答案
        options.push({ text: correctAnswer, isCorrect: true });
        
        // 生成干扰选项
        const similarWords = this.findSimilarWords(word, allWords, 3);
        similarWords.forEach(w => {
            const text = direction === 'en2zh' ? w.translation : w.word;
            if (!options.find(o => o.text === text)) {
                options.push({ text: text, isCorrect: false });
            }
        });
        
        // 如果干扰选项不够，随机补充
        let attempts = 0;
        while (options.length < 4 && allWords.length > 0 && attempts < 50) {
            const randomIndex = Math.floor(Math.random() * allWords.length);
            const randomWord = allWords[randomIndex];
            if (randomWord.word !== word.word) {
                const text = direction === 'en2zh' ? randomWord.translation : randomWord.word;
                if (!options.find(o => o.text === text)) {
                    options.push({ text: text, isCorrect: false });
                }
            }
            attempts++;
        }
        
        // 打乱选项顺序
        return this.shuffleArray(options);
    },

    // 寻找相似单词
    findSimilarWords(targetWord, allWords, count) {
        const similarities = [];
        const targetLower = targetWord.word.toLowerCase();
        
        allWords.forEach(word => {
            if (word.word.toLowerCase() === targetLower) return;
            
            let score = 0;
            const wordLower = word.word.toLowerCase();
            
            if (word.word.length === targetWord.word.length) score += 5;
            else if (Math.abs(word.word.length - targetWord.word.length) <= 2) score += 3;
            
            if (wordLower[0] === targetLower[0]) score += 3;
            
            if (wordLower[wordLower.length - 1] === targetLower[targetLower.length - 1]) score += 2;
            
            if (score > 0) {
                similarities.push({ word: word, score: score });
            }
        });
        
        similarities.sort((a, b) => b.score - a.score);
        return similarities.slice(0, count).map(s => s.word);
    },

    // 打乱数组
    shuffleArray(array) {
        const newArray = [...array];
        for (let i = newArray.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
        }
        return newArray;
    },

    // 显示选择题选项
    displayChoiceOptions(word, direction) {
        const options = this.generateChoiceOptions(word, direction, AppState.wordList);
        const optionsDiv = document.getElementById('choiceOptions');
        
        // 存储当前选项
        AppState.currentChoiceOptions = options;
        AppState.selectedChoiceIndex = null;
        
        // 生成选项HTML
        const labels = ['A', 'B', 'C', 'D'];
        optionsDiv.innerHTML = options.map((option, index) => `
            <div class="choice-option" data-index="${index}">
                <span class="option-label">${labels[index]}</span>
                <span class="option-text">${option.text}</span>
            </div>
        `).join('');
        
        // 添加点击事件
        optionsDiv.querySelectorAll('.choice-option').forEach(optionEl => {
            optionEl.addEventListener('click', () => {
                this.handleChoiceSelect(parseInt(optionEl.getAttribute('data-index')));
            });
        });
    },

    // 处理选项选择
    handleChoiceSelect(selectedIndex) {
        if (AppState.selectedChoiceIndex !== null) return;
        
        AppState.selectedChoiceIndex = selectedIndex;
        const selectedOption = AppState.currentChoiceOptions[selectedIndex];
        
        // 禁用所有选项并高亮
        document.querySelectorAll('.choice-option').forEach((el, index) => {
            el.style.pointerEvents = 'none';
            
            if (index === selectedIndex) {
                el.classList.add(selectedOption.isCorrect ? 'correct' : 'incorrect');
            }
            
            if (AppState.currentChoiceOptions[index].isCorrect) {
                el.classList.add('correct');
            }
        });
        
        // 隐藏选择题按钮
        const choiceModeButtons = document.getElementById('choiceModeButtons');
        const inputModeButtons = document.getElementById('inputModeButtons');
        const skipBtn = document.getElementById('skipBtn');
        if (choiceModeButtons) choiceModeButtons.style.display = 'none';
        if (inputModeButtons) inputModeButtons.style.display = 'none';
        if (skipBtn) skipBtn.style.display = 'none';
        
        // 显示下一题按钮
        const nextWordBtn = document.getElementById('nextWordBtn');
        if (nextWordBtn) nextWordBtn.style.display = 'block';
        
        // 记录结果
        const word = AppState.practiceWords[AppState.currentWordIndex];
        this.recordResult(selectedOption.isCorrect, selectedOption.text, word);
    },

    // 记录结果
    recordResult(isCorrect, userAnswer, word) {
        word.lastReviewed = new Date().toISOString();
        word.reviewCount = (word.reviewCount || 0) + 1;
        
        const direction = AppState.currentPracticeDirection === 'mixed' ? 
            (AppState.practiceWords[AppState.currentWordIndex].currentDirection || 'en2zh') : 
            AppState.currentPracticeDirection;
        
        if (isCorrect) {
            AppState.practiceStats.correct++;
            if (document.getElementById('feedback')) {
                document.getElementById('feedback').innerHTML = '✓ 回答正确！';
                document.getElementById('feedback').className = 'feedback correct';
            }
            word.learned = true;
            
            // 显示"标记为未掌握"按钮
            const markAsNotMasteredContainer = document.getElementById('markAsNotMasteredContainer');
            if (markAsNotMasteredContainer) {
                markAsNotMasteredContainer.style.display = 'block';
            }
        } else {
            AppState.practiceStats.incorrect++;
            if (document.getElementById('feedback')) {
                const correctAnswer = direction === 'en2zh' ? word.translation : word.word;
                
                document.getElementById('feedback').innerHTML = `
                    ✗ 回答错误<br>
                    <small>正确答案：${Utils.escapeHtml(correctAnswer)}</small>
                `;
                document.getElementById('feedback').className = 'feedback incorrect';
            }
            word.learned = false;
            
            AppState.practiceStats.wrongWords.push({
                word: word.word,
                translation: word.translation,
                userAnswer: userAnswer,
                autoJudgedWrong: true
            });
            
            if (typeof WrongBookManager !== 'undefined') {
                WrongBookManager.recordWrongWord(word, userAnswer, direction);
            }
        }
        
        this.updatePracticeStats();
        Utils.saveToLocalStorage();
    },

    // 更新练习统计
    updatePracticeStats() {
        const total = AppState.practiceStats.correct + AppState.practiceStats.incorrect;
        const accuracy = total > 0 ? Math.round((AppState.practiceStats.correct / total) * 100) + '%' : '0%';
        
        if (document.getElementById('practiceCorrect')) 
            document.getElementById('practiceCorrect').textContent = AppState.practiceStats.correct;
        
        if (document.getElementById('practiceIncorrect')) 
            document.getElementById('practiceIncorrect').textContent = AppState.practiceStats.incorrect;
        
        if (document.getElementById('practiceRemaining')) 
            document.getElementById('practiceRemaining').textContent = 
                AppState.practiceWords.length - AppState.currentWordIndex - 1;
        
        if (document.getElementById('practiceAccuracy')) 
            document.getElementById('practiceAccuracy').textContent = accuracy;
    },

    // 显示选择题界面
    showChoiceInterface() {
        const optionsContainer = document.getElementById('choiceOptionsContainer');
        if (optionsContainer) optionsContainer.style.display = 'block';
        
        const answerInput = document.getElementById('answerInput');
        if (answerInput) answerInput.style.display = 'none';
        
        const inputModeButtons = document.getElementById('inputModeButtons');
        if (inputModeButtons) inputModeButtons.style.display = 'none';
        
        const choiceModeButtons = document.getElementById('choiceModeButtons');
        if (choiceModeButtons) choiceModeButtons.style.display = 'flex';
        
        const nextWordBtn = document.getElementById('nextWordBtn');
        if (nextWordBtn) nextWordBtn.style.display = 'none';
    },

    // 隐藏选择题界面
    hideChoiceInterface() {
        const optionsContainer = document.getElementById('choiceOptionsContainer');
        if (optionsContainer) optionsContainer.style.display = 'none';
        
        const answerInput = document.getElementById('answerInput');
        if (answerInput) answerInput.style.display = 'block';
        
        const inputModeButtons = document.getElementById('inputModeButtons');
        if (inputModeButtons) inputModeButtons.style.display = 'flex';
        
        const choiceModeButtons = document.getElementById('choiceModeButtons');
        if (choiceModeButtons) choiceModeButtons.style.display = 'none';
        
        const nextWordBtn = document.getElementById('nextWordBtn');
        if (nextWordBtn) nextWordBtn.style.display = 'none';
    }
};

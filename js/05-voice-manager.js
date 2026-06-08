// ==================== 语音管理器 ====================
const VoiceManager = {
    // 初始化语音系统
    init() {
        AppState.voiceSupported = 'speechSynthesis' in window;
        
        if (AppState.voiceSupported) {
            this.loadBrowserVoices();
            speechSynthesis.onvoiceschanged = () => this.loadBrowserVoices();
        }
        
        this.loadVoiceSettings();
        this.setupVoiceEngineSelection();
        this.testOnlineVoiceAPIs();
        
        // 监听网络状态变化
        window.addEventListener('online', this.updateNetworkStatus);
        window.addEventListener('offline', this.updateNetworkStatus);
    },
    
    // 加载浏览器语音
    loadBrowserVoices() {
        if (!AppState.voiceSupported) return;
        
        AppState.browserVoices = speechSynthesis.getVoices();
        const browserVoicesSelect = document.getElementById('browser-voices');
        const container = document.getElementById('browser-voices-container');
        
        if (browserVoicesSelect && container && AppState.browserVoices.length > 1) {
            container.style.display = 'block';
            browserVoicesSelect.innerHTML = '<option value="">默认语音</option>';
            
            const englishVoices = AppState.browserVoices.filter(voice => 
                voice.lang.startsWith('en') || voice.lang.startsWith('en-')
            );
            
            englishVoices.forEach((voice, index) => {
                const option = document.createElement('option');
                option.value = index;
                option.textContent = `${voice.name} (${voice.lang})`;
                browserVoicesSelect.appendChild(option);
            });
            
            if (AppState.voiceSettings.browser.voice) {
                const voiceIndex = AppState.browserVoices.indexOf(AppState.voiceSettings.browser.voice);
                if (voiceIndex !== -1) {
                    browserVoicesSelect.value = voiceIndex;
                }
            }
        } else if (container) {
            container.style.display = 'none';
        }
    },
    
    // 加载语音设置
    loadVoiceSettings() {
        const savedVoiceSettings = localStorage.getItem('voiceSettings');
        if (savedVoiceSettings) {
            try {
                const settings = JSON.parse(savedVoiceSettings);
                AppState.voiceSettings = { ...AppState.voiceSettings, ...settings };

                const browserRate = document.getElementById('browser-rate');
                const browserPitch = document.getElementById('browser-pitch');
                const browserVolume = document.getElementById('browser-volume');
                const youdaoAccent = document.getElementById('youdao-accent');
                const youdaoSpeed = document.getElementById('youdao-speed');
                const googleLang = document.getElementById('google-lang');
                const googleSpeed = document.getElementById('google-speed');

                if (browserRate) browserRate.value = AppState.voiceSettings.browser.rate;
                if (browserPitch) browserPitch.value = AppState.voiceSettings.browser.pitch;
                if (browserVolume) browserVolume.value = AppState.voiceSettings.browser.volume;
                if (youdaoAccent) youdaoAccent.value = AppState.voiceSettings.youdao.accent;
                if (youdaoSpeed) youdaoSpeed.value = AppState.voiceSettings.youdao.speed;
                if (googleLang) googleLang.value = AppState.voiceSettings.google.lang;
                if (googleSpeed) googleSpeed.value = AppState.voiceSettings.google.speed;

                const savedEngine = localStorage.getItem('voiceEngine') || 'youdao';
                const engineRadio = document.getElementById(`engine-${savedEngine}`);
                if (engineRadio) {
                    engineRadio.checked = true;
                }
                AppState.currentVoiceEngine = savedEngine;
                this.updateVoiceEngineUI();
            } catch (error) {
                console.error('加载语音设置失败:', error);
            }
        } else {
            // 首次访问，默认使用有道词典
            AppState.currentVoiceEngine = 'youdao';
            const youdaoRadio = document.getElementById('engine-youdao');
            if (youdaoRadio) {
                youdaoRadio.checked = true;
            }
            this.updateVoiceEngineUI();
            this.saveVoiceSettings();
        }
    },
    
    // 保存语音设置
    saveVoiceSettings() {
        try {
            localStorage.setItem('voiceSettings', JSON.stringify(AppState.voiceSettings));
            localStorage.setItem('voiceEngine', AppState.currentVoiceEngine);
        } catch (error) {
            console.error('保存语音设置失败:', error);
        }
    },
    
    // 设置语音引擎选择
    setupVoiceEngineSelection() {
        document.querySelectorAll('.voice-engine-option').forEach(option => {
            option.addEventListener('click', function() {
                const engine = this.getAttribute('data-engine');
                const radio = document.getElementById(`engine-${engine}`);
                if (radio) {
                    radio.checked = true;
                }
                AppState.currentVoiceEngine = engine;
                VoiceManager.updateVoiceEngineUI();
                VoiceManager.saveVoiceSettings();
            });
        });
        
        // 语音参数变化事件
        const voiceParams = [
            { id: 'browser-rate', key: 'browser.rate', type: 'float' },
            { id: 'browser-pitch', key: 'browser.pitch', type: 'float' },
            { id: 'browser-volume', key: 'browser.volume', type: 'float' },
            { id: 'youdao-accent', key: 'youdao.accent', type: 'string' },
            { id: 'youdao-speed', key: 'youdao.speed', type: 'int' },
            { id: 'google-lang', key: 'google.lang', type: 'string' },
            { id: 'google-speed', key: 'google.speed', type: 'float' }
        ];
        
        voiceParams.forEach(param => {
            const element = document.getElementById(param.id);
            if (element) {
                element.addEventListener('change', function() {
                    const keys = param.key.split('.');
                    let target = AppState.voiceSettings;
                    for (let i = 0; i < keys.length - 1; i++) {
                        target = target[keys[i]];
                    }
                    target[keys[keys.length - 1]] = param.type === 'float' ? 
                        parseFloat(this.value) : param.type === 'int' ? 
                        parseInt(this.value) : this.value;
                    VoiceManager.saveVoiceSettings();
                });
            }
        });
        
        const browserVoicesSelect = document.getElementById('browser-voices');
        if (browserVoicesSelect) {
            browserVoicesSelect.addEventListener('change', function() {
                const voiceIndex = parseInt(this.value);
                AppState.voiceSettings.browser.voice = isNaN(voiceIndex) ? null : AppState.browserVoices[voiceIndex];
                VoiceManager.saveVoiceSettings();
            });
        }
        
        const testVoiceBtn = document.getElementById('testVoiceBtn');
        if (testVoiceBtn) {
            testVoiceBtn.addEventListener('click', () => this.testVoice());
        }
    },
    
    // 更新语音引擎UI
    updateVoiceEngineUI() {
        document.querySelectorAll('.voice-engine-option').forEach(option => {
            const engine = option.getAttribute('data-engine');
            option.classList.toggle('selected', engine === AppState.currentVoiceEngine);
        });
        
        const browserParams = document.getElementById('browser-params');
        const youdaoParams = document.getElementById('youdao-params');
        const googleParams = document.getElementById('google-params');
        
        if (browserParams) {
            browserParams.style.display = AppState.currentVoiceEngine === 'browser' ? 'block' : 'none';
        }
        if (youdaoParams) {
            youdaoParams.style.display = AppState.currentVoiceEngine === 'youdao' ? 'block' : 'none';
        }
        if (googleParams) {
            googleParams.style.display = AppState.currentVoiceEngine === 'google' ? 'block' : 'none';
        }
    },
    
    // 测试在线语音API
    testOnlineVoiceAPIs() {
        this.testYoudaoAPI();
        this.testGoogleTTSAPI();
    },
    
    // 测试有道词典API
    testYoudaoAPI() {
        const testWord = 'hello';
        const testUrl = `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(testWord)}&type=2`;
        const youdaoStatus = document.getElementById('youdao-status');
        
        if (!youdaoStatus) return;
        
        const audio = new Audio();
        audio.preload = 'none';
        audio.volume = 0;
        
        const timeout = setTimeout(() => {
            if (!AppState.networkStatus.youdao) {
                youdaoStatus.textContent = '✗ 超时';
                youdaoStatus.className = 'voice-status offline';
            }
        }, 3000);
        
        audio.oncanplaythrough = () => {
            clearTimeout(timeout);
            AppState.networkStatus.youdao = true;
            youdaoStatus.textContent = '✓ 可用';
            youdaoStatus.className = 'voice-status online';
        };
        
        audio.onerror = () => {
            clearTimeout(timeout);
            AppState.networkStatus.youdao = false;
            youdaoStatus.textContent = '✗ 不可用';
            youdaoStatus.className = 'voice-status offline';
        };
        
        audio.src = testUrl;
        audio.load();
    },
    
    // 测试Google TTS API
    testGoogleTTSAPI() {
        const googleStatus = document.getElementById('google-status');
        if (!googleStatus) return;
        
        const testUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=en-US&q=test&client=tw-ob`;
        
        fetch(testUrl, { method: 'HEAD', mode: 'no-cors' })
            .then(() => {
                AppState.networkStatus.google = true;
                googleStatus.textContent = '✓ 可用';
                googleStatus.className = 'voice-status online';
            })
            .catch(() => {
                this.testGoogleTTSAlternative(googleStatus);
            });
    },
    
    // 测试Google TTS备选方法
    testGoogleTTSAlternative(googleStatus) {
        const iframe = document.createElement('iframe');
        iframe.style.display = 'none';
        
        const timeout = setTimeout(() => {
            if (!AppState.networkStatus.google) {
                googleStatus.textContent = '✗ 检测超时';
                googleStatus.className = 'voice-status offline';
                if (iframe.parentNode) {
                    document.body.removeChild(iframe);
                }
            }
        }, 5000);
        
        iframe.onload = () => {
            clearTimeout(timeout);
            AppState.networkStatus.google = true;
            googleStatus.textContent = '✓ 可用';
            googleStatus.className = 'voice-status online';
            document.body.removeChild(iframe);
        };
        
        iframe.onerror = () => {
            clearTimeout(timeout);
            AppState.networkStatus.google = false;
            googleStatus.textContent = '✗ 可能需要特殊网络';
            googleStatus.className = 'voice-status offline';
            document.body.removeChild(iframe);
        };
        
        iframe.src = `https://translate.google.com/?sl=en&tl=zh-CN&text=test&op=translate`;
        document.body.appendChild(iframe);
    },
    
    // 测试语音
    testVoice() {
        const testWord = 'hello';
        this.speakWordSmart(testWord, true);
    },
    
    // 浏览器TTS发音
    speakWithBrowserTTS(text, isTest = false) {
        if (!AppState.voiceSupported) {
            if (!isTest) Utils.showNotification('您的浏览器不支持语音朗读功能', 'warning');
            return false;
        }
        
        try {
            speechSynthesis.cancel();
            
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = 'en-US';
            utterance.rate = AppState.voiceSettings.browser.rate;
            utterance.pitch = AppState.voiceSettings.browser.pitch;
            utterance.volume = AppState.voiceSettings.browser.volume;
            
            if (AppState.voiceSettings.browser.voice) {
                utterance.voice = AppState.voiceSettings.browser.voice;
            } else if (AppState.browserVoices.length > 0) {
                const englishVoice = AppState.browserVoices.find(voice => 
                    voice.lang.startsWith('en') && voice.lang.includes('US')
                ) || AppState.browserVoices.find(voice => 
                    voice.lang.startsWith('en')
                ) || AppState.browserVoices[0];
                
                utterance.voice = englishVoice;
            }
            
            speechSynthesis.speak(utterance);
            
            if (!isTest) Utils.showNotification('正在朗读单词...', 'info');
            return true;
        } catch (error) {
            console.error('浏览器TTS错误:', error);
            if (!isTest) Utils.showNotification('语音朗读失败，请重试', 'error');
            return false;
        }
    },
    
    // 有道词典发音
    speakWithYoudao(text, isTest = false) {
        if (!AppState.networkStatus.online) {
            if (!isTest) Utils.showNotification('网络不可用，无法使用在线发音', 'warning');
            return false;
        }
        
        try {
            DOM.audioPlayer.pause();
            const encodedText = encodeURIComponent(text);
            const url = `https://dict.youdao.com/dictvoice?audio=${encodedText}&type=${AppState.voiceSettings.youdao.accent}`;
            
            DOM.audioPlayer.src = url;
            DOM.audioPlayer.volume = 1.0;
            
            const playPromise = DOM.audioPlayer.play();
            
            if (playPromise !== undefined) {
                playPromise.then(() => {
                    if (!isTest) Utils.showNotification('正在播放单词发音...', 'info');
                }).catch(error => {
                    console.error('音频播放失败:', error);
                    if (!isTest) Utils.showNotification('发音播放失败，请检查网络', 'error');
                });
            }
            
            return true;
        } catch (error) {
            console.error('有道词典发音错误:', error);
            if (!isTest) Utils.showNotification('发音失败，请重试', 'error');
            return false;
        }
    },
    
    // Google TTS发音
    speakWithGoogleTTS(text, isTest = false) {
        if (!AppState.networkStatus.online) {
            if (!isTest) Utils.showNotification('网络不可用，无法使用在线发音', 'warning');
            return false;
        }
        
        try {
            const encodedText = encodeURIComponent(text);
            const lang = AppState.voiceSettings.google.lang;
            const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${lang}&q=${encodedText}&client=tw-ob`;
            
            DOM.googleTTSFrame.src = ttsUrl;
            
            if (!isTest) Utils.showNotification('正在播放单词发音...', 'info');
            return true;
        } catch (error) {
            console.error('Google TTS错误:', error);
            return this.speakWithGoogleTTSAlternative(text, isTest);
        }
    },
    
    // Google TTS备选方法
    speakWithGoogleTTSAlternative(text, isTest = false) {
        try {
            const encodedText = encodeURIComponent(text);
            const lang = AppState.voiceSettings.google.lang;
            
            const tempIframe = document.createElement('iframe');
            tempIframe.style.display = 'none';
            tempIframe.sandbox = 'allow-same-origin allow-scripts';
            
            tempIframe.onload = () => {
                setTimeout(() => {
                    if (tempIframe.parentNode) {
                        document.body.removeChild(tempIframe);
                    }
                }, 3000);
            };
            
            tempIframe.src = `https://translate.google.com/?sl=en&tl=${lang}&text=${encodedText}&op=translate`;
            document.body.appendChild(tempIframe);
            
            if (!isTest) Utils.showNotification('正在播放单词发音...', 'info');
            return true;
        } catch (error) {
            console.error('Google TTS备选方法错误:', error);
            if (!isTest) Utils.showNotification('Google TTS不可用，请尝试其他引擎', 'error');
            return false;
        }
    },
    
    // 智能发音
    speakWordSmart(text, isTest = false) {
        const enableVoice = document.getElementById('enableVoice');
        if (!enableVoice || (!enableVoice.checked && !isTest)) return false;
        
        switch(AppState.currentVoiceEngine) {
            case 'browser':
                return this.speakWithBrowserTTS(text, isTest);
            case 'youdao':
                return this.speakWithYoudao(text, isTest);
            case 'google':
                return this.speakWithGoogleTTS(text, isTest);
            default:
                return this.speakWithBrowserTTS(text, isTest);
        }
    },
    
    // 朗读当前单词
    speakCurrentWord() {
        if (AppState.currentWordIndex < AppState.practiceWords.length) {
            const word = AppState.practiceWords[AppState.currentWordIndex];
            let textToSpeak = '';
            
            if (AppState.currentPracticeDirection === 'en2zh') {
                textToSpeak = word.word;
            } else if (AppState.currentPracticeDirection === 'zh2en') {
                textToSpeak = word.translation;
            } else {
                const userDirection = word.currentDirection || 'en2zh';
                textToSpeak = userDirection === 'en2zh' ? word.word : word.translation;
            }
            
            if (WordManager.containsChinese(textToSpeak) && AppState.currentVoiceEngine === 'browser') {
                Utils.showNotification('中文单词不支持浏览器TTS朗读', 'info');
                return;
            }
            
            this.speakWordSmart(textToSpeak);
        }
    },
    
    // 更新网络状态
    updateNetworkStatus() {
        AppState.networkStatus.online = navigator.onLine;
        
        if (!AppState.networkStatus.online) {
            const youdaoStatus = document.getElementById('youdao-status');
            const googleStatus = document.getElementById('google-status');
            
            if (youdaoStatus) {
                youdaoStatus.textContent = '✗ 需要网络';
                youdaoStatus.className = 'voice-status offline';
            }
            if (googleStatus) {
                googleStatus.textContent = '✗ 需要网络';
                googleStatus.className = 'voice-status offline';
            }
        }
    }
};
// ==================== 语音管理器 ====================
const VoiceManager = {

    init() {
        AppState.voiceSupported = 'speechSynthesis' in window;
        
        if (AppState.voiceSupported) {
            this.loadBrowserVoices();
            speechSynthesis.onvoiceschanged = () => this.loadBrowserVoices();
        }
        
        this.loadVoiceSettings();
        this.setupVoiceEngineSelection();
        this.testOnlineVoiceAPIs();
        
        window.addEventListener('online', () => this.updateNetworkStatus());
        window.addEventListener('offline', () => this.updateNetworkStatus());
    },
    
    loadBrowserVoices() {
        if (!AppState.voiceSupported) return;
        
        AppState.browserVoices = speechSynthesis.getVoices();
        const browserVoicesSelect = DOM.browserVoices;
        const container = DOM.browserVoicesContainer;
        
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
    
    loadVoiceSettings() {
        const savedVoiceSettings = localStorage.getItem('voiceSettings');
        if (savedVoiceSettings) {
            try {
                const settings = JSON.parse(savedVoiceSettings);
                AppState.voiceSettings = {
                    ...AppState.voiceSettings,
                    ...settings,
                    browser: { ...AppState.voiceSettings.browser, ...(settings.browser || {}) },
                    youdao: { ...AppState.voiceSettings.youdao, ...(settings.youdao || {}) },
                    google: { ...AppState.voiceSettings.google, ...(settings.google || {}) }
                };
                
                if (DOM.browserRate) DOM.browserRate.value = AppState.voiceSettings.browser.rate;
                if (DOM.browserPitch) DOM.browserPitch.value = AppState.voiceSettings.browser.pitch;
                if (DOM.browserVolume) DOM.browserVolume.value = AppState.voiceSettings.browser.volume;
                if (DOM.youdaoAccent) DOM.youdaoAccent.value = AppState.voiceSettings.youdao.accent;
                if (DOM.youdaoSpeed) DOM.youdaoSpeed.value = AppState.voiceSettings.youdao.speed;
                this.updateYoudaoSpeedLabel();
                if (DOM.googleLang) DOM.googleLang.value = AppState.voiceSettings.google.lang;
                if (DOM.googleSpeed) DOM.googleSpeed.value = AppState.voiceSettings.google.speed;
                
                const savedEngine = localStorage.getItem('voiceEngine') || 'youdao';
                // 迁移旧版浏览器发音 → 有道
                let migratedEngine = savedEngine;
                if (savedEngine === 'browser') {
                    try { localStorage.setItem('voiceEngine', 'youdao'); } catch (e) { /* ignore */ }
                    migratedEngine = 'youdao';
                }
                const engineRadio = document.getElementById(`engine-${migratedEngine}`);
                if (engineRadio) {
                    engineRadio.checked = true;
                }
                AppState.currentVoiceEngine = migratedEngine;
                this.updateVoiceEngineUI();
            } catch (error) {
                console.error('加载语音设置失败:', error);
            }
        }
        // 没有历史设置时也要立即同步默认有道引擎的参数面板。
        this.updateVoiceEngineUI();
        this.updateYoudaoSpeedLabel();
    },
    
    saveVoiceSettings() {
        try {
            localStorage.setItem('voiceSettings', JSON.stringify(AppState.voiceSettings));
            localStorage.setItem('voiceEngine', AppState.currentVoiceEngine);
        } catch (error) {
            console.error('保存语音设置失败:', error);
        }
    },
    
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
                const updateSetting = function() {
                    const keys = param.key.split('.');
                    let target = AppState.voiceSettings;
                    for (let i = 0; i < keys.length - 1; i++) {
                        target = target[keys[i]];
                    }
                    target[keys[keys.length - 1]] = param.type === 'float' ? 
                        parseFloat(this.value) : param.type === 'int' ? 
                        parseInt(this.value) : this.value;
                    VoiceManager.saveVoiceSettings();
                    if (param.id === 'youdao-speed') VoiceManager.updateYoudaoSpeedLabel();
                };
                element.addEventListener('change', updateSetting);
                // range 控件拖动时立即生效，避免必须松开或重新播放才更新。
                if (element.type === 'range') element.addEventListener('input', updateSetting);
            }
        });
        
        const browserVoicesSelect = DOM.browserVoices;
        if (browserVoicesSelect) {
            browserVoicesSelect.addEventListener('change', function() {
                const voiceIndex = parseInt(this.value);
                AppState.voiceSettings.browser.voice = isNaN(voiceIndex) ? null : AppState.browserVoices[voiceIndex];
                VoiceManager.saveVoiceSettings();
            });
        }
        
        if (DOM.testVoiceBtn) {
            DOM.testVoiceBtn.addEventListener('click', () => this.testVoice());
        }
    },

    updateYoudaoSpeedLabel() {
        const output = document.getElementById('youdao-speed-value');
        const value = Number(DOM.youdaoSpeed?.value || AppState.voiceSettings.youdao.speed || 5);
        if (output) output.textContent = value < 4 ? '偏慢' : value > 6 ? '偏快' : '正常';
    },
    
    updateVoiceEngineUI() {
        document.querySelectorAll('.voice-engine-option').forEach(option => {
            const engine = option.getAttribute('data-engine');
            option.classList.toggle('selected', engine === AppState.currentVoiceEngine);
        });
        
        if (DOM.browserParams) {
            DOM.browserParams.style.display = AppState.currentVoiceEngine === 'browser' ? 'block' : 'none';
        }
        if (DOM.youdaoParams) {
            DOM.youdaoParams.style.display = AppState.currentVoiceEngine === 'youdao' ? 'block' : 'none';
        }
        if (DOM.googleParams) {
            DOM.googleParams.style.display = AppState.currentVoiceEngine === 'google' ? 'block' : 'none';
        }
    },
    
    testOnlineVoiceAPIs() {
        this.testYoudaoAPI();
        this.testGoogleTTSAPI();
    },
    
    testYoudaoAPI() {
        const testWord = 'hello';
        const testUrl = `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(testWord)}&type=2`;
        if (!DOM.youdaoStatus) return;
    
        const audio = new Audio();
        audio.preload = 'none';
        audio.volume = 0;
        
        const timeout = setTimeout(() => {
            if (!AppState.networkStatus.youdao) {
                DOM.youdaoStatus.textContent = '✗ 超时';
                DOM.youdaoStatus.className = 'voice-status offline';
            }
        }, 3000);
        
        audio.oncanplaythrough = () => {
            clearTimeout(timeout);
            AppState.networkStatus.youdao = true;
            DOM.youdaoStatus.textContent = '✓ 可用';
            DOM.youdaoStatus.className = 'voice-status online';
        };
        
        audio.onerror = () => {
            clearTimeout(timeout);
            AppState.networkStatus.youdao = false;
            DOM.youdaoStatus.textContent = '✗ 不可用';
            DOM.youdaoStatus.className = 'voice-status offline';
        };
        
        audio.src = testUrl;
        audio.load();
    },
    
    testGoogleTTSAPI() {
        if (!DOM.googleStatus) return;
    
        const testUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=en-US&q=test&client=tw-ob`;
        
        fetch(testUrl, { method: 'HEAD', mode: 'no-cors' })
            .then(() => {
                AppState.networkStatus.google = true;
                DOM.googleStatus.textContent = '✓ 可用';
                DOM.googleStatus.className = 'voice-status online';
            })
            .catch(() => {
                this.testGoogleTTSAlternative(DOM.googleStatus);
            });
    },
    
    testGoogleTTSAlternative() {
        const iframe = document.createElement('iframe');
        iframe.style.display = 'none';
        
        const timeout = setTimeout(() => {
            if (!AppState.networkStatus.google) {
                DOM.googleStatus.textContent = '✗ 检测超时';
                DOM.googleStatus.className = 'voice-status offline';
                if (iframe.parentNode) {
                    document.body.removeChild(iframe);
                }
            }
        }, 5000);
        
        iframe.onload = () => {
            clearTimeout(timeout);
            AppState.networkStatus.google = true;
            DOM.googleStatus.textContent = '✓ 可用';
            DOM.googleStatus.className = 'voice-status online';
            document.body.removeChild(iframe);
        };
        
        iframe.onerror = () => {
            clearTimeout(timeout);
            AppState.networkStatus.google = false;
            DOM.googleStatus.textContent = '✗ 可能需要特殊网络';
            DOM.googleStatus.className = 'voice-status offline';
            document.body.removeChild(iframe);
        };
        
        iframe.src = `https://translate.google.com/?sl=en&tl=zh-CN&text=test&op=translate`;
        document.body.appendChild(iframe);
    },
    
    testVoice() {
        const testWord = 'hello';
        this.speakWordSmart(testWord, true);
    },
    
    stopAllAudio() {
        try {
            if (window.AndroidTTS && typeof window.AndroidTTS.stop === 'function') {
                window.AndroidTTS.stop();
            }
        } catch (e) {}
        try {
            if (typeof speechSynthesis !== 'undefined' && speechSynthesis.cancel) {
                speechSynthesis.cancel();
            }
        } catch (e) {
            // 某些 Android WebView speechSynthesis 存在但方法抛异常
        }
        
        if (DOM.audioPlayer) {
            DOM.audioPlayer.pause();
            DOM.audioPlayer.removeAttribute('src');
            DOM.audioPlayer.load();
        }
        
        this._cancelYoudaoLoad();
        
        if (this._preloadedBlobUrl) {
            URL.revokeObjectURL(this._preloadedBlobUrl);
            this._preloadedBlobUrl = null;
            this._preloadedBlob = null;
        }
    },
    
    speakWithAndroidTTS(text) {
        try {
            if (window.AndroidTTS && typeof window.AndroidTTS.speak === 'function') {
                const rate = Number(AppState.voiceSettings?.browser?.rate) || 1.0;
                const lang = AppState.voiceSettings?.youdao?.accent === '1' ? 'en-GB' : 'en-US';
                if (window.AndroidTTS.speak(String(text || ''), rate, lang)) return true;
            }
        } catch (e) {}
        return false;
    },

    speakWithBrowserTTS(text, isTest = false) {
        if (this.speakWithAndroidTTS(text)) return true;
        if (!AppState.voiceSupported) {
            if (!isTest) Utils.showNotification('您的浏览器不支持语音朗读功能', 'warning');
            return false;
        }
        
        try {
            speechSynthesis.cancel();
            
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.rate = AppState.voiceSettings.browser.rate;
            utterance.pitch = AppState.voiceSettings.browser.pitch;
            utterance.volume = AppState.voiceSettings.browser.volume;
            
            if (AppState.voiceSettings.browser.voice) {
                utterance.voice = AppState.voiceSettings.browser.voice;
                utterance.lang = utterance.voice.lang;
            } else if (AppState.browserVoices.length > 0) {
                const englishVoice = AppState.browserVoices.find(voice => 
                    voice.lang.startsWith('en') && voice.lang.includes('US')
                ) || AppState.browserVoices.find(voice => 
                    voice.lang.startsWith('en')
                ) || AppState.browserVoices[0];
                
                utterance.voice = englishVoice;
                utterance.lang = englishVoice.lang;
            } else {
                utterance.lang = 'en-US';
            }
            
            speechSynthesis.speak(utterance);
            return true;
        } catch (error) {
            console.error('浏览器TTS错误:', error);
            if (!isTest) Utils.showNotification('语音朗读失败，请重试', 'error');
            return false;
        }
    },
    
    _preloadedBlob: null,
    _preloadedBlobUrl: null,

    preloadYoudaoAudio(text, accent) {
        const url = `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(text)}&type=${accent || AppState.voiceSettings.youdao.accent}`;
        
        if (this._preloadedBlobUrl) {
            URL.revokeObjectURL(this._preloadedBlobUrl);
            this._preloadedBlobUrl = null;
            this._preloadedBlob = null;
        }
        
        fetch(url)
            .then(r => {
                if (!r.ok) throw new Error('HTTP ' + r.status);
                return r.blob();
            })
            .then(blob => {
                this._preloadedBlob = blob;
                this._preloadedBlobUrl = URL.createObjectURL(blob);
            })
            .catch(e => console.error('预加载音频失败:', e));
    },

    playPreloadedYoudao() {
        if (!this._preloadedBlobUrl) return false;
        
        this._cancelYoudaoLoad();
        const audio = DOM.audioPlayer;
        
        audio.muted = true;
        audio.preload = 'auto';
        audio.volume = 1.0;

        this._youdaoTimer = setTimeout(() => {
            this._cancelYoudaoLoad();
            console.error('blob 播放超时');
        }, 6000);

        this._youdaoOnReady = () => {
            this._cancelYoudaoLoad();
            audio.play().then(() => {
                setTimeout(() => {
                    audio.muted = false;
                }, 100);
            }).catch(err => {
                console.error('blob play失败:', err.message);
            });
        };
        
        this._youdaoOnError = () => {
            this._cancelYoudaoLoad();
            console.error('blob加载错误');
        };

        audio.removeEventListener('canplay', this._youdaoOnReady);
        audio.removeEventListener('error', this._youdaoOnError);
        audio.addEventListener('canplay', this._youdaoOnReady);
        audio.addEventListener('error', this._youdaoOnError);
        audio.src = this._preloadedBlobUrl;
        audio.load();
        return true;
    },

    _cancelYoudaoLoad() {
        clearTimeout(this._youdaoTimer);
        
        if (this._youdaoOnReady && DOM.audioPlayer) {
            DOM.audioPlayer.removeEventListener('canplay', this._youdaoOnReady);
            this._youdaoOnReady = null;
        }
        if (this._youdaoOnError && DOM.audioPlayer) {
            DOM.audioPlayer.removeEventListener('error', this._youdaoOnError);
            this._youdaoOnError = null;
        }
    },

    speakWithYoudao(text, isTest = false) {
        if (!AppState.networkStatus.online) {
            if (this.speakWithAndroidTTS(text)) return true;
            if (!isTest) Utils.showNotification('网络不可用，无法使用在线发音', 'warning');
            return false;
        }
        
        try {
            this.stopAllAudio();

            const encodedText = encodeURIComponent(text);
            const url = `https://dict.youdao.com/dictvoice?audio=${encodedText}&type=${AppState.voiceSettings.youdao.accent}`;
            const audio = DOM.audioPlayer;

            this._youdaoTimer = setTimeout(() => {
                this._cancelYoudaoLoad();
                console.error('有道音频超时:', text);
                if (!isTest) Utils.showNotification('发音播放失败，请检查网络', 'error');
            }, 8000);

            this._youdaoOnReady = () => {
                this._cancelYoudaoLoad();
                const speed = Number(AppState.voiceSettings.youdao.speed) || 5;
                audio.playbackRate = Math.max(0.5, Math.min(1.8, 0.5 + speed * 0.1));
                const playPromise = audio.play();
                
                if (playPromise !== undefined) {
                    playPromise.catch(() => {
                        audio.muted = true;
                        return audio.play();
                    }).then(() => {
                        setTimeout(() => {
                            audio.muted = false;
                        }, 100);
                    }).catch(err => {
                        console.error('全部播放方式均失败:', err.message);
                        if (!isTest) Utils.showNotification('发音播放失败', 'error');
                    });
                }
            };
            
            this._youdaoOnError = () => {
                this._cancelYoudaoLoad();
                console.error('有道音频加载失败:', text);
                if (!isTest) Utils.showNotification('发音加载失败，请检查网络', 'error');
            };

            audio.removeEventListener('canplay', this._youdaoOnReady);
            audio.removeEventListener('error', this._youdaoOnError);
            audio.addEventListener('canplay', this._youdaoOnReady);
            audio.addEventListener('error', this._youdaoOnError);
            
            audio.pause();
            audio.src = url;
            // 有道接口本身不提供稳定的语速参数，使用 HTMLAudioElement 的
            // playbackRate 在本地调整播放速度，确保“发音速度”设置真实生效。
            const speed = Number(AppState.voiceSettings.youdao.speed) || 5;
            audio.playbackRate = Math.max(0.5, Math.min(1.8, 0.5 + speed * 0.1));
            audio.defaultPlaybackRate = audio.playbackRate;
            audio.volume = 1.0;
            audio.load();
            
            return true;
        } catch (error) {
            console.error('有道词典发音错误:', error);
            if (!isTest) Utils.showNotification('发音失败，请重试', 'error');
            return false;
        }
    },
    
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
            return true;
        } catch (error) {
            console.error('Google TTS错误:', error);
            return this.speakWithGoogleTTSAlternative(text, isTest);
        }
    },
    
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
            return true;
        } catch (error) {
            console.error('Google TTS备选方法错误:', error);
            if (!isTest) Utils.showNotification('Google TTS不可用，请尝试其他引擎', 'error');
            return false;
        }
    },
    
    speakWordSmart(text, isTest = false) {
        if (!DOM.enableVoice.checked && !isTest) return false;
        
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
    
    speakCurrentWord() {
        if (AppState.currentWordIndex < AppState.practiceWords.length) {
            const word = AppState.practiceWords[AppState.currentWordIndex];
            const practiceMode = DOM.practiceMode?.value || 'input';
            let textToSpeak = '';

            if (practiceMode === 'dictation') {
                textToSpeak = word.word;
            } else if (AppState.currentPracticeDirection === 'en2zh') {
                textToSpeak = word.word;
            } else if (AppState.currentPracticeDirection === 'zh2en') {
                textToSpeak = word.translation;
            } else {
                const userDirection = word.currentDirection || 'en2zh';
                textToSpeak = userDirection === 'en2zh' ? word.word : word.translation;
            }
            
            this.speakWordSmart(textToSpeak);
        }
    },

    speakText(text, langHint) {
        if (!text) return;
        this.speakWordSmart(text);
    },
    
    speak(text) {
        if (!text) return;
        this.speakWordSmart(text, true);
    },

    updateNetworkStatus() {
        AppState.networkStatus.online = navigator.onLine;
        
        if (!AppState.networkStatus.online) {
            if (DOM.youdaoStatus) {
                DOM.youdaoStatus.textContent = '✗ 需要网络';
                DOM.youdaoStatus.className = 'voice-status offline';
            }
            if (DOM.googleStatus) {
                DOM.googleStatus.textContent = '✗ 需要网络';
                DOM.googleStatus.className = 'voice-status offline';
            }
        }
    }
};

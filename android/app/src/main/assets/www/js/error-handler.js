// ==================== 错误处理模块 ====================
// 全局错误捕获和友好的错误提示

const ErrorHandler = {
    // 配置
    config: {
        maxErrorCount: 50,
        showDetailedErrors: false,
        autoReport: false
    },

    // 错误记录
    errorLogs: [],

    // 初始化
    init() {
        this.setupGlobalErrorHandlers();
        this.setupUnhandledRejectionHandler();
        console.log('ErrorHandler: 全局错误处理已初始化');
    },

    // 设置全局错误处理器
    setupGlobalErrorHandlers() {
        const originalOnError = window.onerror;
        
        window.onerror = (message, source, lineno, colno, error) => {
            this.handleError({
                type: 'runtime',
                message: message,
                source: source,
                lineno: lineno,
                colno: colno,
                error: error,
                timestamp: new Date().toISOString()
            });

            if (originalOnError) {
                return originalOnError(message, source, lineno, colno, error);
            }
            return false;
        };
    },

    // 设置未处理的 Promise 拒绝处理器
    setupUnhandledRejectionHandler() {
        window.addEventListener('unhandledrejection', (event) => {
            event.preventDefault();
            
            const reason = event.reason;
            const errorInfo = {
                type: 'promise',
                message: reason?.message || String(reason),
                error: reason,
                timestamp: new Date().toISOString(),
                stack: reason?.stack
            };

            this.handleError(errorInfo);
        });
    },

    // 处理错误
    handleError(errorInfo) {
        this.logError(errorInfo);
        this.showUserFriendlyError(errorInfo);

        if (this.config.autoReport) {
            this.reportError(errorInfo);
        }
    },

    // 记录错误
    logError(errorInfo) {
        this.errorLogs.push(errorInfo);

        if (this.errorLogs.length > this.config.maxErrorCount) {
            this.errorLogs.shift();
        }

        console.group('ErrorHandler: 捕获到错误');
        console.error('错误类型:', errorInfo.type);
        console.error('错误信息:', errorInfo.message);
        if (errorInfo.source) {
            console.error('文件:', errorInfo.source);
            console.error('行号:', errorInfo.lineno, '列号:', errorInfo.colno);
        }
        if (errorInfo.error?.stack) {
            console.error('堆栈:', errorInfo.error.stack);
        }
        console.groupEnd();
    },

    // 显示用户友好的错误提示
    showUserFriendlyError(errorInfo) {
        const userMessage = this.getUserFriendlyMessage(errorInfo);
        
        if (typeof Utils !== 'undefined' && Utils.showNotification) {
            Utils.showNotification(userMessage, 'error');
        } else {
            alert(userMessage);
        }
    },

    // 获取用户友好的错误消息
    getUserFriendlyMessage(errorInfo) {
        const message = errorInfo.message || '';
        const lowerMessage = message.toLowerCase();

        if (lowerMessage.includes('localstorage') || lowerMessage.includes('quota')) {
            return '存储空间不足，请导出数据后清理一些单词';
        }
        
        if (lowerMessage.includes('network') || lowerMessage.includes('fetch') || 
            lowerMessage.includes('cors') || lowerMessage.includes('timeout')) {
            return '网络连接问题，请检查网络后重试';
        }
        
        if (lowerMessage.includes('permission') || lowerMessage.includes('denied')) {
            return '权限被拒绝，请检查浏览器设置';
        }
        
        if (lowerMessage.includes('parse') || lowerMessage.includes('json')) {
            return '数据解析错误，请检查文件格式';
        }
        
        if (lowerMessage.includes('audio') || lowerMessage.includes('voice') || 
            lowerMessage.includes('speak')) {
            return '语音播放失败，请检查语音设置';
        }
        
        if (lowerMessage.includes('undefined') || lowerMessage.includes('null')) {
            return '操作失败，请刷新页面后重试';
        }

        if (errorInfo.type === 'promise') {
            return '异步操作失败，请重试';
        }

        return '遇到了一个小问题，请刷新页面后重试';
    },

    // 包装异步函数，捕获错误
    wrapAsync(fn, errorMessage = '操作失败') {
        return async (...args) => {
            try {
                return await fn(...args);
            } catch (error) {
                this.handleError({
                    type: 'async',
                    message: error.message || errorMessage,
                    error: error,
                    timestamp: new Date().toISOString()
                });
                throw error;
            }
        };
    },

    // 包装同步函数，捕获错误
    wrapSync(fn, errorMessage = '操作失败') {
        return (...args) => {
            try {
                return fn(...args);
            } catch (error) {
                this.handleError({
                    type: 'sync',
                    message: error.message || errorMessage,
                    error: error,
                    timestamp: new Date().toISOString()
                });
                throw error;
            }
        };
    },

    // 安全执行函数
    safeExecute(fn, fallback = null, errorMessage = '操作失败') {
        try {
            return fn();
        } catch (error) {
            this.handleError({
                type: 'safe',
                message: error.message || errorMessage,
                error: error,
                timestamp: new Date().toISOString()
            });
            return fallback;
        }
    },

    // 获取错误日志
    getErrorLogs(count = 10) {
        return this.errorLogs.slice(-count);
    },

    // 导出错误日志
    exportErrorLogs() {
        const logs = JSON.stringify(this.errorLogs, null, 2);
        
        if (typeof Utils !== 'undefined' && Utils.downloadFile) {
            Utils.downloadFile(
                `error-logs-${Date.now()}.json`,
                logs,
                'application/json'
            );
        }
        
        return logs;
    },

    // 清除错误日志
    clearErrorLogs() {
        this.errorLogs = [];
    },

    // 报告错误（可扩展为发送到服务器）
    reportError(errorInfo) {
        console.log('ErrorHandler: 准备上报错误', errorInfo);
    },

    // 创建自定义错误
    createError(message, type = 'custom', details = {}) {
        const error = new Error(message);
        error.type = type;
        error.details = details;
        error.timestamp = new Date().toISOString();
        return error;
    },

    // 验证关键依赖
    validateDependencies() {
        const missing = [];
        
        if (typeof AppState === 'undefined') missing.push('AppState');
        if (typeof Utils === 'undefined') missing.push('Utils');
        if (typeof WordManager === 'undefined') missing.push('WordManager');
        
        if (missing.length > 0) {
            console.warn('ErrorHandler: 缺失关键依赖:', missing);
            return false;
        }
        
        return true;
    }
};

document.addEventListener('DOMContentLoaded', () => {
    ErrorHandler.init();
    ErrorHandler.validateDependencies();
});

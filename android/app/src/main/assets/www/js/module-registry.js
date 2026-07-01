// ==================== 模块注册系统 ====================
// 用于管理模块之间的依赖和初始化顺序

const ModuleRegistry = {
    // 已注册的模块
    modules: new Map(),
    
    // 模块依赖图
    dependencies: new Map(),
    
    // 已初始化的模块
    initialized: new Set(),
    
    // 注册模块
    register(name, module, deps = []) {
        this.modules.set(name, module);
        this.dependencies.set(name, deps);
        console.log(`ModuleRegistry: 模块 "${name}" 已注册`);
    },
    
    // 获取模块
    get(name) {
        return this.modules.get(name);
    },
    
    // 检查模块是否存在
    has(name) {
        return this.modules.has(name);
    },
    
    // 初始化模块
    async init(name) {
        if (this.initialized.has(name)) {
            return true;
        }
        
        const deps = this.dependencies.get(name) || [];
        
        for (const dep of deps) {
            if (!this.initialized.has(dep)) {
                await this.init(dep);
            }
        }
        
        const module = this.modules.get(name);
        if (module && typeof module.init === 'function') {
            try {
                await module.init();
                this.initialized.add(name);
                console.log(`ModuleRegistry: 模块 "${name}" 已初始化`);
                return true;
            } catch (error) {
                console.error(`ModuleRegistry: 模块 "${name}" 初始化失败:`, error);
                return false;
            }
        }
        
        return true;
    },
    
    // 初始化所有模块
    async initAll() {
        console.log('ModuleRegistry: 开始初始化所有模块');
        
        const order = this.getInitOrder();
        
        for (const name of order) {
            await this.init(name);
        }
        
        console.log('ModuleRegistry: 所有模块初始化完成');
    },
    
    // 获取初始化顺序
    getInitOrder() {
        const visited = new Set();
        const order = [];
        
        const visit = (name) => {
            if (visited.has(name)) return;
            
            const deps = this.dependencies.get(name) || [];
            
            for (const dep of deps) {
                visit(dep);
            }
            
            visited.add(name);
            order.push(name);
        };
        
        for (const name of this.modules.keys()) {
            visit(name);
        }
        
        return order;
    },
    
    // 获取模块列表
    getModules() {
        return Array.from(this.modules.keys());
    },
    
    // 检查模块是否已初始化
    isInitialized(name) {
        return this.initialized.has(name);
    }
};

// 便捷方法：自动注册全局模块
const autoRegisterModules = () => {
    const moduleNames = [
        'AppState',
        'Utils',
        'VirtualList',
        'WordManager',
        'GroupManager',
        'PresetManager',
        'PracticeManager',
        'SmallGroupManager',
        'VoiceManager',
        'WrongBookManager',
        'HistoryManager',
        'FileManager',
        'ExportManager',
        'WordEditor',
        'ErrorHandler',
        'KeyboardShortcuts'
    ];
    
    for (const name of moduleNames) {
        const module = window[name];
        if (module && typeof module === 'object') {
            ModuleRegistry.register(name, module);
        }
    }
    
    console.log('ModuleRegistry: 自动注册完成，共注册', ModuleRegistry.modules.size, '个模块');
};

// DOM加载完成后自动注册
document.addEventListener('DOMContentLoaded', autoRegisterModules, { once: true });

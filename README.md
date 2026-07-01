# 我的记词 - 智能单词学习系统 🦞

一款纯前端、离线可用的单词学习 PWA 应用，支持听写、拼写、闪卡、选择题等多种练习模式，内置 SM-2 间隔重复算法。

## ✨ 功能

### 练习模式
- **📝 拼写模式** — 看中文释义，输入英文拼写
- **🎧 听写模式** — 听英文发音，写出听到的单词
- **🔀 选择题** — 四选一匹配释义
- **🃏 闪卡模式** — 3D 翻转卡片 + 记得/模糊/忘了三态评价
- **📖 自由浏览** — 无压力浏览词表

### 核心技术
- **SM-2 间隔重复** — 科学安排复习时间，对抗遗忘曲线
- **有道词典发音** — 真人美式发音
- **智能分组管理** — 自定义分组 + 预设词表
- **小分组练习** — 把大词表拆成小块逐个击破
- **练习统计** — 正确率、连击、用时、掌握度追踪
- **错题本** — 自动记录错词，专项攻克

### 词表
| 词表 | 词量 | 说明 |
|------|------|------|
| 高考 | 3,743 | 高考英语大纲词汇 |
| CET-4 | 3,208 | 大学英语四级 |
| CET-6 | 2,663 | 大学英语六级 |
| 考研 | 2,509 | 考研英语大纲 |
| TOEFL | 7,663 | 托福核心词汇 |
| SAT | 3,996 | SAT 核心词汇 |

### 界面
- 🎨 亮色/暗色主题一键切换（跟随系统自动）
- 📱 移动端适配（触摸友好 + 安全区 + 防缩放）
- 🚀 PWA 离线可用
- ⌨️ 键盘快捷键全覆盖

## 🚀 使用方式

### 方式一：网页版（推荐）
直接打开 GitHub Pages：

**https://zbd997.github.io/wordlearner**

### 方式二：本地运行
```bash
# 启动 HTTP 服务器
python -m http.server 5500
```
浏览器打开 `http://localhost:5500`

### 方式三：Android APK
从 GitHub Actions 下载最新 APK：
1. 打开 https://github.com/zbd997/wordlearner/actions
2. 点击最新的绿色 workflow
3. 底部 Artifacts → 下载 `wordlearner-apk`
4. 传到手机安装

## ⌨️ 快捷键

| 快捷键 | 功能 |
|--------|------|
| `Enter` | 提交答案 / 下一题 |
| `Space` | 闪卡模式翻转卡片 |
| `1` | 记得（闪卡模式） |
| `2` | 模糊（闪卡模式） |
| `3` | 忘了（闪卡模式） |
| `H` | 拼写模式提示下一字母 |
| `Escape` | 退出练习 |

## 🛠️ 技术栈

- 纯 HTML + CSS + JavaScript（零依赖）
- PWA（Service Worker + manifest.json）
- SM-2 间隔重复算法
- 有道词典 API（发音）
- localStorage 持久化（带 5MB 超限降级）
- CSS 变量暗色主题

## 📁 项目结构

```
├── index.html              # 主页面
├── manifest.json           # PWA 配置
├── service-worker.js       # 离线缓存
├── css/
│   ├── 01-base.css         # 基础变量 + 主题
│   ├── 02-layout.css       # 布局
│   ├── 03-components.css   # 通用组件
│   ├── 04-word-list.css    # 词表列表
│   ├── 05-practice.css     # 练习界面
│   ├── 06-modal.css        # 弹窗
│   ├── 07-groups.css       # 分组管理
│   ├── 08-wrongbook.css    # 错题本
│   ├── 09-voice.css        # 语音设置
│   └── 10-responsive.css   # 响应式
├── js/
│   ├── 00-app-state.js         # 应用状态 + DOM 缓存
│   ├── 01-utils.js             # 工具函数 + 本地存储
│   ├── 02-word-manager.js      # 词表管理
│   ├── 03-group-manager.js     # 分组管理
│   ├── 04-practice-manager.js  # 练习核心
│   ├── 05-voice-manager.js     # 语音引擎（有道API）
│   ├── 06-wrongbook-manager.js # 错题本
│   ├── 07-history-manager.js   # 学习历史
│   ├── 08-file-manager.js      # 文件导入
│   ├── 09-export-manager.js    # 导出
│   ├── 10-word-editor.js       # 单词编辑
│   ├── 11-spaced-repetition.js # SM-2 间隔重复算法
│   ├── 12-smart-importer.js    # 智能导入
│   ├── 13-notification-manager.js  # 通知
│   ├── choice-practice.js      # 选择题模式
│   ├── enhanced-features.js    # 增强功能（词典查询）
│   ├── keyboard-shortcuts.js   # 键盘快捷键
│   ├── module-registry.js      # 模块注册系统
│   ├── preset-manager-full.js  # 预设词表加载
│   ├── small-group-manager.js  # 小分组
│   ├── virtual-list.js         # 虚拟列表
│   ├── types.d.js              # JSDoc 类型定义
│   └── main.js                 # 入口 + 初始化
│   ├── main.js             # 入口
│   └── ...
├── data/                   # 预设词表 JSON
│   ├── gaokao-words.json (3743词)
│   ├── cet4-words.json   (3208词)
│   ├── cet6-words.json   (2663词)
│   ├── kaoyan-words.json (2509词)
│   ├── toefl-words.json  (7663词)
│   └── sat-words.json    (3996词)
├── android/                # Android 源码
│   └── ...
└── .github/workflows/      # CI 配置
    ├── build.yml           # APK 构建
    └── pages.yml           # GitHub Pages 部署
```

## 🧪 本地开发

```bash
# 启动 HTTP 服务器
python -m http.server 5500
# 或
npx serve .
```

## ✅ 代码质量

所有 JS 文件已通过语义检查：

```bash
node --check js/*.js
```

CSS 花括号平衡验证：

```bash
# Bash
grep -o '{' css/*.css | wc -l  # 应等于 grep -o '}' 的数量
```

## 📜 更新日志

- **v0.04.1 (2026-07-02)** — GitHub Actions 自动构建 APK + Release，GitHub Pages 部署，确认弹窗美化，"操作失败"错误修复，Android SW 注册兼容，workflow 优化
- **v0.04 (2026-06-30)** — 听写模式重做、UI 美化、结果弹窗 SVG 动画、SM-2 算法修复、暗色模式全覆盖、localStorage 5MB 降级、错误处理优化
- 更早版本见 GitHub 提交历史

## 👤 作者

[zbd997](https://github.com/zbd997)
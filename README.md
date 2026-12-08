# 我的记词

一个以单词笔记和词组整理为基础的英语记忆工具。支持电脑网页、手机网页、PWA 和 Android 应用，使用纯 HTML、CSS、JavaScript 实现，核心学习数据保存在当前设备。

## 功能

### 单词与笔记

- 手动录入单词、翻译及可选音标，支持连续添加和后续编辑。
- 导入 TXT、CSV、Markdown、JSON 词表。
- 自定义词组，以及词组之间的双向关联与跳转。
- 自动生成小分组，或手动建立空小组，自选单词加入、移出和重命名。
- 同一个单词可以属于多个小分组；移出小组不会删除原词条。

### 表格浏览

主列表点击“放大表格浏览”，组内点击“表格浏览 / 手动小分组”。

- 放大查看单词、音标、释义、掌握状态和所属小组。
- 全表搜索、排序、分页、跳页和跨页勾选。
- 按已掌握、未掌握、已练习、未练习、已分小组和未分小组筛选。
- 每页显示 50 / 100 / 200 行；手机支持横向滚动查看列。

### 练习与复习

- 输入、选择、拼写、闪卡、听写五种练习模式。
- 英译中、中译英、混合方向，以及顺序 / 随机出题。
- 按全部单词、选中词、词组、小分组、错题或到期复习词练习。
- SM-2 间隔重复、每日目标、学习记录和统计。
- 错题自动记录；可放大为表格，搜索、排序、筛选和标记掌握。
- 默认有道发音，可调整语速；也提供浏览器 TTS 等语音选项。
- 在线词典提供本地词条优先展示、查询状态和结果缓存。

### 界面与安卓适配

- 根据窗口宽度自动选择电脑双栏或手机布局，也可手动选择。
- 手机底部快捷导航、表格浏览和弹窗布局适配。
- 浅色 / 深色主题、自定义背景图片、背景色、卡片分类颜色与透明度。
- 背景支持固定或随页面滚动，切换标签页时保持缩放稳定。
- Android 系统栏随主题调整，返回键优先处理应用内界面。

## 内置词库

| 词库 | 词条数 | 说明 |
| --- | ---: | --- |
| 高考词 | 3,743 | 沿用项目原有词库；名称中的“3500”不表示精确条数，也不声称是最新官方大纲 |
| 四级高频词 | 1,742 | 根据用户提供的 33 页 PDF 整理，内置 DAY 1～DAY 15 小分组 |
| 六级词 | 2,648 | 原词库去除单词及释义完全重复的记录 |

四级高频词不是完整四级大纲。PDF 使用 OCR 提取，经过抽查和拼写交叉核对，仍可能存在个别识别误差，可在页面内编辑。来源说明见 [data/preset-sources.json](data/preset-sources.json)。旧版考研、托福、SAT 数据文件保留，但不再作为默认预设入口；用户此前导入的分组不会自动删除。

## 使用方式

### 本地网页

下载仓库后，可以直接用浏览器打开 `index.html`。三个预设词库包含离线嵌入数据，可在 `file://` 下加载。

推荐在项目根目录启动本地服务器：

```sh
python -m http.server 5500
```

浏览器访问 <http://localhost:5500>。PWA 和 Service Worker 需要 localhost 或 HTTPS，直接打开 HTML 时不会注册 Service Worker。离线学习可用；在线词典和有道发音需要联网。

### Android 安装包

在 [Releases](https://github.com/zbd997/wordlearner/releases) 下载构建附带的 `app-debug.apk`，或在 [Actions](https://github.com/zbd997/wordlearner/actions/workflows/build.yml) 中选择成功的 APK 构建，下载 `wordlearner-apk` 并解压安装。

覆盖安装需保持相同包名和签名，并使用不低于旧版的版本号。CI 使用固定键名缓存调试证书；该缓存并非永久签名托管，缓存丢失后生成的新证书无法覆盖旧签名应用。本地 Android Studio 构建的签名也可能与 CI 不同。更换安装来源前请先导出数据备份。

### GitHub Pages

仓库包含 Pages 部署工作流。使用前需在 **Settings → Pages → Source** 中启用 **GitHub Actions**；未启用时部署会失败。仓库包含工作流不代表站点已上线。

## 数据与备份

- 单词、学习进度、词组及设置保存在当前浏览器 / WebView 本地；没有默认云同步。
- 统计页的数据管理支持导出和恢复 JSON 备份，包含词条音标、词组关联和小分组成员关系。
- 自定义背景图片只在本地处理，未上传；它与外观设置独立保存，不包含在学习数据备份中。
- 不同浏览器、不同网址、直接打开文件和 Android 应用拥有各自的数据存储。迁移时使用导出 / 恢复。
- 清除浏览器数据或卸载应用可能删除本地记录，建议定期备份。

## 开发与测试

页面运行不需要 Node.js 构建；开发工具依赖通过 npm 安装：

```sh
npm ci
npm run test:ui
```

界面回归使用 Playwright，目前测试脚本指定 Windows Edge 默认安装路径。其他系统请调整 `tools/*regression.cjs` 中的 `executablePath`。测试覆盖空分组及编号冲突、笔记录入、音标持久化、词组关联、小分组、DAY 词库、表格、错题本和手机背景稳定性。

仓库若未包含 `tests/test-sr-algorithm.js`，`npm run test:sr` 无法运行；该脚本仅在保留了本地算法测试文件的开发环境中可用。

PowerShell 批量检查 JavaScript 语法：

```powershell
Get-ChildItem js -Filter *.js | ForEach-Object { node --check $_.FullName }
```

安卓开发请用 Android Studio 打开 `android` 目录；项目使用 API 34、Build Tools 34.0.0。每次运行前需要同步根目录网页及 `css/`、`js/`、`data/` 到 `android/app/src/main/assets/www/`。GitHub APK 工作流会自动完成同步。

## 目录结构

```text
index.html                页面入口
css/                      基础样式、响应式布局和界面增强
js/                       词库、练习、笔记、表格、错题本等模块
data/                     词库数据与来源说明
android/                  Android WebView 容器和原生桥
tools/                    词库整理、浏览器回归和预览脚本
.github/workflows/        APK 构建与 Pages 部署
manifest.json             PWA 配置
service-worker.js         离线资源缓存
```

## 最近更新

- **2026-12-08**：桌面及手机界面优化、深色主题优化、Android 系统栏与返回键适配。
- **2026-12-07**：组内单词笔记、音标编辑、双向关联、手动小分组、四级 DAY 分组、放大表格与错题本、背景稳定性修复。
- 更多改动见 [提交历史](https://github.com/zbd997/wordlearner/commits/main)。

作者：[zbd997](https://github.com/zbd997)

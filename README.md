# Reviews

一个大学生用于练习期末题目的 Android 应用，采用 Capacitor 构建，支持多种题型和文件格式导入。

## ✨ 功能特性

- 📝 **多种题型**：单选题、多选题、填空题、判断题、简答题
- 📥 **多格式导入**：支持 `.txt`、`.docx`、`.xlsx` 文件导入（拖拽或批量选择）
- 🧠 **智能解析器**：自动识别题目格式，支持章节标题、选项编号、答案行等
- 📊 **练习统计**：完成率和正确率统计，按科目和日期分组
- 🌙 **深色模式**：支持深色/浅色主题切换
- 💾 **本地存储**：练习进度保存在 localStorage 中，无需登录

## 🏗️ 技术架构

```
┌────────────────────────────────┐
│         Android APK            │
│     (Capacitor WebView)        │
├────────────────────────────────┤
│  前端 (纯 HTML/CSS/JS, 无框架)  │
├────────────────────────────────┤
│  Mammoth.js (.docx)            │
│  SheetJS    (.xlsx)            │
└────────────────────────────────┘
```

纯客户端应用，无需后端，所有数据存储在本地。

## 📁 项目结构

```
reviews/
├── www/                          # 前端源码
│   ├── index.html                # 入口页面
│   ├── app.js                    # 主应用逻辑
│   ├── style.css                 # 样式表（含深色模式）
│   ├── smart-parser.js           # 智能题目解析器
│   ├── data.js                   # 题库数据入口
│   └── libs/                     # 第三方库
│       ├── mammoth.browser.min.js  # .docx 解析
│       └── xlsx.full.min.js        # .xlsx 解析
├── android/                      # Android 工程
│   ├── app/src/                  # Android 源码
│   ├── build.gradle              # Gradle 配置
│   └── gradlew                   # Gradle Wrapper
├── server.js                     # 本地开发静态服务器
├── capacitor.config.json         # Capacitor 配置
├── package.json                  # 依赖配置
├── Reviews.apk                   # 编译好的安装包
└── README.md
```

## 🚀 开发流程

### 环境要求

- **Node.js** ≥ 14.x
- **Android Studio**（用于编译 APK）

### 1. 安装依赖

```bash
npm install
```

### 2. 本地调试

项目自带零配置静态服务器，方便在浏览器里开发和调试 UI：

```bash
node server.js
```

浏览器访问 `http://localhost:3000`，服务器会自动显示局域网 IP，同一 WiFi 下的手机也能测试。

### 3. 同步前端代码到 Android 工程

```bash
npx cap sync android
```

这会把 `www/` 目录下的所有前端文件复制到 Android 工程的 `app/src/main/assets/` 中。

### 4. 编译 APK

```bash
npx cap open android
```

在 Android Studio 中：**Build → Build Bundle(s) / APK(s) → Build APK(s)**。

产物路径：`android/app/build/outputs/apk/debug/app-debug.apk`

## 📝 题库格式

应用通过 SmartParser 自动识别题目，支持三种文件格式导入。

### 支持的题型格式

**单选题：**
```
1. 在计算机中，一个字节由多少个二进制位组成？
A. 4位
B. 8位
C. 16位
D. 32位
正确答案：B
```

**填空题：**
```
2. 在Linux系统中，____命令用于列出目录内容。
标准答案：ls
```

**判断题：**
```
3. TCP/IP协议族中，传输层包括TCP和UDP两种协议。
A. 对 B. 错
正确答案：A
```

解析器会自动处理章节标题、多种编号格式（`1.` `1、` `1)` `1）`）、多答案分隔符等细节。

### DOCX / XLSX

直接导入 Word 或 Excel 文件，应用会分别用 Mammoth.js 和 SheetJS 提取文本后自动解析。

## 🔧 核心模块

### app.js — 主应用

涵盖页面路由、题目渲染、作答交互、提交判分、进度统计、文件导入等全部业务逻辑，约 1300 行纯 JavaScript，无任何框架依赖。

### smart-parser.js — 题目解析器

正则驱动的文本解析器，从原始题库文本中提取结构化题目数据。支持：
- 自动识别单选题、多选题、填空题、判断题、简答题
- 多种编号和分隔符格式
- 章节标题识别与跳过
- 多答案分隔（`；` `、` 等）

### server.js — 开发服务器

基于 Node.js `http` 模块的零配置静态服务器，端口 3000，支持 CORS 和 SPA 路由回退，自动显示局域网访问地址。

## 📄 License

本项目仅供学习交流使用。

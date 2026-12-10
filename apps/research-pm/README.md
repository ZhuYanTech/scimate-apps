# 科研项目 · Research Projects

首发应用由旧候选 `0d930bcdadfb835ca8e4eda4943c7dddfaef1716` 的应用源码迁入。科研记录页面和会话工具共用保存逻辑。宿主管理员确认应用包后，项目所有者可安装和启用。科研记录保存在宿主的项目数据库中。

```sh
npm ci
npm run build
npm run pack:app
```

需要 Node.js 24 或更新版本。构建生成 `dist/research-pm-0.1.1.zip` 与桌面预置目录使用的 `dist/catalog.json`。打包生成 `dist/zhuyan-tech-scimate-app-research-pm-0.1.1.tgz`，包含已校验的 `scimate-app.zip`、品牌图标和许可说明。该 npm 包由 SciMate 应用中心校验及读取。离线可在宿主应用包管理器直接导入 ZIP。

0.1.1 在科研产出列表中显示最近修改的本地日期、小时和分钟，便于区分同一天的修订。桌面随包 0.1.0 的现有记录在升级后也会显示时间。

运行 ID 为 `research-pm`，应用接口版本为 1。宿主使用 `research.sqlite` 的 `boards` 表，迁移支持通过完整 ZIP 散列验证的旧 1.1.3 和 1.1.4。旧应用包的 npm 发行与旧目录保持原有版本。

应用和品牌图标由 ZhuYanTech 管理。上游 UI 的 Apache-2.0 与构建依赖的许可见 [第三方声明](THIRD-PARTY-NOTICES.md)。

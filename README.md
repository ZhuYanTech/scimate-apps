# SciMate 应用

SciMate 的可安装应用。科研项目使用项目应用接口，Penguin 系统应用使用宿主单独审批的应用接口。

| 应用 | 运行界面 |
| --- | --- |
| 科研项目 | 隔离页面和 QuickJS 后端 |
| 模型库、机器管理、成本中心、任务管理器 | 宿主提供的 React 和浏览器接口 |
| 终端目录、内置浏览器目录 | 宿主提供的会话资源接口 |
| 评测、幻灯片、图像、支持 | 原有智能体工作台、工具和数据目录 |
| 插件管理 | 跳转到应用中心的插件页 |

## 构建

使用 Node 24.22.3 和 npm 11.20.0。

```sh
npm ci --ignore-scripts
npm run build:system
npm ci --prefix apps/research-pm --ignore-scripts
npm --prefix apps/research-pm run build
npm --prefix apps/research-pm run pack:app
node scripts/prepare-release.mjs
```

系统应用的 npm tarball、离线目录元数据位于 `dist/`。科研 ZIP、图标和桌面安装目录位于 `apps/research-pm/dist/`。离线宿主分别读取 `SCIMATE_SYSTEM_APP_CATALOG` 和 `SCIMATE_APP_CATALOG`。管理员审核系统应用的版本和精确 npm 散列后安装，随后可以启停或选择更高版本。

## 发布

`v*` 标签必须由仓库规则集保护。GitHub Actions 的 `app-npm-release` 环境须批准发布，npm Trusted Publisher 指向 `ZhuYanTech/scimate-apps` 的 `release.yml` 和该环境。尚未建立的 npm 包需要由 npm 组织所有者按 npm 当前的可信发布设置流程初始化。

当前公开目录 `catalog/v1/catalog.json` 收录科研项目 `@zhuyan-tech/scimate-app-research-pm@0.1.1`。11 个系统应用随 SciMate 桌面 0.1.0 交付。可用 `node scripts/prepare-release.mjs dist --research-only` 生成本次发行清单，其内容和 tarball 摘要须与代码库中审核的目录一致。

候选分支仅生成核验制品。正式标签 `v0.1.1` 经环境审批后，由 GitHub Actions OIDC 使用 npm `release-candidate` 标签发布。工作流从 npm 公网回读目录中的精确版本、下载完整 tarball 并核对 SHA-512 后，才部署 Pages 默认目录 `https://zhuyantech.github.io/scimate-apps/catalog/v1/catalog.json`。npm `latest` 由发布负责人在联合验收后决定。历史应用 `research-workspace` 的目录仍在 `ZhuYanTech/scimate-app-catalog`。

## 许可

ZhuYan 铸衍保留科研项目应用的第一方源码与品牌资产的权利。Penguin 系统应用保留 Apache-2.0 与随附第三方声明。评测工作台的上游固定版本为 Penguin RSI Platform 0.2.1，其他 Penguin 应用来自 PenguinHarness 0.2.21。见各应用目录内的许可证。

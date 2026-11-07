# 中关数字产业运营管理后台

面向管理员和销售员的 Vue 3 Web 工作台，统一维护商品、客户、前置仓、订单和配送业务。

## 项目简介

- 品牌及轮播图维护、图片上传、商品上架、B/C 商品名称、采购单位和价格编辑。
- 企业客户审核、销售员独立账号、邀请码和本人客户审核。
- C 端订单按前置仓归集，支持订单详情、配送指派、配送员管理和状态追踪。
- 前置仓地址及 GCJ-02 坐标维护，支持高德坐标拾取器外链回填和 MapLibre 地图。
- 资金对账、站内消息、企业与配送入口开关、用户角色与系统参数管理。
- 登录会话过期处理与访问权限由前端路由和后端共同控制。

## 技术栈

JavaScript、Vue 3.5.44、Vite 6.4.3、Element Plus 2.13.1、Pinia 3.0.4、Vue Router、Axios、ECharts、MapLibre GL JS、Sass。

依赖由 `pnpm-lock.yaml` 固定，安装脚本要求 pnpm 11.2.2。本交付使用 Node.js 24 构建。

## 关联仓库

| 项目 | 说明 | GitHub |
| --- | --- | --- |
| zhongguan-delivery-backend | 后端服务 | [zhongguan-delivery-backend](https://github.com/jiangyi3265/zhongguan-delivery-backend) |
| zhongguan-delivery-admin | 管理后台 | [zhongguan-delivery-admin](https://github.com/jiangyi3265/zhongguan-delivery-admin) |
| zhongguan-delivery-app | 用户端与配送员端 | [zhongguan-delivery-app](https://github.com/jiangyi3265/zhongguan-delivery-app) |

## 快速启动

```bash
npm install -g pnpm@11.2.2
pnpm install --frozen-lockfile
```

复制环境模板并核对后端地址。

```powershell
Copy-Item .env.development.example .env.development
Copy-Item .env.production.example .env.production
pnpm dev --port 5173
```

开发 API `/dev-api` 默认代理到 `http://127.0.0.1:8082`。可以在本地环境文件设置 `VITE_QICAI_API_URL`。开发端口也可以通过 `pnpm exec vite --port 5173` 明确指定。

后端须完成数据库初始化和 Redis 配置。使用后端初始化时创建的管理员账号登录，销售员由管理员配置独立账号和绑定关系。

## 生产构建与部署

```bash
pnpm build:prod
```

将 `dist/` 内容部署到静态站点。Nginx 为 `/prod-api/` 代理后端并去掉该前缀，history 路由需要回退到 `index.html`。上传图片和地图资源按后端仓库 `deploy/` 的反向代理配置部署。

`pnpm build:stage` 使用 staging 配置，运行前从 `.env.staging.example` 复制 `.env.staging` 并为 `/stage-api/` 配置相应代理。

前端 `VITE_` 变量会进入浏览器构建包，仅用于公开地址和显示参数。服务端凭据通过后端外部配置管理。

## 项目结构

```text
src/api/             登录、系统与采购配送 API
src/views/qicai/     商品、品牌、订单、客户、销售员、仓点和对账工作台
src/views/system/   用户、权限、字典及系统参数页面
src/store/          Pinia 状态与登录会话
src/router/         页面路由
src/utils/          请求、金额、坐标与图片处理
src/components/     通用控件及站内消息组件
public/static/      品牌静态资源
scripts/            包管理器检查脚本
vite/               构建插件
```

后台基于若依 Vue3，版权和许可见 `LICENSE`。

## 简历描述示例

参与采购配送运营后台建设，使用 Vue 3、Element Plus 与 Pinia 实现商品分端配置、前置仓订单归集、销售员客户审核及资金对账界面，完善会话过期处理和角色访问控制。

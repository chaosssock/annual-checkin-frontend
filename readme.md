# 年会签到系统 — 前端

Vue 3 + TypeScript + Vite 前端工程，包含四个视图：

| 路由 | 视图 | 说明 |
|------|------|------|
| `/` | 员工签到端 | 工号+姓名登录、定位/动态码签到、头像上传、祝福语 |
| `/staff` | 工作人员端 | 核验码发放、手动补签、异常核查 |
| `/screen` | 现场大屏 | 签到墙/头像墙/部门排行/入场曲线/抽奖五模式，SSE 实时推送 |
| `/admin` | 管理后台 | 名单导入导出、签到记录、审核、抽奖、活动配置、审计 |

## 技术栈

Vue 3 · TypeScript · Vite · Pinia · Axios · Vant 4 · Element Plus · ECharts · Canvas · qrcode

## 本地运行

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # 构建产物在 dist/
```

后端接口默认指向 `http://localhost:8080`（见 `vite.config.ts` 代理配置），需另行启动后端服务。

## 后端仓库

https://github.com/chaosssock/annual-checkin-backend

## 注意事项

- 鉴权头为裸 token：`Authorization: <token>`（不加 `Bearer ` 前缀）
- 生产部署前需替换模拟经纬度 `31.230416,121.473701` 为现场实测值
- 前端不含任何密钥；公众号 JS-SDK 配置由后端提供签名

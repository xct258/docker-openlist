# OpenList 自定义壁纸加载版

基于 OpenList `v4.2.10`（Go 后端）与 OpenList-Frontend `v4.2.10`（SolidJS 前端）源码编译，镜像版本号 `v4.2.10-wallpaper`。

## 修改内容

### 1. 访问前等待壁纸加载

- 访问 OpenList 时先显示全屏壁纸加载页，通过 `fetch` 下载壁纸并用 `Image.decode()` 解码完成后，才挂载 OpenList 应用；加载完成前不会提前放行。
- 加载失败每 2 秒自动重试（单次请求 60 秒超时），重试期间保持加载页。
- 加载成功后复用同一个图片 Blob 作为全局页面背景，避免二次请求随机到另一张图片。
- 默认壁纸地址：`https://random-image.xct258.top/`。
- 读取壁纸服务响应头：
  - `X-Image-Id`：写入 `localStorage`，下次请求附加 `?exclude=` 避免连续返回同一张图；
  - `X-Theme-Color` / `X-Text-Color`：写入 CSS 变量（`--ol-wallpaper-theme-color` / `--ol-wallpaper-text-color`）供加载页使用。
- 支持构建时通过 `VITE_WALLPAPER_URL` 或 Docker build-arg `WALLPAPER_URL` 覆盖壁纸地址。
- 涉及文件：`src/app/WallpaperSplash.tsx`、`src/app/WallpaperSplash.css`、`src/app/index.tsx`。

### 2. 页面样式适配壁纸

- 顶栏 `.header`、面包屑 `.nav` 使用半透明毛玻璃背景。
- 文件列表卡片 `.obj-box`、README 卡片 `.readme-card` 使用半透明毛玻璃背景。
- 页脚改为随明暗模式变化的高对比毛玻璃胶囊：
  - 浅色模式：浅色胶囊 + 深色文字；
  - 深色模式：深色胶囊 + 浅色文字；
  - 不再使用可能与背景撞色的壁纸文字色。
- 密码输入页（`NeedPassword`）与首屏加载阶段隐藏右下角悬浮工具栏按钮，正常文件夹页面保持原样。
- 登录页和初始化页隐藏原有的 `.login-bg` 装饰层（包括 `CornerTop` / `CornerBottom` 蓝色渐变色块），只保留壁纸背景。
- 涉及文件：`src/pages/home/Readme.tsx`、`src/pages/home/toolbar/Toolbar.tsx`、`src/pages/login/LoginBg.tsx`、`src/app/WallpaperSplash.css`。

### 3. 多语言支持修复

- 上游源码仓库默认只包含英文，其他语言放在官方 Release 的 `i18n.tar.gz` 中。
- 构建时自动下载对应版本的 `i18n.tar.gz` 解压到 `src/lang`，执行 `scripts/i18n.mjs` 后再构建，完整保留 `zh-CN` 等语言。
- 修正默认语言匹配逻辑，支持 `zh-CN`、`zh-Hans-CN` 等区域变体按语言前缀回退。
- 增加一次迁移：若浏览器语言不是英文，但 `localStorage.lang` 被旧版单语言构建错误写成 `"en"`，首次进入新构建时自动清除并恢复浏览器语言；之后用户手动选择英文不会再被覆盖（迁移标记 `openlist_i18n_fallback_v1`）。
- 涉及文件：`src/app/i18n.ts`、`src/components/SwitchLanguage.tsx`。

### 4. 构建与运行

- 多阶段 Dockerfile：`template/Dockerfile.wallpaper`
  - 前端：`node:24-bookworm` + `pnpm@11.28.11`，上游 `OpenList-Frontend` v4.2.10 源码 + `custom/wallpaper/` 覆盖文件；
  - 后端：`golang:1.27.4-bookworm`，上游 `OpenList` v4.2.10 源码，嵌入构建后的前端 `dist`，交叉编译目标架构；
  - 运行：`xct258/debian-cn:latest`，沿用原有启动脚本模板。
- GitHub Actions 工作流：`.github/workflows/build-wallpaper.yml`
  - 推送 `custom-wallpaper-v4.2.10` 分支自动构建并推送：`xct258/openlist:wallpaper-v4.2.10-r5`（`linux/amd64`）。
- 自定义镜像不包含 `startup/update.sh`，运行期不会自动下载官方 release 覆盖自定义二进制；部署 compose 同时配置：
  - `UPDATE_ON_START: 0`
  - `UPDATE_INTERVAL_DAYS: 0`
- NAS 部署配置已同步更新到仓库 `docker-compose.yml`。

## 自定义文件对应关系

| `custom/wallpaper/` 文件 | 覆盖的上游路径 |
| --- | --- |
| `WallpaperSplash.tsx` | `src/app/WallpaperSplash.tsx` |
| `WallpaperSplash.css` | `src/app/WallpaperSplash.css` |
| `index.tsx` | `src/app/index.tsx` |
| `i18n.ts` | `src/app/i18n.ts` |
| `SwitchLanguage.tsx` | `src/components/SwitchLanguage.tsx` |
| `Readme.tsx` | `src/pages/home/Readme.tsx` |
| `Toolbar.tsx` | `src/pages/home/toolbar/Toolbar.tsx` |
| `LoginBg.tsx` | `src/pages/login/LoginBg.tsx` |

## 重新构建

修改 `custom/wallpaper/` 或 `template/Dockerfile.wallpaper` 后推送到分支 `custom-wallpaper-v4.2.10`，GitHub Actions 会重新构建并推送镜像。需要在 `xct258/docker-openlist` 仓库配置 Secrets：`DOCKERACC`、`DOCKERPWD`。

NAS 更新示例：

```bash
docker pull docker.1ms.run/xct258/openlist:wallpaper-v4.2.10-r5
docker tag docker.1ms.run/xct258/openlist:wallpaper-v4.2.10-r5 xct258/openlist:wallpaper-v4.2.10-r5
cd /mnt/ssd-1/xct258/docker/openlist
docker compose up -d --pull never
```

## 回滚

将 `docker-compose.yml` 中镜像改回 `xct258/openlist:latest`，执行 `docker compose up -d --pull never` 即可（数据目录 `./data` 不变）。

# OpenList 自定义壁纸加载版

基于 OpenList v4.2.10 前后端源码编译，前端增加了访问前等待壁纸加载的逻辑。
- 构建时自动下载官方 `i18n.tar.gz` 并执行 `scripts/i18n.mjs`，保留完整多语言支持。
- 修正语言默认值匹配，并对旧版构建误写入的 `localStorage.lang=en` 做一次迁移。

## 行为

- 访问 OpenList 时先全屏加载壁纸（默认 `https://random-image.xct258.top/`），壁纸完整下载并解码完成之前不会挂载 OpenList 应用。
- 加载失败会自动重试，不会提前放行。
- 壁纸加载完成后通过 `fetch` 得到图片 Blob 并复用为全局页面背景，避免重复请求导致前后两张图片不一致。
- 读取壁纸服务响应头 `X-Theme-Color` / `X-Text-Color` / `X-Image-Id`：
  - `X-Image-Id` 记录到 `localStorage`，下次请求通过 `?exclude=` 避免连续返回同一张；
  - 主题色 / 文字色写入 CSS 变量供加载页与页脚使用。
- 顶栏、面包屑、文件卡片、README 卡片使用半透明毛玻璃，登录页装饰底色透出壁纸。
- 密码输入页（NeedPassword）隐藏右下角悬浮工具栏按钮。
- 隐藏登录/初始化页原有的蓝色装饰层（CornerTop/CornerBottom），只保留壁纸背景。

## 壁纸地址

默认：`https://random-image.xct258.top/`

构建时可通过 `VITE_WALLPAPER_URL` 或 Docker build-arg `WALLPAPER_URL` 覆盖。

## 镜像构建

分支 `custom-wallpaper-v4.2.10` 推送后自动触发 GitHub Actions
`Build Custom Wallpaper Image`，产物：

```text
xct258/openlist:wallpaper-v4.2.10-r5
```

## NAS 部署注意

自定义镜像不包含 `startup/update.sh`，不会自动下载官方 release 覆盖二进制。部署时仍建议在 compose 中设置：

```yaml
environment:
  UPDATE_ON_START: 0
  UPDATE_INTERVAL_DAYS: 0
```

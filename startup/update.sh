#!/bin/bash
# ============================================================
# 自动更新 OpenList（启动时检查 + 运行期按天检查）
#   由 template/start.sh 在 prepare 之后调用；UPDATE_INTERVAL_DAYS > 0 时
#   运行期也会在 UPDATE_CHECK_AT（默认 04:00）检查。
#   退出码：
#     0   = 已是最新（没有变化）
#     10  = 装了新版本（模板会立即重启服务）
#     其它 = 失败（默认只告警，旧版本继续跑）
#   先下载到临时目录，再用 mv 原子替换，不影响正在运行的进程。
# ============================================================
set -euo pipefail

# 日志模块（构建时下载到 /opt/startup/log.sh）
. "$(dirname "${BASH_SOURCE[0]}")/log.sh"

BIN=/usr/local/bin/openlist

cur=$(openlist version 2>/dev/null | sed -n 's/^Version: *//p' | head -1 | sed 's/^v//' || true)
latest=$(curl -fsSL --max-time 10 https://api.github.com/repos/OpenListTeam/OpenList/releases/latest 2>/dev/null \
    | sed -n 's/.*"tag_name": *"v\{0,1\}\([^"]*\)".*/\1/p' | head -1 || true)

if [ -z "$latest" ]; then
    log -f warn "获取 OpenList 最新版本失败，跳过更新"
    exit 0
fi

if [ "$cur" = "$latest" ]; then
    log info "OpenList 已是最新（${cur}）"
    exit 0
fi

arch=$(uname -m)
case "$arch" in
    x86_64) arch=amd64 ;;
    aarch64 | arm64) arch=arm64 ;;
    *)
        log -f warn "不支持的架构: ${arch}"
        exit 1
        ;;
esac

log -f success "更新 OpenList：${cur:-未安装} -> ${latest}"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

curl -fsSL --max-time 300 --retry 3 --retry-delay 5 \
    -o "${tmp}/openlist.tar.gz" \
    "https://github.com/OpenListTeam/OpenList/releases/download/v${latest}/openlist-linux-${arch}.tar.gz"

tar -xzf "${tmp}/openlist.tar.gz" -C "$tmp"
chmod +x "${tmp}/openlist"
mv "${tmp}/openlist" "$BIN"

exit 10

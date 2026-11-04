#!/bin/bash
# ============================================================
# 自定义安装脚本（构建时执行一次）
#   安装 OpenList 到 /usr/local/bin/openlist
#   按 TARGETARCH 选择 linux-amd64 / linux-arm64
# ============================================================
set -euo pipefail

target_arch="${TARGETARCH:-}"
if [ -z "$target_arch" ]; then
    case "$(uname -m)" in
        x86_64) target_arch=amd64 ;;
        aarch64 | arm64) target_arch=arm64 ;;
        *) target_arch="$(uname -m)" ;;
    esac
fi
echo "[custom] 目标架构: ${target_arch}"

case "$target_arch" in
    amd64 | arm64) ;;
    *)
        echo "[custom] 不支持的架构: ${target_arch}" >&2
        exit 1
        ;;
esac

url="https://github.com/OpenListTeam/OpenList/releases/latest/download/openlist-linux-${target_arch}.tar.gz"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

echo "[custom] 下载 OpenList..."
curl -fsSL --retry 3 --retry-delay 5 -o "${tmp}/openlist.tar.gz" "$url"
tar -xzf "${tmp}/openlist.tar.gz" -C "$tmp"
install -m 755 "${tmp}/openlist" /usr/local/bin/openlist

echo "[custom] OpenList 版本: $(openlist version | sed -n 's/^Version: *//p' | head -1)"
echo "[custom] 自定义安装完成"

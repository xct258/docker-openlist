#!/bin/bash
# ============================================================
# 启动前的准备：每次启动容器都执行（docker restart 也会执行）
#   1. 准备 OpenList 数据目录
#   2. 初始化 config.json，并关闭 OpenList 自带的文件日志
#      （服务输出统一由 main.sh 重定向到 SERVICE_LOG）
# ============================================================
set -euo pipefail

# 日志模块（构建时下载到 /opt/startup/log.sh）
. "$(dirname "${BASH_SOURCE[0]}")/log.sh"

DATA_DIR=${OPENLIST_DATA:-/data/openlist}
mkdir -p "$DATA_DIR"

# admin 是只读命令，只用来让 OpenList 生成默认 config.json，不会启动服务
openlist admin --data "$DATA_DIR" >/dev/null 2>&1 || true

CONF="$DATA_DIR/config.json"
if [ -f "$CONF" ] && command -v jq >/dev/null 2>&1; then
    tmp=$(mktemp)
    if jq '.log.enable = false' "$CONF" > "$tmp" 2>/dev/null; then
        mv "$tmp" "$CONF"
    else
        rm -f "$tmp"
        log -f warn "修改 ${CONF} 的日志配置失败"
    fi
fi

log info "数据目录: ${DATA_DIR}"

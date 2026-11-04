#!/bin/bash
# ============================================================
# 启动前的准备：每次启动容器都执行（docker restart 也会执行）
#   这里只负责准备 OpenList 的数据目录，可重复执行。
# ============================================================
set -euo pipefail

# 日志模块（构建时下载到 /opt/startup/log.sh）
. "$(dirname "${BASH_SOURCE[0]}")/log.sh"

DATA_DIR=${OPENLIST_DATA:-/data/openlist}
mkdir -p "$DATA_DIR"

log info "数据目录: ${DATA_DIR}"

#!/bin/bash
# ============================================================
# 服务管理脚本：启动 OpenList
#   更新装好后收到 USR1：停掉旧进程，重新启动（容器不退出）
#   docker stop 收到 TERM：停掉服务后退出
#   服务自己退出时容器结束，由 restart 策略拉起
# ============================================================
set -euo pipefail

# 日志模块（构建时下载到 /opt/startup/log.sh）
. "$(dirname "${BASH_SOURCE[0]}")/log.sh"

# 数据目录：配置、数据库、索引都在这里（compose 把 ./data 挂到 /data）
DATA_DIR=${OPENLIST_DATA:-/data/openlist}

# 服务日志：OpenList 的 stdout/stderr 全部写这里，不进 docker logs
#   每天 00:00 归档为 openlist.log-YYYY-MM-DD，只保留最新 15 天
SERVICE_LOG=${SERVICE_LOG:-/data/logs/openlist/openlist.log}
SERVICE_LOG_KEEP_DAYS=${SERVICE_LOG_KEEP_DAYS:-15}
mkdir -p "$(dirname "$SERVICE_LOG")"

rotate_service_log() {
    local archive
    [ -s "$SERVICE_LOG" ] || return 0

    # 00:00 执行，归档的是昨天那一份
    archive="${SERVICE_LOG}-$(date -d yesterday '+%Y-%m-%d')"
    cp "$SERVICE_LOG" "$archive" && : > "$SERVICE_LOG"

    # 只保留最新 N 天
    ls -1t -- "${SERVICE_LOG}"-* 2>/dev/null \
        | tail -n +"$(( SERVICE_LOG_KEEP_DAYS + 1 ))" \
        | xargs -r rm -f --
}

sleep_until_midnight() {
    local now target
    now=$(date +%s)
    target=$(date -d "tomorrow 00:00" +%s 2>/dev/null || echo 0)
    if [ "$target" -gt "$now" ]; then
        sleep "$(( target - now ))"
    else
        sleep 86400
    fi
}

log_rotate_loop() {
    while :; do
        sleep_until_midnight
        rotate_service_log
    done
}

# ------------------------------------------------------------
# 启动后打印一次服务信息到 docker logs（地址 / 端口 / 密码）
#   其余时间 docker logs 只输出：更新重启、异常退出
# ------------------------------------------------------------
print_start_info() {
    local port
    port=$(jq -r '.scheme.http_port // 5244' "$DATA_DIR/config.json" 2>/dev/null || echo 5244)

    log -f success "OpenList 已启动（PID ${svc_pid}）"
    log -f info "访问端口: ${port}"
    if [ -n "${OPENLIST_ADMIN_PASSWORD:-}" ]; then
        log -f info "管理员密码: ${OPENLIST_ADMIN_PASSWORD}"
    else
        log -f info "管理员密码: 首次访问 Web 界面设置"
    fi
}

svc_pid=""

# ------------------------------------------------------------
# 自定义区：OpenList 的启动 / 停止
# ------------------------------------------------------------
start_service() {
    openlist server --data "$DATA_DIR" >> "$SERVICE_LOG" 2>&1 &
    svc_pid=$!
}

stop_service() {
    [ -z "$svc_pid" ] || kill -TERM "$svc_pid" 2>/dev/null || true
    [ -z "$svc_pid" ] || wait "$svc_pid" 2>/dev/null || true
}
# ------------------------------------------------------------

log_rotate_loop &
restart_requested=0
first_start=1
trap 'restart_requested=1; stop_service' USR1
trap 'stop_service; exit 143' TERM INT

while :; do
    restart_requested=0
    start_service
    if [ -z "$svc_pid" ]; then
        log -f error "start_service 没有设置 svc_pid"
        exit 1
    fi

    if [ "$first_start" -eq 1 ]; then
        print_start_info
        first_start=0
    else
        log info "OpenList 已重启（PID ${svc_pid}）"
    fi

    code=0
    wait "$svc_pid" 2>/dev/null || code=$?

    if [ "$restart_requested" -eq 1 ]; then
        log -f success "重启 OpenList（应用更新）"
        continue
    fi

    if [ "$code" -ne 0 ]; then
        log -f error "OpenList 异常退出（exit ${code}），容器结束"
    else
        log info "OpenList 已退出（exit 0），容器结束"
    fi
    exit "$code"
done

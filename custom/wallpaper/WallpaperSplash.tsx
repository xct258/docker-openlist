import { createSignal, onCleanup, Show } from "solid-js"
import { Portal } from "solid-js/web"
import "./WallpaperSplash.css"

const WALLPAPER_URL =
  (import.meta.env.VITE_WALLPAPER_URL as string | undefined)?.trim() ||
  "https://random-image.xct258.top/"

const LAST_IMAGE_ID_KEY = "openlist_wallpaper_last_id"
const FETCH_TIMEOUT = 60_000
const RETRY_DELAY = 2_000
const HOLD_AFTER_LOAD = 350
const FADE_DURATION = 450

const isZh = () => (navigator.language || "").toLowerCase().startsWith("zh")

function buildWallpaperUrl() {
  const url = new URL(WALLPAPER_URL, window.location.href)
  url.searchParams.set(
    "_openlist_wallpaper",
    `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
  )
  try {
    const lastId = localStorage.getItem(LAST_IMAGE_ID_KEY)
    if (lastId && !url.searchParams.has("exclude")) {
      url.searchParams.set("exclude", lastId)
    }
  } catch {
    // localStorage 不可用时忽略即可
  }
  return url.toString()
}

function decodeImage(src: string) {
  return new Promise<void>((resolve, reject) => {
    const img = new Image()
    img.decoding = "async"
    img.onload = () => {
      if (typeof img.decode === "function") {
        img.decode().then(
          () => resolve(),
          () => reject(new Error("wallpaper decode failed")),
        )
      } else {
        resolve()
      }
    }
    img.onerror = () => reject(new Error("wallpaper image error"))
    img.src = src
  })
}

type WallpaperResult = {
  objectUrl: string
  imageId: string
  themeColor: string
  textColor: string
}

async function fetchWallpaper(signal: AbortSignal): Promise<WallpaperResult> {
  const resp = await fetch(buildWallpaperUrl(), {
    method: "GET",
    mode: "cors",
    cache: "no-store",
    credentials: "omit",
    signal,
    headers: {
      Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
    },
  })
  if (!resp.ok) {
    throw new Error(`wallpaper HTTP ${resp.status}`)
  }
  const contentType = (resp.headers.get("content-type") || "").toLowerCase()
  if (!contentType.startsWith("image/")) {
    throw new Error(`wallpaper unexpected content-type: ${contentType}`)
  }
  const blob = await resp.blob()
  if (!blob.size) {
    throw new Error("wallpaper empty response")
  }
  const objectUrl = URL.createObjectURL(blob)
  try {
    await decodeImage(objectUrl)
  } catch (err) {
    URL.revokeObjectURL(objectUrl)
    throw err
  }
  return {
    objectUrl,
    imageId: resp.headers.get("x-image-id") || "",
    themeColor:
      resp.headers.get("x-theme-color-hex") ||
      resp.headers.get("x-theme-color") ||
      "",
    textColor:
      resp.headers.get("x-text-color-hex") ||
      resp.headers.get("x-text-color") ||
      "",
  }
}

export const WallpaperSplash = (props: { onReady: () => void }) => {
  const [visible, setVisible] = createSignal(true)
  const [loaded, setLoaded] = createSignal(false)
  const [leaving, setLeaving] = createSignal(false)
  const [failed, setFailed] = createSignal(false)

  let disposed = false
  let activeController: AbortController | undefined
  let activeObjectUrl: string | undefined
  let timeoutTimer: ReturnType<typeof setTimeout> | undefined
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  let holdTimer: ReturnType<typeof setTimeout> | undefined
  let removeTimer: ReturnType<typeof setTimeout> | undefined

  const clearTimer = (timer: ReturnType<typeof setTimeout> | undefined) => {
    if (timer) clearTimeout(timer)
  }

  const applyWallpaper = (result: WallpaperResult) => {
    const root = document.documentElement
    if (activeObjectUrl && activeObjectUrl !== result.objectUrl) {
      URL.revokeObjectURL(activeObjectUrl)
    }
    activeObjectUrl = result.objectUrl
    root.style.setProperty("--ol-wallpaper-image", `url("${result.objectUrl}")`)
    if (result.themeColor) {
      root.style.setProperty("--ol-wallpaper-theme-color", result.themeColor)
    }
    if (result.textColor) {
      root.style.setProperty("--ol-wallpaper-text-color", result.textColor)
    }
    root.classList.add("ol-wallpaper-active")
    try {
      if (result.imageId) {
        localStorage.setItem(LAST_IMAGE_ID_KEY, result.imageId)
      }
    } catch {
      // 忽略存储失败
    }
  }

  const load = async () => {
    const controller = new AbortController()
    activeController = controller
    try {
      timeoutTimer = setTimeout(() => controller.abort(), FETCH_TIMEOUT)
      const result = await fetchWallpaper(controller.signal)
      clearTimer(timeoutTimer)
      timeoutTimer = undefined
      if (disposed) {
        URL.revokeObjectURL(result.objectUrl)
        return
      }
      applyWallpaper(result)
      setFailed(false)
      setLoaded(true)
      props.onReady()
      holdTimer = setTimeout(() => {
        if (disposed) return
        setLeaving(true)
        removeTimer = setTimeout(() => {
          if (!disposed) setVisible(false)
        }, FADE_DURATION)
      }, HOLD_AFTER_LOAD)
    } catch (err) {
      clearTimer(timeoutTimer)
      timeoutTimer = undefined
      if (disposed) return
      console.warn("[wallpaper] 壁纸加载失败，将自动重试:", err)
      setLoaded(false)
      setFailed(true)
      retryTimer = setTimeout(() => {
        retryTimer = undefined
        if (!disposed) void load()
      }, RETRY_DELAY)
    }
  }

  void load()

  onCleanup(() => {
    disposed = true
    activeController?.abort()
    clearTimer(timeoutTimer)
    clearTimer(retryTimer)
    clearTimer(holdTimer)
    clearTimer(removeTimer)
    const root = document.documentElement
    root.classList.remove("ol-wallpaper-active")
    root.style.removeProperty("--ol-wallpaper-image")
    root.style.removeProperty("--ol-wallpaper-theme-color")
    root.style.removeProperty("--ol-wallpaper-text-color")
    if (activeObjectUrl) {
      URL.revokeObjectURL(activeObjectUrl)
      activeObjectUrl = undefined
    }
  })

  return (
    <Portal>
      <Show when={visible()}>
        <div
          class="ol-wallpaper-splash"
          classList={{ loaded: loaded(), leaving: leaving() }}
          role="status"
          aria-live="polite"
          aria-label={
            failed()
              ? isZh()
                ? "壁纸加载失败，正在重试"
                : "Wallpaper failed to load, retrying"
              : isZh()
                ? "正在加载壁纸"
                : "Loading wallpaper"
          }
        >
          <Show when={!loaded()}>
            <div class="ol-wallpaper-overlay">
              <div class="ol-wallpaper-spinner" aria-hidden="true" />
              <div class="ol-wallpaper-text">
                {failed()
                  ? isZh()
                    ? "壁纸加载失败，正在重试…"
                    : "Wallpaper failed to load, retrying…"
                  : isZh()
                    ? "正在加载壁纸…"
                    : "Loading wallpaper…"}
              </div>
            </div>
          </Show>
        </div>
      </Show>
    </Portal>
  )
}

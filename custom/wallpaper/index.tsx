import { HopeProvider, NotificationsProvider } from "@hope-ui/solid"
import { createSignal, ErrorBoundary, Show, Suspense } from "solid-js"
import { Error, FullScreenLoading } from "~/components"
import App from "./App"
import { globalStyles, theme } from "./theme"
import { WallpaperSplash } from "./WallpaperSplash"

const Index = () => {
  globalStyles()
  const [wallpaperReady, setWallpaperReady] = createSignal(false)
  return (
    <>
      <Show when={wallpaperReady()}>
        <HopeProvider config={theme}>
          <ErrorBoundary
            fallback={(err) => {
              console.error("error", err)
              return <Error msg={`System error: ${err}`} h="100vh" />
            }}
          >
            <NotificationsProvider duration={3000}>
              <Suspense fallback={<FullScreenLoading />}>
                <App />
              </Suspense>
            </NotificationsProvider>
          </ErrorBoundary>
        </HopeProvider>
      </Show>
      <WallpaperSplash onReady={() => setWallpaperReady(true)} />
    </>
  )
}

export { Index }

import { Show } from "solid-js"
import { Portal } from "solid-js/web"
import { objStore, State } from "~/store"
import { Center } from "./Center"
import { Right } from "./Right"
import { Copy, Move } from "./CopyMove"
import { Delete } from "./Delete"
import { Rename } from "./Rename"
import { NewFile } from "./NewFile"
import { Mkdir } from "./Mkdir"
import { RecursiveMove } from "./RecursiveMove"
import { RemoveEmptyDirectory } from "./RemoveEmptyDirectory"
import { BatchRename } from "./BatchRename"
import {
  OfflineDownloadEnhanced,
  TransferSeedGenerator,
} from "./OfflineDownloadEnhanced"
import { PackageDownloadModal } from "./Download"
import { lazy } from "solid-js"
import { ModalWrapper } from "./ModalWrapper"
import { LocalSettings } from "./LocalSettings"
import { BackTop } from "./BackTop"
import { Decompress } from "./Decompress"
import { Share } from "./Share"

const Upload = lazy(() => import("../uploads/Upload"))

export const Modal = () => {
  return (
    <>
      <Copy />
      <Move />
      <Rename />
      <Delete />
      <Decompress />
      <NewFile />
      <Mkdir />
      <Share />
      <RecursiveMove />
      <RemoveEmptyDirectory />
      <BatchRename />
      <OfflineDownloadEnhanced />
      <TransferSeedGenerator />
      <PackageDownloadModal />
      <ModalWrapper name="upload" title="home.toolbar.upload">
        <Upload />
      </ModalWrapper>
      <LocalSettings />
    </>
  )
}

export const Toolbar = () => {
  // 密码输入页（NeedPassword）以及首屏加载阶段不显示右下角悬浮工具栏
  const showRight = () =>
    ![State.Initial, State.FetchingObj, State.NeedPassword].includes(
      objStore.state,
    )

  return (
    <Portal>
      <Show when={showRight()}>
        <Right />
      </Show>
      <Center />
      <Modal />
      <BackTop />
    </Portal>
  )
}

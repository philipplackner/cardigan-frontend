import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import '@/index.css'
import '@/app/i18n'
import { ToastProvider } from '@/core/ui'
import { LayoutPreview } from './LayoutPreview'
import { PreviewApp } from './PreviewApp'
import { BoardListPlayground } from './sections/BoardListSection'
import { BoardViewPlayground } from './BoardViewPlayground'
import { CardDetailPlayground } from './CardDetailPlayground'
import { LabelsPlayground } from './LabelsPlayground'
import { TransferPlayground } from './TransferPlayground'

const params = new URLSearchParams(location.search)
const page = params.has('layout') ? (
  <LayoutPreview />
) : params.has('boardList') ? (
  <BoardListPlayground />
) : params.has('boardView') ? (
  <BoardViewPlayground />
) : params.has('cardDetail') ? (
  <CardDetailPlayground />
) : params.has('labels') ? (
  <LabelsPlayground />
) : params.has('transfer') ? (
  <TransferPlayground />
) : (
  <PreviewApp />
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider closeLabel="Close">{page}</ToastProvider>
  </StrictMode>,
)

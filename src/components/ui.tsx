// Shared building blocks: dialog, menu, switch and the confirmation window.

import { AlertDialog } from '@base-ui/react/alert-dialog'
import { ContextMenu } from '@base-ui/react/context-menu'
import { Dialog as Base } from '@base-ui/react/dialog'
import { Menu as BaseMenu } from '@base-ui/react/menu'
import { X, type LucideIcon } from 'lucide-react'
import { useEffect, useState, type ReactElement, type ReactNode } from 'react'
import type { Kind } from '@shared/models'
import { colours, cx } from '../lib/util'

export function Dialog({ open, onClose, title, className, children, hideTitle, kind }: { open: boolean; onClose: () => void; title: string; className?: string; children: ReactNode; hideTitle?: boolean; kind?: Kind }) {
  return (
    <Base.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Base.Portal>
        <Base.Backdrop className="scrim" />
        <Base.Popup className={cx('dialog', className)} style={kind && colours(kind)}>
          <div className={cx('dialog-head', hideTitle && 'floating')}>
            <Base.Title className={hideTitle ? 'sr-only' : 'dialog-title'}>{title}</Base.Title>
            <Base.Close className="icon-btn" aria-label="Close">
              <X />
            </Base.Close>
          </div>
          {children}
        </Base.Popup>
      </Base.Portal>
    </Base.Root>
  )
}

export interface MenuEntry {
  label: string
  icon: LucideIcon
  run: () => void
  danger?: boolean
}

const entries = (items: MenuEntry[], Item: typeof BaseMenu.Item) =>
  items.map(({ label, icon: Icon, run, danger }) => (
    <Item key={label} className={cx('menu-item', danger && 'danger')} onClick={run}>
      <Icon /> {label}
    </Item>
  ))

/** Opens with a click on the trigger. */
export function Menu({ trigger, items }: { trigger: ReactElement; items: MenuEntry[] }) {
  return (
    <BaseMenu.Root>
      <BaseMenu.Trigger render={trigger} />
      <BaseMenu.Portal>
        <BaseMenu.Positioner sideOffset={6} align="end" className="menu-layer">
          <BaseMenu.Popup className="menu">{entries(items, BaseMenu.Item)}</BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  )
}

/** Opens with a right click (or a long press) on its content. */
export function RightClick({ items, children }: { items: MenuEntry[]; children: ReactElement }) {
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger render={children} />
      <ContextMenu.Portal>
        <ContextMenu.Positioner className="menu-layer">
          <ContextMenu.Popup className="menu">{entries(items, ContextMenu.Item)}</ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}

interface Question {
  title: string
  text: string
  action: string
}

let ask: ((q: Question) => Promise<boolean>) | null = null
export const confirm = (q: Question) => ask?.(q) ?? Promise.resolve(false)

export function ConfirmHost() {
  const [open, setOpen] = useState<(Question & { answer: (ok: boolean) => void }) | null>(null)
  useEffect(() => {
    ask = (q) => new Promise((answer) => setOpen({ ...q, answer }))
    return () => {
      ask = null
    }
  }, [])
  const close = (ok: boolean) => {
    open?.answer(ok)
    setOpen(null)
  }
  return (
    <AlertDialog.Root open={!!open} onOpenChange={(o) => !o && close(false)}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="scrim top" />
        <AlertDialog.Popup className="dialog small top">
          <AlertDialog.Title className="dialog-title">{open?.title}</AlertDialog.Title>
          <AlertDialog.Description className="muted">{open?.text}</AlertDialog.Description>
          <div className="row end">
            <button type="button" className="btn" onClick={() => close(false)}>
              Cancel
            </button>
            <button type="button" className="btn danger" onClick={() => close(true)}>
              {open?.action}
            </button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}

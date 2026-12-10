import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface ModalProps {
  open: boolean
  onClose: () => void
  title?: ReactNode
  children: ReactNode
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * A minimal, dependency-free popup dialog. Used for anywhere the app used
 * to reveal a record's detail by appending a card further down the same
 * page (the admin had to scroll to it) — clicking "View" now opens this
 * instead, with the exact same detail content as its body. Closes on
 * Escape, on clicking the dimmed backdrop, or via the corner button; the
 * caller owns `open` (typically "is a record currently selected") and is
 * responsible for clearing that selection in `onClose`, the same way it
 * used to clear it to hide the inline card.
 *
 * Keyboard and screen-reader behaviour: focus moves into the dialog when it
 * opens, Tab and Shift+Tab stay inside it, and focus returns to whatever
 * opened it when it closes. The dialog is named by its heading.
 */
export function Modal({ open, onClose, title, children }: ModalProps) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  // Keep the latest onClose without re-running the focus effect (callers often pass an inline function).
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const dialog = dialogRef.current

    // Start on the first control in the body (the close button is first in the DOM, so prefer the content), else the dialog itself.
    const focusables = () => (dialog ? Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.getClientRects().length > 0) : [])
    const inBody = dialog?.querySelector<HTMLElement>('.modal-body')?.querySelector<HTMLElement>(FOCUSABLE)
    ;(inBody ?? focusables()[0] ?? dialog)?.focus()

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onCloseRef.current()
        return
      }
      if (e.key !== 'Tab' || !dialog) return
      const items = focusables()
      if (items.length === 0) {
        e.preventDefault()
        dialog.focus()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (e.shiftKey && (active === first || active === dialog)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && active === last) {
        e.preventDefault()
        first.focus()
      } else if (!dialog.contains(active)) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      // Give focus back to the control that opened the dialog, if it is still on the page.
      if (opener && opener.isConnected) opener.focus()
    }
  }, [open])

  if (!open) return null

  // Rendered into document.body so no ancestor (a card with a transform,
  // filter, backdrop-filter or overflow clipping) can trap or hide the
  // fixed-position overlay.
  return createPortal(
    <div className="modal-overlay" onMouseDown={onClose}>
      <div
        ref={dialogRef}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            &times;
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

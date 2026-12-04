import { useEffect, useId, useRef, useState } from 'react'
import { resourceLinks } from '../../content/landing.js'
import styles from './Header.module.css'

const external = { target: '_blank', rel: 'noopener noreferrer' }

/**
 * The header's Resources dropdown. A button that shows or hides a list of
 * links; Escape or a click elsewhere closes it.
 */
export default function ResourcesMenu() {
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const container = useRef(null)
  const button = useRef(null)

  useEffect(() => {
    if (!open) return
    const closeIfOutside = event => {
      if (!container.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeIfOutside)
    return () => document.removeEventListener('pointerdown', closeIfOutside)
  }, [open])

  function onKeyDown(event) {
    if (event.key === 'Escape' && open) {
      setOpen(false)
      button.current?.focus()
    }
  }

  return (
    <div className={styles.resources} ref={container} onKeyDown={onKeyDown}>
      <button
        ref={button}
        type="button"
        className={`${styles.link} ${styles.resourcesButton}`}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen(value => !value)}
      >
        Resources
        <span className={styles.caret} aria-hidden="true" />
      </button>
      {open && (
        <ul id={menuId} className={styles.menu} aria-label="Resources">
          {resourceLinks.map(link => (
            <li key={link.label}>
              <a
                href={link.href}
                className={styles.menuLink}
                onClick={() => setOpen(false)}
                {...(link.external ? external : {})}
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

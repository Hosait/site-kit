'use client'

import { useEffect } from 'react'

/** Names the browser tab while a custom admin view is open: its metadata is fixed, so it cannot hold the document's name. */
export function TabTitle({ title }: { title: string }) {
  useEffect(() => {
    // Next streams the route's own title in after the view has rendered: put ours back whenever it changes.
    const apply = () => {
      if (document.title !== title) document.title = title
    }
    apply()
    const observer = new MutationObserver(apply)
    observer.observe(document.head, { childList: true, subtree: true, characterData: true })
    return () => observer.disconnect()
  }, [title])
  return null
}

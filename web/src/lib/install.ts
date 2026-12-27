// Browsers that can install the site send this. TypeScript has no type for it.
interface InstallEvent extends Event {
  prompt(): Promise<unknown>
}

// Other browsers on iPhone add their own name to this text.
const IPHONE_SAFARI = /iPhone.* Version\/[\d.]+ Mobile\/\w+ Safari\/[\d.]+$/

export function offerInstall(win: Window, button: HTMLElement, hint: HTMLElement) {
  // Older iPhones only set navigator.standalone.
  const installed =
    win.matchMedia('(display-mode: standalone)').matches ||
    (win.navigator as { standalone?: boolean }).standalone
  if (installed) return

  if (IPHONE_SAFARI.test(win.navigator.userAgent)) {
    hint.hidden = false
    return
  }

  let install: InstallEvent | undefined
  win.addEventListener('beforeinstallprompt', (event) => {
    install = event as InstallEvent
    button.hidden = false
  })
  // One event opens one prompt. The browser sends another if the driver says no.
  button.addEventListener('click', () => {
    button.hidden = true
    install?.prompt()
  })
  win.addEventListener('appinstalled', () => {
    button.hidden = true
  })
}

// One player for all the buttons, so a new clip stops the one before it.
export function playClips(buttons: Iterable<HTMLButtonElement>, audio = new Audio()) {
  let last: HTMLButtonElement | undefined

  for (const button of buttons) {
    button.addEventListener('click', () => {
      last = button
      audio.src = button.dataset.audio!
      // A refused play() needs no message: the text and the button are still there.
      audio.play().catch(() => {})
    })
  }
  audio.addEventListener('error', () => {
    // Offline, every clip fails, but they are not missing.
    if (last && navigator.onLine) last.hidden = true
  })
}

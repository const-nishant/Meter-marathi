import { useEffect, useState } from 'react'
import { createTraffic, readTraffic, saveTraffic, withTraffic } from '../lib/traffic'
import type { Player } from './Drill'
import { t } from '../lib/i18n'
import './Traffic.css'

export function useTraffic(player: Player) {
  const [startNoise] = useState(createTraffic)
  const [on, setOn] = useState(false)
  const [supported, setSupported] = useState(true)

  // The page is built with the noise off, so the saved choice is read after it loads.
  useEffect(() => {
    setSupported(typeof AudioContext !== 'undefined')
    setOn(readTraffic())
  }, [])

  useEffect(() => {
    if (!on) return
    const stopWhenHidden = () => {
      if (document.hidden) player.stop()
    }
    document.addEventListener('visibilitychange', stopWhenHidden)
    addEventListener('pagehide', player.stop)
    return () => {
      document.removeEventListener('visibilitychange', stopWhenHidden)
      removeEventListener('pagehide', player.stop)
      // The switch went off.
      player.stop()
    }
  }, [on])

  const noisy: Player = {
    ...player,
    play: (line: HTMLAudioElement, speed) => player.play(withTraffic(line, startNoise), speed),
  }

  return {
    supported,
    on,
    change(on: boolean) {
      setOn(on)
      saveTraffic(on)
    },
    // For the passenger only. The correction keeps the quiet player.
    player: on ? noisy : player,
  }
}

interface Props {
  on: boolean
  onChange: (on: boolean) => void
}

export function TrafficSwitch({ on, onChange }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      className="traffic"
      onClick={() => onChange(!on)}
    >
      {t('ट्रैफ़िक का शोर')}
      <span className="traffic-track" />
    </button>
  )
}

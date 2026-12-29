import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import { Loading } from './ui'

/** Camera QR reader. Safari has no BarcodeDetector, so frames are decoded with jsQR. Stops the camera on unmount. */
export function QrScanner({ onResult }: { onResult: (text: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState('')
  const [live, setLive] = useState(false)
  const done = useRef(onResult)
  done.current = onResult

  useEffect(() => {
    let stream: MediaStream | null = null
    let raf = 0
    let stopped = false
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    ;(async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
        if (stopped) return stream.getTracks().forEach((t) => t.stop())
        const v = video.current!
        v.srcObject = stream
        await v.play()
        setLive(true)
        const tick = () => {
          if (stopped) return
          if (v.videoWidth) {
            const scale = Math.min(1, 640 / v.videoWidth)
            canvas.width = v.videoWidth * scale
            canvas.height = v.videoHeight * scale
            ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
            const code = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })
            if (code?.data) return done.current(code.data)
          }
          raf = requestAnimationFrame(tick)
        }
        tick()
      } catch {
        setError('The camera could not start. Allow camera access for this app in iPhone Settings, then try again.')
      }
    })()
    return () => { stopped = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()) }
  }, [])

  return (
    <div className="stack gap12">
      {!live && !error && <Loading label="Starting the camera" now />}
      <div hidden={!live} style={{ aspectRatio: '1', overflow: 'hidden', borderRadius: 24, background: '#000' }}>
        <video ref={video} playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      </div>
      {error && <p role="alert" className="alert">{error}</p>}
    </div>
  )
}

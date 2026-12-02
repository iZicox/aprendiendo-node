interface QrCodeApi {
  callback: ((text: string) => void) | null
  decode: () => string
  decode_utf8?: (text: string) => string
}

declare global {
  interface Window {
    qrcode?: QrCodeApi
  }
}

let scanning = false
let video: HTMLVideoElement | null = null
let frame = 0
let retry = 0

function getCanvas() {
  const element = document.getElementById("qr-canvas")
  if (!(element instanceof HTMLCanvasElement)) {
    throw new Error("No está el lienzo del escáner.")
  }
  return element
}

function loadLibrary() {
  if (window.qrcode) return Promise.resolve()

  return new Promise<void>((resolve, reject) => {
    const script = document.createElement("script")
    script.src = "/vendor/qrCode.min.js"
    script.onload = () => resolve()
    script.onerror = () =>
      reject(new Error("No se pudo cargar el lector de QR."))
    document.head.appendChild(script)
  })
}

/**
 * El lector entrega cada byte como un carácter Latin-1.
 * Aquí se vuelven a leer como UTF-8.
 */
function decodeUtf8(text: string) {
  const bytes = new Uint8Array(text.length)

  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index)
    if (code > 255) return text
    bytes[index] = code
  }

  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes)
  } catch {
    return text
  }
}

function useUtf8(qrcode: QrCodeApi) {
  qrcode.decode_utf8 = decodeUtf8
}

export function stopQrScan() {
  scanning = false
  cancelAnimationFrame(frame)
  window.clearTimeout(retry)

  const current = video
  video = null

  const stream = current?.srcObject
  if (stream instanceof MediaStream) {
    stream.getTracks().forEach((track) => track.stop())
  }
  if (current) current.srcObject = null
  if (window.qrcode) window.qrcode.callback = null
}

/**
 * Misma lectura que el ejemplo de MimeSoft: cámara trasera, canvas
 * qr-canvas y qrcode.decode() hasta que el callback recibe el texto.
 */
export async function startQrScan(onResult: (text: string) => void) {
  await loadLibrary()

  const qrcode = window.qrcode
  if (!qrcode) throw new Error("El lector de QR no está disponible.")
  useUtf8(qrcode)
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Este navegador no puede usar la cámara.")
  }

  stopQrScan()

  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: "environment" },
  })

  const canvasElement = getCanvas()
  const context = canvasElement.getContext("2d")
  if (!context) throw new Error("No se pudo preparar el lienzo.")

  video = document.createElement("video")
  scanning = true
  video.setAttribute("playsinline", "true")
  video.srcObject = stream
  await video.play()

  const tick = () => {
    if (!scanning || !video) return

    if (video.videoWidth > 0) {
      canvasElement.width = video.videoWidth
      canvasElement.height = video.videoHeight
      context.drawImage(video, 0, 0, canvasElement.width, canvasElement.height)
    }

    frame = requestAnimationFrame(tick)
  }

  const scan = () => {
    if (!scanning) return

    try {
      qrcode.decode()
    } catch {
      retry = window.setTimeout(scan, 300)
    }
  }

  qrcode.callback = (respuesta) => {
    const text = String(respuesta ?? "").trim()
    if (!scanning || !text) return

    stopQrScan()
    onResult(text)
  }

  tick()
  scan()
}

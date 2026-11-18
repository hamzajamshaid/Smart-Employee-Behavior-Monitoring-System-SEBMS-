const LOCAL_PATTERN = /localhost|127\.0\.0\.1|192\.168\.|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\./

// Returns the public tunnel address, or '' when the configured value is local (never put a Wi-Fi address in a QR code)
export function getPublicBase() {
  const raw = import.meta.env.VITE_PUBLIC_URL || ''
  return LOCAL_PATTERN.test(raw) ? '' : raw.replace(/\/+$/, '')
}

export function feedbackLink(base, interactionId) {
  return base && interactionId ? `${base}/feedback/${interactionId}` : null
}

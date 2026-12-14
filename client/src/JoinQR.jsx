// 접속 주소 QR (실행 스크립트가 노트북 와이파이 주소를 알려 주면 자동 표시)
import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

export default function JoinQR({ url, path = '/team', size = 220, label = '팀 화면 접속' }) {
  const [src, setSrc] = useState(null)
  const full = url ? `${url}${path}` : null
  useEffect(() => {
    if (!full) return setSrc(null)
    QRCode.toDataURL(full, { width: size * 2, margin: 1, color: { dark: '#3d2f22', light: '#fbf4e2' } }).then(setSrc)
  }, [full, size])
  if (!full) return null
  return (
    <div className="join-qr">
      {src && <img src={src} width={size} height={size} alt={`${label} QR`} />}
      <div className="jq-label">{label}</div>
      <div className="jq-url">{full.replace(/^https?:\/\//, '')}</div>
    </div>
  )
}

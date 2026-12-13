import { ImageResponse } from 'next/og'

export const alt = 'TecnoInstalador: profesionales de oficios en Argentina'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

// Imagen que muestran LinkedIn, WhatsApp, X y Google al compartir el sitio
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '80px',
          background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #7c2d12 100%)',
          color: '#ffffff',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', fontSize: 72, fontWeight: 800, letterSpacing: -2 }}>
          <span>Tecno</span>
          <span style={{ color: '#f97316' }}>Instalador</span>
        </div>
        <div style={{ display: 'flex', fontSize: 40, marginTop: 24, color: '#e2e8f0', maxWidth: 900 }}>
          Electricistas, plomeros, gasistas y técnicos de tu ciudad
        </div>
        <div style={{ display: 'flex', fontSize: 30, marginTop: 40, color: '#94a3b8' }}>
          Reseñas reales · Contacto directo por WhatsApp
        </div>
      </div>
    ),
    size,
  )
}

import { Bloom, BrightnessContrast, EffectComposer, HueSaturation, N8AO, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'

// Efectos de imagen: sombra suave en rincones, brillo de luces de noche y bordes suaves
export default function Effects({ time }) {
  const fx = import.meta.env.DEV ? JSON.parse(sessionStorage.getItem('fx') || '{}') : {}
  const glow = time === 'noche' ? 1.1 : time === 'atardecer' ? 0.5 : 0.15
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      {!fx.noAO && <N8AO halfRes aoRadius={8} distanceFalloff={1.5} intensity={2.2} color="#1b2230" />}
      {!fx.noBloom && <Bloom mipmapBlur luminanceThreshold={0.95} luminanceSmoothing={0.2} intensity={glow} />}
      {/* Tone mapping de cine (AgX): luces que no se queman y sombras con detalle */}
      <ToneMapping mode={ToneMappingMode.AGX} />
      <HueSaturation saturation={0.05} />
      <BrightnessContrast brightness={0} contrast={0.1} />
      {!fx.noSMAA && <SMAA />}
      <Vignette offset={0.32} darkness={0.38} />
    </EffectComposer>
  )
}

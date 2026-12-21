import { Bloom, BrightnessContrast, EffectComposer, HueSaturation, N8AO, SMAA, Vignette } from '@react-three/postprocessing'

// Efectos de imagen: sombra suave en rincones, brillo de luces de noche y bordes suaves
export default function Effects({ time }) {
  const glow = time === 'noche' ? 1.1 : time === 'atardecer' ? 0.5 : 0.15
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <N8AO halfRes aoRadius={8} distanceFalloff={1.5} intensity={2.2} color="#1b2230" />
      <Bloom mipmapBlur luminanceThreshold={0.95} luminanceSmoothing={0.2} intensity={glow} />
      <HueSaturation saturation={0.1} />
      <BrightnessContrast brightness={0.01} contrast={0.07} />
      <SMAA />
      <Vignette offset={0.32} darkness={0.38} />
    </EffectComposer>
  )
}

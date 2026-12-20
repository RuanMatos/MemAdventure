import { Bloom, EffectComposer, N8AO, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';

export function PostProcessingEffects() {
  return (
    <EffectComposer multisampling={4}>
      <N8AO aoRadius={0.5} intensity={1} />
      <Bloom intensity={0.5} luminanceThreshold={1} mipmapBlur />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}

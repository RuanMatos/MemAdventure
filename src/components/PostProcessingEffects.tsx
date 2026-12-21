import { Bloom, EffectComposer, N8AO, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';

export function PostProcessingEffects({ quality }: { quality: 'low' | 'high' }) {
  return (
    <EffectComposer multisampling={0}>
      {quality === 'high' && <N8AO halfRes quality="low" aoRadius={0.4} intensity={0.75} />}
      <Bloom intensity={0.22} luminanceThreshold={1} mipmapBlur />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}

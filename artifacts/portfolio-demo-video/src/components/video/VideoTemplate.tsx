import { AnimatePresence } from 'framer-motion';
import { useEffect } from 'react';
import { useVideoPlayer } from '@/lib/video';
import { Scene1 } from './video_scenes/Scene1';
import { SceneLiveSite } from './video_scenes/SceneLiveSite';
import { Scene2 } from './video_scenes/Scene2';
import { SceneCallTap } from './video_scenes/SceneCallTap';
import { Scene3 } from './video_scenes/Scene3';
import { Scene4 } from './video_scenes/Scene4';
import { Scene5 } from './video_scenes/Scene5';
import { Scene7Stack } from './video_scenes/Scene7Stack';
import { Scene6 } from './video_scenes/Scene6';

export const SCENE_DURATIONS = {
  scene1: 2500,
  scene1b: 4500,
  scene2: 6000,
  scene2b: 5000,
  scene3: 4500,
  scene4: 4500,
  scene5: 6500,
  scene5b: 5500,
  scene6: 5500,
};

const SCENE_COMPONENTS: Record<string, React.ComponentType> = {
  scene1: Scene1,
  scene1b: SceneLiveSite,
  scene2: Scene2,
  scene2b: SceneCallTap,
  scene3: Scene3,
  scene4: Scene4,
  scene5: Scene5,
  scene5b: Scene7Stack,
  scene6: Scene6,
};

export default function VideoTemplate({
  durations = SCENE_DURATIONS,
  loop = true,
  onSceneChange,
}: {
  durations?: Record<string, number>;
  loop?: boolean;
  onSceneChange?: (sceneKey: string) => void;
} = {}) {
  const { currentSceneKey } = useVideoPlayer({ durations, loop });

  useEffect(() => {
    onSceneChange?.(currentSceneKey);
  }, [currentSceneKey, onSceneChange]);

  const baseSceneKey = currentSceneKey.replace(/_r[12]$/, '');
  const SceneComponent = SCENE_COMPONENTS[baseSceneKey];

  return (
    <div className="w-full h-screen overflow-hidden relative flex items-center justify-center bg-gray-50">
      <div
        className="w-[1080px] h-[1080px] relative overflow-hidden bg-white shadow-2xl"
        style={{ maxHeight: '100vh', maxWidth: '100vh', aspectRatio: '1/1' }}
      >
        <AnimatePresence mode="popLayout">
          {SceneComponent && <SceneComponent key={currentSceneKey} />}
        </AnimatePresence>
      </div>
    </div>
  );
}

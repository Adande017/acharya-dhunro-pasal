# Acharya Dhunro Pasal — Remotion Video Assets

Place rendered Remotion promo videos (`.mp4` or `.webm`) in this folder.

## Creating a new video with Remotion

The full Remotion Agent Skills suite (`remotion-best-practices`, `remotion-create`, `remotion-markup`, `remotion-captions`, `remotion-studio`, `remotion-render`) is installed in `.agents/skills/`.

1. Scaffold a dedicated Remotion video workspace (outside `src/` so the website bundle stays small):
   ```bash
   npx create-video@latest --yes --blank --no-tailwind video-studio
   cd video-studio
   npx remotion studio
   ```
2. Export your promo reel:
   ```bash
   npx remotion render <CompositionId> ../public/videos/dhunro-reel.mp4
   ```
3. Set `RENDERED_REMOTION_MP4 = "videos/dhunro-reel.mp4"` inside `src/components/video-reel-section.tsx` to play the rendered MP4 directly on the homepage.

// What the demo library contains, oldest first. `file` is the sample the fake Kie server answers with.

export const LIBRARY = [
  { file: 'rain.mp3', modelId: 'suno-sounds', prompt: 'Soft rain on a canvas tent at night, close and warm', params: { sound_loop: true } },
  { file: 'citrus.webp', modelId: 'flux-3-klein', prompt: 'Citrus slices and dark leaves scattered on coral paper, seen from above', style: 'paper', params: { aspect_ratio: '1:1' } },
  { file: 'dunes.webp', modelId: 'seedream-5-pro', prompt: 'Desert dunes at dusk under a full moon, long shadows, phone wallpaper', params: { aspect_ratio: '9:16', quality: 'high' } },
  { file: 'voice.mp3', modelId: 'eleven-turbo', prompt: 'Good evening, and welcome aboard. We will be landing in about twenty minutes.', params: {} },
  { file: 'town.webp', modelId: 'nano-banana-2-1', prompt: 'Isometric model of a small town at dusk, windows lit, purple and coral', params: { aspect_ratio: '1:1', resolution: '2K' } },
  { file: 'dahlia.webp', modelId: 'seedream-5-pro', prompt: 'A single dahlia, pink fading into red, water drops, almost black background', params: { aspect_ratio: '4:5' } },
  { file: 'silk.webp', modelId: 'z-image', prompt: 'Folds of liquid silk in ultramarine, raspberry and amber', params: { aspect_ratio: '3:2' } },
  { file: 'tune.mp3', modelId: 'suno-music', prompt: 'Calm electronic tune for a slow morning, warm pads, soft beat, no vocals', params: { instrumental: true } },
  { file: 'poster.webp', modelId: 'gpt-image-2-6-sunburst', prompt: 'Poster for an open-air film night with the words "NIGHT SWIM", a swimmer in front of a big sun', style: 'riso', params: { aspect_ratio: '2:3', quality: 'high' } },
  { file: 'vases.webp', id: 'vases', modelId: 'gpt-image-2-6-sunburst', prompt: 'Three handmade vases on low plinths in front of a coral wall, hard afternoon sun', style: 'product', params: { aspect_ratio: '4:5', resolution: '2K' } },
  { file: 'glass.mp4', modelId: 'veo-3-1', prompt: 'Glass marbles on a striped tablecloth, the camera drifts slowly around them', params: { aspect_ratio: '16:9' } },
  { file: 'arches.webp', modelId: 'gpt-image-2-6-flare', prompt: 'Pink and terracotta stairs and arches under a deep blue sky, sharp midday shadows', params: { aspect_ratio: '4:5' } },
  { file: 'vases-blue.webp', reference: 'vases', modelId: 'nano-banana-pro', prompt: 'Paint the wall yellow and glaze the tall vase cobalt blue. Keep everything else.', params: { resolution: '2K' } },
  { file: 'paper.webp', modelId: 'qwen3', prompt: 'Layered mountains with pines and a rising sun, three birds', style: 'paper', params: { image_size: '4:3' } },
]

/** Answers for prompts you type yourself, by kind; the picture closest to the chosen format wins. */
export const EXTRA = [
  { file: 'sea.webp', kind: 'image', ratio: 16 / 9, words: /sea|ocean|sun|water|beach|wave/i },
  { file: 'glass.webp', kind: 'image', ratio: 1, words: /glass|marble|ball/i },
  { file: 'silk.webp', kind: 'image', ratio: 3 / 2, words: /silk|abstract|colou?r/i },
  { file: 'dahlia.webp', kind: 'image', ratio: 4 / 5, words: /flower|bloom|dahlia/i },
  { file: 'town.webp', kind: 'image', ratio: 1, words: /town|city|house/i },
  { file: 'dunes.webp', kind: 'image', ratio: 9 / 16, words: /desert|dune|moon/i },
  { file: 'arches.webp', kind: 'image', ratio: 4 / 5, words: /arch|stair|building/i },
  { file: 'paper.webp', kind: 'image', ratio: 4 / 3, words: /mountain|forest|paper/i },
  { file: 'poster.webp', kind: 'image', ratio: 2 / 3, words: /poster|text|swim/i },
  { file: 'sea.mp4', kind: 'video', ratio: 16 / 9, words: /sea|ocean|sun|water|beach|wave/i },
  { file: 'silk.mp4', kind: 'video', ratio: 1, words: /silk|abstract|colou?r/i },
  { file: 'glass.mp4', kind: 'video', ratio: 16 / 9, words: /glass|marble|ball/i },
  { file: 'tune.mp3', kind: 'music', ratio: 1, words: /./ },
  { file: 'voice.mp3', kind: 'voice', ratio: 1, words: /./ },
  { file: 'rain.mp3', kind: 'sound', ratio: 1, words: /./ },
]

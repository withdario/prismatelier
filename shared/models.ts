// The model list: one entry per model you can pick. To add a model, add an entry here.
// Prices are estimates in Kie credits (1 credit is about $0.005), read from Kie's price list in November 2026.
// The exact cost comes back from Kie with every result. Strengths and weaknesses are our own notes.

export type Kind = 'image' | 'video' | 'music' | 'voice' | 'sound'

export type Params = Record<string, unknown>

export interface ModelDef {
  id: string
  name: string
  maker: string
  kind: Kind
  /** Kie model used without reference files. */
  textModel?: string
  /** Kie model used when reference files are attached. */
  refModel?: string
  /** Input field that carries the reference files, and whether it takes a list or one URL. */
  refField?: string
  refSingle?: boolean
  maxRefs?: number
  /** Reference files are required (edit-only or image-to-video models). */
  refsRequired?: boolean
  /** Name of the main text field in the Kie input. */
  promptField?: 'prompt' | 'text'
  /** Fixed values sent with every request (not shown as controls). */
  fixed?: Params
  /** Fixed values sent only when reference files are attached. */
  refFixed?: Params
  /** Values the controls start with. */
  defaults?: Params
  /** Defaults applied only when reference files are attached (before the user's own values). */
  refDefaults?: Params
  /** The model takes no prompt at all (it only works on the reference file). */
  noPrompt?: boolean
  /** Longest prompt Kie accepts, in characters. */
  maxPrompt?: number
  /** Controls not to show. */
  hide?: string[]
  /** Credits for one run with these settings; promptLength is the text length in characters. */
  price: (p: Params, promptLength: number) => number
  priceNote: string
  /** How well text inside the image comes out, 1 (poor) to 5 (excellent). Images only. */
  text?: 1 | 2 | 3 | 4 | 5
  speed: 'fast' | 'medium' | 'slow'
  /** Typical seconds until the result is ready; drives the progress estimate. */
  seconds: number
  good: string[]
  weak: string[]
  badge?: string
}

const res = (p: Params, table: Record<string, number>, fallback: string) =>
  table[String(p.resolution ?? fallback)] ?? table[fallback]

const perSecond = (p: Params, table: Record<string, number>, fallback: string, durationDefault: number) =>
  Math.round((table[String(p.resolution ?? fallback)] ?? table[fallback]) * Number(p.duration ?? durationDefault) * 10) / 10

// GPT Image 2.6 Sunburst and Flare are billed by tokens, so this is an estimate per quality and size.
const GPT26_HIDE = ['mask_url', 'markup', 'output_format', 'complexity', 'moderation', 'output_compression', 'size', 'frame_count', 'frame_duration_ms', 'svg']
const GPT26_NOTE = 'about 8 credits (1K), 16 (2K), 27 (4K); high quality and references cost a little more'
// Measured: 1K medium 7.85, 1K high 9.51, 2K high 19.3, 4K medium 26.5; each reference photo adds about 2 credits.
// low, xhigh and max are estimates.
const GPT26_QUALITY: Record<string, number> = { low: 0.8, medium: 1, auto: 1, high: 1.2, xhigh: 1.5, max: 2 }
const GPT26_RES: Record<string, number> = { '1K': 1, '2K': 2, '4K': 3.4 }
const gpt26Price = (p: Params) =>
  Math.round(7.85 * (GPT26_QUALITY[String(p.quality ?? 'medium')] ?? 1) * (GPT26_RES[String(p.resolution ?? '1K')] ?? 1) * 10) / 10

export const MODELS: ModelDef[] = [
  // ---------- Images ----------
  {
    id: 'gpt-image-2-6-sunburst',
    name: 'GPT Image 2.6 Sunburst',
    maker: 'OpenAI',
    kind: 'image',
    textModel: 'gpt-image-2-6/sunburst-text-to-image',
    refModel: 'gpt-image-2-6/sunburst-image-to-image',
    refField: 'input_urls',
    maxRefs: 16,
    maxPrompt: 32000,
    hide: GPT26_HIDE,
    defaults: { aspect_ratio: '1:1', resolution: '1K', quality: 'medium' },
    refDefaults: { aspect_ratio: 'auto' },
    price: gpt26Price,
    priceNote: GPT26_NOTE,
    text: 5,
    speed: 'medium',
    seconds: 40,
    good: ['Text and lettering in the image', 'Follows long prompts closely', 'Edits with up to 16 references'],
    weak: ['No seed, results cannot be repeated', 'Price depends on quality and size'],
    badge: 'Top pick',
  },
  {
    id: 'gpt-image-2-6-flare',
    name: 'GPT Image 2.6 Flare',
    maker: 'OpenAI',
    kind: 'image',
    textModel: 'gpt-image-2-6/flare-text-to-image',
    refModel: 'gpt-image-2-6/flare-image-to-image',
    refField: 'input_urls',
    maxRefs: 16,
    maxPrompt: 32000,
    hide: GPT26_HIDE,
    defaults: { aspect_ratio: '1:1', resolution: '1K', quality: 'medium' },
    refDefaults: { aspect_ratio: 'auto' },
    price: gpt26Price,
    priceNote: GPT26_NOTE,
    text: 5,
    speed: 'fast',
    seconds: 25,
    good: ['Fastest version of GPT Image 2.6', 'Text and lettering in the image', 'Edits with up to 16 references'],
    weak: ['Kie does not explain how it differs from Sunburst', 'No seed'],
  },
  {
    id: 'gpt-image-2-6-economy',
    name: 'GPT Image 2.6 Economy',
    maker: 'OpenAI',
    kind: 'image',
    textModel: 'gpt-image-2-6/economy-text-to-image',
    refModel: 'gpt-image-2-6/economy-image-to-image',
    refField: 'input_urls',
    maxRefs: 16,
    maxPrompt: 20000,
    hide: GPT26_HIDE,
    defaults: { aspect_ratio: '1:1' },
    refDefaults: { aspect_ratio: 'auto' },
    price: () => 5,
    priceNote: '5 credits per image, 1K only',
    text: 5,
    speed: 'medium',
    seconds: 60,
    good: ['Same model as 2.6 at a fixed price', 'Cheap for drafts', 'Edits with up to 16 references'],
    weak: ['1K only', 'Slower than Flare', 'No quality levels'],
  },
  {
    id: 'gpt-image-2-5-sunburst',
    name: 'GPT Image 2.5 Sunburst',
    maker: 'OpenAI',
    kind: 'image',
    textModel: 'gpt-image-2-5-sunburst-text-to-image',
    refModel: 'gpt-image-2-5-sunburst-image-to-image',
    refField: 'input_urls',
    maxRefs: 16,
    defaults: { aspect_ratio: '1:1', resolution: '1K' },
    refDefaults: { aspect_ratio: 'auto' },
    price: (p) => res(p, { '1K': 6, '2K': 10, '4K': 16 }, '1K'),
    priceNote: '6 credits (1K), 10 (2K), 16 (4K)',
    text: 5,
    speed: 'medium',
    seconds: 180,
    good: ['Text and lettering in the image', 'Follows long prompts closely', 'Edits with up to 16 references'],
    weak: ['No seed, results cannot be repeated', 'Can take several minutes'],
  },
  {
    id: 'gpt-image-2-5-flare',
    name: 'GPT Image 2.5 Flare',
    maker: 'OpenAI',
    kind: 'image',
    textModel: 'gpt-image-2-5-flare-text-to-image',
    refModel: 'gpt-image-2-5-flare-image-to-image',
    refField: 'input_urls',
    maxRefs: 16,
    defaults: { aspect_ratio: '1:1', resolution: '1K' },
    refDefaults: { aspect_ratio: 'auto' },
    price: (p) => res(p, { '1K': 6, '2K': 10, '4K': 16 }, '1K'),
    priceNote: '6 credits (1K), 10 (2K), 16 (4K)',
    text: 5,
    speed: 'medium',
    seconds: 60,
    good: ['Text and lettering in the image', 'Second version of GPT Image 2.5', 'Transparent background at 1K'],
    weak: ['Kie does not explain how it differs from Sunburst', 'No seed'],
  },
  {
    id: 'nano-banana-pro',
    name: 'Nano Banana Pro',
    maker: 'Google',
    kind: 'image',
    textModel: 'nano-banana-pro',
    refModel: 'nano-banana-pro',
    refField: 'image_input',
    maxRefs: 8,
    defaults: { aspect_ratio: '1:1', resolution: '1K', output_format: 'png' },
    refDefaults: { aspect_ratio: 'auto' },
    price: (p) => res(p, { '1K': 18, '2K': 18, '4K': 24 }, '1K'),
    priceNote: '18 credits (1K and 2K), 24 (4K)',
    text: 5,
    speed: 'medium',
    seconds: 50,
    good: ['Faces stay the same across images', 'Infographics and text', 'Strong at editing'],
    weak: ['Most expensive image model here'],
    badge: 'Best quality',
  },
  {
    id: 'nano-banana-2-1',
    name: 'Nano Banana 2.1',
    maker: 'Google',
    kind: 'image',
    textModel: 'nano-banana-2-1',
    refModel: 'nano-banana-2-1',
    refField: 'image_input',
    maxRefs: 10,
    defaults: { aspect_ratio: '1:1', resolution: '1K', output_format: 'jpg' },
    refDefaults: { aspect_ratio: 'auto' },
    price: (p) => res(p, { '1K': 4, '2K': 6, '4K': 9 }, '1K'),
    priceNote: '4 credits (1K), 6 (2K), 9 (4K)',
    text: 4,
    speed: 'fast',
    seconds: 30,
    good: ['Cheap and fast', 'Good edits with references', 'Many formats, even 1:8'],
    weak: ['Fine details less clean than Pro'],
    badge: 'Best value',
  },
  {
    id: 'seedream-5-pro',
    name: 'Seedream 5 Pro',
    maker: 'ByteDance',
    kind: 'image',
    textModel: 'seedream/5-pro-text-to-image',
    refModel: 'seedream/5-pro-image-to-image',
    refField: 'image_urls',
    maxRefs: 10,
    defaults: { aspect_ratio: '1:1', quality: 'basic', output_format: 'png' },
    maxPrompt: 5000,
    price: (p) => (p.quality === 'high' ? 14 : 7),
    priceNote: '7 credits (basic, 1K), 14 (high, 2K), plus 0.5 per reference',
    text: 4,
    speed: 'medium',
    seconds: 40,
    good: ['Photorealistic', 'Posters and ads', 'Up to 10 references'],
    weak: ['1K or 2K only'],
  },
  {
    id: 'seedream-5-flash',
    name: 'Seedream 5 Flash',
    maker: 'ByteDance',
    kind: 'image',
    textModel: 'seedream/5-flash-text-to-image',
    refModel: 'seedream/5-flash-image-to-image',
    refField: 'image_urls',
    maxRefs: 10,
    defaults: { aspect_ratio: '1:1', size: '1K', output_format: 'png' },
    maxPrompt: 5000,
    price: () => 3.24,
    priceNote: '3.24 credits per image',
    text: 3,
    speed: 'fast',
    seconds: 20,
    good: ['Very cheap', 'Fast'],
    weak: ['Text in the image is only average'],
  },
  {
    id: 'flux-3-klein',
    name: 'Flux 3 Klein',
    maker: 'Black Forest Labs',
    kind: 'image',
    textModel: 'flux-3/klein-text-to-image',
    refModel: 'flux-3/klein-edit-image',
    refField: 'image_urls',
    maxRefs: 10,
    defaults: { aspect_ratio: '1:1', resolution: '1K', output_format: 'png' },
    refDefaults: { aspect_ratio: 'auto' },
    // The composer's own count already runs several tasks, so num_images stays at Kie's default.
    hide: ['width', 'height', 'num_images'],
    maxPrompt: 5000,
    price: (p) => res(p, { '1K': 1.6, '2K': 2.5, '4K': 6.5 }, '1K'),
    priceNote: '1.6 credits (1K), 2.5 (2K), 6.5 (4K)',
    text: 3,
    speed: 'fast',
    seconds: 15,
    good: ['Almost free', 'Seed for repeatable images'],
    weak: ['Longer text often comes out wrong'],
    badge: 'Cheap',
  },
  {
    id: 'qwen3',
    name: 'Qwen Image 3',
    maker: 'Alibaba',
    kind: 'image',
    textModel: 'qwen3/text-to-image',
    refModel: 'qwen3/image-to-image',
    refField: 'image_urls',
    maxRefs: 3,
    defaults: { image_size: '1:1', resolution: '1K', output_format: 'png' },
    maxPrompt: 5000,
    price: () => 4.8,
    priceNote: '4.8 credits per image, plus 0.5 per reference',
    text: 4,
    speed: 'medium',
    seconds: 30,
    good: ['Good with text, Chinese too', 'Takes a negative prompt'],
    weak: ['Rewrites your prompt unless you switch that off'],
  },
  {
    id: 'grok-image-2',
    name: 'Grok Imagine 2',
    maker: 'xAI',
    kind: 'image',
    textModel: 'grok-imagine-image-2-0/text-to-image',
    refModel: 'grok-imagine-image-2-0/image-edit',
    refField: 'image_urls',
    maxRefs: 1,
    defaults: { aspect_ratio: '1:1' },
    maxPrompt: 8000,
    price: () => 4,
    priceNote: '4 credits per image',
    text: 3,
    speed: 'fast',
    seconds: 20,
    good: ['Vivid colours', 'Cheap'],
    weak: ['Few settings', 'Only 5 formats'],
  },
  {
    id: 'z-image',
    name: 'Z-Image',
    maker: 'Tongyi',
    kind: 'image',
    textModel: 'z-image',
    defaults: { aspect_ratio: '1:1' },
    maxPrompt: 1000,
    price: () => 0.8,
    priceNote: '0.8 credits per image',
    text: 2,
    speed: 'fast',
    seconds: 15,
    good: ['Cheapest model', 'Good for drafts and placeholders'],
    weak: ['No editing', 'Weak at text in the image', 'Prompt up to 1000 characters'],
  },
  {
    id: 'remove-background',
    name: 'Remove background',
    maker: 'Recraft',
    kind: 'image',
    refModel: 'recraft/remove-background',
    refField: 'image',
    refSingle: true,
    maxRefs: 1,
    refsRequired: true,
    noPrompt: true,
    price: () => 1,
    priceNote: '1 credit per image',
    speed: 'fast',
    seconds: 10,
    good: ['Cuts out the subject in seconds'],
    weak: ['Takes one image and no prompt'],
  },
  {
    id: 'upscale',
    name: 'Upscale',
    maker: 'Topaz',
    kind: 'image',
    refModel: 'topaz/image-upscale',
    refField: 'image_url',
    refSingle: true,
    maxRefs: 1,
    refsRequired: true,
    noPrompt: true,
    defaults: { upscale_factor: '2' },
    price: (p) => (String(p.upscale_factor) === '4' ? 20 : 10),
    priceNote: '10 credits for 2x, 20 for 4x',
    speed: 'medium',
    seconds: 40,
    good: ['Sharper and larger'],
    weak: ['Takes one image and no prompt'],
  },

  // ---------- Video ----------
  {
    id: 'seedance-2-mini',
    name: 'Seedance 2 Mini',
    maker: 'ByteDance',
    kind: 'video',
    textModel: 'bytedance/seedance-2-mini',
    refModel: 'bytedance/seedance-2-mini',
    refField: 'reference_image_urls',
    maxRefs: 9,
    defaults: { resolution: '480p', aspect_ratio: '16:9', duration: 5, generate_audio: true },
    hide: ['first_frame_url', 'last_frame_url', 'reference_video_urls', 'reference_audio_urls', 'web_search'],
    // Kie bills 4 to 15 seconds; -1 (model decides) or a missing value is counted as 5.
    price: (p) => {
      const d = Number(p.duration)
      const duration = !Number.isFinite(d) || d < 0 ? 5 : Math.min(Math.max(d, 4), 15)
      return perSecond({ ...p, duration }, { '480p': 3.8, '720p': 8.2 }, '480p', 5)
    },
    priceNote: '3.8 credits per second (480p), 8.2 (720p)',
    speed: 'medium',
    seconds: 120,
    good: ['Cheapest good video', 'With sound', 'Starts from text or images'],
    weak: ['720p at most'],
    badge: 'Cheap',
  },
  {
    id: 'grok-video',
    name: 'Grok Imagine Video',
    maker: 'xAI',
    kind: 'video',
    refModel: 'grok-imagine-video-1-5-preview',
    refField: 'image_urls',
    maxRefs: 1,
    refsRequired: true,
    defaults: { resolution: '480p', duration: 6, aspect_ratio: 'auto' },
    hide: ['first_frame_url', 'last_frame_url', 'loop_url', 'keyframes'],
    maxPrompt: 4096,
    price: (p) => perSecond(p, { '480p': 2.4, '720p': 4.5, '1080p': 8 }, '480p', 6),
    priceNote: '2.4 credits per second (480p), 4.5 (720p), 8 (1080p)',
    speed: 'medium',
    seconds: 90,
    good: ['Very cheap', 'Brings one image to life'],
    weak: ['Needs a start image', 'Preview version'],
  },
  {
    id: 'veo-3-1',
    name: 'Veo 3.1',
    maker: 'Google',
    kind: 'video',
    textModel: 'veo-3-1',
    refModel: 'veo-3-1',
    refField: 'image_urls',
    maxRefs: 2,
    refFixed: { generation_type: 'FIRST_AND_LAST_FRAMES_2_VIDEO' },
    defaults: { model: 'veo3_lite', resolution: '720p', aspect_ratio: '16:9', duration: 8 },
    hide: ['enable_fallback', 'watermark', 'generation_type'],
    price: (p) => {
      const t: Record<string, Record<string, number>> = {
        veo3_lite: { '720p': 30, '1080p': 35, '4k': 150 },
        veo3_fast: { '720p': 60, '1080p': 65, '4k': 180 },
        veo3: { '720p': 250, '1080p': 255, '4k': 370 },
      }
      return (t[String(p.model ?? 'veo3_lite')] ?? t.veo3_lite)[String(p.resolution ?? '720p')] ?? 30
    },
    priceNote: 'Lite 30 credits, Fast 60, Quality 250 (720p)',
    speed: 'slow',
    seconds: 150,
    good: ['Best picture quality', 'Sound and voices included'],
    weak: ['Expensive in Fast and Quality'],
    badge: 'Best quality',
  },
  {
    id: 'wan-3',
    name: 'Wan 3.0',
    maker: 'Alibaba',
    kind: 'video',
    textModel: 'wan/3-0-video',
    refModel: 'wan/3-0-video',
    refField: 'first_frame_url',
    refSingle: true,
    maxRefs: 1,
    defaults: { resolution: '480P', aspect_ratio: '16:9', duration: 5, audio: true },
    hide: ['last_frame_url', 'reference_image_urls', 'reference_video_urls', 'reference_audio_urls', 'reference_file_urls', 'reference_link_urls'],
    price: (p) => perSecond(p, { '480P': 8, '720P': 16, '1080P': 32 }, '480P', 5),
    priceNote: '8 credits per second (480P), 16 (720P), 32 (1080P)',
    speed: 'slow',
    seconds: 150,
    good: ['Up to 30 seconds', 'Takes a seed'],
    weak: ['Costs more per second'],
  },

  // ---------- Music ----------
  {
    id: 'suno-music',
    name: 'Suno Music',
    maker: 'Suno',
    kind: 'music',
    textModel: 'ai-music-api/generate',
    fixed: { custom_mode: false },
    defaults: { model: 'V6', instrumental: false },
    hide: ['custom_mode', 'lyrics', 'style', 'title', 'image_urls', 'video_urls', 'audio_urls', 'persona_id', 'persona_model', 'style_weight', 'weirdness_constraint', 'audio_weight', 'variety', 'negative_tags'],
    price: () => 12,
    priceNote: '12 credits per run (usually 2 songs)',
    speed: 'slow',
    seconds: 90,
    good: ['Whole songs with vocals', 'Instrumental if you like'],
    weak: ['Hard to steer'],
  },
  // ---------- Sound effects ----------
  {
    id: 'suno-sounds',
    name: 'Suno Sounds',
    maker: 'Suno',
    kind: 'sound',
    textModel: 'ai-music-api/sounds',
    defaults: { model: 'V6', sound_loop: false, sound_key: 'Any' },
    maxPrompt: 500,
    hide: ['grab_lyrics'],
    price: () => 2.5,
    priceNote: '2.5 credits per sound',
    speed: 'medium',
    seconds: 60,
    good: ['Sound effects and loops', 'Tempo and key can be set'],
    weak: ['Description up to 500 characters'],
  },
  // ---------- Voice ----------
  {
    id: 'eleven-turbo',
    name: 'ElevenLabs Turbo 2.5',
    maker: 'ElevenLabs',
    kind: 'voice',
    textModel: 'elevenlabs/text-to-speech-turbo-2-5',
    promptField: 'text',
    defaults: { voice: 'EkK5I93UQWFDigLMpZcX', speed: 1 },
    maxPrompt: 5000,
    hide: ['previous_text', 'next_text', 'timestamps'],
    price: (_p, n) => 6 * Math.max(1, Math.ceil(n / 1000)),
    priceNote: '6 credits per started 1000 characters',
    speed: 'fast',
    seconds: 15,
    good: ['Cheap and fast', 'Language can be forced'],
    weak: ['A little less expressive than V2'],
    badge: 'Cheap',
  },
  {
    id: 'eleven-v2',
    name: 'ElevenLabs Multilingual V2',
    maker: 'ElevenLabs',
    kind: 'voice',
    textModel: 'elevenlabs/text-to-speech-multilingual-v2',
    promptField: 'text',
    defaults: { voice: 'EkK5I93UQWFDigLMpZcX', speed: 1 },
    maxPrompt: 5000,
    hide: ['previous_text', 'next_text', 'timestamps', 'language_code'],
    price: (_p, n) => 12 * Math.max(1, Math.ceil(n / 1000)),
    priceNote: '12 credits per started 1000 characters',
    speed: 'fast',
    seconds: 20,
    good: ['Most natural voices', 'Many languages'],
    weak: ['Twice the price of Turbo'],
    badge: 'Best quality',
  },
]

export const KIND_LABEL: Record<Kind, string> = {
  image: 'Image',
  video: 'Video',
  music: 'Music',
  voice: 'Voice',
  sound: 'Sound',
}

/** Readable labels for raw enum values from Kie schemas. */
export const VALUE_LABELS: Record<string, string> = {
  veo3_lite: 'Veo Lite',
  veo3_fast: 'Veo Fast',
  veo3: 'Veo Quality',
  m: 'Male',
  f: 'Female',
  transparent: 'Transparent',
  opaque: 'Opaque',
  auto: 'Auto',
  Auto: 'Auto',
  adaptive: 'Auto',
  basic: 'Basic',
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  xhigh: 'Very high',
  max: 'Maximum',
  V4: 'v4',
  V4_5: 'v4.5',
  V4_5PLUS: 'v4.5+',
  V4_5ALL: 'v4.5 all',
  V5: 'v5',
  V5_5: 'v5.5',
  V6: 'v6',
  V6_MINI: 'v6 mini',
  V6_WILD: 'v6 wild',
}

export const modelById = (id: string) => MODELS.find((m) => m.id === id)

/** The Kie model that runs for a request, depending on whether references are attached. */
export function kieModelFor(m: ModelDef, hasRefs: boolean): string | undefined {
  if (hasRefs && m.refModel) return m.refModel
  return m.textModel ?? m.refModel
}

/** The settings a run starts with; the user's own values are laid over them. */
export const baseParams = (m: ModelDef, hasRefs: boolean): Params => ({ ...m.defaults, ...(hasRefs ? m.refDefaults : {}) })

export const CREDIT_USD = 0.005

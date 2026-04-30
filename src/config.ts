import 'dotenv/config'

// LLM provider 优先级：
//   1. LLM_PROVIDER=minimax → 直接用 MiniMax LLM
//   2. OPENAI_API_KEY 有值  → 用 OpenAI 兼容接口（也可对接其他厂商）
//   3. 兜底用 MiniMax（只要 MINIMAX_API_KEY 存在）
const minimaxKey = process.env.MINIMAX_API_KEY ?? ''
const openaiKey = process.env.OPENAI_API_KEY ?? ''
const llmProvider = process.env.LLM_PROVIDER
  ?? (openaiKey ? 'openai' : 'minimax')

export const config = {
  ai: {
    provider: llmProvider as 'openai' | 'minimax',
    apiKey: llmProvider === 'minimax' ? minimaxKey : openaiKey,
    baseUrl: llmProvider === 'minimax'
      ? 'https://api.minimaxi.com/v1'
      : (process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1'),
    model: process.env.LLM_MODEL
      ?? (llmProvider === 'minimax' ? 'MiniMax-M2.7' : 'gpt-4o-mini'),
    thinkingModel: process.env.LLM_THINKING_MODEL
      ?? (llmProvider === 'minimax' ? 'MiniMax-M2.7' : process.env.OPENAI_THINKING_MODEL),
  },
  tts: {
    provider: (process.env.TTS_PROVIDER ?? 'edge') as 'edge' | 'minimax' | 'fish',
    manVoiceId: process.env.MAN_VOICE_ID || undefined,
    womanVoiceId: process.env.WOMAN_VOICE_ID || undefined,
    speed: process.env.AUDIO_SPEED ? Number(process.env.AUDIO_SPEED) : undefined,
    minimax: {
      apiKey: minimaxKey,
      groupId: process.env.MINIMAX_GROUP_ID ?? '',
      url: process.env.MINIMAX_TTS_URL ?? 'https://api.minimaxi.com/v1/t2a_v2',
    },
    fish: {
      apiKey: process.env.FISH_API_KEY ?? '',
    },
  },
  server: {
    port: Number(process.env.PORT ?? 3000),
    baseUrl: process.env.BASE_URL ?? '',
  },
  audio: {
    outputDir: 'data/audio',
    tempDir: 'data/audio/tmp',
  },
  data: {
    dir: 'data',
    episodesFile: 'data/episodes.json',
  },
}

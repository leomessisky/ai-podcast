/**
 * 模块3：TTS 合成
 *
 * 支持三种 TTS Provider：
 *   - edge（默认，免费，微软 WebSocket）
 *   - minimax（商业，音质更自然）
 *   - fish（商业，中文效果好）
 *
 * 通过环境变量 TTS_PROVIDER 切换。
 */

import { tts } from 'edge-tts'
import { config } from '../config.js'

// Edge TTS 默认音色
const EDGE_DEFAULTS = {
  man: 'zh-CN-YunyangNeural',
  woman: 'zh-CN-XiaoxiaoNeural',
}

// MiniMax 默认音色
const MINIMAX_DEFAULTS = {
  man: 'Chinese (Mandarin)_Gentleman',
  woman: 'Chinese (Mandarin)_Gentle_Senior',
}

// Fish Audio 默认音色（需在 Fish 平台获取 voice_id）
const FISH_DEFAULTS = {
  man: '',
  woman: '',
}

export type Gender = '男' | '女'

// ---- Edge TTS（使用 npm edge-tts 包的 WebSocket 实现）----
async function edgeTTS(text: string, gender: Gender): Promise<Buffer> {
  const voice = gender === '男'
    ? (config.tts.manVoiceId ?? EDGE_DEFAULTS.man)
    : (config.tts.womanVoiceId ?? EDGE_DEFAULTS.woman)

  return tts(text, {
    voice,
    rate: config.tts.speed ? `+${config.tts.speed}%` : '+0%',
  })
}

// ---- MiniMax TTS ----
async function minimaxTTS(text: string, gender: Gender): Promise<Buffer> {
  const voiceId = gender === '男'
    ? (config.tts.manVoiceId ?? MINIMAX_DEFAULTS.man)
    : (config.tts.womanVoiceId ?? MINIMAX_DEFAULTS.woman)

  const res = await fetch(`${config.tts.minimax.url}?GroupId=${config.tts.minimax.groupId}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.tts.minimax.apiKey}`,
    },
    body: JSON.stringify({
      model: 'speech-2.8-hd',
      text,
      timber_weights: [{ voice_id: voiceId, weight: 100 }],
      voice_setting: {
        voice_id: voiceId,
        speed: Number(config.tts.speed ?? 1.1),
        pitch: 0,
        vol: 1,
        latex_read: false,
      },
      audio_setting: {
        sample_rate: 32000,
        bitrate: 128000,
        format: 'mp3',
      },
      language_boost: 'Chinese',
    }),
  })

  const json = await res.json() as { data?: { audio: string }, base_resp?: { status_msg: string } }
  if (!json?.data?.audio) {
    throw new Error(`MiniMax TTS 失败: ${json?.base_resp?.status_msg}`)
  }
  return Buffer.from(json.data.audio, 'hex')
}

// ---- Fish Audio TTS ----
async function fishTTS(text: string, gender: Gender): Promise<Buffer> {
  const voiceId = gender === '男'
    ? (config.tts.manVoiceId ?? FISH_DEFAULTS.man)
    : (config.tts.womanVoiceId ?? FISH_DEFAULTS.woman)

  if (!voiceId) throw new Error('Fish Audio 需要配置 MAN_VOICE_ID / WOMAN_VOICE_ID')

  const res = await fetch('https://api.fish.audio/v1/tts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.tts.fish.apiKey}`,
    },
    body: JSON.stringify({
      text,
      reference_id: voiceId,
      format: 'mp3',
      latency: 'normal',
    }),
  })

  if (!res.ok) throw new Error(`Fish Audio TTS 失败: ${res.statusText}`)
  return Buffer.from(await res.arrayBuffer())
}

// ---- 统一入口 ----
export async function synthesize(text: string, gender: Gender): Promise<Buffer> {
  switch (config.tts.provider) {
    case 'minimax': return minimaxTTS(text, gender)
    case 'fish': return fishTTS(text, gender)
    default: return edgeTTS(text, gender)
  }
}

/**
 * 模块3（主入口）：TTS 合成 + 音频拼接
 *
 * 流程：
 *   1. 读取播客对话稿
 *   2. 按行拆分，识别男/女说话人
 *   3. 逐句调用 TTS，保存为临时 mp3 片段
 *   4. 纯 JS 拼接所有片段（无需 ffmpeg）
 *   5. 保存最终音频，更新存储
 *
 * 运行方式：pnpm module:tts --date 2026-04-30
 */

import fs from 'node:fs'
import path from 'node:path'
import { config } from '../config.js'
import { db } from '../storage/db.js'
import { synthesize } from './tts.js'
import { concatMp3Files } from './mp3concat.js'
import { getArg, isMainModule } from '../utils/cli.js'

function parseScript(script: string): Array<{ gender: '男' | '女', text: string }> {
  return script
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.startsWith('男：') || line.startsWith('女：'))
    .map((line) => {
      const gender = line[0] as '男' | '女'
      const text = line.slice(2).trim()
      return { gender, text }
    })
    .filter(item => item.text.length > 0)
}

export async function generateAudio(date: string): Promise<{ audioPath: string, duration: number }> {
  const episode = db.get(date)
  if (!episode) throw new Error(`找不到 ${date} 的数据，请先运行 module:script`)
  if (!episode.script) throw new Error(`${date} 没有播客稿，请先运行 module:script`)

  const lines = parseScript(episode.script)
  if (lines.length === 0) throw new Error('播客稿格式不正确，未找到「男：」/「女：」开头的行')

  console.log(`\n🔊 共 ${lines.length} 句对话，开始逐句合成...`)

  fs.mkdirSync(config.audio.tempDir, { recursive: true })
  fs.mkdirSync(config.audio.outputDir, { recursive: true })

  const segmentPaths: string[] = []
  const failedLines: number[] = []
  const DELAY_MS = 600       // 每句之间间隔，避免 RPM 超限
  const MAX_RETRIES = 3      // RPM 超限时最多重试次数
  const RETRY_DELAY_MS = 8000 // 重试等待时间

  for (let i = 0; i < lines.length; i++) {
    const { gender, text } = lines[i]
    const segPath = path.join(config.audio.tempDir, `${date}_${String(i).padStart(3, '0')}.mp3`)
    process.stdout.write(`   [${i + 1}/${lines.length}] ${gender}：${text.slice(0, 20)}... `)

    let audioBuffer: Buffer | null = null
    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      try {
        audioBuffer = await synthesize(text, gender)
        break
      }
      catch (err) {
        const msg = (err as Error).message
        if (msg.includes('rate limit') && attempt < MAX_RETRIES - 1) {
          process.stdout.write(`(RPM 限速，${RETRY_DELAY_MS / 1000}s 后重试) `)
          await new Promise(r => setTimeout(r, RETRY_DELAY_MS))
        }
        else {
          console.log(`❌ ${msg}`)
          failedLines.push(i + 1)
          break
        }
      }
    }

    if (audioBuffer) {
      fs.writeFileSync(segPath, audioBuffer)
      segmentPaths.push(segPath)
      console.log('✅')
      // 正常间隔，给 API 留出余量
      if (i < lines.length - 1) {
        await new Promise(r => setTimeout(r, DELAY_MS))
      }
    }
  }

  if (segmentPaths.length === 0) {
    throw new Error('所有 TTS 合成均失败，无法生成音频')
  }
  if (failedLines.length > 0) {
    console.warn(`⚠️  ${failedLines.length} 句合成失败（行：${failedLines.join(', ')}），继续合并剩余片段`)
  }

  const outputPath = path.resolve(path.join(config.audio.outputDir, `${date}.mp3`))
  console.log(`\n🔗 拼接 ${segmentPaths.length} 个音频片段...`)
  concatMp3Files(segmentPaths, outputPath)

  // 清理临时片段
  for (const p of segmentPaths) {
    try { fs.unlinkSync(p) } catch {}
  }

  // 估算时长：MiniMax 128kbps，1秒约 16KB
  const stat = fs.statSync(outputPath)
  const duration = Math.round(stat.size / 16000)

  db.upsert({ date, audioPath: outputPath, audioDuration: duration, audioSize: stat.size, status: 'done' })
  console.log(`\n✅ 音频已生成：${outputPath}（约 ${duration} 秒，${(stat.size / 1024).toFixed(0)} KB）`)

  return { audioPath: outputPath, duration }
}

// --- 单独运行入口 ---
if (isMainModule('src/pipeline/audio.ts')) {
  const date = getArg('--date') ?? new Date().toISOString().slice(0, 10)

  generateAudio(date)
    .then(() => {
      console.log(`\n运行下一步：npx tsx src/server/index.ts  # 启动 Web 查看`)
    })
    .catch((err) => {
      console.error('❌', err.message)
      process.exit(1)
    })
}

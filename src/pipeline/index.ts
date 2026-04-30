/**
 * Pipeline Orchestrator：一条命令跑通完整流程
 *
 * 用法：
 *   pnpm run:all --date 2026-04-30 --file ./data/news.md
 *   pnpm run:all --date 2026-04-30 --skip-news   # 已有新闻时跳过采集
 *
 * 步骤：
 *   1. collectNews  — 读取新闻 Markdown，存入数据库
 *   2. generateScript — LLM 生成对话稿 / 简介 / 博客
 *   3. generateAudio  — TTS 合成并拼接 MP3
 */

import fs from 'node:fs'
import path from 'node:path'
import { collectNews } from './news.js'
import { generateScript } from './script.js'
import { generateAudio } from './audio.js'

const args = process.argv.slice(2)

function getArg(flag: string): string | undefined {
  const i = args.indexOf(flag)
  return i !== -1 ? args[i + 1] : undefined
}

const date = getArg('--date') ?? new Date().toISOString().slice(0, 10)
const file = getArg('--file')
const skipNews = args.includes('--skip-news')

console.log(`\n🎙️  AI 播客流水线 — ${date}`)
console.log('─'.repeat(40))

// Step 1: 新闻采集
if (!skipNews) {
  if (!file) {
    console.error('❌ 请通过 --file <path> 指定新闻 Markdown 文件，或加 --skip-news 跳过此步骤')
    process.exit(1)
  }
  const filePath = path.resolve(file)
  if (!fs.existsSync(filePath)) {
    console.error(`❌ 文件不存在：${filePath}`)
    process.exit(1)
  }
  console.log(`\n📥 [1/3] 读取新闻：${file}`)
  const markdown = fs.readFileSync(filePath, 'utf-8')
  await collectNews({ date, markdown })
}
else {
  console.log(`\n⏩ [1/3] 跳过新闻采集（--skip-news）`)
}

// Step 2: 稿件生成
console.log(`\n✍️  [2/3] 生成播客稿...`)
await generateScript(date).catch((err: Error) => {
  console.error(`❌ 稿件生成失败：${err.message}`)
  process.exit(1)
})

// Step 3: 音频合成
console.log(`\n🔊 [3/3] 合成音频...`)
await generateAudio(date).catch((err: Error) => {
  console.error(`❌ 音频合成失败：${err.message}`)
  process.exit(1)
})

console.log(`\n✅ 完成！启动服务查看：pnpm dev`)

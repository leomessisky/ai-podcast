/**
 * 轻量 Express 服务端
 * 提供 API + 静态资源，无需 Next.js 框架
 * 验证阶段用这个，后续可升级
 */

import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { config } from '../config.js'
import { db } from '../storage/db.js'
import { generateRss } from './rss.js'
import { collectNews } from '../pipeline/news.js'
import { generateScript } from '../pipeline/script.js'
import { generateAudio } from '../pipeline/audio.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()
app.use(express.json({ limit: '2mb' }))
app.use(express.text({ type: 'text/markdown', limit: '2mb' }))

// 静态文件（前端页面）
app.use(express.static(path.join(__dirname, '../../public')))

// 音频文件
app.use('/audio', express.static(path.resolve(config.audio.outputDir)))

// ---- API ----

// 节目列表
app.get('/api/episodes', (req, res) => {
  const page = Number(req.query.page ?? 1)
  const pageSize = 10
  const all = db.list().filter(e => e.status === 'done')
  const total = all.length
  const items = all.slice((page - 1) * pageSize, page * pageSize)
  res.json({ items, total, page, pageSize })
})

// 单期详情
app.get('/api/episodes/:date', (req, res) => {
  const episode = db.get(req.params.date)
  if (!episode) return res.status(404).json({ error: 'Not found' })
  res.json(episode)
})

// RSS Feed
app.get('/rss.xml', (req, res) => {
  const episodes = db.list().filter(e => e.status === 'done')
  const baseUrl = config.server.baseUrl || `http://localhost:${config.server.port}`
  const xml = generateRss(episodes, baseUrl)
  res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8')
  res.send(xml)
})

// 手动触发流水线
// body: { date?: string, markdown: string }  markdown 必须提供
app.post('/api/trigger', async (req, res) => {
  const { date, markdown } = req.body as { date?: string, markdown?: string }
  if (!markdown?.trim()) {
    return res.status(400).json({ error: '请提供新闻 Markdown 内容（markdown 字段不能为空）' })
  }
  try {
    const result = await collectNews({ date, markdown })
    await generateScript(result.date)
    await generateAudio(result.date)
    res.json({ success: true, date: result.date })
  }
  catch (err) {
    res.status(500).json({ error: (err as Error).message })
  }
})

app.listen(config.server.port, () => {
  console.log(`\n🎙️  AI 播客服务已启动`)
  console.log(`   Web:  http://localhost:${config.server.port}`)
  console.log(`   API:  http://localhost:${config.server.port}/api/episodes`)
  console.log(`   RSS:  http://localhost:${config.server.port}/rss.xml`)
})

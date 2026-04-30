/**
 * 模块2：播客稿生成
 *
 * 读取已存储的新闻 Markdown，通过 AI 生成：
 *   1. 结构化新闻列表（预处理）
 *   2. 双人对话播客稿
 *   3. 节目简介
 *   4. 博客全文
 *
 * 运行方式：pnpm module:script --date 2026-04-30
 */

import { config } from '../config.js'
import { db } from '../storage/db.js'
import { blogPrompt, introPrompt, parseNewsPrompt, scriptPrompt } from './prompts.js'
import { getArg, isMainModule } from '../utils/cli.js'

// 用原生 fetch 调 OpenAI 兼容接口，不受 SDK 版本限制
async function chat(systemPrompt: string, userContent: string, useThinkingModel = false): Promise<string> {
  const modelId = (useThinkingModel && config.ai.thinkingModel)
    ? config.ai.thinkingModel
    : config.ai.model

  const res = await fetch(`${config.ai.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.ai.apiKey}`,
    },
    body: JSON.stringify({
      model: modelId,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent },
      ],
      max_tokens: 4096,
    }),
  })

  if (!res.ok) {
    const err = await res.text()
    throw new Error(`LLM API 错误 ${res.status}: ${err.slice(0, 200)}`)
  }

  const json = await res.json() as {
    choices: Array<{ message: { content: string } }>
    error?: { message: string }
  }
  if (json.error) throw new Error(`LLM 错误: ${json.error.message}`)
  if (!json.choices?.length) throw new Error(`LLM 返回空 choices: ${JSON.stringify(json).slice(0, 200)}`)
  // 去除 MiniMax 思维链标签 <think>...</think>
  const raw = json.choices[0].message.content
  return raw.replace(/<think>[\s\S]*?<\/think>/g, '').trim()
}

export async function generateScript(date: string): Promise<{
  parsedNews: string
  script: string
  intro: string
  blog: string
}> {
  const episode = db.get(date)
  if (!episode) throw new Error(`找不到 ${date} 的新闻数据，请先运行 module:news`)
  if (!episode.newsMarkdown) throw new Error(`${date} 的新闻内容为空`)

  console.log(`\n📰 [Step 1/4] 解析新闻结构... (model: ${config.ai.model})`)
  db.upsert({ date, status: 'processing' })

  const parsedNews = await chat(parseNewsPrompt, episode.newsMarkdown)
  console.log(`   提取到新闻内容（${parsedNews.length} 字）`)

  console.log(`\n🎙️  [Step 2/4] 生成播客对话稿... (model: ${config.ai.thinkingModel ?? config.ai.model})`)
  const script = await chat(scriptPrompt, parsedNews, true)
  const lineCount = script.split('\n').filter(l => l.trim()).length
  console.log(`   生成 ${lineCount} 行对话，${script.length} 字`)

  console.log(`\n📝 [Step 3/4] 生成节目简介...`)
  const intro = await chat(introPrompt, script)
  console.log(`   简介：${intro.slice(0, 60)}...`)

  console.log(`\n📖 [Step 4/4] 生成博客文章...`)
  const blog = await chat(blogPrompt, `日期：${date}\n\n${parsedNews}`)
  console.log(`   博客（${blog.length} 字）`)

  db.upsert({ date, script, intro, blog })
  console.log(`\n✅ 播客稿已存储 [${date}]`)

  return { parsedNews, script, intro, blog }
}

// --- 单独运行入口 ---
if (isMainModule('src/pipeline/script.ts')) {
  const date = getArg('--date') ?? new Date().toISOString().slice(0, 10)

  generateScript(date)
    .then(() => {
      console.log(`\n运行下一步：pnpm module:tts --date ${date}`)
    })
    .catch((err) => {
      console.error('❌', err.message)
      process.exit(1)
    })
}

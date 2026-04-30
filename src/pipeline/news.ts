/**
 * 模块1：新闻收集
 *
 * 负责调用 ai-news-digest skill，拿到 Markdown 报告后写入存储。
 * 运行方式：pnpm module:news
 *
 * 当前实现：从 stdin 或文件读取 Markdown（方便 CLI pipe 调用）
 * 生产实现：可直接调用 skill SDK 或 HTTP API
 */

import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { db } from '../storage/db.js'
import { getArg, isMainModule } from '../utils/cli.js'

export async function collectNews(options: {
  date?: string        // 默认今天
  markdown?: string    // 直接传入 Markdown，省去 stdin 读取
}): Promise<{ date: string, markdown: string }> {
  const date = options.date ?? new Date().toISOString().slice(0, 10)

  let markdown = options.markdown ?? ''

  // 如果没有直接传入内容，则从 stdin 读取
  if (!markdown) {
    markdown = await readFromStdin()
  }

  if (!markdown.trim()) {
    throw new Error('未收到新闻内容，请通过 stdin 或 markdown 参数传入')
  }

  // 存入数据库
  db.upsert({
    date,
    title: `AI日报 · ${date}`,
    newsMarkdown: markdown,
    status: 'pending',
  })

  console.log(`✅ 新闻已存储 [${date}]，内容长度：${markdown.length} 字符`)
  return { date, markdown }
}

function readFromStdin(): Promise<string> {
  return new Promise((resolve) => {
    if (process.stdin.isTTY) {
      // 交互终端：直接返回空
      resolve('')
      return
    }
    const lines: string[] = []
    const rl = readline.createInterface({ input: process.stdin })
    rl.on('line', line => lines.push(line))
    rl.on('close', () => resolve(lines.join('\n')))
  })
}

// --- 单独运行入口 ---
// 使用示例：
//   echo "# AI日报\n..." | pnpm module:news
//   pnpm module:news --file ./news.md
if (isMainModule('src/pipeline/news.ts')) {
  const filePath = getArg('--file')
  let markdown: string | undefined

  if (filePath) {
    markdown = fs.readFileSync(path.resolve(filePath), 'utf-8')
    console.log(`📄 从文件读取：${filePath}`)
  }

  const date = getArg('--date')

  collectNews({ markdown, date })
    .then(({ date }) => {
      console.log(`\n运行下一步：pnpm module:script --date ${date}`)
    })
    .catch((err) => {
      console.error('❌', err.message)
      process.exit(1)
    })
}

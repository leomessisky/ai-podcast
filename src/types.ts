export interface Episode {
  date: string           // "2026-04-30"
  title: string          // "AI日报 · 2026-04-30"
  intro: string          // 简介，< 200 字
  newsMarkdown: string   // 原始新闻 Markdown 报告
  script: string         // 播客对话稿（男：.../女：... 每行一句）
  blog: string           // Markdown 博客全文
  audioPath: string      // 音频文件路径
  audioDuration: number  // 时长（秒）
  audioSize?: number     // 文件大小（字节），用于 RSS enclosure
  status: 'pending' | 'processing' | 'done' | 'failed'
  error?: string
  createdAt: number
  updatedAt: number
}

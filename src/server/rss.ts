import type { Episode } from '../types.js'

export function generateRss(episodes: Episode[], baseUrl: string): string {
  const items = episodes.map(ep => `
    <item>
      <title><![CDATA[${ep.title}]]></title>
      <description><![CDATA[${ep.intro}]]></description>
      <pubDate>${new Date(ep.createdAt).toUTCString()}</pubDate>
      <guid>${baseUrl}/episode/${ep.date}</guid>
      <link>${baseUrl}/episode/${ep.date}</link>
      <enclosure
        url="${baseUrl}/audio/${ep.date}.mp3"
        type="audio/mpeg"
        length="${ep.audioSize ?? 0}"
      />
    </item>`).join('')

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd">
  <channel>
    <title>AI 播客日报</title>
    <description>每日 AI 新闻播客，自动生成</description>
    <link>${baseUrl}</link>
    <language>zh-cn</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    ${items}
  </channel>
</rss>`
}

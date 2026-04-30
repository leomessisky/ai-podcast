import fs from 'node:fs'
import path from 'node:path'
import { config } from '../config.js'
import type { Episode } from '../types.js'

function ensureDataDir() {
  fs.mkdirSync(config.data.dir, { recursive: true })
}

function readAll(): Episode[] {
  ensureDataDir()
  if (!fs.existsSync(config.data.episodesFile)) return []
  try {
    return JSON.parse(fs.readFileSync(config.data.episodesFile, 'utf-8')) as Episode[]
  }
  catch {
    console.warn('⚠️  episodes.json 解析失败，重置为空')
    return []
  }
}

function writeAll(episodes: Episode[]) {
  ensureDataDir()
  fs.writeFileSync(config.data.episodesFile, JSON.stringify(episodes, null, 2))
}

export const db = {
  list(): Episode[] {
    return readAll().sort((a, b) => b.createdAt - a.createdAt)
  },

  get(date: string): Episode | undefined {
    return readAll().find(e => e.date === date)
  },

  upsert(episode: Partial<Episode> & { date: string }) {
    const all = readAll()
    const idx = all.findIndex(e => e.date === episode.date)
    const now = Date.now()
    if (idx >= 0) {
      all[idx] = { ...all[idx], ...episode, updatedAt: now }
    }
    else {
      all.push({
        title: '',
        intro: '',
        newsMarkdown: '',
        script: '',
        blog: '',
        audioPath: '',
        audioDuration: 0,
        status: 'pending',
        createdAt: now,
        updatedAt: now,
        ...episode,
      })
    }
    writeAll(all)
  },
}

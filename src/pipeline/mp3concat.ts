/**
 * 纯 Node.js MP3 拼接
 * 原理：MP3 是帧序列，直接按字节拼接多个 MP3 文件即可
 * （ID3 tag 只保留第一个文件的，其余文件去掉头部 ID3 tag）
 */

import fs from 'node:fs'

/**
 * 跳过 ID3v2 tag，返回第一个 MP3 帧的偏移
 */
function skipId3v2(buf: Buffer): number {
  if (buf.length < 10) return 0
  // ID3v2 header: "ID3" + version(2) + flags(1) + size(4 syncsafe)
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) {
    const size = ((buf[6] & 0x7f) << 21)
      | ((buf[7] & 0x7f) << 14)
      | ((buf[8] & 0x7f) << 7)
      | (buf[9] & 0x7f)
    return 10 + size
  }
  return 0
}

/**
 * 拼接多个 MP3 Buffer
 * 保留第一个文件完整内容（含 ID3），其余文件跳过 ID3 头
 */
export function concatMp3Buffers(buffers: Buffer[]): Buffer {
  if (buffers.length === 0) throw new Error('no buffers to concat')
  if (buffers.length === 1) return buffers[0]

  const parts: Buffer[] = [buffers[0]]
  for (let i = 1; i < buffers.length; i++) {
    const offset = skipId3v2(buffers[i])
    parts.push(buffers[i].subarray(offset))
  }
  return Buffer.concat(parts)
}

/**
 * 从文件路径列表拼接 MP3
 */
export function concatMp3Files(inputPaths: string[], outputPath: string): void {
  const buffers = inputPaths.map(p => fs.readFileSync(p))
  const result = concatMp3Buffers(buffers)
  fs.writeFileSync(outputPath, result)
}

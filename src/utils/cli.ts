export function getArg(flag: string): string | undefined {
  const i = process.argv.indexOf(flag)
  return i !== -1 ? process.argv[i + 1] : undefined
}

export function isMainModule(suffix: string): boolean {
  return process.argv[1]?.replace(/\\/g, '/').endsWith(suffix) ?? false
}

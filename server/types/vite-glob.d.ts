export {}

declare global {
  interface ImportMeta {
    readonly glob: <T = string>(
      patterns: string | readonly string[],
      options: { query: '?raw', eager: true, import: 'default' },
    ) => Record<string, T>
  }
}

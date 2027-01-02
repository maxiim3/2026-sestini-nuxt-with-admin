// @ts-check
import js from '@eslint/js'
import stylistic from '@stylistic/eslint-plugin'
import tsPlugin from '@typescript-eslint/eslint-plugin'
import tsParser from '@typescript-eslint/parser'

const nodeAndWebGlobals = {
  AbortSignal: 'readonly',
  Blob: 'readonly',
  Buffer: 'readonly',
  DOMException: 'readonly',
  FormData: 'readonly',
  Headers: 'readonly',
  Intl: 'readonly',
  NodeJS: 'readonly',
  Request: 'readonly',
  Response: 'readonly',
  URL: 'readonly',
  URLSearchParams: 'readonly',
  console: 'readonly',
  crypto: 'readonly',
  fetch: 'readonly',
  process: 'readonly',
  setTimeout: 'readonly',
  clearTimeout: 'readonly',
}

export default [
  {
    ignores: [
      '.agents/**',
      '.claude/**',
      '.astro/**',
      '.benchmarks/**',
      '.data/**',
      '.vercel/**',
      '.worktrees/**',
      'dist/**',
      'node_modules/**',
      'playwright-report/**',
      'test-results/**',
      '**/*.astro',
      '**/*.svelte',
    ],
  },
  js.configs.recommended,
  stylistic.configs.recommended,
  {
    files: ['**/*.{js,mjs,cjs,ts,mts}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: nodeAndWebGlobals,
    },
  },
  {
    files: ['**/*.{ts,mts}'],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
      },
    },
    plugins: {
      '@typescript-eslint': tsPlugin,
    },
    rules: {
      ...tsPlugin.configs.recommended.rules,
      'no-undef': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['public/sw.js'],
    languageOptions: {
      globals: {
        ...nodeAndWebGlobals,
        caches: 'readonly',
        self: 'readonly',
      },
    },
  },
  {
    files: ['scripts/**/*.mjs', 'test/**/*.ts'],
    languageOptions: {
      globals: {
        ...nodeAndWebGlobals,
        document: 'readonly',
        window: 'readonly',
        localStorage: 'readonly',
        Storage: 'readonly',
        getComputedStyle: 'readonly',
        requestAnimationFrame: 'readonly',
      },
    },
  },
]

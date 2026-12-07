<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import MarkdownPreview from './MarkdownPreview.vue'

const props = defineProps<{ modelValue: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const { t } = useI18n()

const MAX_BODY_LENGTH = 100_000

const textarea = ref<HTMLTextAreaElement | null>(null)
const tab = ref<'write' | 'preview'>('write')

const overLimit = computed(() => props.modelValue.length > MAX_BODY_LENGTH)

function update(value: string): void {
  emit('update:modelValue', value)
}

function selectRange(start: number, end: number): void {
  const element = textarea.value

  if (!element) return

  element.focus()
  element.setSelectionRange(start, end)
}

// Wraps the selection (or inserts a placeholder) with the given markers.
function wrapSelection(before: string, after: string, placeholder: string): void {
  const element = textarea.value

  if (!element) {
    update(props.modelValue + before + placeholder + after)
    return
  }

  const start = element.selectionStart
  const end = element.selectionEnd
  const selection = props.modelValue.slice(start, end) || placeholder
  const next =
    props.modelValue.slice(0, start) + before + selection + after + props.modelValue.slice(end)

  update(next)
  selectRange(start + before.length, start + before.length + selection.length)
}

// Prepends a marker to every line touched by the selection.
function prefixLines(prefix: string): void {
  const element = textarea.value

  if (!element) {
    update(props.modelValue + prefix)
    return
  }

  const start = element.selectionStart
  const end = element.selectionEnd
  const lineStart = props.modelValue.lastIndexOf('\n', start - 1) + 1
  const lineEndMatch = props.modelValue.indexOf('\n', end)
  const lineEnd = lineEndMatch === -1 ? props.modelValue.length : lineEndMatch
  const block = props.modelValue.slice(lineStart, lineEnd)
  const next =
    props.modelValue.slice(0, lineStart) +
    block
      .split('\n')
      .map((line) => `${prefix}${line}`)
      .join('\n') +
    props.modelValue.slice(lineEnd)

  update(next)
  const lineCount = block.split('\n').length

  selectRange(lineStart + prefix.length, lineStart + prefix.length * lineCount)
}

function insertBlock(text: string): void {
  const element = textarea.value

  if (!element) {
    update(`${props.modelValue}\n\n${text}`)
    return
  }

  const start = element.selectionStart
  const end = element.selectionEnd
  const selection = props.modelValue.slice(start, end)
  const inserted = selection || text
  const before = start === 0 || props.modelValue[start - 1] === '\n' ? '' : '\n\n'
  const after = end === props.modelValue.length || props.modelValue[end] === '\n' ? '' : '\n\n'
  const next =
    props.modelValue.slice(0, start) + before + inserted + after + props.modelValue.slice(end)

  update(next)
  selectRange(start + before.length, start + before.length + inserted.length)
}

interface EditorTool {
  label: string
  title: string
  strong?: boolean
  run: () => void
}

const tools = computed<EditorTool[]>(() => [
  { label: 'H2', title: t('editor.tools.heading'), run: () => prefixLines('## ') },
  {
    label: 'B',
    title: t('editor.tools.bold'),
    strong: true,
    run: () => wrapSelection('**', '**', t('editor.placeholders.bold')),
  },
  {
    label: 'I',
    title: t('editor.tools.italic'),
    run: () => wrapSelection('_', '_', t('editor.placeholders.italic')),
  },
  {
    label: 'S',
    title: t('editor.tools.strikethrough'),
    run: () => wrapSelection('~~', '~~', t('editor.placeholders.struck')),
  },
  {
    label: '<>',
    title: t('editor.tools.inlineCode'),
    run: () => wrapSelection('`', '`', t('editor.placeholders.code')),
  },
  {
    label: '{ }',
    title: t('editor.tools.codeBlock'),
    run: () => insertBlock('```\n' + t('editor.placeholders.codeBlock') + '\n```'),
  },
  {
    label: '🔗',
    title: t('editor.tools.link'),
    run: () => wrapSelection('[', '](https://example.com)', t('editor.placeholders.linkText')),
  },
  { label: '•', title: t('editor.tools.bulletList'), run: () => prefixLines('- ') },
  { label: '1.', title: t('editor.tools.numbered'), run: () => prefixLines('1. ') },
  { label: '❝', title: t('editor.tools.quote'), run: () => prefixLines('> ') },
  { label: '—', title: t('editor.tools.rule'), run: () => insertBlock('---') },
])
</script>

<template>
  <div class="markdown-editor">
    <div class="markdown-editor-tabs" role="tablist" :aria-label="t('editor.modeAria')">
      <button
        type="button"
        role="tab"
        :aria-selected="tab === 'write'"
        class="markdown-editor-tab"
        @click="tab = 'write'"
      >
        {{ t('editor.write') }}
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="tab === 'preview'"
        class="markdown-editor-tab"
        @click="tab = 'preview'"
      >
        {{ t('editor.preview') }}
      </button>
    </div>

    <template v-if="tab === 'write'">
      <div class="markdown-editor-toolbar" role="toolbar" :aria-label="t('editor.formattingAria')">
        <button
          v-for="tool in tools"
          :key="tool.title"
          type="button"
          class="markdown-editor-tool"
          :class="{ strong: tool.strong }"
          :title="tool.title"
          :aria-label="tool.title"
          @click="tool.run()"
        >
          {{ tool.label }}
        </button>
      </div>

      <textarea
        ref="textarea"
        class="markdown-editor-input"
        rows="12"
        :value="modelValue"
        :aria-invalid="overLimit"
        @input="update(($event.target as HTMLTextAreaElement).value)"
      />

      <p class="markdown-editor-count" :class="{ over: overLimit }">
        {{ modelValue.length.toLocaleString() }} / {{ MAX_BODY_LENGTH.toLocaleString() }}
      </p>
    </template>

    <MarkdownPreview v-else :source="modelValue" class="markdown-editor-preview" />
  </div>
</template>

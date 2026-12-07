<script setup lang="ts">
import { computed } from 'vue'
import { renderMarkdown } from '../utils/markdown'

// The source is rendered through markdown-it (html disabled) and DOMPurify
// before it reaches v-html; this is the only place the app uses v-html.
const props = defineProps<{ source: string }>()

const html = computed(() => renderMarkdown(props.source))
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -- sanitized by renderMarkdown -->
  <div class="markdown-body" v-html="html" />
</template>

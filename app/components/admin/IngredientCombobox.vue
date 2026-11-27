<script setup lang="ts">
const props = defineProps<{
  placeholder?: string
  extraNames?: string[]
}>()

const model = defineModel<string[]>({ required: true })
const { data: ingredients } = useAdminEntity('ingredient')
const customItems = ref<string[]>([])

function normalize(value: string) {
  return value.trim().toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

const options = computed<string[]>(() => {
  const byKey = new Map<string, string>()
  const sources = [
    ...(ingredients.value ?? []).filter(i => !i.archivedAt).map(i => i.name),
    ...(props.extraNames ?? []),
    ...model.value,
    ...customItems.value,
  ]
  for (const raw of sources) {
    const name = raw.trim()
    if (!name) continue
    const key = normalize(name)
    if (!byKey.has(key)) byKey.set(key, name)
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }))
})

function onCreate(raw: string) {
  const trimmed = raw.trim()
  if (!trimmed) return
  const key = normalize(trimmed)
  const existing = options.value.find(item => normalize(item) === key)
  const target = existing ?? trimmed
  if (!existing && !customItems.value.some(item => normalize(item) === key)) {
    customItems.value.push(target)
  }
  if (!model.value.some(item => normalize(item) === key)) {
    model.value = [...model.value, target]
  }
}
</script>

<template>
  <UInputMenu
    v-model="model"
    :items="options"
    multiple
    create-item="always"
    :placeholder="placeholder ?? 'Rechercher ou ajouter un ingrédient…'"
    icon="i-lucide-search"
    class="w-full"
    @create="onCreate"
  >
    <template #create-item-label="{ item }">
      Créer « {{ item }} »
    </template>
    <template #empty>
      Aucun ingrédient trouvé.
    </template>
  </UInputMenu>
</template>

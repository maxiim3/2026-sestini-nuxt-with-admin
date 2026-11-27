<script setup lang="ts">
const promises = [
  {
    icon: 'i-lucide-wheat',
    title: 'Une pâte qui prend son temps',
    text: 'Elle lève plusieurs jours pour une texture moelleuse, aérienne et croustillante.',
  },
  {
    icon: 'i-lucide-flame',
    title: 'Cuite au feu de bois',
    text: 'Façonnée à la main dans la pure tradition italienne, cuite au four à bois.',
  },
  {
    icon: 'i-lucide-salad',
    title: 'Des produits frais et locaux',
    text: 'Des ingrédients de saison et des producteurs locaux pour chaque garniture.',
  },
]
</script>

<template>
  <section
    aria-labelledby="pourquoi-title"
    class="bg-prod-base-100 px-4 py-16 text-prod-primary md:py-24"
  >
    <div class="mx-auto flex max-w-4xl flex-col items-center gap-8 text-center">
      <SiteProdSectionTitle id="pourquoi-title">
        Le vrai goût de la pizza italienne
      </SiteProdSectionTitle>

      <ul class="grid w-full gap-10 md:grid-cols-3 md:gap-6">
        <li
          v-for="(item, index) in promises"
          :key="item.title"
          class="prod-fade-up flex flex-col items-center gap-3"
          :style="{ animationDelay: `${index * 80}ms` }"
        >
          <UIcon
            :name="item.icon"
            aria-hidden="true"
            class="size-10 text-spice-500"
          />
          <h3 class="font-cinzel text-base font-semibold uppercase md:text-lg">
            {{ item.title }}
          </h3>
          <p class="max-w-xs text-sm md:text-base">
            {{ item.text }}
          </p>
        </li>
      </ul>
    </div>
  </section>
</template>

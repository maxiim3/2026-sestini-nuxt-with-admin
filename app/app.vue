<template>
  <UApp>
    <NuxtLoadingIndicator
      color="#b96f0e"
      :height="3"
    />
    <NuxtPwaManifest />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>

<template>
  <NuxtLoadingIndicator
    color="#945407"
    :height="3"
  />
  <NuxtPwaManifest />
  <NuxtRouteAnnouncer />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>

import { defineMiddleware } from 'astro:middleware'
import { guardRequest } from '../server/utils/site-guard'

export const onRequest = defineMiddleware((context, next) =>
  guardRequest(context.request, next),
)

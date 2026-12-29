import { defineConfig, minimal2023Preset as preset } from '@vite-pwa/assets-generator/config'

// The logo already fills its square, so no white border is added around it.
export default defineConfig({
  preset: { ...preset, png: { compressionLevel: 9, quality: 100 }, transparent: { ...preset.transparent, padding: 0 }, maskable: { ...preset.maskable, padding: 0 }, apple: { ...preset.apple, padding: 0 } },
  images: ['public/logo.svg'],
})

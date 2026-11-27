import { fileURLToPath } from 'node:url'
import tailwindcss from 'tailwindcss'

export default {
  plugins: [tailwindcss(fileURLToPath(new URL('./tailwind.config.js', import.meta.url)))],
}

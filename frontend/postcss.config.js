import { fileURLToPath } from 'node:url'
import tailwindcss from 'tailwindcss'

const scaleFontSizes = {
  postcssPlugin: 'scale-font-sizes',
  OnceExit(root) {
    root.walkDecls('font-size', (declaration) => {
      if (/^(?:\d*\.)?\d+(?:px|rem)$/.test(declaration.value)) {
        declaration.value = `calc(${declaration.value} * var(--font-size-scale, 1))`
      }
    })
  },
}

export default {
  plugins: [
    tailwindcss(fileURLToPath(new URL('./tailwind.config.js', import.meta.url))),
    scaleFontSizes,
  ],
}

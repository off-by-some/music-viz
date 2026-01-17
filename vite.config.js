import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { removeModuleType } from './vite-plugin-remove-module-type.js';

export default defineConfig({
  plugins: [viteSingleFile(), removeModuleType()],
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        main: './music-viz.html'
      }
    }
  },
  base: './'
});

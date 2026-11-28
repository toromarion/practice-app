import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
// GitHub Pages serves this app under /practice-app/. CI passes the real path via BASE_PATH.
const base=process.env.BASE_PATH||'/practice-app/';
export default defineConfig({base,plugins:[react()],resolve:{alias:{'@':path.resolve(import.meta.dirname)}},server:{host:'127.0.0.1',port:5173,strictPort:true},build:{outDir:'dist',emptyOutDir:true}});

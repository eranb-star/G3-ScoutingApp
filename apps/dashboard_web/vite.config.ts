import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react(), {name:"competition-offline-shell",generateBundle(_options,bundle){const files=new Set<string>();const visit=(name:string)=>{if(files.has("/"+name))return;const item=bundle[name];if(!item)return;files.add("/"+name);if(item.type==="chunk"){item.imports.forEach(visit);const meta=(item as any).viteMetadata;meta?.importedCss?.forEach((f:string)=>files.add("/"+f));meta?.importedAssets?.forEach((f:string)=>files.add("/"+f));}};Object.values(bundle).filter(x=>x.type==="chunk"&&(x.isEntry||x.name==="main")).forEach(x=>visit(x.fileName));this.emitFile({type:"asset",fileName:"offline-shell.json",source:JSON.stringify({files:[...files]})});}}],
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});

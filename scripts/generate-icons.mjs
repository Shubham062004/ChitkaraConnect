import { mkdir, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";
import opentype from "opentype.js";

const source = "assets/app-icon.png";
const bg = "#0D0B18";
const tagline = "Your Campus. Your People. Your Circle.";
await mkdir("public/icons", { recursive: true });
const { data, info } = await sharp(source).ensureAlpha().raw().toBuffer({resolveWithObject:true});
const { width, height } = info;
// The source tile is uniform. Recover coverage at antialiased edges.
const base = data.subarray((width * 40 + width/2)*4, (width * 40 + width/2)*4+3);
const tile = [...base];
for (let i=0; i<data.length; i+=4) {
  const coverage = Math.min(1, Math.max(0,(data[i+2]-tile[2])/206));
  if (coverage) for (let j=0; j<3; j++) {
    data[i+j] = Math.min(255, Math.max(0, tile[j]+(data[i+j]-tile[j])/coverage));
  }
  data[i+3] = Math.round(data[i+3]*coverage);
}
const mark = await sharp(data,{raw:{width,height,channels:4}}).trim({threshold:2}).png().toBuffer();
const square = await sharp(mark).resize(512,512,{fit:"contain",background:"#0000"}).png().toBuffer();
await writeFile("assets/logo-icon.png",square);
await writeFile("public/icons/logo-icon.png",square);
const icons = [];
for (const [name,size] of [["icon-192",192],["icon-512",512],["apple-touch-icon",180],["maskable-512",512]]) {
  const src = "/icons/"+name+".png";
  const mask = name.startsWith("maskable");
  const input = await sharp(source).resize(mask ? 408 : size).png().toBuffer();
  await sharp({create:{width:size,height:size,channels:4,background: mask || size===180 ? bg : "#0000"}})
    .composite([{input}]).png().toFile("public"+src);
  icons.push({src,sizes:size+"x"+size,type:"image/png",purpose:mask?"maskable":"any"});
}
await writeFile("public/manifest.webmanifest",JSON.stringify({
  name:"ChitConnect",short_name:"ChitConnect",description:tagline,start_url:"/",
  display:"standalone",theme_color:bg,background_color:bg,icons
},null,2)+"\n");

// ICO directory with three embedded PNGs.
const sizes = [16,32,48];
const directory = Buffer.alloc(6+16*sizes.length);
directory.writeUInt16LE(1,2);
directory.writeUInt16LE(sizes.length,4);
const chunks = [directory];
let offset = directory.length;
for (const [i,size] of sizes.entries()) {
  const png = await sharp(source).resize(size).png().toBuffer();
  const at = 6+i*16;
  directory[at]=directory[at+1]=size;
  directory.writeUInt16LE(1,at+4);
  directory.writeUInt16LE(32,at+6);
  directory.writeUInt32LE(png.length,at+8);
  directory.writeUInt32LE(offset,at+12);
  offset+=png.length;
  chunks.push(png);
}
await writeFile("public/favicon.ico",Buffer.concat(chunks));

async function font(weight) {
  const bytes = await readFile("node_modules/@fontsource/poppins/files/poppins-latin-"+weight+"-normal.woff");
  return opentype.parse(Uint8Array.from(bytes).buffer);
}
const bold=await font(700), regular=await font(400);
const path=(font,text,x,y,size,fill)=>'<path fill="'+fill+'" d="'+font.getPath(text,x,y,size).toPathData()+'"/>';
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">'+
  '<defs><linearGradient id="g"><stop stop-color="#8B5CF6"/><stop offset="1" stop-color="#D946EF"/></linearGradient></defs>'+
  '<rect width="100%" height="100%" fill="'+bg+'"/>'+
  path(bold,"Chit",385,329,101,"white")+path(bold,"Connect",385+bold.getAdvanceWidth("Chit",101),329,101,"url(#g)")+
  path(regular,tagline,390,395,32,"#c7c5d4")+'</svg>';
await sharp(Buffer.from(svg)).composite([{input:await sharp(square).resize(244).toBuffer(),top:193,left:88}]).png().toFile("public/og-image.png");

const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file.split('?')[0]),'utf8').trim();
const standalone=read('index.html')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,file)=>'<style>\n'+read(file)+'\n</style>')
  .replace(/<script src="([^"]+)"><\/script>/g,(_,file)=>'<script>\n'+read(file)+'\n</script>');
fs.writeFileSync(path.join(__dirname,'Pocket Rogue.html'),standalone+'\n');

#!/usr/bin/env python3
"""Inline src/*.js and the generated models into a single index.html."""
import re,json,os,sys
R=os.path.dirname(os.path.abspath(__file__));rd=lambda p:open(os.path.join(R,p),encoding='utf8').read()
js=rd('src/game.js')
for _ in range(3): js=re.sub(r'^//@@(\S+)\n',lambda m:rd('src/'+m[1])+'\n',js,flags=re.M)
assets='window.ASSETS={'+','.join('%s:%s'%(n,rd('assets/%s.json'%n).replace('</','<\\/')) for n in ('horse','rider','props') if os.path.exists(os.path.join(R,'assets/%s.json'%n)))+'};'
open(os.path.join(R,'build_game.js'),'w').write(js)
out=rd('src/page.html').replace('<!--SCRIPTS-->','<script>'+assets+'</script>\n<script>'+js+'</script>')
open(os.path.join(R,'index.html'),'w',encoding='utf8').write(out);print('index.html',len(out)//1024,'KB')

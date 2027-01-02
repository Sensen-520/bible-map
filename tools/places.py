#!/usr/bin/env python3
"""地點頁：把 tools/places.json（從地圖的卡片取出來的資料）做成 place/<地點>/index.html、place/index.html 和 sitemap.xml。
用法：python3 tools/places.py。地圖的圖片是 place/<地點>/map.webp。"""
import json,re,hashlib,html,os
from urllib.parse import quote
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
S='https://biblethennow.com/';esc=html.escape
D=json.load(open(R+'tools/places.json'));BOOK=D['books'];PL={p['id']:p for p in D['p']}
AB={b[1]:i for i,b in enumerate(BOOK)}
# 每一頁第一句話：現在在哪裡
NOW={
'jerusalem':'現在也叫<b>耶路撒冷</b>，古城在現在的老城和南邊的大衛城一帶',
'bethlehem-1':'現在也叫<b>伯利恆</b>，在<b>約旦河西岸</b>，耶路撒冷的南邊',
'nazareth':'現在也叫<b>拿撒勒</b>，在<b>以色列</b>北部',
'capernaum':'在<b>以色列</b>的<b>加利利海北岸</b>，現在看得到遺址',
'jericho-1':'現在也叫<b>耶利哥</b>，在<b>約旦河西岸</b>',
'bethany-1':'現在是<b>約旦河西岸的艾扎里耶</b>，在耶路撒冷東邊',
'golgotha':'傳統認定在<b>耶路撒冷的聖墓教堂</b>，學者還有別的看法',
'gethsemane':'在<b>耶路撒冷</b>老城東邊，橄欖山的山腳下',
'mount-of-olives':'在<b>耶路撒冷東邊</b>，隔著汲淪溪和老城相對',
'samaria-1':'現在是<b>約旦河西岸的塞巴斯蒂亞</b>',
'hebron':'現在也叫<b>希伯崙</b>，在<b>約旦河西岸</b>，耶路撒冷的南邊',
'beersheba-1':'現在是<b>以色列的貝爾謝巴</b>',
'shechem':'現在是<b>約旦河西岸的納布盧斯</b>',
'bethel-1':'現在是<b>約旦河西岸的拜廷</b>，在耶路撒冷北邊',
'joppa':'現在是<b>以色列的雅法</b>，屬於特拉維夫',
'caesarea':'現在也叫<b>凱撒利亞</b>，在<b>以色列</b>的地中海邊',
'caesarea-philippi':'現在是<b>戈蘭高地的巴尼亞斯</b>',
'bethsaida-1':'大概在<b>加利利海的東北角</b>，位置有兩種說法',
'cana':'大概在<b>以色列</b>，<b>拿撒勒的北邊</b>，位置有兩種說法',
'sea-of-galilee':'現在叫<b>太巴列湖</b>，在<b>以色列</b>北部',
'jordan':'現在也叫<b>約旦河</b>，從北邊流進加利利海，再往南流到死海',
'salt-sea':'聖經裡的鹽海就是現在的<b>死海</b>，東邊是約旦，西邊是以色列和約旦河西岸',
'red-sea-1':'現在的紅海在<b>埃及和沙烏地阿拉伯之間</b>；以色列人過海的地點不確定',
'mount-sinai':'傳統認定是<b>埃及西奈半島南部</b>的一座山，學者還有別的看法',
'mount-nebo':'在<b>約旦</b>，<b>馬代巴的西北邊</b>',
'mount-carmel':'在<b>以色列</b>，<b>海法的旁邊</b>',
'mount-tabor':'現在也叫<b>他泊山</b>，在<b>以色列</b>北部',
'mount-hermon':'現在也叫<b>黑門山</b>，在<b>黎巴嫩和敘利亞的交界</b>',
'sodom':'<b>確切位置不知道</b>，傳統說在死海南邊一帶',
'damascus':'現在也叫<b>大馬士革</b>，是<b>敘利亞</b>的首都',
'tyre':'現在是<b>黎巴嫩的提爾（蘇爾）</b>',
'antioch-1':'現在是<b>土耳其的安塔基亞</b>',
'tarsus':'現在是<b>土耳其的塔爾蘇斯</b>',
'ephesus':'現在是<b>土耳其的塞爾丘克</b>',
'smyrna':'現在是<b>土耳其的伊茲密爾</b>',
'pergamum':'現在是<b>土耳其的貝爾加馬</b>',
'thyatira':'現在是<b>土耳其的阿克希薩爾</b>',
'sardis':'在<b>土耳其</b>，<b>薩利赫利的西邊</b>',
'philadelphia':'現在是<b>土耳其的阿拉謝希爾</b>',
'laodicea':'在<b>土耳其</b>，<b>代尼茲利的北邊</b>',
'patmos':'現在是<b>希臘的帕特摩斯島</b>',
'philippi':'在<b>希臘</b>，<b>卡瓦拉的北邊</b>',
'thessalonica':'現在是<b>希臘的塞薩洛尼基</b>',
'athens':'現在也叫<b>雅典</b>，是<b>希臘</b>的首都',
'corinth':'現在是<b>希臘的科林斯</b>',
'rome':'現在也叫<b>羅馬</b>，是<b>義大利</b>的首都',
'babylon-1':'在<b>伊拉克</b>，<b>希拉的北邊</b>',
'nineveh':'現在是<b>伊拉克的摩蘇爾</b>',
'ur-1':'在<b>伊拉克</b>，<b>納西里耶的西南邊</b>',
'haran':'在<b>土耳其</b>，<b>尚勒烏爾法的南邊</b>'}
H1={'salt-sea':'聖經裡的死海在哪裡？','red-sea-1':'聖經裡的紅海在哪裡？','sea-of-galilee':'加利利海現在在哪裡？','antioch-1':'敘利亞的安提阿現在在哪裡？'}
for i in ('golgotha','mount-of-olives','gethsemane','mount-nebo','mount-carmel','mount-tabor','mount-hermon','mount-sinai','jordan','sodom','bethsaida-1','cana'): H1[i]=PL[i]['n']+'在哪裡？'
GROUP=[('耶路撒冷和附近','jerusalem golgotha gethsemane mount-of-olives bethany-1 bethlehem-1 jericho-1'),
('加利利和北邊','nazareth cana capernaum bethsaida-1 sea-of-galilee mount-tabor mount-carmel caesarea-philippi mount-hermon tyre damascus'),
('以色列和約旦河','samaria-1 shechem bethel-1 hebron beersheba-1 joppa caesarea jordan salt-sea sodom mount-nebo'),
('啟示錄的七教會和拔摩','ephesus smyrna pergamum thyatira sardis philadelphia laodicea patmos'),
('保羅走過的城','tarsus antioch-1 philippi thessalonica athens corinth rome'),
('埃及和西奈','red-sea-1 mount-sinai'),
('兩河流域','ur-1 haran babylon-1 nineveh')]
assert sorted(i for _,l in GROUP for i in l.split())==sorted(PL)==sorted(NOW)
slug=lambda i:re.sub(r'-1$','',i)
h1=lambda i:H1.get(i) or PL[i]['n']+('在哪裡？' if PL[i]['same'] else '現在在哪裡？')
plain=lambda s:re.sub('<[^>]*>','',s)
T={}
def verse(b,c,v):
    if b not in T: T[b]=json.load(open(f'{R}data/t/{b}.json'))['c']
    s=re.sub(r'\{\d+\|([^}]*)\}',r'\1',T[b][c-1][v-1]);assert not re.search(r'[{}|]',s),(b,c,v,s);return s
def first(ref):
    """每一處經文：三節以內全放，更長的只放第一節"""
    out=[]
    for part in ref.split('；'):
        ab,rest=part.split(' ',1);b=AB[ab];c=None
        for seg in rest.split('、')[:1]:
            m=re.match(r'(?:(\d+):)?(\d+)(?:–(?:(\d+):)?(\d+))?$',seg);c=int(m[1] or c);a=int(m[2]);z=int(m[4]) if m[4] and not m[3] else a
            out.append((b,c,a,z if z-a<3 else a))
    return out
def verses(p):
    l=[]
    for _,r in p['ev']:
        for x in first(r):
            if x not in l: l.append(x)
    l=l[:5];have={(b,c,v) for b,c,a,z in l for v in range(a,z+1)}
    rest=[(n//1000000,n//1000%1000,n%1000) for n in p['vs']];rest=[x for x in rest if x not in have and verse(*x)];names=[p['n'],*[w for w in p['v'] if len(w)>1]];rest=[x for x in rest if any(w in verse(*x) for w in names)] or rest;k=min(len(rest),max(0,4-len(l)))
    l+=[(b,c,v,v) for b,c,v in (rest[int((j+.5)*len(rest)/k)] for j in range(k))]
    return sorted(l)
def chip(go,n,sm,here):
    t=go[2:] if go.startswith('p=') else None
    u=f'../{slug(t)}/' if t in PL else '../../#'+quote(go,safe='=&.,:')
    return f'<a class="t" href="{u}">{esc(n)}{f"<small>{esc(sm)}</small>" if sm else ""}</a>'
HEAD='''<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>%(title)s</title>
<meta name="description" content="%(desc)s">
<meta name="theme-color" content="#ffffff">
<script>try { if (localStorage.getItem('bible-map-night')) { document.documentElement.classList.add('night'); document.querySelector('meta[name=theme-color]').content = '#1d252a'; } } catch (e) { }</script>
<link rel="canonical" href="%(url)s">
<meta property="og:type" content="article">
<meta property="og:url" content="%(url)s">
<meta property="og:title" content="%(title)s">
<meta property="og:description" content="%(desc)s">
<meta property="og:image" content="%(img)s">
<link rel="icon" href="%(up)sicons/favicon.png" type="image/png">
<link rel="apple-touch-icon" href="%(up)sicons/icon-180.png">
<link rel="stylesheet" href="%(up)splace/place.css?v=%(css)s">
</head>
<body>
<header><a class="home" href="%(up)s">聖經古今地圖</a><a href="%(up)s">打開地圖</a></header>
<main>
'''
CSS=hashlib.md5(open(R+'place/place.css','rb').read()).hexdigest()[:8]
def page(p):
    i=p['id'];n=p['n'];t=h1(i);d=plain(NOW[i])
    desc=f"{'' if i in ('salt-sea','red-sea-1') else n}{d}。{'；'.join(e[0].replace('；','，') for e in p['ev'][:3])}。看地圖、經文和附近的聖經地點。"
    o=HEAD%dict(title=esc(t.replace('各各他','各各他（髑髏地）')+'｜聖經古今地圖'),desc=esc(desc),url=f'{S}place/{slug(i)}/',img=f'{S}place/{slug(i)}/map.webp',up='../../',css=CSS)
    go='../../#'+quote('p='+i,safe='=')
    lat=f'<span class="lat" lang="en">{esc(p["lat"])}</span>' if p['lat'] and i!='red-sea-1' else ''
    o+=f'<h1>{esc(t)}</h1>\n<p class="now">{NOW[i]}。{lat}</p>\n<a href="{go}"><img src="map.webp" width="780" height="624" alt="{esc(n)}在地圖上的位置"></a>\n<a class="go" href="{go}">在地圖上看{esc(n)}</a>\n'
    o+='<h2>聖經裡的事</h2>\n'+''.join(f'<p class="e">{esc(a)} <small>{esc(r)}</small></p>\n' for a,r in p['ev'])
    for x in p['notes']:
        if x.startswith(('也寫作','離耶路撒冷')): o+=f'<p class="note">{esc(x)}</p>\n'
    o+='<h2>經文</h2>\n'
    for b,c,a,z in verses(p):
        r=f'{c}:{a}'+(f'–{z}' if z>a else '')
        o+=f'<a class="q" href="../../#v={quote(BOOK[b][1]+" "+str(c)+":"+str(a)+("-"+str(z) if z>a else ""),safe=":-")}"><small>{BOOK[b][0]} {r}</small>{esc("".join(verse(b,c,v) for v in range(a,z+1)))}</a>\n'
    if len(p['vs'])>4: o+=f'<p class="note">聖經裡一共有 {len(p["vs"])} 節提到{esc(n)}，<a href="{go}">在地圖裡可以全部看到</a>。</p>\n'
    near=False
    for s in p['secs']:
        if s['h'].startswith('聖經裡提到'): continue
        near|=s['h'].startswith('附近');o+=f'<h2>{esc(s["h"])}</h2>\n<p class="ts">'+''.join(chip(*x,i) for x in s['items'][:12])+'</p>\n'
    g,l=next((g,l.split()) for g,l in GROUP if i in l.split());k=[x for x in l if x!=i]
    if k: o+=f'<h2>{g}</h2>\n<p class="ts">'+''.join(chip('p='+x,PL[x]['n'],'',i) for x in k)+'</p>\n'
    return o+'</main>\n<footer><a href="../">全部 50 個地點</a><p>經文是 1919 年的和合本。古城的位置以學者常用的看法為準，不確定的會寫出來。</p></footer>\n</body>\n</html>\n'
def index():
    t='聖經地名現在在哪裡？50 個常讀到的地點';o=HEAD%dict(title=t+'｜聖經古今地圖',desc='耶路撒冷、伯利恆、以弗所、哥林多、巴比倫……聖經裡常讀到的 50 個地點，現在在哪一國、哪一個城市，附地圖和經文。',url=S+'place/',img=S+'icons/icon-512.png',up='../',css=CSS)
    o+=f'<h1>{t}</h1>\n<a class="go" href="../">打開整張地圖</a>\n'
    for g,l in GROUP: o+=f'<h2>{g}</h2>\n<ul>'+''.join(f'<li><a href="{slug(i)}/"><b>{esc(PL[i]["n"])}</b><span>{plain(NOW[i])}</span></a></li>' for i in l.split())+'</ul>\n'
    return o+'</main>\n<footer><p>地圖上還有一千多個聖經裡的地點，打名字就找得到。</p></footer>\n</body>\n</html>\n'
for p in D['p']:
    d=R+'place/'+slug(p['id']);os.makedirs(d,exist_ok=True);open(d+'/index.html','w').write(page(p))
open(R+'place/index.html','w').write(index())
open(R+'sitemap.xml','w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join(f'  <url><loc>{S}{u}</loc></url>\n' for u in ['','place/']+[f'place/{slug(i)}/' for _,l in GROUP for i in l.split()])+'</urlset>\n')
print(len(D['p']),'頁')

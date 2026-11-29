from PIL import Image, ImageDraw, ImageFont, ImageOps, ImageEnhance
from pathlib import Path
from functools import lru_cache
import base64, io, re, sys

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'public/cinematic/screens'
OUT.mkdir(parents=True,exist_ok=True)
PHOTOS=Path(sys.argv[1])
FONT=ROOT/'scripts/screen-assets/fonts'
FG='#f1f1f1'; MUTED='#b3b3b3'; BG='#121212'; PANEL='#191919'; BORDER='#2c2c2c'; FIELD='#222222'
BLUE='#349af4'; GOLD='#f6bd4f'; GREEN='#38cc74'; PURPLE='#ae77f1'
@lru_cache(None)
def font(size,weight='Regular'):
    return ImageFont.truetype(str(FONT/('Ubuntu-'+weight+'.ttf')),size)
def txt(d,x,y,s,size=16,color=FG,weight='Regular',anchor='lt'):
    d.text((x,y),s,font=font(size,weight),fill=color,anchor=anchor)
def rect(d,x,y,w,h,fill=PANEL,outline=BORDER,r=12):
    d.rounded_rectangle((x,y,x+w,y+h),r,fill,outline,width=1)
def line(d,x,y,x2,y2,c=BORDER,w=1):
    d.line((x,y,x2,y2),fill=c,width=w)
def icon(d,x,y,name,c=MUTED,s=16):
    def l(points): d.line([(x+round(a*s/24),y+round(b*s/24)) for a,b in points],fill=c,width=max(1,round(s/10)),joint='curve')
    def box(a,b,e,f,r=2): d.rounded_rectangle((x+a*s/24,y+b*s/24,x+e*s/24,y+f*s/24),r,outline=c,width=max(1,round(s/10)))
    def circ(a,b,e,f): d.ellipse((x+a*s/24,y+b*s/24,x+e*s/24,y+f*s/24),outline=c,width=max(1,round(s/10)))
    if name=='grid':
        for a in [3,13]:
            for b in [3,13]: box(a,b,a+7,b+7,1)
    elif name=='person': circ(8,2,16,10);l([(4,22),(4,18),(8,14),(16,14),(20,18),(20,22)])
    elif name=='folder': l([(2,5),(9,5),(12,8),(22,8),(22,21),(2,21),(2,5)])
    elif name=='play': circ(2,2,22,22);l([(10,7),(16,12),(10,17),(10,7)])
    elif name=='calendar': box(3,5,21,22);l([(7,2),(7,8)]);l([(17,2),(17,8)]);l([(3,10),(21,10)])
    elif name=='wallet': box(2,5,22,20);l([(2,9),(22,9)]);l([(15,14),(19,14)])
    elif name=='menu': 
        for b in [5,12,19]: l([(3,b),(21,b)])
    elif name=='search': circ(3,3,15,15);l([(14,14),(21,21)])
    elif name=='check': circ(2,2,22,22);l([(7,12),(11,16),(17,8)])
    elif name=='eye': l([(2,12),(7,6),(12,4),(17,6),(22,12),(17,18),(12,20),(7,18),(2,12)]);circ(9,9,15,15)
    elif name=='clap': box(3,9,21,22);l([(3,9),(2,4),(20,1),(21,6),(3,9)]);l([(7,3),(10,7)])
    elif name=='comment': l([(3,3),(21,3),(21,17),(10,17),(5,22),(5,17),(3,17),(3,3)])
    elif name=='file': l([(5,2),(15,2),(21,8),(21,22),(5,22),(5,2)]);l([(15,2),(15,8),(21,8)])
    elif name=='layers': l([(2,7),(12,2),(22,7),(12,12),(2,7)]);l([(2,12),(12,17),(22,12)]);l([(2,17),(12,22),(22,17)])
    elif name=='clock': circ(2,2,22,22);l([(12,5),(12,12),(17,15)])
    elif name=='plus': l([(12,4),(12,20)]);l([(4,12),(20,12)])
    elif name=='chevron': l([(9,4),(16,12),(9,20)])
    elif name=='left': l([(15,4),(8,12),(15,20)])
    elif name=='volume': l([(2,9),(7,9),(13,4),(13,20),(7,15),(2,15),(2,9)]);l([(17,8),(20,12),(17,16)])
    elif name=='fullscreen': l([(3,9),(3,3),(9,3)]);l([(15,3),(21,3),(21,9)]);l([(21,15),(21,21),(15,21)]);l([(9,21),(3,21),(3,15)])
    elif name=='more':
        for a in [5,12,19]: circ(11,a-1,13,a+1)
    elif name=='external': l([(12,3),(21,3),(21,12)]);l([(21,3),(10,14)]);l([(9,5),(3,5),(3,21),(19,21),(19,15)])
    elif name=='settings': l([(3,6),(21,6)]);l([(3,17),(21,17)]);circ(6,3,12,9);circ(13,14,19,20)
    else: box(4,4,20,20)
def button(d,x,y,w,h,label,primary=True,ico=None,size=15):
    rect(d,x,y,w,h,'#f0f0f0' if primary else FIELD,'#ededed' if primary else BORDER,12)
    c='#111111' if primary else FG
    if ico: icon(d,x+15,y+(h-17)//2,ico,c,17)
    txt(d,x+w/2+(8 if ico else 0),y+h/2,label,size,c,'Bold','mm')
def photo(im,name,x,y,w,h,r=10,centering=(.5,.5),zoom=1):
    with Image.open(PHOTOS/(name+'.jpg')) as source:
        source=ImageOps.exif_transpose(source).convert('RGB')
        if zoom>1:
            nw,nh=round(source.width/zoom),round(source.height/zoom)
            left=(source.width-nw)//2;top=(source.height-nh)//2
            source=source.crop((left,top,left+nw,top+nh))
        tile=ImageOps.fit(source,(w,h),Image.Resampling.LANCZOS,centering=centering)
    mask=Image.new('L',(w,h)); ImageDraw.Draw(mask).rounded_rectangle((0,0,w-1,h-1),r,fill=255)
    im.paste(tile,(x,y),mask)
def logo(im,x,y,w):
    raw=(ROOT/'public/brand/roteiva-wordmark-white.svg').read_text()
    data=re.search(r'data:image/png;base64,([^"]+)',raw).group(1)
    source=Image.open(io.BytesIO(base64.b64decode(data))).convert('RGBA').crop((210,469,870,611))
    source=source.resize((w,round(w*142/660)),Image.Resampling.LANCZOS)
    im.paste(source,(x,y),source)
def save(im,name,size=None):
    if size: im=im.resize(size,Image.Resampling.LANCZOS)
    out=OUT/(name+'.webp')
    im.save(out,'WEBP',quality=92,method=6)
    with Image.open(out) as check:
        assert check.size==im.size and not check.getexif() and not check.info.get('xmp')
    print(name,im.size,out.stat().st_size)
def projects():
    im=Image.new('RGB',(1747,1092),BG);d=ImageDraw.Draw(im)
    d.rectangle((0,0,260,1092),fill='#111111');line(d,260,0,260,1092)
    logo(im,22,31,175)
    txt(d,26,110,'ESPAÇO DE TRABALHO',13,MUTED,'Bold')
    for i,(label,sym) in enumerate([('Visão geral','grid'),('Clientes','person'),('Projetos','folder'),('Aprovações','play'),('Financeiro','wallet'),('Calendário','calendar'),('Biblioteca','grid'),('Configurações','settings')]):
        y=135+i*48
        if i==2: rect(d,16,y,228,43,'#202020',BORDER,13)
        icon(d,28,y+14,sym,FG if i==2 else MUTED,16);txt(d,57,y+15,label,15,FG if i==2 else MUTED,'Bold' if i==2 else 'Medium')
        if i in (2,5): rect(d,209,y+11,23,20,'#292929','#292929',6);txt(d,220,y+21,'24' if i==2 else '18',12,FG,'Regular','mm')
    button(d,16,976,228,41,'Suporte/Feedback',False,'comment',14)
    line(d,16,1028,244,1028)
    d.ellipse((23,1040,57,1074),fill='#353535',outline='#535353');txt(d,40,1057,'A',17,FG,'Bold','mm')
    txt(d,65,1041,'Alex do Estúdio',15,FG,'Bold');txt(d,65,1062,'alex@example.com',12,MUTED)
    rect(d,205,1040,34,34,FIELD,BORDER,10);txt(d,222,1057,'···',19,MUTED,'Bold','mm')
    txt(d,335,49,'Projetos',53,FG,'Bold');txt(d,335,116,'Acompanhe cada entrega, do briefing à aprovação.',16,MUTED)
    button(d,1546,66,132,42,'Criar projeto',True,'plus',14)
    rect(d,335,156,367,60,'#1c1c1c',BORDER,12);icon(d,349,179,'search',MUTED,17);txt(d,382,179,'Buscar projetos',16,MUTED)
    rect(d,335,235,1343,857,PANEL,BORDER,24)
    rect(d,354,250,93,47,FIELD,'#333333',13)
    for x,label,sym,color in [(368,'Todos','grid',FG),(467,'Em produção','clap',BLUE),(614,'Em aprovação','eye',GOLD),(767,'Ajustes','settings',PURPLE),(875,'Aprovado','check',GREEN)]:
        icon(d,x,267,sym,color,16);txt(d,x+24,268,label,15,FG,'Bold')
    txt(d,1652,269,'24 projetos encontrados',13,MUTED,anchor='rt');line(d,335,312,1678,312)
    cards=[('Campanha Café Âmbar','Café Vale Dourado','Em produção',BLUE,'clap',35,4,'18 de mar.','coffee'),('Bastidores — Luz em Cena','Estúdio Prisma Norte','Aprovado',GREEN,'check',100,6,'22 de mar.','camera'),('Além do Horizonte — Filme','Coletivo Miragem','Em aprovação',GOLD,'eye',67,3,'26 de mar.','dunes')]
    for i,(title,client,status,color,sym,pct,files,date,cover) in enumerate(cards):
        x=357+i*440; y=335; w=418
        rect(d,x,y,w,650,PANEL,BORDER,23)
        photo(im,cover,x+12,y+12,w-24,232,14,centering=(.5,.65 if cover=='coffee' else .5))
        rect(d,x+16,y+260,145,38,'#222222',color if i==0 else '#353535',19)
        icon(d,x+30,y+272,sym,color,17);txt(d,x+54,y+273,status,14,color if i==0 else FG,'Bold')
        txt(d,x+16,y+312,title,21,FG,'Bold')
        txt(d,x+16,y+386,client,16,MUTED)
        icon(d,x+17,y+421,'file',MUTED,14);txt(d,x+37,y+421,str(files)+' arquivos',14,MUTED)
        rect(d,x+16,y+465,w-76,6,'#303030','#303030',3)
        rect(d,x+16,y+465,round((w-76)*pct/100),6,'#eeeeee','#eeeeee',3)
        txt(d,x+w-16,y+462,str(pct)+'%',14,MUTED,anchor='rt')
        line(d,x+16,y+502,x+w-16,y+502)
        icon(d,x+17,y+530,'calendar',MUTED,17);txt(d,x+42,y+530,date,15,MUTED);txt(d,x+w-17,y+530,'Livre',14,FG,'Bold','rt')
        button(d,x+16,y+578,w-32,48,'Abrir projeto')
    for i in range(3):rect(d,357+i*440,1048,418,650,'#1c1c1c',BORDER,22)
    save(im,'projects-v1',(1600,1000))
def review():
    im=Image.new('RGB',(1755,1097),BG);d=ImageDraw.Draw(im)
    x=145;left=908;right=534;rx=x+left+16
    txt(d,x,32,'Aprovação — Além do Horizonte',36,FG,'Bold');txt(d,x,80,'Enviado por Estúdio Prisma Norte',17,MUTED)
    for bx,bw,label,sym in [(1210,113,'Versão 2','layers'),(1333,210,'Revisar até 26/03/2027','calendar'),(1555,44,'','settings')]:
        rect(d,bx,36,bw,44,PANEL,BORDER,12);icon(d,bx+13,50,sym,FG,17)
        if label: txt(d,bx+39,51,label,14,FG,'Medium')
    y=123;h=799
    rect(d,x,y,left,h,PANEL,BORDER,16);rect(d,rx,y,right,h,PANEL,BORDER,16)
    icon(d,x+18,y+19,'file',FG,17);txt(d,x+44,y+20,'01_Além_do_Horizonte_V02.mp4',17,FG,'Bold');txt(d,x+left-18,y+21,'Material 1 de 3',13,MUTED,anchor='rt')
    line(d,x,y+52,x+left,y+52)
    d.rectangle((x+1,y+53,x+left-1,y+82),fill='#080808')
    photo(im,'dunes',x+1,y+82,left-2,510,0)
    # Cinematic player overlay and playback UI, like the real review portal.
    overlay=Image.new('RGBA',(left-2,78),(0,0,0,0));od=ImageDraw.Draw(overlay)
    for j in range(78):od.line((0,j,left-2,j),fill=(0,0,0,int(190*j/77)))
    im.paste(overlay,(x+1,y+514),overlay)
    d.polygon([(x+20,y+557),(x+20,y+571),(x+31,y+564)],fill=FG);txt(d,x+45,y+556,'0:24 / 2:18',15,FG)
    icon(d,x+left-104,y+556,'volume',FG,16);icon(d,x+left-65,y+556,'fullscreen',FG,16);icon(d,x+left-28,y+556,'more',FG,16)
    rect(d,x+17,y+580,left-34,4,'#686868','#686868',2);rect(d,x+17,y+580,round((left-34)*24/138),4,FG,FG,2)
    d.rectangle((x+1,y+593,x+left-1,y+626),fill='#080808')
    line(d,x,y+626,x+left,y+626)
    rect(d,x+14,y+660,43,43,FIELD,BORDER,21);icon(d,x+28,y+674,'left',MUTED)
    for i,(name,zoom) in enumerate([('dunes',1),('dunes',1.55),('dunes',2.1)]):
        tx=x+75+i*116;ty=y+642
        rect(d,tx-4,ty-4,111,77,'#dddddd' if i==0 else FIELD,'#ffffff' if i==0 else BORDER,13)
        photo(im,name,tx,ty,103,69,9,zoom=zoom)
        d.polygon([(tx+85,ty+50),(tx+85,ty+63),(tx+95,ty+56)],fill=FG)
    rect(d,x+left-57,y+660,43,43,FIELD,BORDER,21);icon(d,x+left-42,y+674,'chevron',MUTED)
    icon(d,rx+18,y+22,'comment',MUTED,18);txt(d,rx+45,y+22,'Comentários do vídeo',20,FG,'Bold')
    rect(d,rx+right-44,y+17,27,28,FIELD,FIELD,9);txt(d,rx+right-31,y+31,'1',14,MUTED,anchor='mm');line(d,rx+17,y+60,rx+right-17,y+60)
    txt(d,rx+18,y+82,'Seu nome',15,FG,'Bold');rect(d,rx+18,y+109,right-36,46,FIELD,BORDER,11);txt(d,rx+31,y+123,'Lia — cliente demo',17)
    txt(d,rx+18,y+183,'Seu comentário',15,FG,'Bold')
    rect(d,rx+right-245,y+172,81,34,'#60a5fa','#60a5fa',9);icon(d,rx+right-234,y+181,'comment','#12202c',15);txt(d,rx+right-211,y+181,'Geral',14,'#101820','Bold')
    icon(d,rx+right-150,y+182,'clock',GOLD,15);txt(d,rx+right-126,y+182,'Neste momento',14,GOLD,'Bold')
    rect(d,rx+18,y+214,right-36,100,FIELD,BORDER,11);txt(d,rx+31,y+233,'O que você gostaria de comentar?',16,MUTED)
    txt(d,rx+18,y+344,'0/1500',13,MUTED)
    rect(d,rx+right-250,y+327,232,47,'#919191','#919191',10);icon(d,rx+right-231,y+343,'comment','#202020');txt(d,rx+right-205,y+343,'Adicionar comentário',15,'#202020','Bold')
    line(d,rx+18,y+387,rx+right-18,y+387)
    d.ellipse((rx+18,y+405,rx+57,y+444),fill=FIELD,outline=BORDER);txt(d,rx+37,y+424,'L',17,FG,'Bold','mm')
    txt(d,rx+69,y+408,'Lia — cliente demo',16,FG,'Bold');txt(d,rx+right-18,y+411,'14/03/2027, 10:42',13,MUTED,anchor='rt')
    rect(d,rx+69,y+434,64,28,FIELD,BORDER,8);d.polygon([(rx+77,y+443),(rx+77,y+453),(rx+84,y+448)],fill=FG);txt(d,rx+105,y+448,'0:24',13,FG,'Medium','mm')
    txt(d,rx+69,y+478,'A luz desta cena ficou ótima!',16,FG)
    rect(d,x,942,left+16+right,72,PANEL,BORDER,14);txt(d,x+17,967,'Decisão sobre a versão 2',19,FG,'Bold');txt(d,x+273,970,'Sua decisão vale para os 3 materiais.',15,MUTED)
    button(d,x+left+right-404,953,190,48,'Solicitar ajustes',False,'comment')
    button(d,x+left+right-204,953,204,48,'Aprovar os 3 materiais',True,'check',14)
    line(d,0,1032,1755,1032);txt(d,877,1062,'Revisão realizada através do Roteiva',15,MUTED,anchor='mm');icon(d,1005,1054,'external',MUTED,14)
    save(im,'review-v1',(1600,1000))
def overview():
    im=Image.new('RGB',(768,980),BG);d=ImageDraw.Draw(im)
    rect(d,22,30,59,59,PANEL,BORDER,14);icon(d,39,47,'menu',FG,25)
    txt(d,22,116,'Olá, Alex!',55,FG,'Bold');txt(d,22,183,'Aqui está o ritmo da sua produção hoje.',24,MUTED)
    button(d,22,232,218,58,'Criar projeto',True,'plus',21)
    rect(d,22,325,724,560,PANEL,'#373737',29)
    txt(d,51,364,'PANORAMA GERAL',18,MUTED,'Bold');txt(d,51,403,'O ritmo do seu estúdio',33,FG,'Bold')
    line(d,384,470,384,607,'#3b3b3b');line(d,384,630,384,764,'#3b3b3b')
    txt(d,51,478,'Projetos ativos',22,MUTED,'Bold');txt(d,51,518,'18',53,FG,'Bold');txt(d,51,579,'Em produção e revisão',20,MUTED)
    txt(d,405,478,'Em revisão',22,MUTED,'Bold');txt(d,405,518,'6',53,FG,'Bold');txt(d,405,579,'Aprovações e ajustes',20,MUTED)
    txt(d,51,639,'Clientes',22,MUTED,'Bold');txt(d,51,679,'9',53,FG,'Bold');txt(d,51,741,'Na sua carteira',20,MUTED)
    txt(d,405,639,'Saldo em caixa',22,MUTED,'Bold');rect(d,599,627,52,43,FIELD,BORDER,12);icon(d,613,637,'eye',FG,22)
    txt(d,405,682,'R$ 12.480,00',32,FG,'Bold');txt(d,405,724,'Valor a receber',21,MUTED);txt(d,405,752,'R$ 8.750,00',23,FG,'Bold')
    line(d,51,798,717,798,'#363636');txt(d,51,822,'Fluxo de produção',23,FG,'Medium');txt(d,717,825,'6 de 24 concluídos',20,MUTED,'Medium','rt')
    for x,w,c in [(51,240,BLUE),(291,125,GOLD),(416,84,PURPLE),(500,217,GREEN)]:d.rectangle((x,867,x+w,877),fill=c)
    d.rectangle((0,894,768,980),fill='#171717');line(d,0,894,768,894)
    for i,(label,sym) in enumerate([('Início','grid'),('Projetos','folder'),('Agenda','calendar'),('Financeiro','wallet'),('Mais','menu')]):
        cx=77+i*153
        if i==0:rect(d,cx-68,904,136,68,'#222222','#222222',16)
        icon(d,cx-12,911,sym,FG if i==0 else MUTED,24);txt(d,cx,950,label,18,FG if i==0 else MUTED,anchor='mm')
    save(im,'overview-portrait-v1')
projects();review();overview()
assert sum(p.stat().st_size for p in OUT.glob('*-v1.webp')) < 700*1024

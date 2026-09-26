from PIL import Image, ImageDraw
from pathlib import Path
import math
target=Path(__file__).resolve().parents[1]/'public'/'icons'
target.mkdir(parents=True,exist_ok=True)
for size,name in [(192,'icon-192.png'),(512,'icon-512.png'),(512,'maskable-512.png')]:
    im=Image.new('RGB',(size,size),'#267cab');draw=ImageDraw.Draw(im);c=size/2;r=size*.27;width=max(3,round(size*.025))
    for n in range(6):
        angle=math.pi/3*n-math.pi/2
        end=(c+r*math.cos(angle),c+r*math.sin(angle))
        draw.line([(c,c),end],fill='white',width=width)
        for side in [-1,1]:
            base=(c+r*.68*math.cos(angle),c+r*.68*math.sin(angle))
            arm=angle+side*math.pi/3
            tip=(base[0]+r*.28*math.cos(arm),base[1]+r*.28*math.sin(arm))
            draw.line([base,tip],fill='white',width=width)
    im.save(target/name)

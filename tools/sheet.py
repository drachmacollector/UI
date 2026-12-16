import sys,glob
from PIL import Image, ImageDraw
pat,out,cols,w=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4])
fs=sorted(glob.glob(pat))
ims=[Image.open(f) for f in fs]
h=int(ims[0].height*w/ims[0].width)
rows=(len(ims)+cols-1)//cols
S=Image.new('RGB',(cols*w,rows*(h+14)),'white')
d=ImageDraw.Draw(S)
for i,(f,im) in enumerate(zip(fs,ims)):
    x=(i%cols)*w;y=(i//cols)*(h+14)
    S.paste(im.resize((w,h)),(x,y+14)); d.text((x+2,y),f.split('/')[-1],fill='black')
S.save(out)

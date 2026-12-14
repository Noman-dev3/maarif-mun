import math, os, sys, urllib.request, concurrent.futures as cf
import numpy as np, cv2
LON0,LON1,LAT0,LAT1 = 58.0,86.0,22.0,46.0
def tile_xy(lon,lat,z):
    n=2**z; x=(lon+180)/360*n
    y=(1-math.log(math.tan(math.radians(lat))+1/math.cos(math.radians(lat)))/math.pi)/2*n
    return x,y
def fetch(url,path):
    if os.path.exists(path): return
    data=urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"maarif-mun-build (school site)"}),timeout=60).read()
    open(path,"wb").write(data)
def build(kind,z,ppd,out):
    x0,y0=tile_xy(LON0,LAT1,z); x1,y1=tile_xy(LON1,LAT0,z)
    tx=range(int(x0),int(x1)+1); ty=range(int(y0),int(y1)+1)
    jobs=[]
    for X in tx:
        for Y in ty:
            if kind=="s2": url=f"https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{Y}/{X}.jpg"; p=f"tiles/s2_{z}_{X}_{Y}.jpg"
            else: url=f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{X}/{Y}.png"; p=f"tiles/tr_{z}_{X}_{Y}.png"
            jobs.append((url,p))
    with cf.ThreadPoolExecutor(8) as ex: list(ex.map(lambda j: fetch(*j), jobs))
    W=256*len(tx); H=256*len(ty)
    mosaic=np.zeros((H,W,3),np.uint8)
    for i,X in enumerate(tx):
        for j,Y in enumerate(ty):
            p=f"tiles/s2_{z}_{X}_{Y}.jpg" if kind=="s2" else f"tiles/tr_{z}_{X}_{Y}.png"
            im=cv2.imread(p,cv2.IMREAD_COLOR); mosaic[j*256:(j+1)*256,i*256:(i+1)*256]=im
    ow=int((LON1-LON0)*ppd); oh=int((LAT1-LAT0)*ppd)
    lon=LON0+(np.arange(ow)+0.5)/ppd; lat=LAT1-(np.arange(oh)+0.5)/ppd
    LON,LAT=np.meshgrid(lon,lat)
    n=2**z
    mx=((LON+180)/360*n-int(x0))*256
    latr=np.radians(LAT)
    my=((1-np.log(np.tan(latr)+1/np.cos(latr))/math.pi)/2*n-int(y0))*256
    res=cv2.remap(mosaic,mx.astype(np.float32),my.astype(np.float32),cv2.INTER_AREA if False else cv2.INTER_LINEAR)
    if kind=="s2":
        cv2.imwrite(out,res,[cv2.IMWRITE_JPEG_QUALITY,92])
    else:
        r,g,b=res[...,2].astype(np.float32),res[...,1].astype(np.float32),res[...,0].astype(np.float32)
        h=(r*256+g+b/256)-32768
        h=np.clip(h,0,8800)/8800.0
        cv2.imwrite(out,(h*255).astype(np.uint8))
    print(kind,len(jobs),"tiles ->",res.shape)
build(sys.argv[1],int(sys.argv[2]),float(sys.argv[3]),sys.argv[4])

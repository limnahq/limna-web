import rasterio,numpy as np,os,sys
from rasterio.windows import from_bounds
from rasterio.warp import transform
from concurrent.futures import ThreadPoolExecutor
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MULTIPLEX='YES')
L="https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/33/U/UB/"
J=[(n,c,b) for n,c in(('gron','2020/6/S2B_33UUB_20200625_0'),('torr','2018/7/S2A_33UUB_20180704_1')) for b in('B04','B03','B02')]
def f(j):
    n,c,b=j;o=f'sat/{n}-{b}.npy'
    if os.path.exists(o): return
    with rasterio.open(L+c+f"_L2A/{b}.tif") as d:
        x,y=transform('EPSG:4326',d.crs,[13.193],[55.7047]);x=round(x[0],-1);y=round(y[0],-1)
        w=from_bounds(x-21700,y-14460,x+21700,y+9950,d.transform)
        a=d.read(1,window=w);np.save(o,a);print(n,b,a.shape,np.percentile(a,[1,50,99]),flush=True)
with ThreadPoolExecutor(6) as e: list(e.map(f,J))

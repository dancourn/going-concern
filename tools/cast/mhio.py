"""Reads the CC0 MakeHuman data in npm's ara3d-data package. Set CAST_ASSETS to its assets folder."""
import os,gzip,struct,json,numpy as np
A=os.environ['CAST_ASSETS'].rstrip('/')+'/'
T={'Uint16Array':'<u2','Uint8Array':'u1','Float32Array':'<f4','Uint32Array':'<u4','Int16Array':'<i2'}
def rd(f):
    b=gzip.decompress(open(A+f,'rb').read()); m=struct.unpack('<I',b[4:8])[0]; h=json.loads(b[8:8+m]); b=b[8+m:]
    return h['meta'],{a['name']:np.frombuffer(b,T[a['type']],a['length'],a['offset']) for a in h['arrays']}
INDEX=json.load(open(A+'web/index.json'))['targets']; CAT=json.load(open(A+'catalog.json'))
_c={}
def target(name):
    f=INDEX[name]
    if f not in _c: _c[f]=rd('web/targets/'+f)
    m,a=_c[f]; o,n,s=m['targets'][name]
    idx=np.cumsum(a['idx'][o:o+n].astype(np.uint16),dtype=np.uint16).astype(int)
    d=np.stack([np.cumsum(a[k+'lo'][o:o+n].astype(np.uint16)|(a[k+'hi'][o:o+n].astype(np.uint16)<<8),dtype=np.uint16).astype(np.int16) for k in 'xyz'],1)*s
    return idx,d

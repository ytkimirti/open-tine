import json,sys
from fe_lab import *
for p in sys.argv[1:]:
    J,n,ped,ab,g=label(p); json.dump({'notes':[[a,b,m,v/127] for a,b,m,v in n],'pedal':ped,'lab':[[x[0]//5,x[0]%5+1,round(x[1],1),round(x[2]-x[1],1)] for x in g]},open(f'fe/{p}.json','w'))

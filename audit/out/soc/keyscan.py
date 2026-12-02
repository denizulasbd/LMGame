import re,subprocess,sys,glob,os
files=sys.argv[1:]
# build corpus of non-data js
corpus=""
for root,_,fs in os.walk('.'):
    for f in fs:
        p=os.path.join(root,f)
        if f.endswith('.js') and not p.startswith('./data/'):
            corpus+=open(p,encoding='utf8').read()+"\n"
# data corpus other files
dcorp={}
for p in glob.glob('data/*.js'): dcorp[p]=open(p,encoding='utf8').read()
for p in files:
    src=dcorp[p]
    keys=set(re.findall(r'(?:^|[\s{,])([A-Za-z_][A-Za-z0-9_]*)\s*:',re.sub(r'//.*','',src),re.M))
    miss=[]
    for k in sorted(keys):
        if len(k)<4: continue
        if re.search(r'\b'+k+r'\b',corpus): continue
        # used in other data files as lookup? count occurrences in own file
        miss.append(k)
    print(p, miss)

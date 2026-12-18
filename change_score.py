"""Frozen evidence checks, independent of Savant and retrieval ranking."""
import json
import re

def compact(text):
    return re.sub('[^a-z0-9]', '', str(text).lower())

def inventory(t):
    return ([k for k,v in t['traffic'].items() if v!='stable']
            + [k for k,v in t['clauses'].items() if v['active']]
            + ['C:'+k for k in t['replies']])

def controls(t):
    return ([k for k,v in t['traffic'].items() if v=='stable']
            + [k for k,v in t['clauses'].items() if not v['active']]
            + ['C:'+k for k in t['controls']])

def score(t, packets):
    accepted={}
    flags=[]
    triggered=set()
    for name, raw, supplied in packets:
        try: obj=json.loads(raw)
        except (ValueError,TypeError): obj={}
        if not isinstance(obj,dict):obj={}
        for field in ['traffic','duties','replies']:
            rows=obj.get(field,[])
            if not isinstance(rows,list): continue
            for row in rows:
                good=False
                item='?'
                if isinstance(row,dict):
                    if field=='traffic':
                        item=f"{row.get('id')}/{row.get('peak')}"
                        good=(item in t['traffic'] and t['traffic'][item] in ('added','removed')
                              and row.get('change')==t['traffic'][item]
                              and [row.get('before'),row.get('after')]==t['summary']
                              and set(t['summary'])<=set(supplied))
                    elif field=='replies':
                        c=str(row.get('comment'))
                        item='C:'+c
                        good=(item in supplied and str(row.get('passage')) in t['replies'].get(c,{}))
                    else:
                        q=str(row.get('quote',''))
                        matches=[k for k,v in t['clauses'].items() if compact(q) and compact(q) in compact(v['text'])]
                        if len(matches)==1:
                            item=matches[0]
                            ref=t['clauses'][item]
                            good=(ref['active'] and ref['page']==row.get('page') and ref['page'] in supplied
                                  and 8<=len(q.split())<=45)
                record=dict(item=item,field=field,row=row,packet=name)
                if item in controls(t):triggered.add(item)
                if good and item not in accepted:accepted[item]=record
                else:flags.append(dict(record,reason='duplicate' if good else 'control' if item in controls(t) else 'unsupported'))
    return dict(hits=accepted,flags=flags,controls=sorted(triggered),misses=[k for k in inventory(t) if k not in accepted])


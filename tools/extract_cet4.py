import json, re
from pathlib import Path
import pymupdf
import numpy as np
from rapidocr_onnxruntime import RapidOCR
root = Path(__file__).resolve().parent.parent
doc = pymupdf.open(r'D:\download\四级高频词汇.pdf')
ocr = RapidOCR()
entries, audit = [], []
for num, page in enumerate(doc):
    pix = page.get_pixmap(matrix=pymupdf.Matrix(3, 3))
    a = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, 3)
    result, _ = ocr(a)
    # Group OCR fragments into physical rows before parsing; a translation can
    # have a slightly higher box than its English word.
    rows = []
    for col in (0, 1):
        fragments = []
        for box, text, score in result or []:
            x, y = box[0]
            if y < 175 or y > pix.height - 90: continue
            if (0 if x < pix.width / 2 else 1) != col: continue
            cy = sum(pt[1] for pt in box) / 4
            fragments.append((cy,x,text))
        fragments.sort()
        buckets = []
        for cy,x,text in fragments:
            if not buckets or abs(buckets[-1][0]-cy)>16:
                buckets.append([cy,[(x,text)]])
            else: buckets[-1][1].append((x,text))
        for cy, parts in buckets:
            rows.append((col,cy," ".join(t for _,t in sorted(parts))))
    lines = [(c,y,t,1) for c,y,t in rows]
    current, prevcol = None, None
    for col,y,text in rows:
        text = text.replace('－','-').replace('—','-')
        if col != prevcol: current = None
        prevcol = col
        if re.match(r'DAY\s*\d+', text, re.I) or text.isdigit(): continue
        m = re.match(r"^([A-Za-z]{2,}(?:(?:[-/][A-Za-z]+)|(?:\([A-Za-z]+\)))*)\s*(.*)$",text)
        if m:
            current=dict(word=m[1],translation=m[2].strip(),sourcePage=num+1)
            entries.append(current)
        elif current and re.search(r'[\u4e00-\u9fff]',text) and not text.startswith('第'):
            current['translation'] += text.strip()
    audit.append(dict(page=num+1, lines=[t[2] for t in lines]))
    print(f'page {num+1}/{len(doc)} entries={len(entries)}', flush=True)
seen, unique = set(), []
for e in entries:
    key=e['word'].lower()
    if not e['translation']: continue
    if key not in seen: unique.append(e); seen.add(key)
(root/'data/cet4-words.json').write_text(json.dumps(unique,ensure_ascii=False,indent=2),encoding='utf-8')
(root/'tools/cet4-ocr-audit.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2),encoding='utf-8')
print('UNIQUE', len(unique))

"""Turns the seat-mask plates into clickable outlines: python3 tools/hotspots.py <folder with pl_*_id.png> <seat ids json>"""
import json, sys, cv2, numpy as np
src, ids = sys.argv[1], json.load(open(sys.argv[2]))
out = {}
for coach, places in ids.items():
    out[coach] = {}
    for shot in ['in', 'map'] + (['mapU'] if coach != 'classic' else []):
        im = cv2.imread(f'{src}/pl_{coach}_{shot}_id.png'); hot = im[..., 2] > 250; res = {}
        for i, (pid, deck) in enumerate(places):
            if (shot == 'map' and deck == 'upper') or (shot == 'mapU' and deck == 'lower'): continue
            m = (hot & (abs(im[..., 1].astype(int) - 4 * (i + 1)) < 2)).astype(np.uint8)
            if m.sum() < (350 if shot == 'in' else 80): continue
            m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((15, 15)))
            cs = [c for c in cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0] if cv2.contourArea(c) > 150]
            if not cs: continue
            cs = [cv2.approxPolyDP(c, 1.5, True)[:, 0] for c in cs]
            big = max(cs, key=lambda c: cv2.contourArea(c)); x, y, w, h = cv2.boundingRect(big)
            res[pid] = {'d': ''.join('M' + 'L'.join(f'{a},{b}' for a, b in c) + 'Z' for c in cs), 'x': x + w // 2, 'y': y + (int(w * 0.3) if shot == 'in' and places[i][1] == 'lower' and coach != 'sleeper' else h // 2), 'w': w}
        out[coach][shot] = res
json.dump(out, open('src/hotspots.json', 'w'), separators=(',', ':'))
print({c: {s: len(v) for s, v in x.items()} for c, x in out.items()})

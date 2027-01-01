# /// script
# requires-python = ">=3.11"
# dependencies = ["opencv-python-headless", "numpy"]
# ///
"""Make a contact sheet of a video: contact_sheet.py VIDEO OUT.jpg [every_sec] [start] [end] [cols]"""
import sys, cv2, numpy as np
video, out = sys.argv[1], sys.argv[2]
every = float(sys.argv[3]) if len(sys.argv) > 3 else 3
start = float(sys.argv[4]) if len(sys.argv) > 4 else 0
end = float(sys.argv[5]) if len(sys.argv) > 5 else 1e9
cols = int(sys.argv[6]) if len(sys.argv) > 6 else 6
cap = cv2.VideoCapture(video)
fps = cap.get(cv2.CAP_PROP_FPS); n = cap.get(cv2.CAP_PROP_FRAME_COUNT)
end = min(end, n / fps)
tiles, t = [], start
while t < end:
    cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
    ok, f = cap.read()
    if not ok: break
    f = cv2.resize(f, (240, int(f.shape[0] * 240 / f.shape[1])))
    cv2.putText(f, f"{t:.1f}s", (6, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 255), 2)
    tiles.append(f); t += every
while len(tiles) % cols: tiles.append(np.zeros_like(tiles[0]))
rows = [np.hstack(tiles[i:i + cols]) for i in range(0, len(tiles), cols)]
cv2.imwrite(out, np.vstack(rows))
print(f"{len(tiles)} tiles, fps={fps}, duration={n/fps:.1f}s")

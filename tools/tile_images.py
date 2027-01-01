# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow"]
# ///
"""tile_images.py OUT.jpg [--cols N] IMG1 IMG2 ... -> grid of 360px-wide thumbnails."""
import sys
from PIL import Image
args = sys.argv[1:]; out = args.pop(0); cols = 99
if args and args[0] == "--cols": cols = int(args[1]); args = args[2:]
ims = [Image.open(p).convert("RGB") for p in args]
ims = [im.resize((360, int(im.height * 360 / im.width))) for im in ims]
cols = min(cols, len(ims)); rows = -(-len(ims) // cols); h = max(i.height for i in ims)
sheet = Image.new("RGB", (360 * cols, h * rows))
for i, im in enumerate(ims): sheet.paste(im, ((i % cols) * 360, (i // cols) * h))
sheet.save(out, quality=85)

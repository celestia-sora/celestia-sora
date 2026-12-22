"""Rebuild this original five-glyph wordmark using fonttools and brotli.
All outlines were drawn for Larp LLM. Only needed to edit the lettering:
python design/lettering/build_larp_type.py
"""
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.svgLib.path import parse_path

root = Path(__file__).resolve().parents[2]
shapes = {
"L": (65, "M12 12 Q19 4 30 9 Q38 13 35 27 L30 60 Q36 61 48 57 Q59 53 62 64 Q66 76 52 81 Q36 87 15 83 Q6 82 7 69 L9 24 Q9 16 12 12 Z"),
"a": (66, "M42 34 Q48 25 58 30 Q64 33 62 41 L59 66 Q64 68 63 75 Q62 83 54 85 Q45 87 40 79 Q35 86 25 86 Q9 86 5 72 Q1 58 8 45 Q15 30 27 30 Q36 28 42 34 Z M39 52 Q37 47 31 49 Q23 51 22 61 Q21 68 27 69 Q33 71 37 63 Q41 56 39 52 Z"),
"r": (53, "M8 35 Q13 27 22 29 Q29 30 29 39 Q36 28 44 29 Q54 29 53 40 Q52 49 43 51 Q35 50 30 59 Q27 64 26 76 Q25 87 15 85 Q5 85 6 76 L6 48 Q6 40 8 35 Z"),
"p": (68, "M9 36 Q14 27 23 29 Q29 30 30 36 Q37 28 46 29 Q62 29 65 44 Q69 61 59 73 Q51 84 36 83 Q30 82 26 80 L25 96 Q24 106 15 106 Q5 105 5 97 L7 50 Q7 41 9 36 Z M28 64 Q33 69 39 66 Q46 63 47 54 Q48 47 41 46 Q34 45 30 53 Q28 56 28 64 Z"),
"M": (92, "M7 71 L11 23 Q12 12 20 9 Q29 6 35 17 L44 35 L55 15 Q62 4 71 9 Q79 12 80 22 L88 68 Q92 82 82 85 Q69 88 67 73 L62 45 L53 62 Q49 70 43 68 Q38 68 35 60 L29 46 L28 74 Q27 86 17 85 Q6 85 7 71 Z"),
}
fb = FontBuilder(1000, isTTF=True)
order = [".notdef","space",*shapes]
fb.setupGlyphOrder(order)
fb.setupCharacterMap({32:"space",**{ord(c):c for c in shapes}})
glyphs, metrics = {}, {}
for c in order:
    pen = TTGlyphPen(None)
    if c in shapes:
        width, outline = shapes[c]
        parse_path(outline, TransformPen(Cu2QuPen(pen,max_err=1.2), (10,0,0,-10,0,845)))
    else:
        width = 25 if c=="space" else 50
    glyph = pen.glyph()
    glyphs[c] = glyph
    metrics[c] = (width*10+5, min((x for x,y in getattr(glyph,"coordinates",[])),default=0))
fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics(metrics)
fb.setupHorizontalHeader(ascent=880,descent=-250)
fb.setupNameTable({"familyName":"Larp Soft Launch","styleName":"Regular","uniqueFontIdentifier":"Larp Soft Launch 1.0","fullName":"Larp Soft Launch","psName":"LarpSoftLaunch-Regular","version":"Version 1.000","copyright":"Original lettering for Celestia Sora, 2026.","licenseDescription":"Permission is granted under the MIT License."})
fb.setupOS2(sTypoAscender=880,sTypoDescender=-250,sTypoLineGap=0,usWinAscent=880,usWinDescent=250,sCapHeight=750,sxHeight=555)
fb.setupPost(); fb.setupMaxp()
fb.font.flavor = "woff2"
fb.font.recalcTimestamp = False
fb.font["head"].created = fb.font["head"].modified = 3880736000
fb.save(root/"public-edition/fonts/larp-soft-launch.woff2")

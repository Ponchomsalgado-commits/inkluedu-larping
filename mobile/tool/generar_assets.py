"""Genera assets placeholder (PNG, 256 px) para los skins. Solo stdlib.
Uso: python tool/generar_assets.py
"""
import os, struct, zlib

S = 256

def png(path, px):
    raw = b''.join(b'\x00' + bytes(sum(px[y * S:(y + 1) * S], ())) for y in range(S))
    def chunk(t, d):
        c = struct.pack('>I', len(d)) + t + d
        return c + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', S, S, 8, 6, 0, 0, 0)) \
        + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, 'wb').write(data)

def canvas(bg=(0, 0, 0, 0)):
    return [bg] * (S * S)

def ellipse(px, cx, cy, rx, ry, col):
    for y in range(max(0, int(cy - ry)), min(S, int(cy + ry) + 1)):
        for x in range(max(0, int(cx - rx)), min(S, int(cx + rx) + 1)):
            if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1:
                px[y * S + x] = col

def skin(name, bg_top, bg_bot, body, accent, target, target_c):
    d = os.path.join('assets', 'minigames', name)
    px = canvas()
    for y in range(S):
        t = y / S
        c = tuple(int(bg_top[i] * (1 - t) + bg_bot[i] * t) for i in range(3)) + (255,)
        for x in range(S):
            px[y * S + x] = c
    png(os.path.join(d, 'fondo.png'), px)
    px = canvas()
    if name == 'rana_nenufar':
        ellipse(px, 128, 150, 80, 60, body)
        ellipse(px, 90, 90, 28, 28, body); ellipse(px, 166, 90, 28, 28, body)
        ellipse(px, 90, 90, 14, 14, (255, 255, 255, 255)); ellipse(px, 166, 90, 14, 14, (255, 255, 255, 255))
        ellipse(px, 92, 92, 7, 7, (20, 20, 20, 255)); ellipse(px, 164, 92, 7, 7, (20, 20, 20, 255))
        ellipse(px, 128, 170, 36, 12, accent)
    else:
        ellipse(px, 78, 110, 62, 46, body); ellipse(px, 178, 110, 62, 46, body)
        ellipse(px, 84, 170, 44, 34, accent); ellipse(px, 172, 170, 44, 34, accent)
        ellipse(px, 128, 140, 10, 62, (60, 40, 40, 255))
    png(os.path.join(d, 'personaje.png'), px)
    px = canvas()
    if target == 'nenufar':
        ellipse(px, 128, 140, 96, 56, target_c); ellipse(px, 128, 130, 40, 20, (255, 255, 255, 60))
    else:
        for ang in range(0, 360, 60):
            import math
            ellipse(px, 128 + 48 * math.cos(math.radians(ang)), 128 + 48 * math.sin(math.radians(ang)), 30, 30, target_c)
        ellipse(px, 128, 128, 24, 24, (255, 214, 64, 255))
    png(os.path.join(d, 'objetivo.png'), px)

skin('rana_nenufar', (186, 230, 253), (59, 130, 160), (52, 168, 83, 255), (30, 120, 60, 255), 'nenufar', (22, 163, 74, 255))
skin('mariposa_flor', (254, 243, 199), (134, 239, 172), (168, 85, 247, 255), (236, 72, 153, 255), 'flor', (244, 114, 182, 255))

# Sonido de acierto: dos notas suaves (WAV 16-bit mono 22,05 kHz, ~0,5 s).
# No hay ffmpeg en el entorno, así que no se codifica a m4a/ogg.
import math, wave
def tono(frecs, seg=0.25, sr=22050):
    out = []
    for f in frecs:
        n = int(sr * seg)
        for i in range(n):
            env = min(1, i / 400) * min(1, (n - i) / 2000)
            out.append(int(9000 * env * math.sin(2 * math.pi * f * i / sr)))
    return out
os.makedirs('assets/sounds', exist_ok=True)
with wave.open('assets/sounds/sonido_acierto.wav', 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(22050)
    w.writeframes(b''.join(struct.pack('<h', x) for x in tono([659.25, 880.0])))
print('ok')

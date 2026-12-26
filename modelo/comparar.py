"""Compara la separación de separar.cpp con la del programa original de Meta sobre un tema real."""
import subprocess, sys, time, wave
import numpy as np, torch, torchaudio
from demucs.apply import apply_model
from demucs.pretrained import get_model

binario, modelo, tema = sys.argv[1:4]
x, sr = torchaudio.load(tema)
x = torchaudio.functional.resample(x, sr, 44100)[:, :44100 * 24]
x = x if x.shape[0] == 2 else x[:1].repeat(2, 1)
x.t().contiguous().numpy().astype("<f4").tofile("/tmp/entrada.f32")
t = time.time()
subprocess.run(["/usr/bin/time", "-v", binario, modelo, "/tmp/entrada.f32", "/tmp", "4"], check=True, stderr=open("/tmp/tiempo.txt", "w"))
print("separar.cpp: %.1f s para %.1f s de audio" % (time.time() - t, x.shape[1] / 44100))
print([l.strip() for l in open("/tmp/tiempo.txt") if "Maximum resident" in l])
m = get_model("htdemucs_6s"); m.eval()
ref = x.mean(0)
with torch.no_grad():
    y = apply_model(m, ((x - ref.mean()) / ref.std())[None], shifts=0, split=True, overlap=.25)[0] * ref.std() + ref.mean()
nombres = {"drums": "bateria", "bass": "bajo", "other": "otros", "vocals": "voz", "guitar": "guitarra", "piano": "piano"}
peor = 0
for i, s in enumerate(m.sources):
    w = wave.open(f"/tmp/{nombres[s]}.wav")
    a = np.frombuffer(w.readframes(w.getnframes()), "<i2").reshape(-1, 2).T / 32767
    b = np.clip(y[i].numpy(), -1, 1)
    assert a.shape == b.shape, (a.shape, b.shape)
    d = np.abs(a - b).max(); e = 10 * np.log10((b ** 2).sum() / ((a - b) ** 2).sum())
    print(f"{nombres[s]:9s} diferencia máxima {d:.5f}, parecido {e:.1f} dB, energía {np.sqrt((b**2).mean()):.4f}")
    peor = max(peor, d)
assert peor < .02

# Cuánta voz queda en la pista y cuánto se daña la música, con las pistas verdaderas como juez.
import numpy as np
from scipy.signal import stft
def sdr(ref, est): return 10 * np.log10((ref ** 2).sum() / (((ref - est) ** 2).sum() + 1e-12) + 1e-12)
def partes(est, propia, ajena, n=2048, bloque=43):
    # En cada franja y cada segundo: est = a·propia + b·ajena + ruido. Devuelve (ajena que quedó, ruido nuevo) en dB respecto de lo que había.
    E, P, A = (stft(x.T, nperseg=n, noverlap=n // 2)[2] for x in (est, propia, ajena))
    qa = pa = qr = pp = 0.
    for t in range(0, E.shape[-1] - bloque + 1, bloque):
        e, p, a = (np.concatenate([X[0, :, t:t + bloque], X[1, :, t:t + bloque]], -1) for X in (E, P, A))
        spp = (abs(p) ** 2).sum(-1) + 1e-12; saa = (abs(a) ** 2).sum(-1) + 1e-12; spa = (p.conj() * a).sum(-1)
        spe = (p.conj() * e).sum(-1); sae = (a.conj() * e).sum(-1); det = spp * saa - abs(spa) ** 2 + 1e-9 * spp * saa + 1e-20
        cp = (saa * spe - spa * sae) / det; ca = (spp * sae - spa.conj() * spe) / det
        r = e - cp[:, None] * p - ca[:, None] * a
        qa += (abs(ca) ** 2 * saa).sum(); pa += saa.sum(); qr += (abs(r) ** 2).sum(); pp += spp.sum()
    return 10 * np.log10(qa / pa + 1e-12), 10 * np.log10(qr / pp + 1e-12)

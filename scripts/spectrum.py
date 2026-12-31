"""Prepare a circular spectrum from the decoded JAZZMAN web recording.

Usage: python3 scripts/spectrum.py song.wav [output.json]
Requires NumPy. Input is a signed 16-bit stereo WAV.
Rows are interleaved unsigned bytes. Bands run from bass to treble, followed
by broadband transient and bass impact. Frame i is centered at i / fps seconds.
"""
from pathlib import Path
import base64
import json
import sys
import wave

import numpy as np

HERE = Path(__file__).resolve().parent
FPS, BANDS, WINDOW = 30, 16, 4096
source = Path(sys.argv[1])
output = Path(sys.argv[2]) if len(sys.argv)>2 else HERE.parent / "src/portrait-spectrum.json"
with wave.open(str(source), "rb") as wav:
    assert wav.getsampwidth()==2 and wav.getnchannels()==2
    rate = wav.getframerate()
    pcm = np.frombuffer(wav.readframes(wav.getnframes()), dtype="<i2").reshape(-1,2)

def follow(x, rise, fall):
    """Asymmetric one-pole filter with time constants in seconds."""
    a, b = 1-np.exp(-1/(FPS*np.array([rise,fall])))
    out = np.empty_like(x)
    previous = np.zeros_like(x[0])
    for i, v in enumerate(x):
        previous = previous + (v-previous)*np.where(v>previous,a,b)
        out[i] = previous
    return out

# Process in short blocks to keep memory usage low. Pool left and right power
# rather than mixing to mono, so panned or out-of-phase details still register.
frames = int(np.ceil(len(pcm)*FPS/rate))
assert rate % FPS == 0 and rate >= 30000
edges = np.geomspace(40,15000,BANDS+1)
bins = np.maximum(1,np.round(edges*WINDOW/rate).astype(int))
taper = np.hanning(WINDOW).reshape(1,-1,1)/32768
samples = np.pad(pcm, ((WINDOW//2, WINDOW//2),(0,0)))
windows = np.lib.stride_tricks.sliding_window_view(samples, WINDOW, axis=0)[::rate//FPS].transpose(0,2,1)
energy = np.empty((frames,BANDS))
for first in range(0,frames,64):
    block = windows[first:min(first+64,frames)]*taper
    spectrum = np.fft.rfft(block,axis=1)
    power = np.sum(np.abs(spectrum)**2,axis=2)/np.sum(np.hanning(WINDOW))**2
    energy[first:first+64] = np.add.reduceat(power,bins,axis=1)[:,:BANDS]

# Robust per-band calibration preserves variation in loud passages while
# keeping quiet sections quiet. Differences are expressed in dB.
db = 10*np.log10(energy+1e-12)
lo,hi = np.percentile(db,[8,98.5],axis=0)
floor = hi-np.clip(hi-lo,11,26)
level = np.clip((db-floor)/(hi-floor),0,1)
bands = follow(level**1.28,.014,.085)

# Positive spectral flux relative to each band's recent level. Blend in bass
# attacks and a smaller broad-band component for kicks, snares and quieter hits.
amp = np.minimum(1.6,10**((db-hi)/20))
baseline = follow(amp,.065,.120)
flux = np.maximum(0,amp-np.vstack([np.zeros(BANDS),baseline[:-1]]))
strength = .50*flux.mean(axis=1) + .25*flux[:,:4].mean(axis=1) + .25*flux[:,9:].mean(axis=1)
peak = np.percentile(strength,99)
beat = follow(np.clip((strength/peak-.06)/.94,0,1)**.8,.010,.075)

# Compare the three lowest bands (40–122 Hz) with their recent amplitudes.
# Use absolute levels so a faint vocal harmonic cannot drive a full kick.
low = np.sqrt(energy[:,:3]) * [1, 1, .65]
slow = follow(low,.048,.105)
rise = np.maximum(0, low - np.vstack([np.zeros(3), slow[:-1]]))
impact = np.linalg.norm(rise,axis=1)
reference = max(np.percentile(impact,99), 1e-9)
# A kick often peaks one frame after its onset. Catch that peak on an
# existing attack, without starting a pulse ahead of the actual sound.
impact = np.clip(np.r_[impact[1:],0], impact, 1.8*impact)
attack = np.clip((impact/reference-.14)/.86,0,1)**.8
kick = follow(attack,.007,.055)
body = np.linalg.norm(low,axis=1)
bass = .90*kick + .10*np.clip(body/max(np.percentile(body,98),1e-9),0,1)

values = np.rint(255*np.column_stack((bands,beat,bass))).astype(np.uint8)
assert values.shape==(frames,BANDS+2)
packed = base64.b64encode(values.tobytes()).decode("ascii")
output.write_text(json.dumps(dict(fps=FPS,bands=BANDS,frames=frames,data=packed),separators=(',',':'))+'\n')
print("seconds",len(pcm)/rate,"frames",frames,"bytes",output.stat().st_size)
print("frequency edges (Hz)",np.round(edges).astype(int))
quantiles = [0,5,10,25,50,75,90,95,99,100]
print("percentiles",quantiles)
for label,v in [("bands",values[:,:BANDS]),("beat",values[:,BANDS]),("bass impact",values[:,BANDS+1])]:
    print(label,np.round(np.percentile(v,quantiles),1))

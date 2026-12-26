"""Turns the six pictures from dev/env.gd into one all-round view for each time of day. python tools/env.py queenstown <raw prefix>"""
import os, sys, numpy as np, cv2
name, src = sys.argv[1:3]; H = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../assets/land"); W, h, N = 1024, 512, 512
az = ((np.arange(W) + .5) / W - .5) * 2 * np.pi; th = (np.arange(h) + .5) / h * np.pi; az, th = np.meshgrid(az, th); D = np.stack([np.sin(az) * np.sin(th), np.cos(th), -np.cos(az) * np.sin(th)], -1).astype(np.float32)
F = np.array([[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 1, 0], [0, -1, 0]], np.float32); U = np.array([[0, 1, 0]] * 4 + [[0, 0, 1], [0, 0, -1]], np.float32); R = np.cross(F, U); k = (D @ F.T).argmax(-1)
for t in "morning day evening night".split():
    a = np.fromfile(f"{src}_{t}.raw", np.float32).reshape(6, N, N, 3); o = np.zeros((h, W, 3), np.float32)
    for i in range(6): m = k == i; d = D[m]; z = d @ F[i]; x = (d @ R[i] / z * .5 + .5) * N - .5; y = (.5 - d @ U[i] / z * .5) * N - .5; o[m] = cv2.remap(a[i], x.astype(np.float32).reshape(-1, 1), y.astype(np.float32).reshape(-1, 1), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)[:, 0]
    print(t, "up", o[:h // 2].mean((0, 1)).round(3), "down", o[h // 2:].mean((0, 1)).round(3), "most", o.max().round(2)); cv2.imwrite(f"{H}/{name}_env_{t}.hdr", o[..., ::-1])

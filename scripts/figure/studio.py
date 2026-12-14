"""A studio camera, turned profiles, and basic gym hardware. Units are cm."""

import ctypes as ct
from functools import lru_cache
from math import sin, cos, radians
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

renderer = ct.CDLL(os.environ["FORM_RASTER"])


def ptr(a):
    return ct.c_void_p(a.ctypes.data)


def v(x=0, y=0, z=0):
    return np.array([x, y, z], float)


X, Y, Z = v(1), v(0, 1), v(0, 0, 1)
ink = (40, 43, 48)
pad = (65, 69, 74)
steel = (175, 181, 189)
white = (236, 238, 240)
skin = (211, 214, 219)
red = (241, 76, 62)
peach = (255, 167, 144)


def unit(a):
    return a / max(np.linalg.norm(a), 1e-10)


def project(a, n):
    return unit(a - n * (n @ a))


def basis(axis, ref):
    if abs(ref @ axis) > 0.995:
        ref = X if abs(axis[0]) < 0.9 else Z
    a = project(ref, axis)
    return a, np.cross(axis, a)


def tilt(angle):
    return Y * sin(radians(angle)) + Z * cos(radians(angle))


@lru_cache(None)
def grid(rows, cols):
    a = np.arange((rows - 1) * cols, dtype=np.int32).reshape(-1, cols)
    b = np.roll(a, -1, 1)
    return np.stack([a, b, b + cols, a, b + cols, a + cols], -1).ravel()


@lru_cache(None)
def ring(n):
    a = np.arange(n) * 2 * np.pi / n
    return np.cos(a)[:, None], np.sin(a)[:, None]


class Studio:
    def __init__(self):
        self.meshes = []
        self.view = (50, 15)
        self.floor = 0

    def profile(self, p, q, slices, color=skin, ref=X, n=28):
        """Rings along p→q: fraction, lateral and sagittal radius, optional offset."""
        axis = unit(q - p)
        a, b = basis(axis, ref)
        co, si = ring(n)
        points = np.array(
            [
                p + t * (q - p) + a * (co * w) + b * (si * h + off)
                for t, w, h, off in slices
            ]
        )
        tangent = np.roll(points, -1, 1) - np.roll(points, 1, 1)
        norms = np.cross(tangent, np.gradient(points, axis=0))
        norms /= np.maximum(np.linalg.norm(norms, axis=2, keepdims=True), 1e-9)
        self.meshes.append(
            (points.reshape(-1, 3), norms.reshape(-1, 3), grid(len(slices), n), color)
        )

    def oval(self, p, q, w, h=None, color=skin, ref=X):
        self.profile(
            p,
            q,
            [
                (t, r * w, r * (h or w), 0)
                for t, r in (
                    (0, 0.035),
                    (0.045, 0.42),
                    (0.15, 0.72),
                    (0.3, 0.92),
                    (0.5, 1),
                    (0.7, 0.92),
                    (0.85, 0.72),
                    (0.955, 0.42),
                    (1, 0.035),
                )
            ],
            color,
            ref,
        )

    def rod(self, p, q, r=2, color=steel, n=24):
        self.profile(
            p,
            q,
            [
                (t, k * r, k * r, 0)
                for t, k in (
                    (0, 0.01),
                    (0, 0.93),
                    (0.025, 1),
                    (0.975, 1),
                    (1, 0.93),
                    (1, 0.01),
                )
            ],
            color,
            n=n,
        )

    def box(self, p, q, w, h, color=pad, ref=X):
        axis = unit(q - p)
        a, b = basis(axis, ref)
        a, b = a * w / 2, b * h / 2
        corners = [a + b, a - b, -a - b, -a + b]
        # Six flat faces with independent normals
        faces = [[p + x for x in corners], [q + x for x in corners]]
        for j, x in enumerate(corners):
            y = corners[j - 1]
            faces.append([p + x, p + y, q + y, q + x])
        points = np.asarray(faces)
        normals = np.cross(points[:, 1] - points[:, 0], points[:, 2] - points[:, 0])
        normals /= np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-9)
        self.meshes.append(
            (
                points.reshape(-1, 3),
                np.repeat(normals, 4, axis=0),
                (
                    np.arange(6, dtype=np.int32)[:, None] * 4
                    + np.array([0, 1, 2, 0, 2, 3], np.int32)
                ).ravel(),
                color,
            )
        )

    def weight(self, p, axis=X, bar=False, r=None):
        axis = unit(axis)
        half = 64 if bar else 7
        radius = r or (17 if bar else 9)
        self.rod(p - axis * (half + 10), p + axis * (half + 10), 1.7, steel)
        for side in (-1, 1):
            d = axis * side
            c = p + d * half
            self.rod(c, c + 6 * d, radius, ink, 36 if bar else 12)
            self.rod(c + 6 * d, c + 6.6 * d, radius * 0.8, pad)
            self.rod(c + 6.6 * d, c + 7 * d, radius * 0.65, ink)
            self.rod(c + 7 * d, c + 9 * d, 3, steel)
            self.rod(c + 9 * d, c + 9.2 * d, 1.45, pad)

    def bell(self, grip, d=-Z):
        center = grip + 16 * d
        self.oval(center - 10 * Z, center + 10 * Z, 10, color=ink)
        self.rod(grip - 8 * X, grip + 8 * X, 1.8, ink)
        for i in (-1, 1):
            self.rod(grip + i * 8 * X, center + i * 6 * X, 1.8, ink)

    def bench(self, p, q, width=30, ref=X):
        self.box(p, q, width, 7, pad, ref)
        for t in (0.16, 0.84):
            c = p + t * (q - p)
            foot = c * v(1, 1, 0) + 2 * Z
            self.box(c, foot, 6, 6, steel)
            self.box(foot - ref * 22, foot + ref * 22, 5, 4, steel, Z)
            for s in (-1, 1):
                self.box(foot + s * ref * 19, foot + s * ref * 23, 6, 5, ink, Z)

    def tower(self, anchor, top=None):
        base = anchor * v(1, 1, 0) + Z * 3
        self.box(base, base + Z * (top or anchor[2]), 6, 6, steel)
        self.box(base - 18 * Y, base + 18 * Y, 10, 6, pad)
        self.rod(anchor - X * 4, anchor + X * 4, 6, pad)
        self.rod(anchor - X * 5, anchor + X * 5, 2.4, white)

    def cable(self, p, q):
        self.rod(p, q, 0.72, pad, 12)

    def camera(self):
        yaw, elev = map(radians, self.view)
        right = X * cos(yaw) - Y * sin(yaw)
        eye = (X * sin(yaw) + Y * cos(yaw)) * cos(elev) + Z * sin(elev)
        return np.array([right, np.cross(eye, right), eye]).T

    def bounds(self):
        points = np.vstack([m[0] for m in self.meshes]) @ self.camera()
        return np.array([points.min(0), points.max(0)])[:, :2]

    def render(self, center, span):
        size = 1440
        scale = size / span
        depth = np.full((size, size), -1.0e5, np.float32)
        pixels = np.zeros((size, size, 4), np.uint8)
        matrix = self.camera()
        shift = np.r_[size / 2 - center * scale, 0]
        for points, normals, indices, color in self.meshes:
            vertices = np.ascontiguousarray(
                np.hstack([points @ matrix * scale + shift, normals @ matrix]),
                np.float32,
            )
            rgb = np.asarray(color, np.float32)
            renderer.raster(
                size,
                ptr(depth),
                ptr(pixels),
                ptr(vertices),
                ptr(indices),
                indices.size // 3,
                ptr(rgb),
            )
        renderer.finish(size, ptr(depth), ptr(pixels), ct.c_float(scale))
        shadow = Image.new("RGBA", (size, size))
        if self.floor is not None:
            draw = ImageDraw.Draw(shadow)
            for points, *_ in self.meshes:
                if points[:, 2].min() > self.floor + 12:
                    continue
                projected = (
                    points * v(1, 1, 0) + Z * self.floor
                ) @ matrix * scale + shift
                x, y = projected[:, :2].mean(0)
                w, h = np.ptp(projected, axis=0)[:2] / 2
                draw.ellipse(
                    (x - w - 32, y - h - 20, x + w + 32, y + h + 20),
                    fill=(25, 28, 32, 52),
                )
        return Image.alpha_composite(
            shadow.filter(ImageFilter.GaussianBlur(18)), Image.fromarray(pixels)
        ).resize((720, 720), Image.Resampling.LANCZOS)

"""Articulated anatomy model. The local axes are side, chest, and spine."""

from studio import (
    Studio,
    X,
    Y,
    Z,
    tilt,
    unit,
    v,
    project,
    ink,
    skin,
    red,
    peach,
    white,
    pad,
)
from math import radians, sin, cos, sqrt
import numpy as np


def bend(start, end, direction, length=32, distal=35):
    # Two-link IK with a specified elbow/knee plane.
    delta = end - start
    distance = np.linalg.norm(delta)
    along = (distance**2 + length**2 - distal**2) / (2 * distance)
    return (
        start
        + along * unit(delta)
        + sqrt(max(0, length**2 - along**2)) * project(direction, unit(delta))
    )


class Athlete(Studio):
    def __init__(self, exercise):
        super().__init__()
        self.exercise = exercise
        self.legs = {}
        self.arms = {}
        self.pose(v(0, 0, 93))
        self.shrug = 0
        self.breath = 0
        self.chin = 0

    def muscle(self, name, base=skin):
        if name in self.exercise["primaryMuscles"]:
            return red
        if name in self.exercise["secondaryMuscles"]:
            return peach
        return base

    def pose(self, hip, angle=0, twist=0, side=X):
        self.hip = hip
        self.up = tilt(angle)
        self.orient(side, twist)

    def orient(self, side=X, twist=0):
        a = project(side, self.up)
        b = np.cross(self.up, a)
        self.side = a * cos(radians(twist)) + b * sin(radians(twist))
        self.front = np.cross(self.up, self.side)

    def shoulder(self, i):
        return self.hip + self.side * (20 * i) + self.up * (53 + self.shrug)

    def arm(self, i, hand, elbow=None, pole=None, grip=None, flat=False):
        shoulder = self.shoulder(i)
        if elbow is None:
            elbow = bend(
                shoulder, hand, pole if pole is not None else -self.front - self.up
            )
        self.arms[i] = (elbow, hand, grip, flat)

    def leg(self, i, foot, knee=None, pole=Y, toe=Y, side=X):
        root = self.hip + side * i * 9
        if knee is None:
            knee = bend(root, foot, pole, 43, 43)
        self.legs[i] = (root, knee, foot, toe)

    def head(self):
        u, f, a = self.up, self.front, self.side
        neck = self.hip + u * 55
        self.oval(neck - u * 10, neck + u * 16 + f * 3, 6.7, 6.5, ref=a)
        # Nod around the base of the skull
        t = radians(self.chin)
        u, f = u * cos(t) + f * sin(t), f * cos(t) - u * sin(t)
        base = neck + u * 7 + f * 3
        self.profile(
            base,
            base + u * 22,
            [
                (0, 3, 3, 5),
                (0.07, 5, 6, 3.5),
                (0.23, 6.6, 7.8, 1.6),
                (0.4, 8, 9.5, 0.3),
                (0.64, 8.1, 9.7, 0),
                (0.82, 7.5, 8.8, -0.5),
                (0.96, 4, 5, -1),
                (1, 0.2, 0.2, -1),
            ],
            skin,
            a,
        )
        # Swept crop and tapered sides
        self.profile(
            base,
            base + u * 23,
            [
                (0.31, 4, 3, -6),
                (0.45, 8.2, 6.5, -3.5),
                (0.6, 8.55, 8.7, -1.4),
                (0.7, 8.7, 10.6, 0),
                (0.81, 8.6, 11.2, 0.7),
                (0.93, 6.5, 9, 1),
                (1, 1.2, 2, 2),
            ],
            ink,
            a,
        )
        for sign in (-1, 1):
            ear = base + a * sign * 7.8 + u * 9
            self.oval(ear - u * 2.6, ear + u * 2.7, 1.2, 1.7, ref=a)
            brow = base + f * 9.4 + u * 11 + a * sign * 1.2
            self.rod(brow, brow + a * sign * 4 - f * 1.6 + u * 0.6, 0.45, pad)
            self.rod(brow - u * 1.2, brow - u * 1.2 + a * sign * 3 - f * 1.1, 0.26, pad)
        self.oval(base + f * 10.6 + u * 6.5, base + f * 9 + u * 11.8, 1, 1.2, ref=a)
        mouth = base + u * 4.6 + f * 9.5
        self.oval(mouth - a * 1.9, mouth + a * 1.9, 0.23, color=pad, ref=u)

    def torso(self):
        p, u, f, a = self.hip, self.up, self.front, self.side
        self.profile(
            p,
            p + u * 62,
            [
                (0, 12, 8, 0),
                (0.12, 14, 10, 0),
                (0.28, 13, 9, 0),
                (0.44, 14, 10, 0),
                (0.62, 18, 11.5, 0),
                (0.77, 20, 11, 0),
                (0.86, 21, 9, 0),
                (0.91, 16, 7, 0),
                (1, 4, 4, 0),
            ],
            skin,
            a,
        )
        self.profile(
            p - u * 9,
            p + u * 12,
            [
                (0, 9, 6, 0),
                (0.25, 16, 11, -0.4),
                (0.62, 16, 11, 0),
                (0.88, 14.6, 10.6, 0),
                (1, 14.6, 10.6, 0),
            ],
            ink,
            a,
        )
        self.rod(p + u * 9, p + u * 11, 10, ink)
        for i in (-1, 1):
            x = a * i
            chest = p + x * 8.6 + f * (9 + self.breath)
            self.profile(
                chest + u * 30,
                chest + u * 56,
                [
                    (0.12, 0.5, 1, 0),
                    (0.22, 7.6, 3.8, 0),
                    (0.43, 9, 5, 0),
                    (0.68, 9.4, 4.3, 0),
                    (0.87, 7.8, 2.1, -0.4),
                    (0.99, 2, 1, 0),
                ],
                self.muscle("chest"),
                a,
            )
            for j in range(3):
                ab = p + x * 3.8 + f * (8.6 + j * 0.5) + u * (11 + j * 7)
                self.oval(ab, ab + u * 9, 3.9, 2.5, self.muscle("abs"), a)
            self.oval(
                p + x * 11 + f * 3 + u * 11,
                p + x * 14 + f * 6 + u * 35,
                4.5,
                4.2,
                self.muscle("abs"),
                a,
            )
            trap = (
                self.muscle("back")
                if self.exercise["id"]
                in ("dumbbell-shrug", "barbell-upright-row", "face-pull")
                else skin
            )
            self.oval(
                p + x * 2 - f * 2 + u * 62, self.shoulder(i) - f * 3, 6, 6, trap, f
            )
            lat = (
                self.muscle("back") if self.exercise["id"] != "dumbbell-shrug" else skin
            )
            self.oval(
                p + x * 6 - f * 6 + u * 15,
                p + x * 15 - f * 6 + u * 54,
                7.8,
                5.7,
                lat,
                a,
            )
            self.oval(
                p + x * 2 - f * 7 + u * 30,
                p + x * 9 - f * 6 + u * 59,
                6.8,
                5.6,
                trap if trap != skin else lat,
                a,
            )
            self.oval(
                p + x * 4 - f * 7 + u * 10,
                p + x * 4 - f * 9 + u * 36,
                3.3,
                3,
                lat
                if "deadlift" in self.exercise["id"]
                or self.exercise["id"] == "back-extension"
                else skin,
                a,
            )
        self.head()

    def draw_arm(self, i):
        p = self.shoulder(i)
        elbow, hand, grip, flat = self.arms[i]
        d = unit(elbow - p)
        # Elbow flexors face the forearm when bent.
        front = project(hand - elbow, d)
        if np.linalg.norm(np.cross(unit(hand - elbow), d)) < 0.32:
            front = project(self.front, d)
        if np.linalg.norm(front) < 0.1:
            front = project(self.up, d)
        lateral = np.cross(d, front)
        self.profile(
            p,
            elbow,
            [
                (-0.12, 4, 4, 0),
                (0.15, 6.8, 7, 0),
                (0.44, 5.6, 6, 0),
                (0.7, 5, 5.6, 0),
                (0.93, 4.1, 4.1, 0),
                (1.1, 3, 3, 0),
            ],
            skin,
            lateral,
        )
        self.oval(
            p + d * 5 + front * 2.2,
            elbow - d * 3 + front * 3.3,
            5.1,
            4.3,
            self.muscle("biceps"),
            lateral,
        )
        self.oval(
            p + d * 4 - front * 2,
            elbow - d * 1.6 - front * 2.3,
            5.3,
            4.8,
            self.muscle("triceps"),
            lateral,
        )
        self.oval(p - d * 7, p + d * 13, 8.1, 8.2, self.muscle("shoulders"), lateral)
        wrist = hand - 5 * unit(hand - elbow)
        self.profile(
            elbow,
            wrist,
            [
                (-0.13, 1.6, 2, 0),
                (0, 4.3, 4.4, 0),
                (0.24, 5.1, 5.2, 0),
                (0.44, 4.7, 4.6, 0),
                (0.82, 3.1, 3.2, 0),
                (1.08, 2.9, 3, 0),
            ],
            ref=lateral,
        )
        if flat:
            self.oval(wrist + Z * 2, hand + Y * 11 - Z, 4, 2.9)
            for j in range(-2, 2):
                end = hand + X * (j + 0.5) * 2
                self.oval(end + 7 * Y - Z, end + 14 * Y - Z, 1, 1)
        else:
            g = unit(grip) if grip is not None else lateral
            if np.linalg.norm(g) < 0.5:
                g = X
            self.oval(hand - 5.4 * g, hand + 5.4 * g, 4.6, 5, ref=Z)
            d = project(wrist - hand, g)
            if np.linalg.norm(d) > 0.5:
                fingers = np.cross(g, d)
                for k in (-3, -1, 1, 3):
                    c = hand + g * k
                    self.oval(
                        c - d * 4 + fingers * 2,
                        c - d * 3 - fingers * 3,
                        1.15,
                        1.7,
                        ref=g,
                    )
                self.oval(
                    hand + g * 4 + d * 3 + fingers * 2,
                    hand + g * 2 - d * 3 + fingers * 4,
                    1.9,
                    2,
                    ref=g,
                )

    def draw_leg(self, i):
        root, knee, foot, toe = self.legs[i]
        d = unit(knee - root)
        front = project(knee - foot, d)
        if np.linalg.norm(np.cross(d, unit(knee - foot))) < 0.28:
            front = project(toe, d)
            if np.linalg.norm(front) < 0.5:
                front = project(self.front, d)
        if np.linalg.norm(front) < 0.5:
            front = project(Z, d)
        lat = np.cross(d, front)
        self.profile(
            root,
            knee,
            [
                (0, 8.3, 9, 0),
                (0.3, 9, 10, 0),
                (0.6, 8, 9, 0),
                (0.9, 5.5, 5.9, 0),
                (1.1, 4.3, 4, 0),
            ],
            skin,
            lat,
        )
        for sign, name in ((1, "quads"), (-1, "hamstrings")):
            self.oval(
                root + sign * front * 3 + d * 6,
                knee + sign * front * 4 - d * 2,
                7.6,
                6.9,
                self.muscle(name),
                lat,
            )
            self.oval(
                root + d * 9 + sign * front * 5 + lat * i * 3,
                knee + sign * front * 3 + lat * i * 4 - d * 5,
                4.9,
                5.1,
                self.muscle(name),
                lat,
            )
        self.profile(
            root,
            knee,
            [
                (-0.16, 6, 7, 0),
                (0.06, 9.7, 11.2, 0),
                (0.27, 10.1, 11.5, 0),
                (0.31, 10, 11.5, 0),
                (0.32, 6, 6, 0),
            ],
            ink,
            lat,
        )
        self.profile(
            root,
            knee,
            [(0.275, 10.2, 11.6, 0), (0.294, 10.2, 11.6, 0)],
            steel_color,
            lat,
        )
        if self.muscle("glutes") != skin:
            root = self.hip + self.side * i * 8
            if self.exercise["id"] == "machine-hip-abduction":
                self.oval(
                    root + self.up * 10 + self.side * i * 5,
                    root + d * 10 + self.side * i * 6,
                    6,
                    6,
                    red,
                    self.side,
                )
            self.oval(
                root + self.up * 9 - self.front * 6,
                root - self.up * 9 - self.front * 8,
                10.1,
                8.7,
                self.muscle("glutes"),
                self.side,
            )
        self.oval(knee + Z * 5, knee - Z * 5, 5.6, 5.6)
        self.profile(
            knee,
            foot,
            [
                (-0.07, 3.6, 4, 0),
                (0.1, 5, 5, 0),
                (0.4, 5.2, 5.5, 0),
                (0.85, 3, 3.4, 0),
                (1.08, 3.4, 3.6, 0),
            ],
            skin,
            lat,
        )
        shin = unit(foot - knee)
        back = project(-toe, shin)
        if np.linalg.norm(back) < 0.5:
            back = project(-self.front, shin)
        self.oval(
            knee + shin * 3 + back * 2,
            foot - shin * 9 + back * 4,
            5.9,
            5.1,
            self.muscle("calves"),
            lat,
        )
        self.rod(foot - shin * 9, foot, 3.9, white)
        self.rod(foot - shin * 8, foot - shin * 7, 4, ink)
        # Lightweight trainers, with separate outsole and upper
        toe = unit(toe)
        lateral = project(X, toe)
        if abs(toe[0]) > 0.95:
            lateral = Z
        sole = unit(np.cross(toe, lateral))
        start = foot - 6 * toe
        self.profile(
            start,
            foot + 18 * toe,
            [
                (0, 3, 4, 1),
                (0.13, 4.9, 6.6, 1.1),
                (0.42, 5, 6, 1.8),
                (0.65, 5.6, 4, 3.6),
                (0.92, 4.9, 3.4, 4),
                (1, 0.2, 0.3, 4),
            ],
            ink,
            lateral,
        )
        self.oval(
            start - 1 * toe + sole * 7,
            foot + 19 * toe + sole * 7,
            5.9,
            1.6,
            white,
            lateral,
        )
        for j in range(3):
            c = foot + toe * (4 + 2 * j) + sole * (-3.7 + j * 1.2)
            self.rod(c - 3 * lateral, c + 3 * lateral, 0.46, white)

    def build(self):
        self.torso()
        for i in (-1, 1):
            self.draw_arm(i)
            self.draw_leg(i)


steel_color = (145, 149, 155)

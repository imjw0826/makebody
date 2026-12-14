"""Two illustrated endpoints per exercise, in a shared, fixed world frame."""

from athlete import Athlete
from studio import v, X, Y, Z, ink, pad, steel, unit, tilt
from math import sqrt

SIDES = (-1, 1)


def standing(a, width=14, stagger=0):
    for i in SIDES:
        a.leg(i, v(i * width, i * stagger, 8), toe=Y + i * 0.1 * X)


def seat(a, angle=0, height=53, back=True, wide=17):
    a.pose(Z * height, angle)
    a.bench(v(0, -13, height - 14), v(0, 34, height - 14))
    if back:
        p = a.hip - 14 * a.front
        a.box(p - a.up * 6, p + a.up * 72, 31, 7)
    for i in SIDES:
        a.leg(i, v(i * wide, 48, 8), v(i * wide, 34 if wide > 30 else 41, height - 2))


def cross(a):
    for i in SIDES:
        a.arm(
            i,
            a.shoulder(-i) + a.front * 12 - a.up * 6 + a.side * i * 9,
            a.shoulder(i) + a.front * 22 - a.up * 19,
        )


def hanging_arms(a, weights=False):
    for i in SIDES:
        h = a.shoulder(i) + X * i * 9 - Z * 66 + Y * 6
        a.arm(i, h, grip=Y)
        if weights:
            a.weight(h, Y)


def parallel_bar(a, center, width=40):
    a.rod(center - X * width, center + X * width, 1.8, pad)
    for i in SIDES:
        a.rod(center + X * i * (width - 15), center + X * i * width, 2.2, ink)


def push(a, k, t):
    knee = k == "knee-push-up"
    hands = 40 if k == "incline-push-up" else 0
    feet = 40 if k == "decline-push-up" else 0
    plank = k == "front-plank"
    climber = k == "mountain-climber"
    narrow = k == "diamond-push-up"
    a.view = (64 if not narrow else 70, -8 if plank or climber or feet else 1)
    height = 36 + t if plank else 68 if climber else (21 if t else 66)
    shoulder = v(0, 0, hands + height)
    base = 6 if knee else feet + 18
    length = 96 if knee else 139
    slope = (shoulder[2] - base) / length
    axis = v(0, sqrt(1 - slope * slope), slope)
    if knee:
        shoulder[1] = axis[1] * 96 - 82
    elif not plank and not climber:
        shoulder[1] = axis[1] * 139 - (117 if hands else 131)
    if k == "pike-push-up":
        shoulder = v(0, 14 if t else -10, 32 if t else 65)
        axis = unit(v(0, 36 if t else 42, -41 if t else -32))
        a.chin = 26
    a.hip = shoulder - axis * 53
    a.up = axis
    a.orient()
    if hands or feet:
        y = 0 if hands else -130
        a.bench(v(-48, y, 36), v(48, y, 36), 36, Y)
    for i in SIDES:
        if knee:
            a.leg(i, v(i * 9, -117, 32), v(i * 11, -82, 6), toe=Z)
        elif k == "pike-push-up":
            a.leg(i, v(i * 13, -89, 18), toe=unit(Y * 2 - Z * 4))
        elif climber and i == 2 * t - 1:
            a.leg(i, v(i * 11, -50, 20), v(i * 14, -10, 35), toe=-Z)
        else:
            a.leg(
                i,
                v(i * 10, shoulder[1] - axis[1] * 139, base),
                a.hip + X * 10 * i - 43 * axis,
                toe=-Z,
            )
        if plank:
            a.arm(i, v(i * 15, 32, 4), v(i * 20, 0, 5), grip=X)
        else:
            h = v(i * (5 if narrow else 28), -8 if narrow else 0, hands + 4)
            a.arm(i, h, pole=v(i * (0.38 if narrow else 0.88), -1, 0), flat=True)
    if plank:
        a.breath = t * 0.9


def bench_press(a, k, t):
    angle = -45 if "incline" in k else -90
    seat(a, angle, 53, False, 24)
    p = a.hip - 14 * a.front
    if angle == -90:
        a.bench(p - 8 * a.up, p + 90 * a.up)
    else:
        a.box(p - a.up * 9, p + 86 * a.up, 32, 7)
    bar = "barbell" in k or "close" in k
    close = "close" in k
    a.view = (102 if close else 52 if bar else 56, 25 if angle == -90 else 17)
    center = a.hip + a.up * 53
    for i in SIDES:
        s = a.shoulder(i)
        axis = X
        if "extension" in k:
            e = s + 32 * Z
            h = e + (v(0, -31, -12) if t else Z * 35)
            if not bar:
                h += X * i * 5
                axis = Y
            a.arm(i, h, e, grip=axis)
        elif "pullover" in k:
            h = center + v(i * 5, -64 if t else 0, 8 if t else 64)
            a.arm(i, h, pole=i * X - Z if t else i * X - Y)
        elif "fly" in k:
            h = s + (v(i * 63, 5, 9) if t else v(-11 * i, 2, 64))
            a.arm(i, h, pole=i * X + Y - Z)
            axis = Y
        else:
            width = 20 if close else 34 if bar else 17 if t else 44
            h = center + v(
                i * width,
                0 if t else (17 if angle == -90 else 24),
                66 if t else (19 if bar else 24),
            )
            a.arm(i, h, pole=v(0.25 * i if close else i, 1, -0.35), grip=axis)
        if not bar and "pullover" not in k:
            a.weight(h, axis)
    if bar:
        a.weight(h * v(0, 1, 1), bar=True, r=13)
    if "pullover" in k:
        a.weight(h * v(0, 1, 1) - 6 * Z, Z)


def machine_upper(a, k, t):
    rear = "reverse" in k or "row" in k
    seat(a, 0, 56, not rear)
    a.view = (123 if rear else 50, 18)
    post = v(0, 72 if rear else -35, 0)
    a.box(post, post + 155 * Z, 7, 7, steel)
    if rear:
        a.box(v(0, 18, 72), v(0, 18, 107), 24, 7)
        a.rod(post + 75 * Z, v(0, 18, 75), 3)
    for i in SIDES:
        s = a.shoulder(i)
        if "fly" in k:
            opened = bool(t) == rear
            h = s + (v(i * 64, 11, 0) if opened else v(-i * 14, 64, 0))
            pivot = v(i * 19, 0, 155)
            pole = i * X - Z
        elif "row" in k:
            high = "high" in k
            h = s + (v(i * 5, 21, -15) if t else v(i * 6, 60, 27 if high else -10))
            pivot = post + v(i * 35, 0, 149 if high else 30)
            pole = i * X * 0.45 - Z - Y
        elif "shoulder" in k:
            h = s + (v(i * 12, 0, 65) if t else v(i * 25, 7, 14))
            pivot = post + v(i * 35, 0, 117)
            pole = i * X - Z
        else:
            h = s + (v(i * 5, 65, -5) if t else v(i * 13, 24, -6))
            pivot = post + v(i * 34, 0, 27)
            pole = i * X - Y - Z
        a.arm(i, h, pole=pole)
        a.rod(post + Z * pivot[2], pivot, 3)
        endpoint = h + i * X * 10
        a.rod(pivot, endpoint, 2.8)
        a.rod(endpoint, h - i * 7 * X, 2, ink)


def row(a, k, t):
    one = "one-arm" in k
    fly = "fly" in k
    bench = "supported" in k or "incline" in k
    a.view = (122 if not fly else 142, 24 if not fly else 36)
    if bench:
        a.pose(v(0, 0, 70), 54)
        p = a.hip + 14 * a.front
        a.bench(p - a.up * 12, p + a.up * 48)
        for i in SIDES:
            a.leg(i, v(i * 23, -54, 8))
    elif one:
        a.pose(v(0, 0, 92), 84)
        a.bench(v(-14, -42, 39), v(-14, 75, 39))
        a.leg(-1, v(-13, -40, 48), v(-12, 1, 48), toe=-Z)
        a.leg(1, v(34, -10, 8))
        a.arm(-1, v(-19, 54, 46), flat=True)
        a.view = (111, 30)
    else:
        a.pose(v(0, -20, 84), 78 if fly else 60)
        standing(a)
    for i in SIDES:
        if one and i < 0:
            continue
        s = a.shoulder(i)
        if fly and t:
            h = s + v(62 * i, 11, -6)
        elif t:
            h = a.hip + v(26 * i, 22, -8)
        else:
            h = s + v(7 * i, 0, -66)
        a.arm(i, h, pole=-Y + Z + i * X * 0.2)
        if "barbell" not in k:
            a.weight(h, Y)
    if "barbell" in k:
        a.weight(h * v(0, 1, 1), bar=True)


def suspension(a, k, t):
    leg = "raise" in k
    assist = "assisted" in k
    width = 21 if leg or k == "chin-up" else 37
    a.view = (60 if leg else 143, 9)
    a.pose(v(0, 0, 111 + (0 if leg else 57 * t)), -4)
    parallel_bar(a, v(0, 11, 227), 54)
    for i in SIDES:
        a.arm(
            i,
            v(i * width, 11, 227),
            pole=-Z + Y + i * X * (0.22 if width == 21 else 1),
            grip=X * i * (1 if k == "chin-up" else -1),
        )
        if assist:
            a.leg(i, a.hip + v(10 * i, -44, -43), a.hip + v(10 * i, 0, -43), toe=-Z)
        elif leg and t:
            if "knee" in k:
                a.leg(i, v(10 * i, 36, 87), v(10 * i, 39, 130), toe=-Z)
            else:
                a.leg(i, v(10 * i, 84, 126), v(10 * i, 42, 119), toe=Z)
        else:
            a.leg(
                i, a.hip + v(10 * i, 0, -86), a.hip + v(10 * i, 3, -43), toe=unit(Y - Z)
            )
    if assist:
        a.box(a.hip - v(0, 15, 51), a.hip + v(0, 12, -51), 40, 6)
        a.rod(v(0, 0, 5), a.hip - 51 * Z, 4)
        a.box(v(0, -25, 4), v(0, 25, 4), 51, 6)
        for i in SIDES:
            a.rod(v(54 * i, 11, 0), v(54 * i, 11, 227), 2.8)


def pulleys(a, k, t):
    a.view = (120, 16)
    if k == "lat-pulldown":
        seat(a, -9, 53, False)
        anchor = v(0, 18, 196)
        a.tower(anchor + Y * 39)
        a.rod(anchor + Y * 39, anchor, 3)
        a.rod(v(-30, 24, 64), v(30, 24, 64), 6, pad)
        h = v(0, 14, 108 if t else 162)
        parallel_bar(a, h, 56)
        for i in SIDES:
            a.arm(i, h + X * 42 * i, pole=-Z + i * X)
    elif k == "seated-cable-row":
        a.pose(Z * 44, -7 if t else 6)
        a.bench(v(0, -20, 30), v(0, 32, 30))
        anchor = v(0, 111, 46)
        a.tower(anchor, 97)
        h = v(0, 14 if t else 70, 68 if t else 76)
        parallel_bar(a, h, 17)
        for i in SIDES:
            a.box(v(i * 14, 81, 4), v(i * 14, 97, 43), 16, 4)
            a.leg(i, v(i * 14, 78, 18), toe=unit(Y + 2 * Z))
            a.arm(i, h + i * 9 * X, pole=-Z - Y + i * 0.42 * X)
    elif k == "cable-crossover":
        a.pose(Z * 88, 12)
        standing(a, 17, 19)
        a.view = (25, 14)
        for i in SIDES:
            anchor = v(i * 115, -27, 172)
            a.tower(anchor)
            h = v(i * 5, 66, 110) if t else v(i * 81, 23, 135)
            a.arm(i, h, pole=i * X - Z)
            a.cable(anchor, h)
        return
    elif k == "cable-lateral-raise":
        standing(a)
        a.view = (17, 12)
        anchor = v(-65, 15, 9)
        a.tower(anchor, 128)
        h = v(84, 9, 145) if t else v(10, 19, 83)
        a.arm(1, h, pole=X - Y)
        a.arm(-1, v(-22, 0, 81))
    elif k == "face-pull":
        standing(a)
        anchor = v(0, 110, 166)
        a.tower(anchor)
        h = v(0, 36 if t else 78, 160)
        for i in SIDES:
            hand = v(30 * i, 9, 168) if t else v(9 * i, 62, 157)
            a.arm(i, hand, pole=i * X - Z * 0.15 - Y)
            a.rod(h, hand, 1.5, ink)
    else:
        a.pose(v(0, -8, 91), 19)
        standing(a)
        anchor = v(0, 121, 197)
        a.tower(anchor)
        h = v(0, 14, 78) if t else v(0, 70, 157)
        for i in SIDES:
            a.arm(i, h + 22 * i * X, pole=-Z - Y)
        parallel_bar(a, h, 31)
    a.cable(anchor, h)


def shoulders(a, k, t):
    if "seated" in k or "arnold" in k:
        seat(a)
    else:
        if "push-press" in k and not t:
            a.pose(v(0, -9, 84), 4)
        standing(a)
    a.view = (43, 14)
    bar = "barbell" in k
    if "shrug" in k:
        a.view = (151, 18)
        a.shrug = 7 * t
        hanging_arms(a, True)
        return
    for i in SIDES:
        s = a.shoulder(i)
        axis = X
        if "raise" in k:
            side = "lateral" in k
            axis = Y if side else X
            if side:
                a.view = (29, 13)
            else:
                a.view = (63, 14)
            h = (
                s + (v(i * 64, 10, -1) if side else v(0, 65, 0))
                if t
                else s + v(i * 10 if side else 0, 6 if side else 18, -64)
            )
            a.arm(i, h, pole=i * X - Y - Z)
        elif "upright" in k:
            h = s + v(-i * 5, 16, -16 if t else -64)
            a.arm(i, h, pole=i * X + Z)
        elif "kettlebell" in k:
            h = s + (
                v(i * 2, 0, 66)
                if t and i > 0
                else (v(2, 18, 5) if i > 0 else v(-6, 2, -66))
            )
            a.arm(i, h, pole=i * X - Z)
            if i > 0:
                a.bell(h, unit(X - Z))
            continue
        else:
            if t:
                h = s + v(7 * i, 0, 66)
            elif bar:
                h = s + v(7 * i, 16, 3)
            elif "arnold" in k:
                h = s + v(-4 * i, 22, 8)
            else:
                h = s + v(25 * i, 9, 12)
            a.arm(
                i,
                h,
                pole=i * X * (0.2 if bar or "arnold" in k else 1) + Y * 0.5 - Z,
                grip=axis,
            )
        if not bar:
            a.weight(h, axis)
    if bar:
        a.weight(h * v(0, 1, 1), bar=True, r=13)


def curls(a, k, t):
    machine = "machine" in k
    reverse = "reverse" in k or ("zottman" in k and t)
    single = "concentration" in k
    if machine or "seated" in k:
        seat(a)
    elif "incline" in k:
        seat(a, -36)
    elif single:
        seat(a, 32, 55, False, 38)
    else:
        standing(a)
    a.view = (73 if machine else 40 if not single else 22, 17)
    if "incline" in k or "zottman" in k:
        a.view = (71, 12)
    if machine:
        a.box(v(0, 12, 87), v(0, 34, 71), 52, 6)
    for i in SIDES:
        s = a.shoulder(i)
        axis = Y if "hammer" in k else -X if reverse else X
        if machine:
            e = s + v(0, 26, -19)
            flex = bool(t) != ("triceps" in k)
            h = e + (v(0, 12, 32) if flex else v(0, 30, -19))
            a.rod(e + X * 11 * i, h + X * 11 * i, 2)
            a.rod(h + X * 12 * i, h - X * 6 * i, 2, ink)
            a.rod(e + X * 11 * i, v(i * 31, 25, 0), 3)
        elif single:
            if i < 0:
                a.arm(i, v(-37, 37, 56))
                continue
            e = v(21, 39, 65)
            h = e + (v(-7, 3, 34) if t else v(-8, 21, -27))
        else:
            e = s + v(i * 6, 3, -32)
            h = e + (v(0, 22, 27) if t else v(0, 14, -32))
            if "rope" in k:
                h -= i * X * 10
        a.arm(i, h, e, grip=axis * i)
        if "cable" in k or machine or "barbell" in k:
            continue
        a.weight(h, axis)
    c = h * v(0, 1, 1)
    if "barbell" in k:
        a.weight(c, bar=True, r=12)
    if "cable" in k:
        anchor = v(0, 75, 8)
        a.tower(anchor, 136)
        if "rope" in k:
            for i in SIDES:
                a.rod(c + i * 16 * X, c + 17 * Y - 19 * Z, 1.8, ink)
            c += 17 * Y - 19 * Z
        else:
            parallel_bar(a, c, 34)
        a.cable(anchor, c)


def triceps(a, k, t):
    a.view = (105, 12)
    if "kickback" in k:
        a.pose(v(0, -7, 84), 64)
        standing(a, 16, -24)
        a.arm(-1, v(-15, 35, 61))
        e = a.shoulder(1) - a.up * 30 + X * 4 + Z * 6
        h = e + (-a.up * 35 if t else -34 * Z)
        a.arm(1, h, e)
        a.weight(h, Y if not t else Z)
    elif "pressdown" in k:
        a.pose(v(0, -4, 92), 8)
        standing(a)
        anchor = v(0, 69, 191)
        a.tower(anchor)
        for i in SIDES:
            e = a.shoulder(i) + v(2 * i, 0, -32)
            h = e + (v(0, 13, -32) if t else v(0, 34, 3))
            a.arm(i, h, e)
        parallel_bar(a, h * v(0, 1, 1), 30)
        a.cable(anchor, h * v(0, 1, 1))
    else:
        cable = "cable" in k
        a.pose(Z * 90, 27 if cable else 0)
        standing(a, 14, 14)
        for i in SIDES:
            e = a.shoulder(i) + a.up * 31
            h = (
                e
                + (a.up * 33 if (bool(t) == cable) else -a.front * 26 - a.up * 18)
                - X * i * 13
            )
            a.arm(i, h, e)
        c = h * v(0, 1, 1)
        if cable:
            anchor = v(0, -72, 198)
            a.tower(anchor)
            a.cable(anchor, c)
        else:
            a.weight(c - a.up * 8, a.up)


def dips(a, k, t):
    assisted = "assisted" in k
    a.view = (57 if assisted else 112, 15)
    if assisted:
        a.pose(Z * (91 - t * 23), 21)
        for i in SIDES:
            a.rod(v(i * 32, -10, 83), v(i * 32, 48, 83), 2.5, ink)
            a.rod(v(i * 32, -9, 83), v(i * 32, -9, 0), 3.5)
            a.arm(i, v(i * 32, 8, 86), pole=-Y + i * 0.4 * X)
            a.leg(i, a.hip + v(10 * i, -43, -43), a.hip + v(10 * i, 0, -43), toe=-Z)
        a.box(a.hip - 51 * Z - 12 * Y, a.hip - 51 * Z + 12 * Y, 36, 7)
        a.rod(Z * 2, a.hip - 51 * Z, 5)
    else:
        a.pose(v(0, 13 + 5 * t, 57 - 22 * t), -9)
        a.bench(v(-55, -12, 36), v(55, -12, 36), 34, Y)
        for i in SIDES:
            a.arm(i, v(i * 24, -3, 44), pole=-Y, flat=True)
            a.leg(i, v(i * 10, 93, 7), v(i * 10, 53, 32 - 12 * t), toe=unit(Y + 2 * Z))


def scene(exercise, t):
    k = exercise["id"]
    a = Athlete(exercise)
    if "push-up" in k or k in ("front-plank", "mountain-climber"):
        fn = push
    elif (
        k
        in (
            "dumbbell-chest-press",
            "incline-dumbbell-press",
            "dumbbell-fly",
            "dumbbell-pullover",
        )
        or "bench-press" in k
        or ("lying" in k and "triceps" in k)
    ):
        fn = bench_press
    elif "pec-deck" in k or k in (
        "machine-high-row",
        "seated-machine-row",
        "machine-chest-press",
        "machine-shoulder-press",
    ):
        fn = machine_upper
    elif "reverse-fly" in k or k in (
        "one-arm-dumbbell-row",
        "chest-supported-dumbbell-row",
        "barbell-bent-over-row",
    ):
        fn = row
    elif "pull-up" in k or "hanging" in k or k == "chin-up":
        fn = suspension
    elif k in (
        "seated-cable-row",
        "lat-pulldown",
        "cable-crossover",
        "straight-arm-pulldown",
        "cable-lateral-raise",
        "face-pull",
    ):
        fn = pulleys
    elif k in (
        "dumbbell-front-raise",
        "dumbbell-lateral-raise",
        "seated-dumbbell-press",
        "kettlebell-overhead-press",
        "barbell-overhead-press",
        "barbell-push-press",
        "arnold-press",
        "dumbbell-shrug",
        "barbell-upright-row",
    ):
        fn = shoulders
    elif ("curl" in k and "leg" not in k) or k == "machine-triceps-extension":
        fn = curls
    elif "triceps" in k:
        fn = triceps
    elif "dip" in k:
        fn = dips
    else:
        fn = lower_body(k)
    fn(a, k, t)
    a.build()
    return a


def rack(a, front=False):
    c = a.hip + a.up * 57 + a.front * (12 if front else -10)
    for i in SIDES:
        h = c + i * X * (24 if front else 43)
        a.arm(i, h, pole=a.front if front else -a.up - a.front)
    a.weight(c, bar=True, r=16)


def goblet(a, k):
    c = a.hip + a.up * 41 + a.front * 22
    for i in SIDES:
        a.arm(i, c + i * 7 * X, pole=-a.up + i * X * 0.35)
    if "kettlebell" in k:
        a.bell(c)
    else:
        a.weight(c - Z * 8, Z)


def squat(a, k, t):
    wall = k == "wall-sit"
    hack = k == "hack-squat"
    wide = k == "dumbbell-sumo-squat"
    stance = 36 if wide else 22
    a.view = (67 if not wide else 32, 12)
    if k == "barbell-back-squat":
        a.view = (126, 18)
    if wall:
        a.pose(v(0, 0, 51), 0)
        a.box(v(0, -14, 0), v(0, -14, 153), 69, 4, steel)
        a.breath = t
        for i in SIDES:
            a.leg(i, v(i * 17, 43, 8), v(i * 17, 43, 51))
        cross(a)
        return
    if hack:
        axis = tilt(-36)
        a.pose(v(0, 12, 36) + axis * (36 if t else 79), -36)
        p = a.hip - 14 * a.front
        a.box(p - 5 * axis, p + 60 * axis, 35, 6)
        a.box(v(0, 18, 21) - 24 * a.front, v(0, 18, 21) + 30 * a.front, 72, 6)
        a.box(v(0, 0, 6), v(0, -105, 150), 9, 9, steel)
        a.box(v(0, 24, 3), v(0, -104, 3), 50, 6, steel)
        a.rod(v(0, -102, 0), v(0, -102, 147), 4)
        for i in SIDES:
            a.leg(i, v(i * 18, 25, 36), toe=a.front)
            s = a.shoulder(i)
            a.box(s + 10 * axis - 17 * a.front, s + 10 * axis + 13 * a.front, 16, 8)
            a.arm(i, s + 15 * a.front, pole=-axis + i * X)
        return
    depth = 48 if t else 89 if wide else 92
    front = "front" in k or "goblet" in k
    a.pose(v(0, (-23 if front or wide else -29) * t, depth), (19 if front else 30) * t)
    for i in SIDES:
        a.leg(
            i,
            v(i * stance, 0, 8),
            pole=v(i * (1 if wide else 0.44), 1, 0),
            toe=v(i * (0.72 if wide else 0.3), 1, 0),
        )
    if "barbell" in k:
        rack(a, front)
    elif "goblet" in k:
        goblet(a, k)
    elif wide:
        c = a.hip + v(0, 16, -9)
        for i in SIDES:
            a.arm(i, c + i * X * 6, pole=i * X - Y)
        a.weight(c - 9 * Z, Z)
    else:
        for i in SIDES:
            s = a.shoulder(i)
            if "dumbbell" in k:
                h = s + a.front * 14
                a.arm(i, h, pole=-a.up + Y)
                a.weight(h, Y)
            else:
                a.arm(i, s + v(-i * 5, 64, -7), pole=-Z)


def lunge(a, k, t):
    step = "step" in k
    split = "bulgarian" in k
    side = "lateral" in k
    walking = "walking" in k
    cross_step = "curtsy" in k
    a.view = (26 if side else 153 if cross_step else 69, 13)
    if split:
        a.bench(v(-46, -63, 35), v(46, -63, 35), 31, Y)
    if step:
        a.bench(v(-48, 39, 35), v(48, 39, 35), 43, Y)
        a.pose(v(0, 36 * t, 93 + 38 * t), 16 * (1 - t))
        a.leg(1, v(12, 39, 46))
        a.leg(-1, v(-12, 34 * t, 8 + 38 * t))
    elif side and t:
        a.pose(v(60, -20, 54), 29)
        a.leg(1, v(85, 0, 8), pole=X + Y)
        a.leg(-1, v(-15, 0, 8), toe=Y - X * 0.15)
    elif walking and not t:
        a.pose(v(0, 0, 90))
        a.leg(-1, v(-13, -10, 8))
        a.leg(1, v(13, 31, 21), pole=Y)
    elif t or split:
        front = 1
        shift = 0 if split else -34 if "reverse" in k or cross_step else 34 if t else 0
        a.pose(v(0, shift if not split else -18 * t, 53 if t or walking else 91), 12)
        foot_y = 0 if split else shift + 32
        a.leg(front, v(13 * front, foot_y, 8), pole=Y)
        if split:
            a.leg(-1, v(-14, -64, 43), toe=-Y)
        else:
            a.leg(
                -front,
                v(31 if cross_step else -13 * front, shift - 46, 18),
                v(7 if cross_step else -11 * front, shift - 9, 11),
                toe=-Z,
            )
    else:
        standing(a)
    if split:
        goblet(a, k)
    elif "dumbbell" in k:
        hanging_arms(a, True)
    else:
        cross(a)


def hinge(a, k, t):
    single = "single" in k
    sumo = "sumo" in k
    swing = "swing" in k
    cable = "cable" in k
    dead = "conventional" in k or sumo
    low = not t if dead or swing or cable else t
    a.view = (116 if not sumo else 140, 13)
    if low:
        a.pose(v(0, -26, 59 if dead else 85), 42 if dead else 76 if single else 68)
    else:
        a.pose(Z * (87 if sumo else 93))
    width = 37 if sumo else 23 if cable or swing else 14
    for i in SIDES:
        if single and i == 1:
            a.leg(
                i,
                a.hip + X * 9 - a.up * 84 - Y * (0 if low else 15),
                a.hip + X * 9 - a.up * 42,
                toe=-Z if low else Y,
            )
        else:
            a.leg(
                i,
                v(i * width, 0, 8),
                pole=Y + X * i * (1.3 if sumo else 0.05),
                toe=Y + X * i * (0.8 if sumo else 0.08),
            )
    if "good" in k:
        rack(a)
        return
    if cable or swing:
        c = v(0, -23, 54) if low else v(0, 61, 141) if swing else v(0, 17, 85)
        for i in SIDES:
            a.arm(i, c + i * X * 6, pole=-Y + i * 0.4 * X)
        if cable:
            anchor = v(0, -108, 10)
            a.tower(anchor, 106)
            a.cable(anchor, c)
        else:
            a.bell(c, unit(-Y - Z) if low else unit(Y - 0.2 * Z))
        return
    c = v(0, 11, 21 if dead else 39) if low else v(0, 15, a.hip[2] - 11)
    for i in SIDES:
        if single and i < 0:
            a.arm(i, a.shoulder(i) + v(-22, 0, -60))
            continue
        h = c + X * i * (18 if sumo else 28)
        a.arm(i, h, pole=-Y)
        if "dumbbell" in k:
            a.weight(h, X)
    if "dumbbell" not in k:
        a.weight(c, bar=True, r=21)


def bridge(a, k, t):
    raised = "thrust" in k
    a.view = (69, 9)
    shoulder = v(0, 0, 50 if raised else 12)
    u = tilt(-90 if raised and t else -61 if raised else -107 if t else -90)
    a.hip = shoulder - 53 * u
    a.up = u
    a.orient()
    a.chin = 29 if raised else 0
    if raised:
        a.bench(v(-48, -8, 35), v(48, -8, 35), 35, Y)
    for i in SIDES:
        if i == 1 and "single" in k:
            a.leg(i, a.hip + v(10, 60, 60), a.hip + v(10, 30, 30), toe=Z)
        else:
            a.leg(i, v(i * 14, 95 if raised else 86, 8), pole=Z)
        if not raised:
            a.arm(i, v(i * 26, 65, 5), flat=True)
        else:
            h = a.hip + v(i * 23, 3, 13)
            a.arm(i, h, pole=Z + i * X)
            if "dumbbell" in k:
                a.weight(h, Y)
    if "barbell" in k:
        a.weight(a.hip + v(0, 3, 13), bar=True, r=16)


def calf(a, k, t):
    seated = "seated" in k
    machine = "machine" in k
    single = "single" in k
    a.view = (128, 10)
    if k == "machine-calf-raise":
        a.view = (108, 13)
        seat(a, -14, 61)
        for i in SIDES:
            a.leg(i, v(i * 12, 83, 40), v(i * 12, 42, 55), toe=tilt(45 if t else 10))
        a.box(v(0, 92 + 9 * t, 26), v(0, 92 + 9 * t, 69), 60, 6)
        a.rod(v(0, 94, 42), v(0, 116, 42), 5)
        a.box(v(0, 116, 0), v(0, 116, 52), 8, 8, steel)
        hanging_arms(a)
        return
    if seated:
        seat(a, 0, 63, False)
    else:
        a.pose(Z * (93 + t * 9 + (8 if machine else 0)))
    for i in SIDES:
        y = 44 if seated else 0
        if single and i < 0:
            a.leg(i, v(-13, -31, 37), v(-13, 6, 53), toe=-Z)
        else:
            a.leg(
                i,
                v(i * 12, y, 8 + 9 * t + (8 if seated or machine else 0)),
                v(i * 12, y, 51 + 9 * t + (8 if seated or machine else 0)),
                toe=tilt(124 if t else 90),
            )
    if machine or seated:
        a.box(v(-29, y + 14, 4), v(29, y + 14, 4), 17, 8, pad, Y)
    if "barbell" in k:
        rack(a)
    elif seated:
        a.rod(v(-25, 34, 73 + t * 8), v(25, 34, 73 + t * 8), 7, pad)
        a.rod(v(0, 34, 73 + t * 8), v(0, 67, 14), 4)
        for i in SIDES:
            a.arm(i, v(i * 21, 33, 78 + t * 8))
    elif machine:
        a.box(v(0, 39, 0), v(0, 39, 190), 9, 9, steel)
        for i in SIDES:
            s = a.shoulder(i)
            a.box(s + v(0, -9, 10), s + v(0, 26, 10), 16, 9)
            a.rod(s + v(0, 26, 10), v(0, 39, 164 + t * 9), 3)
            a.arm(i, s + v(0, 26, 9), pole=-Z + i * X)
    elif single:
        a.box(v(-24, 49, 0), v(-24, 49, 160), 7, 7, steel)
        a.arm(-1, v(-24, 46, 141), pole=-Z)
        a.arm(1, a.shoulder(1) + v(8, 0, -66))
    else:
        hanging_arms(a, "dumbbell" in k)


def leg_machine(a, k, t):
    a.view = (72, 13)
    if k == "lying-leg-curl":
        a.pose(Z * 62, 90)
        a.bench(v(0, -41, 46), v(0, 64, 46))
        foot = v(0, -50, 104) if t else v(0, -86, 60)
        for i in SIDES:
            a.leg(i, foot + i * 11 * X, v(i * 11, -43, 62), toe=-Y if t else -Z)
            a.arm(i, v(i * 19, 75, 31), pole=Y - Z)
        roller = foot + (Y * -10 if t else Z * 10)
        pivot = v(0, -43, 62)
    elif k == "leg-press":
        seat(a, -42, 48)
        foot = v(0, 33, 79) if t else v(0, 61, 106)
        a.box(foot + v(0, 30, -14), foot + v(0, -14, 30), 62, 6)
        for i in SIDES:
            a.leg(i, foot + i * 16 * X, pole=Z - Y, toe=unit(Z - Y))
            a.arm(i, v(i * 23, 6, 40))
            a.rod(v(i * 34, 17, 63), v(i * 34, 87, 133), 3)
            a.rod(v(i * 34, 17, 63), v(i * 34, 17, 0), 3)
        return
    elif k == "machine-hip-abduction":
        seat(a, -8, 61)
        a.view = (62, 39)
        for i in SIDES:
            knee = v(i * (14 + t * 31), 42 - 19 * t, 58)
            foot = knee - 43 * Z
            a.leg(i, foot, knee, toe=v(i * t, 1, 0))
            a.arm(i, v(i * 22, -1, 48))
            p = knee + i * X * 10
            a.rod(p - Z * 12, p + Z * 9, 5, pad)
            a.rod(p - Z * 12, v(0, 0, 32), 3)
            a.box(foot - Z * 11, foot - Z * 6, 16, 22)
        return
    else:
        seat(a, -8, 65)
        curl = "curl" in k
        a.view = (108 if curl else 61, 15)
        pivot = v(0, 42, 63)
        extended = curl != bool(t)
        foot = pivot + (v(0, 42, -5) if extended else v(0, -6, -42))
        for i in SIDES:
            a.leg(i, foot + i * 16 * X, pivot + i * 16 * X, toe=Z if extended else Y)
            a.arm(i, v(i * 21, 3, 51))
        roller = foot + (Z if extended else Y) * (-10 if curl else 10)
        if curl:
            a.rod(v(-25, 30, 74), v(25, 30, 74), 6, pad)
    a.rod(roller - 26 * X, roller + 26 * X, 6, pad)
    a.rod(roller - 25 * X, pivot - 25 * X, 3)
    a.rod(pivot - 25 * X, pivot - 25 * X - Z * pivot[2], 3)


def back(a, k, t):
    a.pose(Z * 75, 107 if t else 45)
    a.view = (121, 20)
    a.box(v(0, -70, 5), v(0, 3, 5), 48, 7)
    a.rod(v(0, -49, 5), v(0, -4, 54), 4)
    a.rod(v(-22, -4, 54), v(22, -4, 54), 10, pad)
    a.rod(v(-22, -66, 24), v(22, -66, 24), 7, pad)
    for i in SIDES:
        a.leg(i, v(i * 11, -59, 14), v(i * 11, -30, 45), toe=unit(Y - Z))
    cross(a)


def core(a, k, t):
    a.view = (61, 30)
    turn = 2 * t - 1
    if k == "side-plank":
        a.hip = v(0, 0, 32)
        a.up = unit(v(0, 1, 0.28))
        a.orient(unit(v(0, -0.28, 1)))
        a.view = (72, 14)
        a.breath = t
        for i in SIDES:
            root = a.hip + a.side * 9 * i
            a.leg(i, root - 85 * a.up, root - 42 * a.up, toe=X, side=a.side)
        a.arm(-1, v(32, 56, 5), v(0, 56, 5))
        a.arm(1, a.hip + 17 * a.side, a.shoulder(1) + 15 * a.side - 26 * a.up)
        return
    if k == "machine-crunch":
        seat(a, 36 if t else -4, 57, False)
        a.view = (27, 5)
        a.box(v(0, -14, 48), v(0, -14, 91), 26, 6)
        for i in SIDES:
            h = a.shoulder(i) + 13 * a.front
            a.arm(i, h, pole=Y - Z)
            a.rod(h, v(i * 23, -25, 79), 3)
            a.rod(v(i * 23, -25, 79), v(i * 23, -25, 0), 3)
        a.chin = 18
        return
    if k == "cable-crunch":
        a.pose(v(0, -11, 45), 83 if t else 23)
        anchor = v(0, 78, 160)
        a.tower(anchor)
        for i in SIDES:
            a.leg(i, v(i * 13, -42, 7), v(i * 13, 0, 6), toe=-Y)
            h = a.shoulder(i) + a.up * 16 + a.front * 7
            a.arm(i, h, pole=a.front - a.up)
            a.cable(anchor, h)
        a.chin = 25
        a.view = (44, 9)
        return
    if k == "kettlebell-russian-twist":
        a.pose(Z * 12, -35, turn * 48)
        a.view = (8, 25)
        c = a.hip + v(-turn * 44, 22, 18)
        a.bell(c, -Z)
        for i in SIDES:
            a.arm(i, c + i * 7 * X, pole=-Z + i * X)
            a.leg(i, v(i * 10, 68, 8), pole=Z)
        return
    bicycle = k == "bicycle-crunch"
    heel = k == "heel-taps"
    angle = -90
    if k == "crunch":
        angle += t * 23
    if k == "sit-up":
        angle += t * 66
    if bicycle or heel:
        angle = -72
    if k == "reverse-crunch":
        angle -= t * 12
    a.pose(
        Z * (12 + (11 * t if k == "reverse-crunch" else 0)),
        angle,
        turn * 36 if bicycle else 0,
    )
    if heel:
        a.view = (2, 71)
        a.up = unit(a.up + X * turn * 0.34)
        a.orient()
    if bicycle or heel or k == "crunch":
        a.chin = 23
    if bicycle:
        a.view = (46, 48)
    for i in SIDES:
        x = i * 10
        if k == "lying-leg-raise":
            d = tilt(0 if t else 85)
            a.leg(i, a.hip + X * x + 85 * d, a.hip + X * x + 43 * d, toe=-Y if t else Z)
        elif bicycle and i == turn or k == "dead-bug" and t and i > 0:
            a.leg(i, v(x, 84, 25), v(x, 42, 19), toe=Z)
        elif bicycle or k in ("dead-bug", "reverse-crunch"):
            lift = 1 if bicycle else t if k == "reverse-crunch" else 0
            knee = a.hip + v(x, -27 * lift, 43 - 9 * lift)
            a.leg(i, knee + v(0, 42 - 9 * lift, 26 * lift), knee, toe=Z)
        else:
            a.leg(i, v(i * 15, 36 if heel else 56, 8), pole=Z)
        if bicycle or k == "crunch":
            s = a.shoulder(i)
            a.arm(
                i,
                s + a.up * 20 - a.side * 9 * i,
                pole=a.side * i * 0.85 + a.front - a.up,
            )
        elif k == "sit-up":
            cross(a)
        elif k == "dead-bug":
            a.arm(i, a.shoulder(i) + (v(0, -65, 10) if t and i < 0 else Z * 66))
        elif heel:
            a.arm(i, v(i * 23, 24 if i == turn else 6, 9), pole=X * i)
        else:
            a.arm(i, v(i * 23, 12, 5), flat=True)


def lower_body(k):
    if "squat" in k and "split" not in k or k == "wall-sit":
        return squat
    if "lunge" in k or "split" in k or "step-up" in k:
        return lunge
    if "deadlift" in k or k in (
        "single-leg-dumbbell-rdl",
        "good-morning",
        "kettlebell-swing",
        "cable-pull-through",
    ):
        return hinge
    if "bridge" in k or "thrust" in k:
        return bridge
    if "calf" in k:
        return calf
    if "leg-curl" in k or k in ("leg-extension", "leg-press", "machine-hip-abduction"):
        return leg_machine
    if k == "back-extension":
        return back
    if k == "cable-glute-kickback":
        return kickback
    if k in (
        "crunch",
        "machine-crunch",
        "lying-leg-raise",
        "bicycle-crunch",
        "side-plank",
        "cable-crunch",
        "kettlebell-russian-twist",
        "dead-bug",
        "heel-taps",
        "sit-up",
        "reverse-crunch",
    ):
        return core
    raise ValueError(k)


def kickback(a, k, t):
    a.view = (116, 14)
    anchor = v(0, 76, 12)
    a.tower(anchor, 143)
    a.pose(Z * 92, 25)
    for i in SIDES:
        a.arm(i, v(i * 8, 74, 122), pole=-Z)
        foot = v(i * 12, -62 if t and i > 0 else 0, 34 if t and i > 0 else 8)
        a.leg(i, foot, toe=-Z if t and i > 0 else Y)
    a.rod(foot, foot + Z * 7, 5, pad)
    a.cable(anchor, foot + 4 * Z)

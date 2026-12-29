"""Reproduce ch07's deterministic sequence; not a PLC runtime."""
from math import sqrt

NOISE = (-1., .6, -.3, .9, -.7, .2, -.8, .5, .1, -.6, .8, -.2, .4, -.9, .7, -.4)


def run(window=8):
    buffer = [19.] * window
    index = 0
    slow = fast = 19.
    rows = []
    for step in range(1, 601):
        raw = (20 if step < 200 else 80) + NOISE[(step - 1) % 16]
        if step > 1:
            buffer[index] = raw
            index = (index + 1) % window
            slow += .0952 * (raw - slow)
            fast += .3 * (raw - fast)
        rows.append((step, raw, sum(buffer) / window, slow, fast))
    return rows


def statistics(rows):
    # Population standard deviation over six full noise periods after startup.
    selected = [row for row in rows if 97 <= row[0] <= 192]
    result = []
    for column in range(1, 5):
        values = [row[column] for row in selected]
        mean = sum(values) / len(values)
        result.append(sqrt(sum((value - mean) ** 2 for value in values) / len(values)))
    return result


if __name__ == '__main__':
    for window in (8, 16):
        print(f'N={window}: raw, moving average, slow LP, fast LP =', statistics(run(window)))

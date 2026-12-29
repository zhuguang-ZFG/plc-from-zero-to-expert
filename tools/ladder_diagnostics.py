"""Offline observations for the ladder diagnosis lesson.

No feedback or physical voltage is inferred from an output bit.
"""


def command(stop_ok, ready, jog, *, inverted_stop=False):
    permit = not stop_ok if inverted_stop else bool(stop_ok)
    return bool(permit and ready and jog)


def contact_frames():
    rows = [
        ('按钮松开，未点动', '松开 / 线路完好', True, True, False),
        ('按钮松开，保持点动', '松开 / 线路完好', True, True, True),
        ('按下停止，仍保持点动', '按下 / 线路完好', False, True, True),
        ('按钮松开，但输入线断开', '松开 / 输入线断开', False, True, True),
        ('停止回路完好，但驱动未就绪', '松开 / 线路完好', True, False, True),
    ]
    return [dict(label=label, physical=physical, stop_ok=stop, ready=ready,
                 jog=jog, correct=command(stop, ready, jog),
                 wrong=command(stop, ready, jog, inverted_stop=True))
            for label, physical, stop, ready, jog in rows]


def observation_cases():
    """Held request, settled sampling, one writer, no force or other task."""
    rows = [
        ('A', '正常对照', True, True, True, True, True,
         '本组观察无不一致', '继续做停止与释放点动测试；不据此宣称整机验收通过'),
        ('B', '程序条件未满足', True, False, False, False, False,
         '就绪条件为 0，命令应为 0', '追查 xReady 的来源与驱动状态；不要旁路条件'),
        ('C', '命令与输出映像不一致', True, True, False, False, False,
         '命令 → 输出映像', '核对变量映射、任务执行与交叉引用，查是否存在后续写入'),
        ('D', '映像与现场电压不一致', True, True, True, False, False,
         '输出映像 → 端子电压', '核对模块状态、负载电源、公共端与测量参考点'),
        ('E', '有电压但未收到运行反馈', True, True, True, True, False,
         '端子电压之后，尚无运行反馈', '独立确认机构动作，再查负载回路、反馈器件及输入映射'),
        ('F', '停止许可为 0', False, True, False, False, False,
         '停止条件不满足，命令应为 0', '区分按钮按下、线路开路、供电或输入异常；仅凭该位不能定因'),
    ]
    return [dict(id=key, label=f'{key}：{label}', stop_ok=stop, ready=ready, jog=True,
                 cmd=command(stop, ready, True), image=image,
                 voltage=voltage, feedback=feedback, finding=finding, next=next_check)
            for key, label, stop, ready, image, voltage, feedback, finding, next_check in rows]

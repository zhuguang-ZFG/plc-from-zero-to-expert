# -*- coding: utf-8 -*-
"""第三批原创概念动画：任务调度抢占与 OPC UA 订阅/轮询对比。"""
from svgkit import *
from gen_anim import dot


def build_task_scheduling():
    p = header(920, 520, "多任务周期调度与优先级抢占动画",
               "Task_Fast 与 Task_Main 按各自周期就绪，优先级数值小的先执行；Task_Main 的执行时间被 Task_Fast 抢占分段，时间轴展示 0–20 ms 内的实际排程。")
    p.append(rect(30, 56, 410, 86, C["blue_bg"], C["blue"], 1.8, 6))
    p.append(txt(46, 86, "Task_Fast · 周期 2 ms", 14, 700, C["blue"]))
    p.append(txt(46, 114, "优先级 1（高） · WCET 0.5 ms", 14, 400, C["ink"]))
    p.append(rect(485, 56, 405, 86, C["green_bg"], C["green"], 1.8, 6))
    p.append(txt(501, 86, "Task_Main · 周期 10 ms", 14, 700, C["green"]))
    p.append(txt(501, 114, "优先级 3 · WCET 2 ms", 14, 400, C["ink"]))
    p.append(rect(30, 160, 860, 250, C["panel"], C["border"], 1.2, 6))
    # 行标签
    p.append(txt(46, 214, "Task_Fast", 14, 700, C["blue"]))
    p.append(txt(46, 238, "每 2 ms", 14, 400, C["muted"]))
    p.append(txt(46, 300, "Task_Main", 14, 700, C["green"]))
    p.append(txt(46, 324, "每 10 ms", 14, 400, C["muted"]))
    # Fast 周期：10 个 2 ms 槽，每槽 70 px
    for i in range(10):
        x = 150 + i * 70
        p.append(rect(x, 190, 68, 44, C["blue_bg"], C["blue"], 1.2, 4))
        p.append(rect(x + 2, 192, 17, 40, C["blue"], "none", 0, 2))
    # Main 周期：两个 10 ms 槽，实际执行被 Fast 抢占
    p.append(rect(150, 276, 348, 44, C["panel"], C["green"], 1.2, 4))
    p.append(rect(500, 276, 348, 44, C["panel"], C["green"], 1.2, 4))
    for x0 in (150, 500):
        p.append(rect(x0 + 17.5, 286, 52.5, 24, C["green"], "none", 0, 3))
        p.append(rect(x0 + 87.5, 286, 17.5, 24, C["green"], "none", 0, 3))
        p.append(line(x0 + 70, 270, x0 + 70, 324, C["blue"], 1.2, 'stroke-dasharray="3 3"'))
        p.append(txt(x0 + 76, 266, "被抢占", 14, 600, C["blue"]))
    # 时间轴与扫描线
    p.append(line(150, 350, 850, 350, C["line"], 1.3))
    for i in range(11):
        x = 150 + i * 70
        p.append(line(x, 344, x, 350, C["line"], 1.2))
        p.append(txt(x, 372, str(i * 2), 14, 600, C["muted"], "middle"))
    p.append('<g><line x1="150" y1="176" x2="150" y2="350" stroke="#2563eb" stroke-width="2" opacity="0.7">'
             '<animate attributeName="opacity" values="0;0.7;0.7;0" keyTimes="0;0.05;0.95;1" dur="10s" repeatCount="indefinite"/>'
             '</line><animateTransform attributeName="transform" type="translate" from="0 0" to="700 0" dur="10s" repeatCount="indefinite"/></g>')
    # 底部说明
    p.append(rect(30, 430, 860, 76, C["panel"], C["border"], 1, 6))
    p.append(txt(46, 456, "同一时刻多个任务就绪：优先级数值小的先执行；同优先级按就绪先后排队。", 14, 600, C["blue"]))
    p.append(txt(46, 482, "WCET/周期 = 0.5/2 + 2/10 = 45%；超时会推迟低优先级任务并可能触发看门狗。", 14, 400, C["ink"]))
    save("task-scheduling.svg", p)


def build_opc_ua_subscription():
    p = header(920, 500, "OPC UA 订阅与轮询对比动画",
               "左侧轮询每个周期都发送 Read 并返回响应；右侧订阅由服务端的 MonitoredItem 按采样间隔采集，经死区与队列筛选后，只在变化或保活时发布给客户端。")
    # 左：轮询
    p.append(rect(30, 56, 410, 310, C["panel"], C["border"], 1.2, 6))
    p.append(txt(48, 84, "轮询：客户端定时 Read", 14, 700, C["blue"]))
    p.append(rect(54, 110, 150, 64, C["blue_bg"], C["blue"], 1.8, 5))
    p.append(txt(129, 136, "OPC UA Client", 14, 700, C["ink"], "middle"))
    p.append(txt(129, 158, "SCADA / MES", 14, 400, C["muted"], "middle"))
    p.append(rect(280, 110, 146, 64, C["green_bg"], C["green"], 1.8, 5))
    p.append(txt(353, 136, "OPC UA Server", 14, 700, C["ink"], "middle"))
    p.append(txt(353, 158, "温度 22.5 °C", 14, 400, C["muted"], "middle"))
    p += arrow(204, 128, 280, 128, C["blue"], 2.2, 6)
    p += arrow(280, 158, 204, 158, C["green"], 2.2, 6)
    p.append(txt(242, 106, "Read", 14, 600, C["blue"], "middle"))
    p.append(txt(242, 182, "Response", 14, 600, C["green"], "middle"))
    p.append(dot("M204 128 H280", "2.4s", "0s", C["blue"], 5))
    p.append(dot("M280 158 H204", "2.4s", "1.2s", C["green"], 5))
    p.append(rect(54, 214, 368, 52, C["blue_bg"], C["blue"], 1.2, 5))
    p.append(txt(238, 245, "每 500 ms 读一次，值不变也传", 14, 600, C["ink"], "middle"))
    p.append(txt(238, 296, "高频轮询增加网络与服务器负载", 14, 400, C["muted"], "middle"))
    # 右：订阅
    p.append(rect(480, 56, 410, 310, C["panel"], C["border"], 1.2, 6))
    p.append(txt(498, 84, "订阅：服务端采样并按需发布", 14, 700, C["green"]))
    p.append(rect(500, 102, 360, 56, C["green_bg"], C["green"], 1.6, 5))
    p.append(txt(680, 126, "OPC UA Server", 14, 700, C["ink"], "middle"))
    p.append(txt(680, 148, "MonitoredItem 采样 100 ms", 14, 400, C["muted"], "middle"))
    p.append(rect(500, 176, 360, 56, C["amber_bg"], C["amber"], 1.6, 5))
    p.append(txt(680, 200, "MonitoredItem 队列 10 · 死区 0.5%", 14, 600, C["ink"], "middle"))
    p.append(txt(680, 222, "队列满时按 discardOldest 丢弃旧值", 14, 400, C["muted"], "middle"))
    p.append(rect(500, 250, 360, 56, C["blue_bg"], C["blue"], 1.6, 5))
    p.append(txt(680, 274, "Client 发布周期 500 ms", 14, 700, C["ink"], "middle"))
    p.append(txt(680, 296, "仅变化或 KeepAlive 时收到通知", 14, 400, C["muted"], "middle"))
    p += arrow(680, 158, 680, 176, C["green"], 2.2, 6)
    p += arrow(680, 232, 680, 250, C["green"], 2.2, 6)
    p.append(dot("M680 158 V176", "1.2s", "0s", C["green"], 4))
    p.append(dot("M680 232 V250", "1.2s", "0.6s", C["green"], 4))
    p.append(txt(680, 332, "采样值经死区筛选后进入队列。", 14, 400, C["muted"], "middle"))
    p.append(rect(30, 386, 860, 90, C["panel"], C["border"], 1, 6))
    p.append(txt(48, 414, "Subscription：publishingInterval · keepAliveCount · maxNotificationsPerPublish。", 14, 600, C["blue"]))
    p.append(txt(48, 444, "MonitoredItem：samplingInterval · queueSize · discardOldest · deadband。", 14, 400, C["ink"]))
    save("opc-ua-subscription.svg", p)


if __name__ == "__main__":
    build_task_scheduling()
    build_opc_ua_subscription()

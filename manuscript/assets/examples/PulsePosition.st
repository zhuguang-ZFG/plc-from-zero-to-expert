PROGRAM PulsePosition
VAR_INPUT
    xEnable, xStart, xStop, xZero : BOOL;
    xForward : BOOL := TRUE;
    iDistance : INT := 1600;
    iFrequency : INT := 4000;
    iAccel, iDecel : INT := 20000;
    // 设备反馈，每次采样更新一次。
    xAxisReady, xPtoBusy, xPtoDone, xPtoError : BOOL;
    xInPosition, xHscOverflow : BOOL;
    iActualHz, iPtoSent, iHscCount : INT;
END_VAR
VAR_OUTPUT
    xStepEnable, xDirection, xPtoStart, xPtoStop, xHscReset : BOOL;
    iPtoSteps, iPtoHz, iPtoAccel, iPtoDecel : INT;
    xVerified : BOOL;
END_VAR

// 启动上升沿锁存本次相对位移、方向和频率参数。
xStepEnable := xEnable;
xDirection := xForward;
xPtoStart := xStart;
xPtoStop := xStop;
xHscReset := xZero;
iPtoSteps := iDistance;
iPtoHz := iFrequency;
iPtoAccel := iAccel;
iPtoDecel := iDecel;
// 命令脉冲已发完，还要核对模拟轴的位置。
xVerified := xPtoDone AND xInPosition;
END_PROGRAM

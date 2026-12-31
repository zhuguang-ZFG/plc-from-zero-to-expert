FUNCTION_BLOCK FB_MovePath
VAR_INPUT
    Execute, Abort, Reset, AxisFault, Homed : BOOL;
    LastTick : INT;
END_VAR
VAR_OUTPUT
    Busy, Done, Aborted, Error : BOOL;
    Tick : INT;
END_VAR
VAR
    Edge : R_TRIG;
    Target : INT;
END_VAR

// 每拍更新边沿记忆。复位或中止时吞掉同拍启动。
Edge(CLK := Execute);
// 练习 1：轴报警必须优先于运动请求。
IF AxisFault AND Reset THEN
    Busy := FALSE;
    Done := FALSE;
    Error := TRUE;
ELSIF Reset THEN
    Busy := FALSE;
    Done := FALSE;
    Aborted := FALSE;
    Error := FALSE;
    Tick := 0;
ELSIF Abort THEN
    IF Busy THEN
        Busy := FALSE;
        // 练习 2：中止后应锁存状态。
        Aborted := FALSE;
    END_IF;
ELSIF Busy THEN
    Tick := Tick + 1;
    IF Tick >= Target THEN
        Busy := FALSE;
        Done := TRUE;
    END_IF;
// 练习 3：回零完成后，只响应新的启动沿。
ELSIF Execute AND NOT Done AND NOT Aborted AND NOT Error THEN
    IF LastTick > 0 THEN
        Target := LastTick;
        Busy := TRUE;
    ELSE
        Error := TRUE;
    END_IF;
END_IF;
END_FUNCTION_BLOCK

PROGRAM PathMotion
VAR_INPUT
    xStart, xAbort, xReset : BOOL;
    xAxisFault, xInPosition : BOOL;
    xHomed : BOOL := TRUE;
    iLastTick : INT := 250;
END_VAR
VAR_OUTPUT
    xBusy, xDone, xAborted, xError, xVerified : BOOL;
    iTick : INT;
END_VAR
VAR
    Move : FB_MovePath;
END_VAR

Move(Execute := xStart, Abort := xAbort, Reset := xReset, AxisFault := xAxisFault, Homed := xHomed, LastTick := iLastTick);
xBusy := Move.Busy;
xDone := Move.Done;
// 两轴稳定到位信号来自上一拍的模拟反馈。
// 练习 4：区分指令执行结束与双轴稳定到位。
xVerified := Move.Done;
xAborted := Move.Aborted;
xError := Move.Error;
iTick := Move.Tick;
END_PROGRAM

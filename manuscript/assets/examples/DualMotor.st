FUNCTION_BLOCK FB_Motor
VAR_INPUT
    Start, Stop : BOOL;
END_VAR
VAR_OUTPUT
    Running : BOOL;
END_VAR
VAR
    Requested : BOOL;
    Delay : TON;
END_VAR

// 停止优先。启动信号松开后，仍保留运行请求。
Requested := (Requested OR Start) AND NOT Stop;
Delay(IN := Requested, PT := T#20ms);
Running := Delay.Q;
END_FUNCTION_BLOCK

PROGRAM DualMotor
VAR_INPUT
    StartA, StopA, StartB, StopB : BOOL;
END_VAR
VAR_OUTPUT
    MotorA, MotorB : BOOL;
END_VAR
VAR
    A, B : FB_Motor;
END_VAR

A(Start := StartA, Stop := StopA);
B(Start := StartB, Stop := StopB);
MotorA := A.Running;
MotorB := B.Running;
END_PROGRAM

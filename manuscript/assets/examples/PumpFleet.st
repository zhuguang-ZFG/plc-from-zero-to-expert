TYPE
    PumpState : STRUCT
        Running, Fault : BOOL;
        Starts : INT := 0;
    END_STRUCT;
END_TYPE

PROGRAM PumpFleet
VAR_INPUT
    Selected : INT := 1;
    Start, Stop, Trip, Reset : BOOL;
END_VAR
VAR_OUTPUT
    Pumps : ARRAY[1..2] OF PumpState;
END_VAR
VAR
    StartEdge : R_TRIG;
END_VAR

// 面板只操作选中的泵。按住启动时切换泵号不会重复启动。
StartEdge(CLK := Start);
IF Trip THEN
    Pumps[Selected].Fault := TRUE;
    Pumps[Selected].Running := FALSE;
ELSIF Reset THEN
    Pumps[Selected].Fault := FALSE;
    Pumps[Selected].Running := FALSE;
ELSIF Stop THEN
    Pumps[Selected].Running := FALSE;
ELSIF StartEdge.Q AND NOT Pumps[Selected].Fault AND NOT Pumps[Selected].Running THEN
    IF Pumps[Selected].Starts < 32767 THEN
        Pumps[Selected].Starts := Pumps[Selected].Starts + 1;
    END_IF;
    Pumps[Selected].Running := TRUE;
END_IF;
END_PROGRAM

PROGRAM StationCounts
VAR_INPUT
    Station : INT;
    AddPart : BOOL;
END_VAR
VAR_OUTPUT
    SelectedCount : INT;
END_VAR
VAR
    Counts : ARRAY[0..3] OF INT;
    Arrival : R_TRIG;
END_VAR

// 只有到件信号的上升沿才计数，切换工位不会清空其他工位。
Arrival(CLK := AddPart);
IF Arrival.Q THEN
    Counts[Station] := Counts[Station] + 1;
END_IF;
SelectedCount := Counts[Station];
END_PROGRAM
